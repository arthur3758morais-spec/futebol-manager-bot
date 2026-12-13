import { EmbedBuilder, MessageFlags, SlashCommandBuilder } from 'discord.js';
import { COLORS } from '../config.js';
import {
  getFreeAgent,
  normalizePosition,
  resolveFreeAgentChannel,
  setFreeAgent,
  setFreeAgentMessage,
} from '../free-agents.js';

export const data = new SlashCommandBuilder()
  .setName('free-agent')
  .setDescription('Anuncia no canal #free_agents que você está disponível')
  .addStringOption((option) =>
    option
      .setName('posicao')
      .setDescription('Escreva sua posição (ex.: Atacante, GK, Ponta direita)')
      .setRequired(true)
      .setMinLength(2)
      .setMaxLength(40),
  )
  .addStringOption((option) =>
    option
      .setName('mensagem')
      .setDescription('Recado extra para os managers (opcional)')
      .setRequired(false)
      .setMaxLength(200),
  );

export async function execute(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  if (!interaction.inGuild()) {
    return interaction.editReply({ content: '❌ Use este comando dentro do servidor.' });
  }

  const position = normalizePosition(interaction.options.getString('posicao', true));

  if (!position) {
    return interaction.editReply({ content: '❌ Escreva uma posição válida.' });
  }

  const channel = resolveFreeAgentChannel(interaction.guild);

  if (!channel) {
    return interaction.editReply({
      content:
        '❌ Não achei o canal `#free_agents`. Crie esse canal ou defina o ID em ' +
        '`FREE_AGENT_CHANNEL_ID` no `.env`.',
    });
  }

  const description = interaction.options.getString('mensagem');
  const previous = getFreeAgent(interaction.user.id);
  const entry = setFreeAgent(interaction.user.id, position, description);

  if (!entry) {
    return interaction.editReply({ content: '❌ Não consegui salvar seu anúncio. Tente de novo.' });
  }

  const embed = new EmbedBuilder()
    .setColor(COLORS.gold)
    .setTitle('🆓 Agente livre')
    .setDescription(`<@${interaction.user.id}> está disponível!\n\n**Posição:** ${entry.position}`)
    .setFooter({ text: 'Contrate com /contract usuario:@pessoa' })
    .setTimestamp();

  if (entry.description) {
    embed.addFields({ name: 'Recado', value: entry.description });
  }

  let message = null;

  // Se já tinha anúncio neste mesmo canal, edita em vez de floodar.
  if (previous?.messageId && previous.channelId === channel.id) {
    const oldMessage = await channel.messages.fetch(previous.messageId).catch(() => null);
    if (oldMessage) {
      message = await oldMessage.edit({ embeds: [embed] }).catch(() => null);
    }
  }

  if (!message) {
    message = await channel.send({ embeds: [embed] }).catch(() => null);
  }

  if (!message) {
    return interaction.editReply({
      content: `⚠️ Seu anúncio foi salvo, mas não consegui postar em <#${channel.id}>. Confira minhas permissões.`,
    });
  }

  setFreeAgentMessage(interaction.user.id, { channelId: channel.id, messageId: message.id });

  if (previous?.messageId && previous.channelId && previous.channelId !== channel.id) {
    // O anúncio antigo ficou em outro canal; remove para não duplicar.
    const oldChannel = interaction.guild.channels.cache.get(previous.channelId);
    const oldMessage = await oldChannel?.messages?.fetch(previous.messageId).catch(() => null);
    await oldMessage?.delete().catch(() => {});
  }

  return interaction.editReply({
    embeds: [
      new EmbedBuilder()
        .setColor(COLORS.success)
        .setTitle(previous ? '✅ Anúncio atualizado' : '✅ Anúncio publicado')
        .setDescription(
          `Seu anúncio está em <#${channel.id}> com a posição **${entry.position}**.\n` +
            'Qualquer manager pode te encontrar com `/free-agents`.',
        )
        .setFooter({ text: 'Para sair da lista: /free-agent-sair' }),
    ],
  });
}
