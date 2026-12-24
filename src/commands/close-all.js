import { randomBytes } from 'node:crypto';
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from 'discord.js';
import { COLORS } from '../config.js';
import { logAction, missingPermission, modEmbed } from '../moderation.js';
import { getTicket } from '../tickets.js';

const SESSION_TTL_MS = 10 * 60_000;
const MAX_CHANNELS = 50;
const sessions = new Map();

function pruneSessions() {
  const now = Date.now();
  for (const [token, session] of sessions) {
    if (session.expiresAt <= now) sessions.delete(token);
  }
}

function isTextChannel(channel) {
  return (
    channel &&
    (channel.type === ChannelType.GuildText || channel.type === ChannelType.GuildAnnouncement) &&
    !channel.isDMBased?.()
  );
}

function channelList(channelIds) {
  const lines = channelIds.map((id) => `• <#${id}>`).join('\n');
  return lines;
}

function buildPanel(session, token) {
  const channels = session.channelIds;
  const list = channels.length ? channelList(channels) : '_Nenhum canal selecionado ainda._';
  let description =
    'Escolha os canais de texto que deseja **fechar** (ninguém mais poderá enviar mensagens neles), **um por vez**, no menu abaixo.\n' +
    'Cada escolha adiciona o canal à lista; escolher o mesmo canal de novo remove.\n\n' +
    (session.categoryName ? `**Categoria:** ${session.categoryName}\n` : '') +
    `**Canais selecionados (${channels.length}):**\n${list}\n\n` +
    `**Motivo:** ${session.reason}`;

  if (description.length > 3900) description = `${description.slice(0, 3890)}…`;

  const embed = modEmbed({
    color: COLORS.neutral,
    title: '🔒 Fechar vários canais',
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

  components.push(
    new ActionRowBuilder().addComponents(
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
    ),
  );

  return { embeds: [embed], components };
}

export const data = new SlashCommandBuilder()
  .setName('close-all')
  .setDescription('Fecha vários canais de texto de uma vez (ninguém mais consegue falar neles)')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
  .addChannelOption((option) =>
    option
      .setName('categoria')
      .setDescription('Fechar todos os canais de texto de uma categoria')
      .addChannelTypes(ChannelType.GuildCategory)
      .setRequired(false),
  )
  .addStringOption((option) =>
    option.setName('motivo').setDescription('Motivo do fechamento').setRequired(false),
  );

export async function execute(interaction) {
  const denied = missingPermission(
    interaction,
    PermissionFlagsBits.ManageChannels,
    'Gerenciar canais',
  );
  if (denied) {
    return interaction.reply({ content: `⛔ ${denied}`, flags: MessageFlags.Ephemeral });
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const guild = interaction.guild;
  if (!guild) {
    return interaction.editReply({ content: '❌ Este comando só funciona em canais do servidor.' });
  }

  pruneSessions();

  const reason = (interaction.options.getString('motivo') ?? 'Sem motivo informado').slice(0, 300);
  const category = interaction.options.getChannel('categoria');
  let channelIds = [];

  if (category) {
    channelIds = guild.channels.cache
      .filter((channel) => channel.parentId === category.id && isTextChannel(channel))
      .map((channel) => channel.id);

    if (!channelIds.length) {
      return interaction.editReply({
        content: `❌ A categoria **${category.name}** não tem canais de texto para fechar.`,
      });
    }

    if (channelIds.length > MAX_CHANNELS) {
      return interaction.editReply({
        content: `❌ A categoria **${category.name}** tem ${channelIds.length} canais de texto; o limite é ${MAX_CHANNELS} por vez.`,
      });
    }
  }

  const token = randomBytes(6).toString('hex');
  const session = {
    userId: interaction.user.id,
    guildId: guild.id,
    channelIds,
    reason,
    categoryName: category?.name ?? null,
    expiresAt: Date.now() + SESSION_TTL_MS,
  };
  sessions.set(token, session);

  return interaction.editReply(buildPanel(session, token));
}

export async function handleCloseAllComponent(interaction) {
  const [, action, token] = interaction.customId.split(':');
  pruneSessions();

  const session = sessions.get(token);
  if (!session) {
    return interaction.reply({
      content: '⌛ Esta seleção expirou. Rode `/close-all` de novo.',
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
    return interaction.update(buildPanel(session, token));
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
    return interaction.update(buildPanel(session, token));
  }

  if (action !== 'confirm') return;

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
      skipped.push({ id: channelId, reason: 'canal de ticket — use `/close` dentro dele' });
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
    ? skipped.map((item) => `• <#${item.id}> — ${item.reason}`).join('\n')
    : '';

  let description =
    `**Canais fechados (${closed.length}):**\n${closedList}\n\n` +
    (skipped.length ? `**Não fechados (${skipped.length}):**\n${skippedList}\n\n` : '') +
    `**Motivo:** ${session.reason}\nUse \`/unlock\` em cada canal para reabrir.`;

  if (description.length > 3900) description = `${description.slice(0, 3890)}…`;

  const summary = modEmbed({
    color: closed.length ? COLORS.success : COLORS.danger,
    title: closed.length ? '🔒 Canais fechados' : '❌ Nenhum canal fechado',
    description,
  });

  await logAction(interaction, summary).catch(() => {});

  return interaction.editReply({ embeds: [summary], components: [] });
}
