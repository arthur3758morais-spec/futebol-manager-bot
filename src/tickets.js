import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  EmbedBuilder,
  MessageFlags,
  ModalBuilder,
  PermissionFlagsBits,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextInputBuilder,
  TextInputStyle,
} from 'discord.js';
import { COLORS, config } from './config.js';
import { getDb, save } from './db.js';
import { buildTranscript } from './transcript.js';

const MAX_TRANSCRIPT_MESSAGES = 1000;

export const TICKET_CATEGORIES = [
  {
    key: 'concept',
    label: 'Concept',
    emoji: '🧩',
    description: 'Squadsheet, ownership e configurações de time',
    instructions:
      'Informe o **time** e descreva o que precisa (squadsheet, ownership, configuração). ' +
      'Anexe prints da tela inteira se for algo visual.',
  },
  {
    key: 'suporte',
    label: 'Suporte',
    emoji: '🎫',
    description: 'Dúvidas gerais e denúncias',
    instructions:
      'Explique sua dúvida ou denúncia com detalhes. ' +
      '**Denúncias:** envie print da tela inteira e o nick de quem está sendo denunciado.',
  },
  {
    key: 'adiamento',
    label: 'Adiamento',
    emoji: '📅',
    description: 'Solicitação de postpone de partidas',
    instructions:
      'Informe **as duas equipes**, a partida e o horário. ' +
      'Marque o manager adversário para confirmar o adiamento.',
  },
  {
    key: 'resgate',
    label: 'Resgate',
    emoji: '🎁',
    description: 'Códigos Pin, VIP ou Boost',
    instructions:
      'Informe o **código** (Pin, VIP ou Boost) e anexe o comprovante. ' +
      'Cada código só pode ser resgatado uma vez.',
  },
];

export function categoryOf(key) {
  return TICKET_CATEGORIES.find((cat) => cat.key === key) ?? TICKET_CATEGORIES[1];
}

function number(record) {
  return String(record.number).padStart(4, '0');
}

export function allTickets() {
  return getDb().tickets ?? [];
}

export function getTicket(channelId) {
  return allTickets().find((ticket) => ticket.channelId === channelId);
}

function openTicketOf(userId) {
  return allTickets().find((ticket) => ticket.userId === userId);
}

export function isTicketStaff(interaction) {
  if (interaction.memberPermissions?.has(PermissionFlagsBits.ManageChannels)) return true;
  if (interaction.member?.permissions?.has?.(PermissionFlagsBits.ManageChannels)) return true;
  if (config.ticketStaffRoleId && interaction.member?.roles?.cache?.has(config.ticketStaffRoleId)) {
    return true;
  }
  return false;
}

function staffRoleIds(guild) {
  if (config.ticketStaffRoleId) return [config.ticketStaffRoleId];

  return [...guild.roles.cache.values()]
    .filter(
      (role) =>
        role.id !== guild.roles.everyone.id &&
        !role.managed &&
        role.permissions.has(PermissionFlagsBits.ManageChannels),
    )
    .slice(0, 12)
    .map((role) => role.id);
}

async function getCategory(guild) {
  if (config.ticketCategoryId) {
    const found =
      guild.channels.cache.get(config.ticketCategoryId) ??
      (await guild.channels.fetch(config.ticketCategoryId).catch(() => null));
    if (found?.type === ChannelType.GuildCategory) return found;
  }

  const existing = guild.channels.cache.find(
    (channel) => channel.type === ChannelType.GuildCategory && /ticket/i.test(channel.name),
  );
  if (existing) return existing;

  return guild.channels.create({
    name: '🎫 Tickets',
    type: ChannelType.GuildCategory,
    reason: 'Categoria criada pelo sistema de tickets',
  });
}

export function ticketEmbed(record, claimedByTag = null) {
  const category = categoryOf(record.category);

  return new EmbedBuilder()
    .setColor(claimedByTag ? COLORS.success : COLORS.neutral)
    .setTitle(`🎫 Ticket #${number(record)} — ${category.label}`)
    .setDescription(
      `Olá <@${record.userId}>! Você abriu um ticket de **${category.label}**.\n\n` +
        `${category.emoji} **${category.description}**\n` +
        `${category.instructions}\n\n` +
        'A equipe responde assim que possível. Evite marcar todo mundo.',
    )
    .addFields(
      { name: 'Categoria', value: `${category.emoji} ${category.label}`, inline: true },
      { name: 'Aberto por', value: `<@${record.userId}>`, inline: true },
      { name: 'Status', value: claimedByTag ? `Atendido por ${claimedByTag}` : 'Aguardando atendimento', inline: true },
      { name: 'Criado em', value: `<t:${Math.floor(record.createdAt / 1000)}:R>`, inline: true },
    )
    .setFooter({ text: 'Assumir = você fica responsável · Fechar = encerra e gera o histórico' });
}

export function ticketButtons(channelId) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`ticket:claim:${channelId}`)
      .setLabel('Assumir')
      .setEmoji('🧑‍⚖️')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`ticket:close:${channelId}`)
      .setLabel('Fechar')
      .setEmoji('🔒')
      .setStyle(ButtonStyle.Danger),
  );
}

export async function openTicket(interaction, categoryKey = 'suporte') {
  if (!interaction.deferred && !interaction.replied) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  }

  const { guild, user } = interaction;
  if (!guild) {
    return interaction.editReply({ content: '❌ Tickets só funcionam em servidores.' });
  }

  const category = categoryOf(categoryKey);

  const existing = openTicketOf(user.id);
  if (existing) {
    const channel = guild.channels.cache.get(existing.channelId);
    if (channel) {
      return interaction.editReply({
        content: `🎫 Você já tem um ticket aberto: <#${channel.id}>`,
      });
    }

    // canal foi apagado por fora: limpa o registro
    const db = getDb();
    db.tickets = allTickets().filter((ticket) => ticket.channelId !== existing.channelId);
    save();
  }

  try {
    const parentCategory = await getCategory(guild);
    const staffRoles = staffRoleIds(guild);

    const permissionOverwrites = [
      {
        id: guild.roles.everyone.id,
        deny: [PermissionFlagsBits.ViewChannel],
      },
      {
        id: user.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.AttachFiles,
          PermissionFlagsBits.EmbedLinks,
        ],
      },
      {
        id: interaction.client.user.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ManageChannels,
          PermissionFlagsBits.ManageMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.AttachFiles,
          PermissionFlagsBits.EmbedLinks,
        ],
      },
      ...staffRoles.map((id) => ({
        id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.ManageMessages,
          PermissionFlagsBits.AttachFiles,
          PermissionFlagsBits.EmbedLinks,
        ],
      })),
    ];

    const db = getDb();
    db.tickets = db.tickets ?? [];
    db.ticketCounter = (db.ticketCounter ?? 0) + 1;

    const record = {
      channelId: '',
      number: db.ticketCounter,
      category: category.key,
      userId: user.id,
      userTag: user.tag,
      guildId: guild.id,
      createdAt: Date.now(),
      claimedBy: null,
      claimedByTag: null,
      welcomeMessageId: null,
    };

    const channel = await guild.channels.create({
      name: `${category.key}-${number(record)}`,
      type: ChannelType.GuildText,
      parent: parentCategory.id,
      topic: `Ticket #${number(record)} · ${category.label} · ${user.tag} (${user.id})`,
      permissionOverwrites,
      reason: `Ticket de ${category.label} aberto por ${user.tag}`,
    });

    record.channelId = channel.id;
    db.tickets.push(record);
    save();

    const ping = config.ticketStaffRoleId ? `<@&${config.ticketStaffRoleId}> ` : '';
    const message = await channel.send({
      content: `${ping}<@${user.id}>`.trim(),
      embeds: [ticketEmbed(record)],
      components: [ticketButtons(channel.id)],
    });

    record.welcomeMessageId = message.id;
    save();

    return interaction.editReply({
      content:
        `🎫 Ticket de **${category.label}** criado: <#${channel.id}>\n` +
        'Vá até lá e siga as instruções da mensagem inicial.',
    });
  } catch (err) {
    return interaction.editReply({
      content:
        '❌ Não consegui criar o ticket. Confira se eu tenho **Gerenciar canais** ' +
        `e se a categoria configurada existe.\n\`${err.message}\``,
    });
  }
}

export async function claimTicket(interaction, channelId) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  if (!isTicketStaff(interaction)) {
    return interaction.editReply({ content: '⛔ Só a equipe pode assumir tickets.' });
  }

  const record = getTicket(channelId);
  if (!record) {
    return interaction.editReply({ content: 'ℹ️ Este canal não é um ticket ativo.' });
  }

  if (record.claimedBy && record.claimedBy !== interaction.user.id) {
    return interaction.editReply({
      content: `ℹ️ Este ticket já foi assumido por <@${record.claimedBy}>.`,
    });
  }

  record.claimedBy = interaction.user.id;
  record.claimedByTag = interaction.user.tag;
  save();

  const channel = interaction.guild.channels.cache.get(channelId);
  if (channel && record.welcomeMessageId) {
    const message = await channel.messages.fetch(record.welcomeMessageId).catch(() => null);
    if (message) {
      await message
        .edit({ embeds: [ticketEmbed(record, record.claimedByTag)], components: [ticketButtons(channelId)] })
        .catch(() => {});
    }
  }

  if (channel) {
    await channel.send(`🧑‍⚖️ <@${interaction.user.id}> assumiu este ticket.`).catch(() => {});
  }

  return interaction.editReply({ content: '✅ Você assumiu o ticket.' });
}

async function fetchMessages(channel) {
  const all = [];
  let before;

  while (all.length < MAX_TRANSCRIPT_MESSAGES) {
    const batch = await channel.messages.fetch({ limit: 100, before }).catch(() => null);
    if (!batch || batch.size === 0) break;

    all.push(...batch.values());
    before = batch.last().id;
    if (batch.size < 100) break;
  }

  return all.sort((a, b) => a.createdTimestamp - b.createdTimestamp);
}

export async function closeTicket(interaction, { channelId, reason } = {}) {
  if (!interaction.deferred && !interaction.replied) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  }

  const guild = interaction.guild;
  const targetId = channelId ?? interaction.channelId;
  const channel =
    guild?.channels?.cache?.get(targetId) ??
    (await guild?.channels?.fetch(targetId).catch(() => null));

  const record = getTicket(targetId);
  if (!record || !channel) {
    return interaction.editReply({ content: '❌ Este canal não é um ticket ativo.' });
  }

  const isOwner = record.userId === interaction.user.id;
  if (!isOwner && !isTicketStaff(interaction)) {
    return interaction.editReply({ content: '⛔ Só quem abriu ou a equipe pode fechar o ticket.' });
  }

  const messages = await fetchMessages(channel);
  const minutes = Math.max(1, Math.round((Date.now() - record.createdAt) / 60_000));
  const category = categoryOf(record.category);

  record.closedBy = interaction.user.id;
  record.closedByTag = interaction.user.tag;
  record.reason = reason?.trim() || 'não informado';
  record.closedAt = Date.now();

  const html = buildTranscript({
    guildName: guild.name,
    channelName: channel.name,
    number: record.number,
    categoryLabel: category.label,
    record,
    messages,
  });

  const attachment = new AttachmentBuilder(Buffer.from(html, 'utf8'), {
    name: `ticket-${number(record)}.html`,
  });

  const logEmbed = new EmbedBuilder()
    .setColor(COLORS.neutral)
    .setTitle(`🎫 Ticket #${number(record)} — ${category.label} fechado`)
    .addFields(
      { name: 'Categoria', value: `${category.emoji} ${category.label}`, inline: true },
      { name: 'Aberto por', value: `<@${record.userId}>`, inline: true },
      { name: 'Fechado por', value: `<@${interaction.user.id}>`, inline: true },
      { name: 'Duração', value: `${minutes} min`, inline: true },
      { name: 'Mensagens', value: String(messages.length), inline: true },
      { name: 'Motivo', value: record.reason },
    )
    .setTimestamp();

  const db = getDb();
  db.tickets = allTickets().filter((ticket) => ticket.channelId !== targetId);
  save();

  const logChannel = config.ticketLogChannelId
    ? guild.channels.cache.get(config.ticketLogChannelId)
    : null;

  let sent = false;
  if (logChannel?.isSendable?.()) {
    sent = await logChannel
      .send({ embeds: [logEmbed], files: [attachment] })
      .then(() => true)
      .catch(() => false);
  }

  if (!sent) {
    const owner = await interaction.client.users.fetch(record.userId).catch(() => null);
    if (owner) {
      await owner
        .send({
          content: `🎫 Seu ticket #${number(record)} no **${guild.name}** foi fechado. Histórico em anexo.`,
          files: [attachment],
        })
        .catch(() => {});
    }
  }

  await channel
    .send({
      embeds: [
        new EmbedBuilder()
          .setColor(COLORS.danger)
          .setDescription(
            `🔒 Ticket fechado por <@${interaction.user.id}>.\n**Motivo:** ${record.reason}\n\nEste canal será apagado em 5 segundos.`,
          ),
      ],
    })
    .catch(() => {});

  setTimeout(() => channel.delete(`Ticket #${number(record)} fechado`).catch(() => {}), 5000);

  return interaction.editReply({
    content:
      `🔒 Ticket #${number(record)} fechado.\n` +
      (sent
        ? `Histórico enviado para <#${config.ticketLogChannelId}>.`
        : 'Histórico enviado por DM para quem abriu (se a DM estiver aberta).'),
  });
}

export async function addMemberToTicket(interaction, user) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const record = getTicket(interaction.channelId);
  if (!record) {
    return interaction.editReply({ content: '❌ Use isso dentro de um ticket.' });
  }

  if (record.userId !== interaction.user.id && !isTicketStaff(interaction)) {
    return interaction.editReply({ content: '⛔ Só quem abriu ou a equipe pode adicionar pessoas.' });
  }

  await interaction.channel.permissionOverwrites
    .edit(user.id, {
      ViewChannel: true,
      SendMessages: true,
      ReadMessageHistory: true,
      AttachFiles: true,
      EmbedLinks: true,
    })
    .catch(() => {});

  await interaction.channel.send(`➕ <@${user.id}> foi adicionado ao ticket.`).catch(() => {});

  return interaction.editReply({ content: `✅ ${user} pode ver e falar neste ticket.` });
}

export async function sendTicketPanel(channel) {
  const embed = new EmbedBuilder()
    .setColor(COLORS.neutral)
    .setTitle('📩 Suporte PSAL')
    .setDescription('Selecione uma categoria abaixo para abrir um ticket de suporte.')
    .addFields(
      {
        name: '📋 Categorias Disponíveis',
        value: TICKET_CATEGORIES.map(
          (cat) => `• **${cat.label}** — ${cat.description}`,
        ).join('\n'),
      },
      {
        name: '⚠️ Regras Importantes',
        value:
          '• **Adiamentos:** Informe ambas equipes e o manager adversário\n' +
          '• **Alts:** Apenas para banidos há mais de 7 dias\n' +
          '• **Apelação:** Informe nick, motivo, fiança e data\n' +
          '• **Verificação:** Use os tutoriais do BloxLink\n' +
          '• **Ownership:** Verifique jogadores banidos antes\n' +
          '• **Denúncias:** Envie print da tela inteira',
      },
    )
    .setFooter({ text: '❌ Não envie DM para membros da staff' });

  const row = new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId('ticket:select')
      .setPlaceholder('Selecione a categoria do ticket')
      .addOptions(
        TICKET_CATEGORIES.map((cat) =>
          new StringSelectMenuOptionBuilder()
            .setLabel(cat.label)
            .setDescription(cat.description)
            .setEmoji(cat.emoji)
            .setValue(cat.key),
        ),
      ),
  );

  return channel.send({ embeds: [embed], components: [row] });
}

export function ticketCloseModal(channelId) {
  return new ModalBuilder()
    .setCustomId(`ticket-fechar:${channelId}`)
    .setTitle('Fechar ticket')
    .addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('motivo')
          .setLabel('Motivo (opcional)')
          .setStyle(TextInputStyle.Short)
          .setRequired(false)
          .setMaxLength(200)
          .setPlaceholder('Resolvido, duplicado, sem resposta...'),
      ),
    );
}

export async function handleTicketButton(interaction) {
  const [, action, channelId, extra] = interaction.customId.split(':');

  if (action === 'open') {
    return openTicket(interaction, extra ?? 'suporte');
  }

  if (action === 'claim') {
    return claimTicket(interaction, channelId);
  }

  if (action === 'close') {
    const record = getTicket(channelId);
    if (!record) {
      return interaction.reply({
        content: 'ℹ️ Este ticket já foi fechado.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const isOwner = record.userId === interaction.user.id;
    if (!isOwner && !isTicketStaff(interaction)) {
      return interaction.reply({
        content: '⛔ Só quem abriu ou a equipe pode fechar o ticket.',
        flags: MessageFlags.Ephemeral,
      });
    }

    return interaction.showModal(ticketCloseModal(channelId));
  }
}

export async function handleTicketSelect(interaction) {
  const key = interaction.values?.[0] ?? 'suporte';
  return openTicket(interaction, key);
}

export async function handleTicketCloseModal(interaction) {
  const channelId = interaction.customId.slice('ticket-fechar:'.length);
  const reason = interaction.fields.getTextInputValue('motivo') ?? '';
  return closeTicket(interaction, { channelId, reason });
}
