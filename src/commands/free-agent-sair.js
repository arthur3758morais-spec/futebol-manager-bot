import { MessageFlags, SlashCommandBuilder } from 'discord.js';
import { deleteFreeAgentAnnouncement, removeFreeAgent } from '../free-agents.js';

export const data = new SlashCommandBuilder()
  .setName('free-agent-sair')
  .setDescription('Sai da lista de agentes livres e apaga seu anúncio');

export async function execute(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const entry = removeFreeAgent(interaction.user.id);

  if (!entry) {
    return interaction.editReply({
      content: 'ℹ️ Você não está na lista de agentes livres.',
    });
  }

  await deleteFreeAgentAnnouncement(interaction.client, entry);

  return interaction.editReply({
    content: '✅ Você saiu da lista de agentes livres e seu anúncio foi apagado.',
  });
}
