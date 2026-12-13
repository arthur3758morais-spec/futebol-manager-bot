import { MessageFlags, SlashCommandBuilder } from 'discord.js';
import { getFreeAgent, removeFreeAgent } from '../free-agents.js';

export const data = new SlashCommandBuilder()
  .setName('free-agent-sair')
  .setDescription('Sai da lista de agentes livres');

export async function execute(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  if (!getFreeAgent(interaction.user.id)) {
    return interaction.editReply({
      content: 'ℹ️ Você não está na lista de agentes livres.',
    });
  }

  removeFreeAgent(interaction.user.id);

  return interaction.editReply({
    content: '✅ Você saiu da lista de agentes livres.',
  });
}
