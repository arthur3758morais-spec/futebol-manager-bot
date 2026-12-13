import { MessageFlags, SlashCommandBuilder } from 'discord.js';
import { allTeamChoices } from '../choices.js';
import {
  getManagerTeams,
  getPlayerTeams,
  resolveTeamRef,
} from '../teams.js';
import { teamEmbed } from '../ui.js';

export const data = new SlashCommandBuilder()
  .setName('team')
  .setDescription('Mostra um time, ou todos os seus times')
  .addStringOption((option) =>
    option
      .setName('time')
      .setDescription('Time/seleção (padrão: os seus)')
      .setRequired(false)
      .setAutocomplete(true),
  );

export async function autocomplete(interaction) {
  await interaction.respond(allTeamChoices(interaction.options.getFocused()));
}

export async function execute(interaction) {
  await interaction.deferReply();

  const ref = interaction.options.getString('time');

  if (ref) {
    const found = resolveTeamRef(ref);

    if (!found) {
      return interaction.editReply({
        content: `❌ Não achei o time/seleção informado. Veja com \`/teams\`.`,
      });
    }

    if (!found.team) {
      return interaction.editReply({
        content: `${found.comp.emoji} O **${found.catalogTeam.name}** ainda não tem manager na **${found.comp.name}**.\nUm admin pode entregar com \`/give-team\`.`,
      });
    }

    return interaction.editReply({ embeds: [teamEmbed(found.team)] });
  }

  const mine = new Map();
  for (const team of [...getManagerTeams(interaction.user.id), ...getPlayerTeams(interaction.user.id)]) {
    mine.set(team.key, team);
  }

  const teams = [...mine.values()];

  if (teams.length === 0) {
    return interaction.editReply({
      content: 'ℹ️ Você não está em nenhum time. Veja os times com `/teams`.',
    });
  }

  if (teams.length === 1) {
    return interaction.editReply({ embeds: [teamEmbed(teams[0])] });
  }

  const embeds = teams.slice(0, 10).map((team) => teamEmbed(team));
  const extra = teams.length > 10 ? `\n(+${teams.length - 10} times)` : '';

  return interaction.editReply({
    content: `Você participa de ${teams.length} competições:${extra}`,
    embeds,
  });
}
