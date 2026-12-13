import { MessageFlags, SlashCommandBuilder } from 'discord.js';
import { competitionChoices } from '../choices.js';
import { refreshPanels, sendPanel, tableEmbed } from '../panels.js';
import { getCompetition, getManagerTeams, getPlayerTeams } from '../teams.js';

export const data = new SlashCommandBuilder()
  .setName('tabela')
  .setDescription('Mostra a classificação de um campeonato')
  .addStringOption((option) =>
    option
      .setName('competicao')
      .setDescription('Campeonato (padrão: o seu)')
      .setRequired(false)
      .setAutocomplete(true),
  )
  .addBooleanOption((option) =>
    option
      .setName('fixar')
      .setDescription('Cria/atualiza um painel fixo no canal que se edita a cada resultado')
      .setRequired(false),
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
  const fixar = interaction.options.getBoolean('fixar') ?? false;
  await interaction.deferReply({ flags: fixar ? MessageFlags.Ephemeral : undefined });

  const input = interaction.options.getString('competicao');
  const comp = input ? getCompetition(input) : defaultCompetition(interaction);

  if (!comp) {
    return interaction.editReply({
      content:
        '❌ Escolha a competição: `/tabela competicao:<...>`.\n' +
        'Use `/teams` para ver os campeonatos disponíveis.',
    });
  }

  if (fixar) {
    if (!interaction.channel?.isSendable?.()) {
      return interaction.editReply({ content: '❌ Não consigo enviar mensagens neste canal.' });
    }

    await sendPanel(interaction, comp);
    return interaction.editReply({
      content: `📌 Painel da **${comp.name}** criado/atualizado neste canal. Ele se edita sozinho a cada \`/resultado\`.`,
    });
  }

  return interaction.editReply({ embeds: [tableEmbed(comp)] });
}
