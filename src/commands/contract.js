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
import { createInvite, getCompetition, getManagerTeams, getPlayerTeam } from '../teams.js';
import { getFreeAgent, getPosition } from '../free-agents.js';

export const data = new SlashCommandBuilder()
  .setName('contract')
  .setDescription('Convida um jogador para o time que você gerencia')
  .addUserOption((option) =>
    option.setName('usuario').setDescription('Quem você quer contratar').setRequired(true),
  )
  .addStringOption((option) =>
    option
      .setName('competicao')
      .setDescription('Obrigatório se você gerencia mais de um time')
      .setRequired(false)
      .setAutocomplete(true),
  );

export async function autocomplete(interaction) {
  const focused = interaction.options.getFocused(true);
  if (focused.name !== 'competicao') return interaction.respond([]);

  const query = focused.value.toLowerCase();
  const options = getManagerTeams(interaction.user.id)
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

export async function execute(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const resolved = resolveManagerTeam(
    interaction.user.id,
    interaction.options.getString('competicao'),
  );

  if (resolved.error === 'none') {
    return interaction.editReply({
      content: '❌ Você não é manager de nenhum time. Um admin precisa te entregar um time com `/give-team`.',
    });
  }

  if (resolved.error === 'comp') {
    return interaction.editReply({ content: '❌ Competição inválida. Use o autocomplete.' });
  }

  if (resolved.error === 'not-in-comp') {
    return interaction.editReply({
      content: `❌ Você não gerencia nenhum time na **${resolved.comp.name}**.`,
    });
  }

  if (resolved.error === 'ambiguous') {
    return interaction.editReply({
      content:
        `Você gerencia mais de um time: ${describeTeams(resolved.teams)}.\n` +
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

  if (getManagerTeams(target.id).some((managed) => managed.compKey === team.compKey)) {
    return interaction.editReply({
      content: `❌ ${target} gerencia um time na ${comp.name} e não pode ser contratado.`,
    });
  }

  const invite = createInvite({
    teamKey: team.key,
    compKey: team.compKey,
    managerId: interaction.user.id,
    targetId: target.id,
    guildId: interaction.guildId,
    channelId: interaction.channelId,
  });

  const embed = new EmbedBuilder()
    .setColor(COLORS.gold)
    .setTitle(`${comp.emoji} Proposta de contratação`)
    .setDescription(
      `**${interaction.user.username}** te convidou para jogar no **${team.name}** ` +
        `na **${comp.name}**.\n\nAceita?`,
    )
    .addFields({ name: 'Manager', value: `<@${interaction.user.id}>`, inline: true })
    .setFooter({ text: `Convite válido por ${Math.round(config.inviteTtlMs / 60_000)} minutos` })
    .setTimestamp();

  const freeAgentPosition = getPosition(getFreeAgent(target.id)?.position);
  if (freeAgentPosition) {
    embed.addFields({
      name: 'Posição',
      value: `${freeAgentPosition.emoji} ${freeAgentPosition.name} (${freeAgentPosition.key})`,
      inline: true,
    });
  }

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`contract:accept:${invite.id}`)
      .setLabel('Aceitar')
      .setEmoji('✅')
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`contract:decline:${invite.id}`)
      .setLabel('Recusar')
      .setEmoji('❌')
      .setStyle(ButtonStyle.Danger),
  );

  let delivered = false;
  try {
    await target.send({ embeds: [embed], components: [row] });
    delivered = true;
  } catch {
    delivered = false;
  }

  if (!delivered) {
    const channel = interaction.channel;
    if (!channel?.isSendable?.()) {
      return interaction.editReply({
        content:
          `⚠️ Não consegui entregar o convite: a DM de ${target} está fechada e aqui eu não posso enviar mensagem.`,
      });
    }

    try {
      await channel.send({ content: `${target}`, embeds: [embed], components: [row] });
      delivered = true;
    } catch {
      return interaction.editReply({
        content: `⚠️ Não consegui entregar o convite para ${target}. Confira minhas permissões no canal.`,
      });
    }
  }

  return interaction.editReply({
    content:
      `📨 Convite enviado para ${target} — **${team.name}** (${comp.name}). ` +
      `Expira em ${Math.round(config.inviteTtlMs / 60_000)} min.`,
  });
}
