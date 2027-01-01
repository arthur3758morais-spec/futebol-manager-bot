import { MessageFlags, SlashCommandBuilder } from 'discord.js';
import { competitionChoices, teamChoices } from '../choices.js';
import { canManageTeams } from '../permissions.js';
import {
  deleteTeam,
  findCompetitionTeam,
  getAssistantIds,
  getCompetition,
  getTeamInComp,
} from '../teams.js';
import { takeAssistantRole, takeTeamRole } from '../roles.js';
import { refreshPanels } from '../panels.js';
import { refreshDashboards } from '../dashboard.js';
import { refreshOwnershipPanels } from '../ownership.js';

export const data = new SlashCommandBuilder()
  .setName('remove-team')
  .setDescription('Admin: remove um time de uma competição e libera os jogadores')
  .addStringOption((option) =>
    option
      .setName('competicao')
      .setDescription('Campeonato/temporada')
      .setRequired(true)
      .setAutocomplete(true),
  )
  .addStringOption((option) =>
    option
      .setName('time')
      .setDescription('Time ou seleção')
      .setRequired(true)
      .setAutocomplete(true),
  );

export async function autocomplete(interaction) {
  if (!canManageTeams(interaction)) return interaction.respond([]);

  const focused = interaction.options.getFocused(true);

  if (focused.name === 'competicao') {
    return interaction.respond(competitionChoices(focused.value));
  }

  if (focused.name === 'time') {
    const compKey = interaction.options.getString('competicao');
    return interaction.respond(compKey ? teamChoices(compKey, focused.value) : []);
  }

  return interaction.respond([]);
}

export async function execute(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  if (!canManageTeams(interaction)) {
    return interaction.editReply({ content: '⛔ Só administradores podem remover times.' });
  }

  const comp = getCompetition(interaction.options.getString('competicao', true));
  if (!comp) {
    return interaction.editReply({ content: '❌ Competição inválida. Veja com `/teams`.' });
  }

  const catalogTeam = findCompetitionTeam(comp, interaction.options.getString('time', true));
  const team = getTeamInComp(comp.key, catalogTeam?.name ?? interaction.options.getString('time', true));

  if (!team) {
    return interaction.editReply({
      content: `❌ O **${catalogTeam?.name ?? 'time'}** não está atribuído a ninguém na ${comp.name}.`,
    });
  }

  const playerCount = team.players.length;
  const assistants = getAssistantIds(team);

  for (const playerId of [...team.players]) {
    takeTeamRole(interaction.guild, playerId, team).catch(() => {});
  }
  takeTeamRole(interaction.guild, team.managerId, team).catch(() => {});
  for (const assistantId of assistants) {
    takeTeamRole(interaction.guild, assistantId, team).catch(() => {});
  }

  deleteTeam(team);
  for (const assistantId of assistants) {
    takeAssistantRole(interaction.guild, assistantId).catch(() => {});
  }
  await refreshPanels(interaction.client, comp.key);
  await refreshDashboards(interaction.client, interaction.guildId).catch(() => {});
  await refreshOwnershipPanels(interaction.client, comp.key).catch(() => {});

  return interaction.editReply({
    content:
      `🗑️ **${team.name}** removido da **${comp.name}**.\n` +
      `${playerCount} jogador(es) liberado(s), o manager foi desligado` +
      (assistants.length ? ` e ${assistants.length} assistente(s) removido(s).` : '.'),
  });
}
