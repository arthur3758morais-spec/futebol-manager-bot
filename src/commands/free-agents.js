import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import { COLORS } from '../config.js';
import { POSITIONS, getPosition, listFreeAgents } from '../free-agents.js';

export const data = new SlashCommandBuilder()
  .setName('free-agents')
  .setDescription('Lista os jogadores que estão disponíveis (agentes livres)')
  .addStringOption((option) =>
    option
      .setName('posicao')
      .setDescription('Filtrar por posição')
      .setRequired(false)
      .addChoices(
        ...POSITIONS.map((position) => ({
          name: `${position.emoji} ${position.name} (${position.key})`,
          value: position.key,
        })),
      ),
  );

/** Junta as menções sem estourar o limite de 1024 caracteres por campo. */
function fitLines(lines, limit = 1000) {
  const shown = [];
  let size = 0;

  for (const line of lines) {
    if (size + line.length + 1 > limit) break;
    shown.push(line);
    size += line.length + 1;
  }

  const hidden = lines.length - shown.length;
  if (hidden > 0) shown.push(`_e mais ${hidden}..._`);

  return shown.join('\n');
}

export async function execute(interaction) {
  await interaction.deferReply();

  const filter = interaction.options.getString('posicao');
  const position = filter ? getPosition(filter) : undefined;

  if (filter && !position) {
    return interaction.editReply({
      content: '❌ Posição inválida. Escolha uma das opções do comando.',
    });
  }

  const agents = listFreeAgents({ position: position?.key });
  const scope = position ? `de **${position.emoji} ${position.name}**` : 'no servidor';

  if (agents.length === 0) {
    return interaction.editReply({
      embeds: [
        new EmbedBuilder()
          .setColor(COLORS.neutral)
          .setTitle('🆓 Agentes livres')
          .setDescription(
            `Nenhum agente livre ${scope} no momento.\n\n` +
              'Está sem time? Use `/free-agent posicao:<sua posição>` para aparecer aqui.',
          )
          .setTimestamp(),
      ],
    });
  }

  const fields = POSITIONS.map((catalogPosition) => {
    const players = agents.filter((agent) => agent.position === catalogPosition.key);
    if (players.length === 0) return null;

    return {
      name: `${catalogPosition.emoji} ${catalogPosition.name} (${players.length})`,
      value: fitLines(players.map((player) => `• <@${player.userId}>`)),
      inline: true,
    };
  }).filter(Boolean);

  return interaction.editReply({
    embeds: [
      new EmbedBuilder()
        .setColor(COLORS.gold)
        .setTitle('🆓 Agentes livres')
        .setDescription(
          `**${agents.length}** jogador(es) disponível(is) ${scope}.\n` +
            'Chame um deles com `/contract usuario:@pessoa`.',
        )
        .addFields(...fields)
        .setFooter({ text: 'Para aparecer aqui: /free-agent posicao:<sua posição>' })
        .setTimestamp(),
    ],
  });
}
