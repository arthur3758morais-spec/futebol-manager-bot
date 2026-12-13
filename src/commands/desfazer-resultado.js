import { MessageFlags, SlashCommandBuilder } from 'discord.js';
import { competitionChoices } from '../choices.js';
import { canManageTeams } from '../permissions.js';
import { refreshPanels } from '../panels.js';
import { refreshDashboards } from '../dashboard.js';
import { removeLastResult } from '../standings.js';
import { getCompetition, getTeam } from '../teams.js';

export const data = new SlashCommandBuilder()
  .setName('desfazer-resultado')
  .setDescription('Admin: apaga o último resultado lançado de um campeonato')
  .addStringOption((option) =>
    option
      .setName('competicao')
      .setDescription('Campeonato')
      .setRequired(true)
      .setAutocomplete(true),
  );

export async function autocomplete(interaction) {
  await interaction.respond(competitionChoices(interaction.options.getFocused()));
}

export async function execute(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  if (!canManageTeams(interaction)) {
    return interaction.editReply({ content: '⛔ Só administradores desfazem resultados.' });
  }

  const comp = getCompetition(interaction.options.getString('competicao', true));
  if (!comp) return interaction.editReply({ content: '❌ Competição inválida.' });

  const removed = removeLastResult(comp.key);
  if (!removed) {
    return interaction.editReply({ content: `ℹ️ A ${comp.name} não tem nenhum resultado lançado.` });
  }

  await refreshPanels(interaction.client, comp.key);
  await refreshDashboards(interaction.client, interaction.guildId).catch(() => {});

  const home = getTeam(removed.homeKey);
  const away = getTeam(removed.awayKey);

  return interaction.editReply({
    content:
      `↩️ Removido: **${home?.name ?? '?'} ${removed.homeGoals} × ${removed.awayGoals} ${away?.name ?? '?'}** ` +
      `(${comp.name}). A tabela já foi recalculada.`,
  });
}
