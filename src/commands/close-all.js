import { ChannelType, MessageFlags, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { isTextChannel, MAX_CHANNELS, startCloseSession } from '../channel-close.js';
import { missingPermission } from '../moderation.js';

export const data = new SlashCommandBuilder()
  .setName('close-all')
  .setDescription('Fecha vários canais de texto de uma vez (ninguém mais consegue falar neles)')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
  .addChannelOption((option) =>
    option
      .setName('categoria')
      .setDescription('Fechar todos os canais de texto de uma categoria')
      .addChannelTypes(ChannelType.GuildCategory)
      .setRequired(false),
  )
  .addStringOption((option) =>
    option.setName('motivo').setDescription('Motivo do fechamento').setRequired(false),
  );

export async function execute(interaction) {
  const denied = missingPermission(
    interaction,
    PermissionFlagsBits.ManageChannels,
    'Gerenciar canais',
  );
  if (denied) {
    return interaction.reply({ content: `🚫 ${denied}`, flags: MessageFlags.Ephemeral });
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const guild = interaction.guild;
  if (!guild) {
    return interaction.editReply({ content: '❌ Este comando só funciona em canais do servidor.' });
  }

  const reason = (interaction.options.getString('motivo') ?? 'Sem motivo informado').slice(0, 300);
  const category = interaction.options.getChannel('categoria');
  let channelIds = [];

  if (category) {
    channelIds = guild.channels.cache
      .filter((channel) => channel.parentId === category.id && isTextChannel(channel))
      .map((channel) => channel.id);

    if (!channelIds.length) {
      return interaction.editReply({
        content: `❌ A categoria **${category.name}** não tem canais de texto para fechar.`,
      });
    }

    if (channelIds.length > MAX_CHANNELS) {
      return interaction.editReply({
        content: `❌ A categoria **${category.name}** tem ${channelIds.length} canais de texto; o limite é ${MAX_CHANNELS} por vez.`,
      });
    }
  }

  return interaction.editReply(
    startCloseSession(interaction, {
      channelIds,
      reason,
      categoryName: category?.name ?? null,
      mode: category ? 'category' : 'manual',
    }),
  );
}
