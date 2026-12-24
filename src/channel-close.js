import { randomBytes } from 'node:crypto';
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  MessageFlags,
  PermissionFlagsBits,
} from 'discord.js';
import { COLORS } from './config.js';
import { logAction, modEmbed } from './moderation.js';
import { canUseCloseEverything } from './permissions.js';
import { getTicket } from './tickets.js';

const SESSION_TTL_MS = 10 * 60_000;
export const MAX_CHANNELS = 100;
const sessions = new Map();

function pruneSessions() {
  const now = Date.now();
  for (const [token, session] of sessions) {
    if (session.expiresAt <= now) sessions.delete(token);
  }
}

export function isTextChannel(channel) {
  return (
    channel &&
    (channel.type === ChannelType.GuildText || channel.type === ChannelType.GuildAnnouncement) &&
    !channel.isDMBased?.()
  );
}

/** Todos os canais de texto do servidor que podem ser fechados (tickets ficam de fora). */
export function allClosableChannelIds(guild) {
  return [...guild.channels.cache.values()]
    .filter((channel) => isTextChannel(channel) && !getTicket(channel.id))
    .sort((a, b) => (a.rawPosition ?? 0) - (b.rawPosition ?? 0))
    .map((channel) => channel.id);
}

function channelList(channelIds) {
  return channelIds.map((id) => ` <#${id}>`).join('\n');
}

function buildPanel(session, token, guild) {
  const channels = session.channelIds;
  const list = channels.length ? channelList(channels) : '_Nenhum canal selecionado ainda._';
  const allIds = session.mode === 'all' && guild ? allClosableChannelIds(guild) : [];
  const allSelected =
    session.mode === 'all' &&
    allIds.length > 0 &&
    allIds.length === channels.length &&
    allIds.every((id) => channels.includes(id));

  let description =
    session.mode === 'all'
      ? 'Todos os canais de texto do servidor já vêm **selecionados** (canais de ticket ficam de fora).\n' +
        'Use o menu abaixo para remover ou adicionar canais específicos.\n\n'
      : 'Escolha os canais de texto que deseja **fechar** (ninguém mais poderá enviar mensagens neles), **um por vez**, no menu abaixo.\n' +
        'Cada escolha adiciona o canal à lista; escolher o mesmo canal de novo remove.\n\n';

  description +=
    (session.categoryName ? `**Categoria:** ${session.categoryName}\n` : '') +
    `**Canais selecionados (${channels.length}):**\n${list}\n\n` +
    `**Motivo:** ${session.reason}`;

  if (description.length > 3900) description = `${description.slice(0, 3890)}.`;

  const embed = modEmbed({
    color: COLORS.neutral,
    title: session.mode === 'all' ? '🔒 Fechar TODOS os canais' : '🔒 Fechar vários canais',
    description,
    footer: 'Use /unlock em cada canal para reabrir depois.',
  });

  const components = [];
  const menu = new ChannelSelectMenuBuilder()
    .setCustomId(`close-all:select:${token}`)
    .setPlaceholder('Selecione um canal para fechar (um por vez)')
    .setMinValues(1)
    .setMaxValues(1)
    .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement);

  components.push(new ActionRowBuilder().addComponents(menu));

  const buttons = [];
  if (session.mode === 'all') {
    buttons.push(
      new ButtonBuilder()
        .setCustomId(`close-all:selectall:${token}`)
        .setLabel(allSelected ? 'Todos selecionados' : 'Selecionar todos')
        .setStyle(ButtonStyle.Primary)
        .setDisabled(allSelected || allIds.length === 0),
    );
  }

  buttons.push(
    new ButtonBuilder()
      .setCustomId(`close-all:clear:${token}`)
      .setLabel('Limpar seleção')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(channels.length === 0),
    new ButtonBuilder()
      .setCustomId(`close-all:cancel:${token}`)
      .setLabel('Cancelar')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`close-all:confirm:${token}`)
      .setLabel(channels.length ? `Fechar ${channels.length} canal(is)` : 'Confirmar')
      .setStyle(ButtonStyle.Danger)
      .setDisabled(channels.length === 0),
  );

  components.push(new ActionRowBuilder().addComponents(...buttons));

  return { embeds: [embed], components };
}

/** Guarda a seleção e devolve o painel pronto para enviar (editReply). */
export function startCloseSession(interaction, { channelIds, reason, categoryName = null, mode = 'manual' }) {
  pruneSessions();
  const token = randomBytes(6).toString('hex');
  const session = {
    userId: interaction.user.id,
    guildId: interaction.guild.id,
    channelIds,
    reason,
    categoryName,
    mode,
    expiresAt: Date.now() + SESSION_TTL_MS,
  };
  sessions.set(token, session);
  return buildPanel(session, token, interaction.guild);
}

export async function handleCloseAllComponent(interaction) {
  const [, action, token] = interaction.customId.split(':');
  pruneSessions();

  const session = sessions.get(token);
  if (!session) {
    return interaction.reply({
      content: '⌛ Esta seleção expirou. Rode o comando de novo.',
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
          title: 'Fechamento cancelado',
          description: 'Nenhum canal foi alterado.',
        }),
      ],
      components: [],
    });
  }

  if (action === 'clear') {
    session.channelIds = [];
    session.categoryName = null;
    session.expiresAt = Date.now() + SESSION_TTL_MS;
    return interaction.update(buildPanel(session, token, guild));
  }

  if (action === 'selectall') {
    if (session.mode !== 'all') return;
    session.channelIds = allClosableChannelIds(guild).slice(0, MAX_CHANNELS);
    session.categoryName = null;
    session.expiresAt = Date.now() + SESSION_TTL_MS;
    return interaction.update(buildPanel(session, token, guild));
  }

  if (action === 'select') {
    const id = interaction.values[0];
    const channel = id ? guild.channels.cache.get(id) : null;

    if (channel && channel.guildId === guild.id && isTextChannel(channel)) {
      if (session.channelIds.includes(id)) {
        session.channelIds = session.channelIds.filter((channelId) => channelId !== id);
      } else if (session.channelIds.length < MAX_CHANNELS) {
        session.channelIds = [...session.channelIds, id];
      }
    }

    session.expiresAt = Date.now() + SESSION_TTL_MS;
    return interaction.update(buildPanel(session, token, guild));
  }

  if (action !== 'confirm') return;

  const allowed =
    session.mode === 'all'
      ? canUseCloseEverything(interaction)
      : interaction.memberPermissions?.has(PermissionFlagsBits.ManageChannels) ?? false;

  if (!allowed) {
    return interaction.reply({
      content:
        session.mode === 'all'
          ? '🚫 Só quem tem o cargo autorizado (ou administradores) pode usar o `/fechar-tudo`.'
          : '🚫 Você precisa da permissão **Gerenciar canais** para fechar canais.',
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

  const me = await guild.members.fetchMe().catch(() => guild.members.me);
  const closed = [];
  const skipped = [];

  for (const channelId of session.channelIds) {
    const channel =
      guild.channels.cache.get(channelId) ?? (await guild.channels.fetch(channelId).catch(() => null));

    if (!channel || !isTextChannel(channel)) {
      skipped.push({ id: channelId, reason: 'canal inválido' });
      continue;
    }

    if (getTicket(channelId)) {
      skipped.push({ id: channelId, reason: 'canal de ticket - use `/close` dentro dele' });
      continue;
    }

    const permissions = me?.permissionsIn(channel);
    if (!permissions?.has(PermissionFlagsBits.ManageRoles)) {
      skipped.push({ id: channelId, reason: 'o bot não tem permissão para editar este canal' });
      continue;
    }

    const embed = modEmbed({
      color: COLORS.neutral,
      title: 'Canal fechado',
      description:
        `Fechado por <@${interaction.user.id}>.\n` +
        `**Motivo:** ${session.reason}\n\n` +
        'Ninguém mais pode enviar mensagens aqui.',
    });

    // Envia o aviso antes de bloquear, para o bot não perder a permissão de escrever.
    await channel.send({ embeds: [embed] }).catch(() => {});

    try {
      await channel.permissionOverwrites.edit(guild.roles.everyone, {
        SendMessages: false,
        SendMessagesInThreads: false,
      });
      closed.push(channelId);
    } catch {
      skipped.push({ id: channelId, reason: 'falha ao editar as permissões' });
    }
  }

  const closedList = closed.length ? channelList(closed) : '_Nenhum._';
  const skippedList = skipped.length
    ? skipped.map((item) => ` <#${item.id}> - ${item.reason}`).join('\n')
    : '';

  let description =
    `**Canais fechados (${closed.length}):**\n${closedList}\n\n` +
    (skipped.length ? `**Não fechados (${skipped.length}):**\n${skippedList}\n\n` : '') +
    `**Motivo:** ${session.reason}\nUse \`/unlock\` em cada canal para reabrir.`;

  if (description.length > 3900) description = `${description.slice(0, 3890)}.`;

  const summary = modEmbed({
    color: closed.length ? COLORS.success : COLORS.danger,
    title: closed.length ? '🔒 Canais fechados' : '❌ Nenhum canal fechado',
    description,
  });

  await logAction(interaction, summary).catch(() => {});

  return interaction.editReply({ embeds: [summary], components: [] });
}
