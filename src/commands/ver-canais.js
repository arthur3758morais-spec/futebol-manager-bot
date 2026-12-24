import { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { allViewableChannelIds, MAX_VIEW_CHANNELS, startViewSession } from '../channel-view.js';
import { missingPermission } from '../moderation.js';

export const data = new SlashCommandBuilder()
  .setName('ver-canais')
  .setDescription('Admin: escolhe um cargo e canais que só esse cargo poderá VER (sem enviar nem gerenciar)')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
  .addRoleOption((option) =>
    option
      .setName('cargo')
      .setDescription('Cargo que vai poder ver os canais escolhidos')
      .setRequired(true),
  )
  .addBooleanOption((option) =>
    option
      .setName('todos')
      .setDescription('Já deixar todos os canais de texto do servidor selecionados')
      .setRequired(false),
  )
  .addStringOption((option) =>
    option.setName('motivo').setDescription('Motivo (opcional)').setRequired(false),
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

  if (!interaction.inGuild()) {
    return interaction.reply({
      content: '❌ Este comando só funciona em servidores.',
      flags: MessageFlags.Ephemeral,
    });
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const guild = interaction.guild;
  const role = interaction.options.getRole('cargo');

  if (!role) {
    return interaction.editReply({ content: '❌ Cargo não encontrado.' });
  }

  if (role.id === guild.id) {
    return interaction.editReply({
      content: '❌ Escolha um cargo específico, não `@everyone`.',
    });
  }

  const allIds = allViewableChannelIds(guild);
  if (!allIds.length) {
    return interaction.editReply({ content: '❌ Não encontrei canais de texto no servidor.' });
  }

  const selectAll = interaction.options.getBoolean('todos') ?? false;
  if (selectAll && allIds.length > MAX_VIEW_CHANNELS) {
    return interaction.editReply({
      content: `❌ O servidor tem ${allIds.length} canais de texto; o limite é ${MAX_VIEW_CHANNELS} por vez.`,
    });
  }

  const reason = (interaction.options.getString('motivo') ?? 'Sem motivo informado').slice(0, 300);
  const channelIds = selectAll ? allIds : [];

  return interaction.editReply(
    startViewSession(interaction, {
      roleId: role.id,
      channelIds,
      reason,
    }),
  );
}
