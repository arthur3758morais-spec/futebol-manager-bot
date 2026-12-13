import { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { missingPermission } from '../moderation.js';

export const data = new SlashCommandBuilder()
  .setName('unlock')
  .setDescription('Reabre o canal fechado com /close')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
  .addStringOption((option) =>
    option.setName('motivo').setDescription('Motivo da reabertura').setRequired(false),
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

  await channel.permissionOverwrites
    .edit(interaction.guild.roles.everyone, {
      SendMessages: null,
      SendMessagesInThreads: null,
    })
    .catch(() => {});

  return interaction.editReply({
    content: `Canal reaberto: todos podem falar de novo. (${reason})`,
  });
}
