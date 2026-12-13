import { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { COLORS } from '../config.js';
import { logAction, missingPermission, modEmbed } from '../moderation.js';
import { closeTicket, getTicket } from '../tickets.js';

export const data = new SlashCommandBuilder()
  .setName('close')
  .setDescription('Fecha o canal: ninguém mais consegue falar nele')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
  .addStringOption((option) =>
    option.setName('motivo').setDescription('Motivo do fechamento').setRequired(false),
  )
  .addBooleanOption((option) =>
    option
      .setName('apagar')
      .setDescription('Apagar o canal em vez de só fechar (não dá para desfazer)')
      .setRequired(false),
  );

export async function execute(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const denied = missingPermission(
    interaction,
    PermissionFlagsBits.ManageChannels,
    'Gerenciar canais',
  );
  if (denied) return interaction.editReply({ content: `⛔ ${denied}` });

  const channel = interaction.channel;
  if (!channel?.isTextBased?.() || channel.isDMBased?.()) {
    return interaction.editReply({ content: '❌ Este comando só funciona em canais do servidor.' });
  }

  const reason = interaction.options.getString('motivo') ?? 'Sem motivo informado';
  const deleteChannel = interaction.options.getBoolean('apagar') ?? false;

  // Dentro de um ticket, /close fecha do jeito certo (histórico + logs).
  if (getTicket(interaction.channelId)) {
    return closeTicket(interaction, { channelId: interaction.channelId, reason });
  }

  const embed = modEmbed({
    color: COLORS.neutral,
    title: 'Canal fechado',
    description:
      `Fechado por <@${interaction.user.id}>.\n` +
      `**Motivo:** ${reason}` +
      (deleteChannel ? '\n\nEste canal será apagado em 5 segundos.' : '\n\nNinguém mais pode enviar mensagens aqui.'),
  });

  // manda antes de fechar, senão o bot perde a permissão de escrever
  await channel.send({ embeds: [embed] }).catch(() => {});
  await logAction(interaction, embed);

  if (deleteChannel) {
    setTimeout(() => channel.delete(`Canal fechado por ${interaction.user.tag}`).catch(() => {}), 5000);
    return interaction.editReply({ content: '🗑️ Canal será apagado em 5 segundos.' });
  }

  await channel.permissionOverwrites
    .edit(interaction.guild.roles.everyone, {
      SendMessages: false,
      SendMessagesInThreads: false,
    })
    .catch(() => {});

  return interaction.editReply({
    content: 'Canal fechado: só quem tem permissão de enviar mensagens (moderação) ainda consegue falar. Use `/unlock` para reabrir.',
  });
}
