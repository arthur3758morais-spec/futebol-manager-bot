import {
  ActionRowBuilder,
  MessageFlags,
  ModalBuilder,
  SlashCommandBuilder,
  TextInputBuilder,
  TextInputStyle,
} from 'discord.js';
import { competitionChoices, teamChoices } from '../choices.js';
import { canManageTeams } from '../permissions.js';
import { createPending } from '../pending-results.js';
import { findCompetitionTeam, getCompetition, getTeamInComp } from '../teams.js';

export const data = new SlashCommandBuilder()
  .setName('resultado')
  .setDescription('Admin: lança um jogo e abre o relatório (placar, notas, gols, MVP)')
  .addStringOption((option) =>
    option
      .setName('competicao')
      .setDescription('Campeonato/temporada')
      .setRequired(true)
      .setAutocomplete(true),
  )
  .addStringOption((option) =>
    option
      .setName('casa')
      .setDescription('Time da casa')
      .setRequired(true)
      .setAutocomplete(true),
  )
  .addIntegerOption((option) =>
    option
      .setName('gols_casa')
      .setDescription('Gols do time da casa')
      .setRequired(true)
      .setMinValue(0)
      .setMaxValue(99),
  )
  .addStringOption((option) =>
    option
      .setName('fora')
      .setDescription('Time visitante')
      .setRequired(true)
      .setAutocomplete(true),
  )
  .addIntegerOption((option) =>
    option
      .setName('gols_fora')
      .setDescription('Gols do time visitante')
      .setRequired(true)
      .setMinValue(0)
      .setMaxValue(99),
  );

export async function autocomplete(interaction) {
  const focused = interaction.options.getFocused(true);

  if (focused.name === 'competicao') {
    return interaction.respond(competitionChoices(focused.value));
  }

  if (focused.name === 'casa' || focused.name === 'fora') {
    const compKey = interaction.options.getString('competicao');
    return interaction.respond(compKey ? teamChoices(compKey, focused.value, { status: true }) : []);
  }

  return interaction.respond([]);
}

export async function execute(interaction) {
  if (!canManageTeams(interaction)) {
    return interaction.reply({
      content: '⛔ Só administradores lançam resultados.',
      flags: MessageFlags.Ephemeral,
    });
  }

  const comp = getCompetition(interaction.options.getString('competicao', true));
  if (!comp) {
    return interaction.reply({ content: '❌ Competição inválida.', flags: MessageFlags.Ephemeral });
  }

  const homeCatalog = findCompetitionTeam(comp, interaction.options.getString('casa', true));
  const awayCatalog = findCompetitionTeam(comp, interaction.options.getString('fora', true));

  if (!homeCatalog || !awayCatalog) {
    return interaction.reply({
      content: `❌ Time não encontrado na ${comp.name}.`,
      flags: MessageFlags.Ephemeral,
    });
  }

  if (homeCatalog.name === awayCatalog.name) {
    return interaction.reply({
      content: '❌ Um time não pode jogar contra ele mesmo.',
      flags: MessageFlags.Ephemeral,
    });
  }

  const home = getTeamInComp(comp.key, homeCatalog.name);
  const away = getTeamInComp(comp.key, awayCatalog.name);

  if (!home || !away) {
    return interaction.reply({
      content:
        `❌ Os dois times precisam ter manager na ${comp.name}. ` +
        'Entregue com `/give-team` antes.',
      flags: MessageFlags.Ephemeral,
    });
  }

  const token = createPending({
    userId: interaction.user.id,
    compKey: comp.key,
    homeKey: home.key,
    awayKey: away.key,
    homeGoals: interaction.options.getInteger('gols_casa', true),
    awayGoals: interaction.options.getInteger('gols_fora', true),
  });

  const modal = new ModalBuilder()
    .setCustomId(`resultado:${token}`)
    .setTitle(`${home.short ?? home.name} × ${away.short ?? away.name}`.slice(0, 45))
    .addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('fase')
          .setLabel('Fase / título (opcional)')
          .setStyle(TextInputStyle.Short)
          .setRequired(false)
          .setMaxLength(80)
          .setPlaceholder('QUARTAS DE FINAIS'),
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('relatorio')
          .setLabel('Cole o relatório (opcional, mas recomendado)')
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(false)
          .setMaxLength(4000)
          .setPlaceholder('INICIANDO 6\n| jogador (GK) 7,0\n| outro ⚽⚽ 🎯 9,5\n\nINICIANDO 6\n| ...'),
      ),
    );

  return interaction.showModal(modal);
}
