import { EmbedBuilder, MessageFlags, SlashCommandBuilder } from 'discord.js';
import { COLORS } from '../config.js';
import { listFreeAgents } from '../free-agents.js';

export const data = new SlashCommandBuilder()
  .setName('free-agents')
  .setDescription('Lista os jogadores que estão disponíveis (agentes livres)')
  .addStringOption((option) =>
    option
      .setName('posicao')
      .setDescription('Filtrar por posição (ex.: atacante, GK, ponta)')
      .setRequired(false)
      .setMaxLength(40),
  );

function oneLine(text) {
  return String(text ?? '').replace(/\s+/g, ' ').trim();
}

function clip(text, max) {
  const value = String(text ?? '');
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

export async function execute(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const filter = interaction.options.getString('posicao');
  const agents = listFreeAgents({ position: filter });
  const scope = filter ? `para **${filter}**` : 'no servidor';

  if (agents.length === 0) {
    return interaction.editReply({
      embeds: [
        new EmbedBuilder()
          .setColor(COLORS.neutral)
          .setTitle('🆓 Agentes livres')
          .setDescription(
            `Nenhum agente livre ${scope} no momento.\n\n` +
              'Está sem time? Use `/free-agent posicao:<sua posição>` para aparecer no ' +
              'canal `#free_agents`.',
          )
          .setTimestamp(),
      ],
    });
  }

  const header = `**${agents.length}** jogador(es) disponível(is) ${scope}.\n` +
    'Chame um deles com `/contract usuario:@pessoa`.\n';

  const lines = agents.map((agent) => {
    const description = agent.description ? ` — ${clip(oneLine(agent.description), 90)}` : '';
    return `• <@${agent.userId}> — **${clip(agent.position, 40)}**${description}`;
  });

  const shown = [];
  let size = header.length;

  for (const line of lines) {
    if (size + line.length + 1 > 3900) break;
    shown.push(line);
    size += line.length + 1;
  }

  const hidden = lines.length - shown.length;
  if (hidden > 0) shown.push(`_e mais ${hidden} agente(s)..._`);

  return interaction.editReply({
    embeds: [
      new EmbedBuilder()
        .setColor(COLORS.gold)
        .setTitle('🆓 Agentes livres')
        .setDescription(`${header}\n${shown.join('\n')}`)
        .setFooter({ text: 'Para aparecer aqui: /free-agent posicao:<sua posição>' })
        .setTimestamp(),
    ],
  });
}
