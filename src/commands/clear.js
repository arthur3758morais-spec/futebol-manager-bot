import { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { COLORS } from '../config.js';
import { logAction, missingPermission, modEmbed } from '../moderation.js';

export const data = new SlashCommandBuilder()
  .setName('clear')
  .setDescription('Apaga mensagens do canal')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
  .addIntegerOption((option) =>
    option
      .setName('quantidade')
      .setDescription('Quantas mensagens apagar (1 a 100)')
      .setRequired(true)
      .setMinValue(1)
      .setMaxValue(100),
  );

export async function execute(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const denied = missingPermission(
    interaction,
    PermissionFlagsBits.ManageMessages,
    'Gerenciar mensagens',
  );
  if (denied) return interaction.editReply({ content: `⛔ ${denied}` });

  if (!interaction.channel?.isTextBased?.() || interaction.channel.isDMBased?.()) {
    return interaction.editReply({ content: '❌ Este comando só funciona em canais do servidor.' });
  }

  const amount = interaction.options.getInteger('quantidade', true);
  const deleted = await interaction.channel.bulkDelete(amount, true).catch(() => null);

  if (!deleted) {
    return interaction.editReply({
      content: '❌ Não consegui apagar. Confira se tenho **Gerenciar mensagens** aqui.',
    });
  }

  await logAction(
    interaction,
    modEmbed({
      color: COLORS.neutral,
      title: '🧹 Mensagens apagadas',
      fields: [
        { name: 'Canal', value: `<#${interaction.channelId}>`, inline: true },
        { name: 'Quantidade', value: String(deleted.size), inline: true },
        { name: 'Por', value: `<@${interaction.user.id}>`, inline: true },
      ],
    }),
  );

  const note =
    deleted.size < amount
      ? ` (algumas eram mais antigas que 14 dias e o Discord não deixa apagar em massa)`
      : '';

  return interaction.editReply({
    content: `🧹 Apaguei **${deleted.size}** mensagem(ns)${note}.`,
  });
}
