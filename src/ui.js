import { EmbedBuilder } from 'discord.js';
import { COLORS } from './config.js';
import { getAssistantIds, getCompetition } from './teams.js';
import { teamStats } from './standings.js';

export function teamEmbed(team) {
  const comp = getCompetition(team.compKey);
  const colors = {
    clube: COLORS.neutral,
    selecao: COLORS.gold,
  };

  const roster = team.players.length
    ? team.players.map((id, index) => `\`${String(index + 1).padStart(2, '0')}\` <@${id}>`).join('\n')
    : '_Nenhum jogador contratado ainda._';

  const stats = teamStats(team.compKey, team.key);
  const classification =
    !stats || stats.row.played === 0
      ? 'Ainda sem jogos'
      : `**${stats.position}º** de ${stats.total} · ${stats.row.points} pts\n` +
        `${stats.row.played}J · ${stats.row.wins}V ${stats.row.draws}E ${stats.row.losses}D · ` +
        `SG ${stats.row.diff >= 0 ? '+' : ''}${stats.row.diff}`;

  const assistantIds = getAssistantIds(team);
  const assistants = assistantIds.length
    ? assistantIds.map((id) => `<@${id}>`).join(', ')
    : '_Nenhum_';

  return new EmbedBuilder()
    .setColor(colors[comp?.kind] ?? COLORS.neutral)
    .setTitle(`${comp?.emoji ?? '⚽'} ${team.name}${team.short ? ` · ${team.short}` : ''}`)
    .setDescription(`Competição: **${comp?.name ?? team.compKey}**`)
    .addFields(
      { name: 'Manager', value: `<@${team.managerId}>`, inline: true },
      { name: 'Assistentes', value: assistants, inline: true },
      { name: 'Elenco', value: String(team.players.length), inline: true },
      { name: 'Classificação', value: classification, inline: true },
      { name: 'Jogadores', value: roster },
    )
    .setFooter({ text: `Criado em ${new Date(team.createdAt).toLocaleDateString('pt-BR')}` })
    .setTimestamp();
}
