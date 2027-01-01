import { MessageFlags, SlashCommandBuilder } from 'discord.js';
import { getCompetition, getStaffTeams, removePlayer } from '../teams.js';
import { resolveManagerTeam } from '../resolve.js';
import { takeTeamRole } from '../roles.js';

export const data = new SlashCommandBuilder()
  .setName('release')
  .setDescription('Dispensa um jogador de um time que você gerencia ou assiste')
  .addUserOption((option) =>
    option.setName('usuario').setDescription('Jogador a dispensar').setRequired(true),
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

export async function execute(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const resolved = resolveManagerTeam(
    interaction.user.id,
    interaction.options.getString('competicao'),
  );

  if (resolved.error === 'none') {
    return interaction.editReply({
      content: '❌ Só o manager ou assistente do time pode dispensar jogadores.',
    });
  }

  if (resolved.error === 'comp') {
    return interaction.editReply({ content: '❌ Competição inválida.' });
  }

  if (resolved.error === 'not-in-comp') {
    return interaction.editReply({
      content: `❌ Você não gerencia nem assiste nenhum time na **${resolved.comp.name}**.`,
    });
  }

  if (resolved.error === 'ambiguous') {
    return interaction.editReply({
      content: 'Você gerencia ou assiste mais de um time. Escolha a competição com `competicao:<...>`.',
    });
  }

  const team = resolved.team;
  const target = interaction.options.getUser('usuario', true);

  if (!team.players.includes(target.id)) {
    return interaction.editReply({ content: `❌ ${target} não está no seu elenco.` });
  }

  removePlayer(team, target.id);
  takeTeamRole(interaction.guild, target.id, team).catch(() => {});

  const comp = getCompetition(team.compKey);

  return interaction.editReply({
    content: `📤 ${target} foi dispensado do **${team.name}** (${comp?.name ?? team.compKey}).`,
  });
}
