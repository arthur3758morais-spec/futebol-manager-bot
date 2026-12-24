import { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { allClosableChannelIds, MAX_CHANNELS, startCloseSession } from '../channel-close.js';
import { canUseCloseEverything } from '../permissions.js';

export const data = new SlashCommandBuilder()
  .setName('fechar-tudo')
  .setDescription('Seleciona TODOS os canais de texto do servidor e fecha de uma vez (com confirmação)')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
  .addStringOption((option) =>
    option.setName('motivo').setDescription('Motivo do fechamento').setRequired(false),
  );

export async function execute(interaction) {
  if (!interaction.inGuild()) {
    return interaction.reply({
      content: '❌ Este comando só funciona em servidores.',
      flags: MessageFlags.Ephemeral,
    });
  }

  if (!canUseCloseEverything(interaction)) {
    return interaction.reply({
      content: '🚫 Você precisa da permissão **Gerenciar canais** para fechar os canais.',
      flags: MessageFlags.Ephemeral,
    });
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const guild = interaction.guild;
  const channelIds = allClosableChannelIds(guild);

  if (!channelIds.length) {
    return interaction.editReply({ content: '❌ Não encontrei canais de texto para fechar.' });
  }

  if (channelIds.length > MAX_CHANNELS) {
    return interaction.editReply({
      content:
        `❌ O servidor tem ${channelIds.length} canais de texto; o limite é ${MAX_CHANNELS} por vez. ` +
        'Use `/close-all` por categoria.',
    });
  }

  const reason = (interaction.options.getString('motivo') ?? 'Sem motivo informado').slice(0, 300);

  return interaction.editReply(
    startCloseSession(interaction, {
      channelIds,
      reason,
      mode: 'all',
    }),
  );
}
