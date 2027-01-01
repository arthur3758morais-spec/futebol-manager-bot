import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import { COLORS } from '../config.js';
import { competitionChoices } from '../choices.js';
import { competitions, getAssistantIds, getCompetition, getTeamInComp } from '../teams.js';

export const data = new SlashCommandBuilder()
  .setName('teams')
  .setDescription('Lista as competições e os times/manager de cada uma')
  .addStringOption((option) =>
    option
      .setName('competicao')
      .setDescription('Ver os times de uma competição')
      .setRequired(false)
      .setAutocomplete(true),
  );

export async function autocomplete(interaction) {
  await interaction.respond(competitionChoices(interaction.options.getFocused()));
}

export async function execute(interaction) {
  await interaction.deferReply();

  const compInput = interaction.options.getString('competicao');
  const comp = compInput ? getCompetition(compInput) : undefined;

  if (compInput && !comp) {
    return interaction.editReply({ content: '❌ Competição inválida.' });
  }

  if (!comp) {
    const lines = competitions().map((item) => {
      const claimed = item.teams.filter((team) => getTeamInComp(item.key, team.name)?.managerId).length;
      return `${item.emoji} **${item.name}** — ${claimed}/${item.teams.length} times com manager`;
    });

    const embed = new EmbedBuilder()
      .setColor(COLORS.neutral)
      .setTitle('🏆 Competições')
      .setDescription(lines.join('\n') || '_Nenhuma competição configurada._')
      .setFooter({ text: 'Use /teams competicao:<nome> para ver os times' });

    return interaction.editReply({ embeds: [embed] });
  }

  const lines = comp.teams.map((catalogTeam) => {
    const team = getTeamInComp(comp.key, catalogTeam.name);

    if (!team?.managerId) return `⬜ **${catalogTeam.name}** — livre`;
    const assistantCount = getAssistantIds(team).length;
    return (
      `🟩 **${team.name}** — <@${team.managerId}> · ${team.players.length} jogador(es)` +
      (assistantCount ? ` · ${assistantCount} assistente(s)` : '')
    );
  });

  const embed = new EmbedBuilder()
    .setColor(comp.kind === 'selecao' ? COLORS.gold : COLORS.neutral)
    .setTitle(`${comp.emoji} ${comp.name}`)
    .setDescription(lines.join('\n'))
    .setFooter({ text: 'Times são entregues por um admin com /give-team' });

  return interaction.editReply({ embeds: [embed] });
}
