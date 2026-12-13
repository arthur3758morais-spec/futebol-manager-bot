import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import { COLORS } from '../config.js';
import { competitionChoices } from '../choices.js';
import { scorerBlock } from '../scorers.js';
import { getCompetition, getManagerTeams, getPlayerTeams } from '../teams.js';

export const data = new SlashCommandBuilder()
  .setName('artilharia')
  .setDescription('Mostra os artilheiros de um campeonato')
  .addStringOption((option) =>
    option
      .setName('competicao')
      .setDescription('Campeonato (padrão: o seu)')
      .setRequired(false)
      .setAutocomplete(true),
  );

export async function autocomplete(interaction) {
  await interaction.respond(competitionChoices(interaction.options.getFocused()));
}

function defaultCompetition(interaction) {
  const teams = new Map();
  for (const team of [...getManagerTeams(interaction.user.id), ...getPlayerTeams(interaction.user.id)]) {
    teams.set(team.compKey, team);
  }

  if (teams.size === 1) return getCompetition([...teams.keys()][0]);
  return undefined;
}

export async function execute(interaction) {
  await interaction.deferReply();

  const input = interaction.options.getString('competicao');
  const comp = input ? getCompetition(input) : defaultCompetition(interaction);

  if (!comp) {
    return interaction.editReply({
      content:
        '❌ Escolha a competição: `/artilharia competicao:<...>`.\n' +
        'Use `/teams` para ver os campeonatos disponíveis.',
    });
  }

  const embed = new EmbedBuilder()
    .setColor(comp.kind === 'selecao' ? COLORS.gold : COLORS.neutral)
    .setTitle(`${comp.emoji} ${comp.name} — Artilharia`)
    .setDescription(scorerBlock(comp.key))
    .setFooter({ text: 'Gols e assistências dos relatórios lançados' })
    .setTimestamp();

  return interaction.editReply({ embeds: [embed] });
}
