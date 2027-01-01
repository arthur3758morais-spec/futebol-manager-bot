import { MessageFlags, SlashCommandBuilder } from 'discord.js';
import { competitionChoices, teamChoices } from '../choices.js';
import { canManageTeams } from '../permissions.js';
import {
  findCompetitionTeam,
  getAssistantIds,
  getCompetition,
  getTeamInComp,
  removeAssistant,
} from '../teams.js';
import { takeAssistantRole } from '../roles.js';

export const data = new SlashCommandBuilder()
  .setName('remove-assistant')
  .setDescription('Admin: remove um assistente (assistant manager) de um time')
  .addUserOption((option) =>
    option.setName('usuario').setDescription('Quem vai deixar de ser assistente').setRequired(true),
  )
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
    return interaction.editReply({
      content: '❌ Só administradores podem remover assistentes.',
    });
  }

  const target = interaction.options.getUser('usuario', true);
  const comp = getCompetition(interaction.options.getString('competicao', true));

  if (!comp) {
    return interaction.editReply({ content: '❌ Competição inválida. Veja com `/teams`.' });
  }

  const catalogTeam = findCompetitionTeam(comp, interaction.options.getString('time', true));
  const team = getTeamInComp(
    comp.key,
    catalogTeam?.name ?? interaction.options.getString('time', true),
  );

  if (!team) {
    return interaction.editReply({
      content: `❌ O **${catalogTeam?.name ?? 'time'}** não está atribuído a ninguém na ${comp.name}.`,
    });
  }

  if (!getAssistantIds(team).includes(target.id)) {
    return interaction.editReply({
      content: `❌ ${target} não é assistente do **${team.name}** na ${comp.name}.`,
    });
  }

  removeAssistant(team, target.id);
  await takeAssistantRole(interaction.guild, target.id).catch(() => {});

  await target
    .send({
      content: `ℹ️ Você deixou de ser assistente do **${team.name}** na **${comp.name}**.`,
    })
    .catch(() => {});

  return interaction.editReply({
    content: `✅ ${target} não é mais assistente do **${team.name}** na **${comp.name}**.`,
  });
}
