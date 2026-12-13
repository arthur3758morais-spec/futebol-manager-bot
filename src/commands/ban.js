import { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { COLORS } from '../config.js';
import { hierarchyError, logAction, missingPermission, modEmbed, tellUser } from '../moderation.js';

const DAY = 86_400;

export const data = new SlashCommandBuilder()
  .setName('ban')
  .setDescription('Bane um membro do servidor')
  .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
  .addUserOption((option) =>
    option.setName('usuario').setDescription('Quem banir').setRequired(true),
  )
  .addStringOption((option) =>
    option.setName('motivo').setDescription('Motivo do banimento').setRequired(false),
  )
  .addIntegerOption((option) =>
    option
      .setName('apagar_mensagens')
      .setDescription('Apagar mensagens recentes da pessoa')
      .setRequired(false)
      .addChoices(
        { name: 'Não apagar', value: 0 },
        { name: 'Últimas 24h', value: 1 },
        { name: 'Últimos 3 dias', value: 3 },
        { name: 'Últimos 7 dias', value: 7 },
      ),
  );

export async function execute(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const denied = missingPermission(interaction, PermissionFlagsBits.BanMembers, 'Banir membros');
  if (denied) return interaction.editReply({ content: `⛔ ${denied}` });

  const user = interaction.options.getUser('usuario', true);
  const reason = interaction.options.getString('motivo') ?? 'Sem motivo informado';
  const days = interaction.options.getInteger('apagar_mensagens') ?? 0;

  if (user.id === interaction.user.id) {
    return interaction.editReply({ content: '❌ Você não pode banir a si mesmo.' });
  }

  const member = await interaction.guild.members.fetch(user.id).catch(() => null);
  if (member) {
    const error = hierarchyError(interaction, member);
    if (error) return interaction.editReply({ content: `❌ ${error}` });

    await tellUser(
      member,
      modEmbed({
        title: '🔨 Você foi banido',
        description: `Servidor: **${interaction.guild.name}**\nMotivo: ${reason}`,
      }),
    );
  }

  await interaction.guild.members.ban(user.id, {
    reason,
    deleteMessageSeconds: days * DAY,
  });

  const embed = modEmbed({
    color: COLORS.danger,
    title: '🔨 Membro banido',
    fields: [
      { name: 'Membro', value: `${user.tag} (${user.id})`, inline: true },
      { name: 'Por', value: `<@${interaction.user.id}>`, inline: true },
      { name: 'Motivo', value: reason },
      { name: 'Mensagens apagadas', value: days ? `${days} dia(s)` : 'Não', inline: true },
    ],
  });

  await logAction(interaction, embed);

  return interaction.editReply({ content: `🔨 **${user.tag}** foi banido. Motivo: ${reason}` });
}
