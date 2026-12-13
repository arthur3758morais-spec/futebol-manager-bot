import { MessageFlags, SlashCommandBuilder } from 'discord.js';
import { getCompetition, getPlayerTeam, getPlayerTeams, removePlayer } from '../teams.js';
import { takeTeamRole } from '../roles.js';

export const data = new SlashCommandBuilder()
  .setName('leave')
  .setDescription('Sai do time em que você está')
  .addStringOption((option) =>
    option
      .setName('competicao')
      .setDescription('Obrigatório se você joga em mais de uma competição')
      .setRequired(false)
      .setAutocomplete(true),
  );

export async function autocomplete(interaction) {
  const focused = interaction.options.getFocused(true);
  if (focused.name !== 'competicao') return interaction.respond([]);

  const query = focused.value.toLowerCase();
  const options = getPlayerTeams(interaction.user.id)
    .map((team) => getCompetition(team.compKey))
    .filter(Boolean)
    .filter((comp) => comp.name.toLowerCase().includes(query))
    .slice(0, 25)
    .map((comp) => ({ name: `${comp.emoji} ${comp.name}`, value: comp.key }));

  return interaction.respond(options);
}

export async function execute(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const compInput = interaction.options.getString('competicao');
  const comp = compInput ? getCompetition(compInput) : undefined;

  if (compInput && !comp) {
    return interaction.editReply({ content: '❌ Competição inválida.' });
  }

  if (comp) {
    const team = getPlayerTeam(interaction.user.id, comp.key);

    if (!team) {
      return interaction.editReply({
        content: `ℹ️ Você não joga em nenhum time na **${comp.name}**.`,
      });
    }

    removePlayer(team, interaction.user.id);
    takeTeamRole(interaction.guild, interaction.user.id, team).catch(() => {});

    return interaction.editReply({
      content: `🚪 Você saiu do **${team.name}** (${comp.name}).`,
    });
  }

  const teams = getPlayerTeams(interaction.user.id);

  if (teams.length === 0) {
    return interaction.editReply({ content: 'ℹ️ Você não está em nenhum time.' });
  }

  if (teams.length > 1) {
    return interaction.editReply({
      content:
        'Você joga em mais de uma competição. Escolha qual sair: ' +
        '`/leave competicao:<...>`.',
    });
  }

  const [team] = teams;
  removePlayer(team, interaction.user.id);
  takeTeamRole(interaction.guild, interaction.user.id, team).catch(() => {});

  return interaction.editReply({ content: `🚪 Você saiu do **${team.name}**.` });
}
