import { EmbedBuilder, MessageFlags, SlashCommandBuilder } from 'discord.js';
import { COLORS } from '../config.js';
import { getAssistantIds, getCompetition, getStaffTeams } from '../teams.js';
import { resolveManagerTeam } from '../resolve.js';
import { listFreeAgents } from '../free-agents.js';
import { teamStats } from '../standings.js';

export const data = new SlashCommandBuilder()
  .setName('scouting')
  .setDescription('Mostra o seu time e os agentes livres disponíveis')
  .addStringOption((option) =>
    option
      .setName('competicao')
      .setDescription('Obrigatório se você gerencia ou assiste mais de um time')
      .setRequired(false)
      .setAutocomplete(true),
  )
  .addStringOption((option) =>
    option
      .setName('posicao')
      .setDescription('Filtrar os agentes livres por posição (ex.: atacante, GK)')
      .setRequired(false)
      .setMaxLength(40),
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

function describeTeams(teams) {
  return teams
    .map((team) => {
      const comp = getCompetition(team.compKey);
      return `**${team.name}** (${comp?.name ?? team.compKey})`;
    })
    .join(', ');
}

function clip(text, max) {
  const value = String(text ?? '');
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

export async function execute(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const resolved = resolveManagerTeam(
    interaction.user.id,
    interaction.options.getString('competicao'),
  );

  if (resolved.error === 'none') {
    return interaction.editReply({
      content:
        '❌ Você não é manager nem assistente de nenhum time. ' +
        'Um admin precisa te entregar um time com `/give-team` ou `/give-assistant`.',
    });
  }

  if (resolved.error === 'comp') {
    return interaction.editReply({ content: '❌ Competição inválida. Use o autocomplete.' });
  }

  if (resolved.error === 'not-in-comp') {
    return interaction.editReply({
      content: `❌ Você não gerencia nem assiste nenhum time na **${resolved.comp.name}**.`,
    });
  }

  if (resolved.error === 'ambiguous') {
    return interaction.editReply({
      content:
        `Você gerencia ou assiste mais de um time: ${describeTeams(resolved.teams)}.\n` +
        'Escolha a competição: `/scouting competicao:<...>`.',
    });
  }

  const team = resolved.team;
  const comp = getCompetition(team.compKey);

  const stats = teamStats(team.compKey, team.key);
  const classification =
    !stats || stats.row.played === 0
      ? 'Ainda sem jogos'
      : `**${stats.position}º** de ${stats.total} · ${stats.row.points} pts\n` +
        `${stats.row.played}J · ${stats.row.wins}V ${stats.row.draws}E ${stats.row.losses}D`;

  const rosterLines = team.players.map((id) => `<@${id}>`);
  const roster = rosterLines.length
    ? rosterLines.slice(0, 30).join(', ') +
      (rosterLines.length > 30 ? ` _e mais ${rosterLines.length - 30}..._` : '')
    : '_Nenhum jogador contratado ainda._';

  const positionFilter = interaction.options.getString('posicao');
  const agents = listFreeAgents({ position: positionFilter });
  const agentLines = agents
    .slice(0, 12)
    .map((agent) => `• <@${agent.userId}> — **${clip(agent.position, 40)}**`);

  if (agents.length > agentLines.length) {
    agentLines.push(`_e mais ${agents.length - agentLines.length} agente(s)..._`);
  }

  const agentsText = agentLines.length
    ? agentLines.join('\n')
    : positionFilter
      ? `_Nenhum agente livre para **${positionFilter}** no momento._`
      : '_Nenhum agente livre anunciado no momento._';

  return interaction.editReply({
    embeds: [
      new EmbedBuilder()
        .setColor(comp?.kind === 'selecao' ? COLORS.gold : COLORS.neutral)
        .setTitle(`🔎 Scouting · ${team.name}`)
        .setDescription(
          `**Competição:** ${comp?.emoji ?? '⚽'} ${comp?.name ?? team.compKey}\n` +
            `**Manager:** <@${team.managerId}>` +
            (getAssistantIds(team).length
              ? `\n**Assistentes:** ${getAssistantIds(team)
                  .map((id) => `<@${id}>`)
                  .join(', ')}`
              : ''),
        )
        .addFields(
          { name: 'Classificação', value: classification, inline: true },
          { name: `Elenco (${team.players.length})`, value: roster },
          {
            name: `Agentes livres${positionFilter ? ` · ${positionFilter}` : ''} (${agents.length})`,
            value: agentsText,
          },
        )
        .setFooter({ text: 'Contrate com /contract usuario:@pessoa' })
        .setTimestamp(),
    ],
  });
}
