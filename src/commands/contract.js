import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  MessageFlags,
  SlashCommandBuilder,
} from 'discord.js';
import { COLORS, config } from '../config.js';
import { resolveManagerTeam } from '../resolve.js';
import {
  createInvite,
  deleteInvite,
  deleteInviteMessage,
  findInvites,
  getCompetition,
  getPlayerTeam,
  getStaffTeams,
  setInviteMessage,
} from '../teams.js';
import { getFreeAgent } from '../free-agents.js';

export const data = new SlashCommandBuilder()
  .setName('contract')
  .setDescription('Convida um jogador para o time que você gerencia ou assiste')
  .addUserOption((option) =>
    option.setName('usuario').setDescription('Quem você quer contratar').setRequired(true),
  )
  .addStringOption((option) =>
    option
      .setName('competicao')
      .setDescription('Obrigatório se você gerencia ou assiste mais de um time')
      .setRequired(false)
      .setAutocomplete(true),
  );

export async function autocomplete(interaction) {
  const focused = interaction.options.getFocused(true);
  if (focused.name !== 'competicao') return interaction.respond([]);

  const query = focused.value.toLowerCase();
  const options = getStaffTeams(interaction.user.id)
    .map((team) => getCompetition(team.compKey))
    .filter(Boolean)
    .filter((comp) => comp.name.toLowerCase().includes(query))
    .slice(0, 25)
    .map((comp) => ({ name: `${comp.emoji} ${comp.name}`, value: comp.key }));

  return interaction.respond(options);
}

function describeTeams(teams) {
  return teams
    .map((team) => {
      const comp = getCompetition(team.compKey);
      return `**${team.name}** (${comp?.name ?? team.compKey})`;
    })
    .join(', ');
}

/** Acha o canal #contracts (ID no .env, nome ou cria se não existir). */
async function resolveContractChannel(interaction) {
  const guild = interaction.guild;
  if (!guild) return null;

  if (config.contractChannelId) {
    const byId = guild.channels.cache.get(config.contractChannelId);
    if (byId?.isSendable?.()) return byId;
  }

  const name =
    (config.contractChannelName || 'contracts')
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'contracts';

  const existing = guild.channels.cache.find(
    (channel) => channel.name?.toLowerCase() === name && channel.isSendable?.(),
  );
  if (existing) return existing;

  return guild.channels
    .create({
      name,
      topic: '📝 Propostas de contratação enviadas pelos managers.',
      reason: `Canal de contratos criado por ${interaction.user.tag}`,
    })
    .catch(() => null);
}

function contractEmbed({ interaction, target, team, comp, invite, position }) {
  const minutes = Math.round(config.inviteTtlMs / 60_000);

  const embed = new EmbedBuilder()
    .setColor(COLORS.gold)
    .setAuthor({ name: `${interaction.guild?.name ?? 'Servidor'} · Contratos` })
    .setTitle('📝 Proposta de contratação')
    .setDescription(
      `Olá, ${target}! 👋\n\n` +
        `A equipe do **${team.name}** quer você para disputar a ` +
        `**${comp.name}**.\n\n**Aceita o contrato?**`,
    )
    .setThumbnail(target.displayAvatarURL({ size: 128 }))
    .addFields(
      { name: '🏆 Competição', value: `${comp.emoji} ${comp.name}`, inline: true },
      { name: '🛡️ Time', value: `**${team.name}**`, inline: true },
      { name: '👔 Manager', value: `<@${team.managerId}>`, inline: true },
    )
    .setFooter({ text: `Convite ${invite.id} · válido por ${minutes} minuto(s)` })
    .setTimestamp();

  if (interaction.user.id !== team.managerId) {
    embed.addFields({
      name: '📨 Enviado por',
      value: `<@${interaction.user.id}> (assistente)`,
      inline: true,
    });
  }

  if (position) {
    embed.addFields({ name: '🎯 Posição', value: position, inline: true });
  }

  return embed;
}

export async function execute(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const resolved = resolveManagerTeam(
    interaction.user.id,
    interaction.options.getString('competicao'),
  );

  if (resolved.error === 'none') {
    return interaction.editReply({
      content:
        '❌ Você não é manager nem assistente de nenhum time. ' +
        'Um admin precisa te entregar um time com `/give-team` ou `/give-assistant`.',
    });
  }

  if (resolved.error === 'comp') {
    return interaction.editReply({ content: '❌ Competição inválida. Use o autocomplete.' });
  }

  if (resolved.error === 'not-in-comp') {
    return interaction.editReply({
      content: `❌ Você não gerencia nem assiste nenhum time na **${resolved.comp.name}**.`,
    });
  }

  if (resolved.error === 'ambiguous') {
    return interaction.editReply({
      content:
        `Você gerencia ou assiste mais de um time: ${describeTeams(resolved.teams)}.\n` +
        'Escolha a competição: `/contract usuario:@pessoa competicao:<...>`.',
    });
  }

  const team = resolved.team;
  const comp = getCompetition(team.compKey);
  const target = interaction.options.getUser('usuario', true);

  if (target.id === interaction.user.id) {
    return interaction.editReply({ content: '❌ Você não pode contratar a si mesmo.' });
  }

  if (target.bot) {
    return interaction.editReply({ content: '❌ Bots não jogam futebol (ainda).' });
  }

  const currentTeam = getPlayerTeam(target.id, team.compKey);
  if (currentTeam) {
    return interaction.editReply({
      content:
        currentTeam.key === team.key
          ? `ℹ️ ${target} já joga no seu time.`
          : `❌ ${target} já joga no **${currentTeam.name}** na ${comp.name}.`,
    });
  }

  if (getStaffTeams(target.id).some((staffTeam) => staffTeam.compKey === team.compKey)) {
    return interaction.editReply({
      content: `❌ ${target} gerencia ou é assistente de um time na ${comp.name} e não pode ser contratado.`,
    });
  }

  // Se já existia um convite desse time para essa pessoa, apaga a mensagem antiga.
  for (const old of findInvites({ teamKey: team.key, targetId: target.id })) {
    await deleteInviteMessage(interaction.client, old);
    deleteInvite(old.id);
  }

  const channel = await resolveContractChannel(interaction);

  const invite = createInvite({
    teamKey: team.key,
    compKey: team.compKey,
    managerId: interaction.user.id,
    targetId: target.id,
    guildId: interaction.guildId,
    channelId: channel?.id ?? null,
  });

  const embed = contractEmbed({
    interaction,
    target,
    team,
    comp,
    invite,
    position: getFreeAgent(target.id)?.position,
  });

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`contract:accept:${invite.id}`)
      .setLabel('Assinar contrato')
      .setEmoji('✅')
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`contract:decline:${invite.id}`)
      .setLabel('Recusar')
      .setEmoji('❌')
      .setStyle(ButtonStyle.Danger),
  );

  const minutes = Math.round(config.inviteTtlMs / 60_000);
  let delivered = 'channel';

  if (channel) {
    try {
      const message = await channel.send({
        content: `📨 <@${target.id}> você recebeu uma proposta de contratação!`,
        embeds: [embed],
        components: [row],
      });

      setInviteMessage(invite.id, { channelId: message.channelId, messageId: message.id });
    } catch {
      delivered = null;
    }
  } else {
    delivered = null;
  }

  if (!delivered) {
    try {
      await target.send({ embeds: [embed], components: [row] });
      delivered = 'dm';
    } catch {
      delivered = null;
    }
  }

  if (!delivered) {
    const here = interaction.channel;
    if (!here?.isSendable?.()) {
      return interaction.editReply({
        content:
          `⚠️ Não consegui entregar a proposta: o canal \`#${config.contractChannelName}\` ` +
          `não está disponível e a DM de ${target} está fechada.`,
      });
    }

    try {
      const message = await here.send({
        content: `📨 <@${target.id}> você recebeu uma proposta de contratação!`,
        embeds: [embed],
        components: [row],
      });

      setInviteMessage(invite.id, { channelId: message.channelId, messageId: message.id });
      delivered = 'here';
    } catch {
      return interaction.editReply({
        content: `⚠️ Não consegui entregar a proposta para ${target}. Confira minhas permissões.`,
      });
    }
  }

  const where =
    delivered === 'channel'
      ? `em <#${channel.id}>`
      : delivered === 'dm'
        ? 'por DM'
        : 'neste canal';

  return interaction.editReply({
    content:
      `📨 Proposta de **${team.name}** (${comp.name}) enviada ${where} para ${target}.\n` +
      `Expira em ${minutes} min.`,
  });
}
