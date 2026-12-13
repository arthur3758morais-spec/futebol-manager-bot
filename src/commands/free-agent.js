import { EmbedBuilder, MessageFlags, SlashCommandBuilder } from 'discord.js';
import { COLORS } from '../config.js';
import {
  POSITIONS,
  getFreeAgent,
  getPosition,
  listFreeAgents,
  setFreeAgent,
} from '../free-agents.js';

export const data = new SlashCommandBuilder()
  .setName('free-agent')
  .setDescription('Entra na lista de agentes livres, com a sua posição')
  .addStringOption((option) =>
    option
      .setName('posicao')
      .setDescription('Sua posição em campo')
      .setRequired(true)
      .addChoices(
        ...POSITIONS.map((position) => ({
          name: `${position.emoji} ${position.name} (${position.key})`,
          value: position.key,
        })),
      ),
  );

export async function execute(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const position = getPosition(interaction.options.getString('posicao', true));

  if (!position) {
    return interaction.editReply({
      content: '❌ Posição inválida. Escolha uma das opções do comando.',
    });
  }

  const previous = getFreeAgent(interaction.user.id);
  const entry = setFreeAgent(interaction.user.id, position.key);

  if (!entry) {
    return interaction.editReply({ content: '❌ Não consegui salvar seu anúncio. Tente de novo.' });
  }

  const total = listFreeAgents({ position: position.key }).length;

  return interaction.editReply({
    embeds: [
      new EmbedBuilder()
        .setColor(COLORS.success)
        .setTitle('🆓 Você entrou na lista de agentes livres')
        .setDescription(
          `Posição: ${position.emoji} **${position.name}** \`${position.key}\`\n\n` +
            'Agora qualquer manager pode te encontrar com `/free-agents` e te chamar para um time.',
        )
        .addFields(
          { name: 'Anúncio', value: previous ? 'Atualizado' : 'Publicado', inline: true },
          { name: 'Livres na posição', value: String(total), inline: true },
        )
        .setFooter({ text: 'Para sair da lista: /free-agent-sair' })
        .setTimestamp(),
    ],
  });
}
