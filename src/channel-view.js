import { randomBytes } from 'node:crypto';
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  MessageFlags,
  OverwriteType,
  PermissionFlagsBits,
} from 'discord.js';
import { isTextChannel } from './channel-close.js';
import { COLORS } from './config.js';
import { logAction, modEmbed } from './moderation.js';
import { getTicket } from './tickets.js';

const SESSION_TTL_MS = 10 * 60_000;
export const MAX_VIEW_CHANNELS = 100;
const sessions = new Map();

/**
 * Permissões do cargo escolhido no canal:
 * só vê e lê. Não envia, não reage, não anexa e não gerencia o canal.
 */
export const VIEW_ROLE_OPTIONS = {
  ViewChannel: true,
  ReadMessageHistory: true,
  SendMessages: false,
  SendMessagesInThreads: false,
  CreatePublicThreads: false,
  CreatePrivateThreads: false,
  AddReactions: false,
  AttachFiles: false,
  EmbedLinks: false,
  MentionEveryone: false,
  CreateInstantInvite: false,
  ManageChannels: false,
  ManageMessages: false,
  ManageRoles: false,
  ManageWebhooks: false,
};

const BOT_ACCESS_OPTIONS = {
  ViewChannel: true,
  ReadMessageHistory: true,
  SendMessages: true,
  EmbedLinks: true,
  AttachFiles: true,
};

function pruneSessions() {
  const now = Date.now();
  for (const [token, session] of sessions) {
    if (session.expiresAt <= now) sessions.delete(token);
  }
}

/** Todos os canais de texto do servidor que podem ser liberados (tickets ficam de fora). */
export function allViewableChannelIds(guild) {
  return [...guild.channels.cache.values()]
    .filter((channel) => isTextChannel(channel) && !getTicket(channel.id))
    .sort((a, b) => (a.rawPosition ?? 0) - (b.rawPosition ?? 0))
    .map((channel) => channel.id);
}

function channelList(channelIds) {
  return channelIds.map((id) => ` <#${id}>`).join('\n');
}

function roleAdminWarning(role) {
  if (!role?.permissions?.has?.(PermissionFlagsBits.Administrator)) return '';
  return (
    '⚠️ Esse cargo tem a permissão **Administrador**: o Discord ignora bloqueios para ele, ' +
    'então membros desse cargo continuarão podendo ver, enviar e gerenciar os canais.\n\n'
  );
}

function buildPanel(session, token, guild) {
  const channels = session.channelIds;
  const list = channels.length ? channelList(channels) : '_Nenhum canal selecionado ainda._';
  const role = guild.roles.cache.get(session.roleId);
  const roleMention = role ? role.toString() : `<@&${session.roleId}>`;

  let description =
    `**Cargo que vai ver os canais:** ${roleMention}\n` +
    roleAdminWarning(role) +
    'Escolha os canais que esse cargo vai poder **ver e ler** (sem enviar mensagens nem gerenciar), **um por vez**, no menu abaixo.\n' +
    'Cada escolha adiciona o canal à lista; escolher o mesmo canal de novo remove. ' +
    'Use **Selecionar todos** para pegar todos os canais de texto do servidor.\n\n' +
    `**Canais selecionados (${channels.length}):**\n${list}\n\n` +
    'Ao confirmar, **@everyone** e os outros cargos deixam de ver esses canais. Canais de ticket ficam de fora.\n' +
    `**Motivo:** ${session.reason}`;

  if (description.length > 3900) description = `${description.slice(0, 3890)}.`;

  const embed = modEmbed({
    color: COLORS.neutral,
    title: '👁️ Cargo que pode VER canais',
    description,
    footer: 'Depois dá para ajustar as permissões do canal manualmente.',
  });

  const components = [];
  const menu = new ChannelSelectMenuBuilder()
    .setCustomId(`ver-canais:select:${token}`)
    .setPlaceholder('Selecione um canal para liberar a visualização (um por vez)')
    .setMinValues(1)
    .setMaxValues(1)
    .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement);

  components.push(new ActionRowBuilder().addComponents(menu));

  const allIds = allViewableChannelIds(guild);
  const allSelected =
    allIds.length > 0 &&
    allIds.length === channels.length &&
    allIds.every((id) => channels.includes(id));

  components.push(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`ver-canais:selectall:${token}`)
        .setLabel(allSelected ? 'Todos selecionados' : 'Selecionar todos')
        .setStyle(ButtonStyle.Primary)
        .setDisabled(allSelected || allIds.length === 0),
      new ButtonBuilder()
        .setCustomId(`ver-canais:clear:${token}`)
        .setLabel('Limpar seleção')
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(channels.length === 0),
      new ButtonBuilder()
        .setCustomId(`ver-canais:cancel:${token}`)
        .setLabel('Cancelar')
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId(`ver-canais:confirm:${token}`)
        .setLabel(channels.length ? `Aplicar em ${channels.length} canal(is)` : 'Confirmar')
        .setStyle(ButtonStyle.Success)
        .setDisabled(channels.length === 0),
    ),
  );

  return { embeds: [embed], components };
}

export function startViewSession(interaction, { roleId, channelIds, reason }) {
  pruneSessions();
  const token = randomBytes(6).toString('hex');
  const session = {
    userId: interaction.user.id,
    guildId: interaction.guild.id,
    roleId,
    channelIds,
    reason,
    expiresAt: Date.now() + SESSION_TTL_MS,
  };
  sessions.set(token, session);
  return buildPanel(session, token, interaction.guild);
}

/**
 * Aplica a visibilidade restrita em um canal:
 * - @everyone deixa de ver;
 * - outros cargos/usuários que viam explicitamente também deixam de ver;
 * - o cargo escolhido só vê e lê;
 * - o bot mantém acesso (se não for Administrador).
 */
async function applyRoleView(channel, { guild, role, botId, botRoleIds, me, reason }) {
  const everyone = guild.roles.everyone;

  await channel.permissionOverwrites.edit(everyone, { ViewChannel: false }, { reason });

  const overwrites = [...channel.permissionOverwrites.cache.values()];
  for (const overwrite of overwrites) {
    if (overwrite.id === everyone.id || overwrite.id === role.id || overwrite.id === botId) continue;
    if (overwrite.type === OverwriteType.Role && botRoleIds.has(overwrite.id)) continue;

    // Só precisa mexer em quem tem ViewChannel permitido explicitamente.
    if (!overwrite.allow.has(PermissionFlagsBits.ViewChannel)) continue;

    await channel.permissionOverwrites.edit(
      overwrite.id,
      { ViewChannel: false },
      { type: overwrite.type, reason },
    );
  }

  await channel.permissionOverwrites.edit(role.id, VIEW_ROLE_OPTIONS, {
    type: OverwriteType.Role,
    reason,
  });

  if (!me?.permissions?.has(PermissionFlagsBits.Administrator)) {
    await channel.permissionOverwrites.edit(botId, BOT_ACCESS_OPTIONS, {
      type: OverwriteType.Member,
      reason,
    });
  }
}

export async function handleViewChannelsComponent(interaction) {
  const [, action, token] = interaction.customId.split(':');
  pruneSessions();

  const session = sessions.get(token);
  if (!session) {
    return interaction.reply({
      content: '⌛ Esta seleção expirou. Rode `/ver-canais` de novo.',
      flags: MessageFlags.Ephemeral,
    });
  }

  if (interaction.user.id !== session.userId || interaction.guildId !== session.guildId) {
    return interaction.reply({
      content: '🚫 Esta seleção não é para você.',
      flags: MessageFlags.Ephemeral,
    });
  }

  const guild = interaction.guild;
  if (!guild) {
    return interaction.reply({
      content: '❌ Este comando só funciona em canais do servidor.',
      flags: MessageFlags.Ephemeral,
    });
  }

  if (action === 'cancel') {
    sessions.delete(token);
    return interaction.update({
      embeds: [
        modEmbed({
          color: COLORS.neutral,
          title: 'Alteração cancelada',
          description: 'Nenhum canal foi alterado.',
        }),
      ],
      components: [],
    });
  }

  if (action === 'clear') {
    session.channelIds = [];
    session.expiresAt = Date.now() + SESSION_TTL_MS;
    return interaction.update(buildPanel(session, token, guild));
  }

  if (action === 'selectall') {
    const ids = allViewableChannelIds(guild);
    if (ids.length > MAX_VIEW_CHANNELS) {
      return interaction.reply({
        content: `❌ O servidor tem ${ids.length} canais de texto; o limite é ${MAX_VIEW_CHANNELS} por vez.`,
        flags: MessageFlags.Ephemeral,
      });
    }
    session.channelIds = ids;
    session.expiresAt = Date.now() + SESSION_TTL_MS;
    return interaction.update(buildPanel(session, token, guild));
  }

  if (action === 'select') {
    const id = interaction.values[0];
    const channel = id ? guild.channels.cache.get(id) : null;

    if (channel && channel.guildId === guild.id && isTextChannel(channel)) {
      if (session.channelIds.includes(id)) {
        session.channelIds = session.channelIds.filter((channelId) => channelId !== id);
      } else if (session.channelIds.length < MAX_VIEW_CHANNELS) {
        session.channelIds = [...session.channelIds, id];
      }
    }

    session.expiresAt = Date.now() + SESSION_TTL_MS;
    return interaction.update(buildPanel(session, token, guild));
  }

  if (action !== 'confirm') return;

  if (!(interaction.memberPermissions?.has(PermissionFlagsBits.ManageChannels) ?? false)) {
    return interaction.reply({
      content: '🚫 Você precisa da permissão **Gerenciar canais** para alterar a visibilidade dos canais.',
      flags: MessageFlags.Ephemeral,
    });
  }

  if (!session.channelIds.length) {
    return interaction.reply({
      content: '❌ Selecione pelo menos um canal antes de confirmar.',
      flags: MessageFlags.Ephemeral,
    });
  }

  // Consome a sessão para evitar confirmação duplicada.
  sessions.delete(token);
  await interaction.deferUpdate();

  const role =
    guild.roles.cache.get(session.roleId) ??
    (await guild.roles.fetch(session.roleId).catch(() => null));

  if (!role) {
    return interaction.editReply({
      embeds: [
        modEmbed({
          color: COLORS.danger,
          title: '❌ Cargo não encontrado',
          description: 'O cargo escolhido foi apagado ou não existe mais neste servidor.',
        }),
      ],
      components: [],
    });
  }

  const me = await guild.members.fetchMe().catch(() => guild.members.me);
  const botId = interaction.client.user.id;
  const botRoleIds = new Set(me?.roles?.cache?.keys?.() ?? []);
  const applyReason = `Visível só para @${role.name} (por ${interaction.user.tag})`.slice(0, 500);

  const applied = [];
  const skipped = [];

  for (const channelId of session.channelIds) {
    const channel =
      guild.channels.cache.get(channelId) ??
      (await guild.channels.fetch(channelId).catch(() => null));

    if (!channel || !isTextChannel(channel)) {
      skipped.push({ id: channelId, reason: 'canal inválido' });
      continue;
    }

    if (getTicket(channelId)) {
      skipped.push({ id: channelId, reason: 'canal de ticket' });
      continue;
    }

    const permissions = me?.permissionsIn(channel);
    if (!permissions?.has(PermissionFlagsBits.ManageRoles)) {
      skipped.push({ id: channelId, reason: 'o bot não tem permissão para editar as permissões deste canal' });
      continue;
    }

    try {
      await applyRoleView(channel, {
        guild,
        role,
        botId,
        botRoleIds,
        me,
        reason: applyReason,
      });
      applied.push(channelId);
    } catch {
      skipped.push({ id: channelId, reason: 'falha ao editar as permissões' });
    }
  }

  const appliedList = applied.length ? channelList(applied) : '_Nenhum._';
  const skippedList = skipped.length
    ? skipped.map((item) => ` <#${item.id}> - ${item.reason}`).join('\n')
    : '';

  let description =
    `**Cargo:** ${role} (só vê e lê)\n\n` +
    `**Canais agora visíveis só para esse cargo (${applied.length}):**\n${appliedList}\n\n` +
    (skipped.length ? `**Não alterados (${skipped.length}):**\n${skippedList}\n\n` : '') +
    `**Motivo:** ${session.reason}` +
    roleAdminWarning(role).replace(/\n+$/, '');

  if (description.length > 3900) description = `${description.slice(0, 3890)}.`;

  const summary = modEmbed({
    color: applied.length ? COLORS.success : COLORS.danger,
    title: applied.length ? '👁️ Visibilidade aplicada' : '❌ Nenhum canal alterado',
    description,
  });

  await logAction(interaction, summary).catch(() => {});

  return interaction.editReply({ embeds: [summary], components: [] });
}
