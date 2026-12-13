import { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { COLORS } from '../config.js';
import { hierarchyError, logAction, missingPermission, modEmbed, tellUser } from '../moderation.js';

export const data = new SlashCommandBuilder()
  .setName('kick')
  .setDescription('Expulsa um membro do servidor')
  .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
  .addUserOption((option) =>
    option.setName('usuario').setDescription('Quem expulsar').setRequired(true),
  )
  .addStringOption((option) =>
    option.setName('motivo').setDescription('Motivo da expulsão').setRequired(false),
  );

export async function execute(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const denied = missingPermission(interaction, PermissionFlagsBits.KickMembers, 'Expulsar membros');
  if (denied) return interaction.editReply({ content: `⛔ ${denied}` });

  const user = interaction.options.getUser('usuario', true);
  const reason = interaction.options.getString('motivo') ?? 'Sem motivo informado';
  const member = await interaction.guild.members.fetch(user.id).catch(() => null);

  const error = hierarchyError(interaction, member);
  if (error) return interaction.editReply({ content: `❌ ${error}` });

  await tellUser(
    member,
    modEmbed({
      title: '👢 Você foi expulso',
      description: `Servidor: **${interaction.guild.name}**\nMotivo: ${reason}`,
    }),
  );

  await member.kick(reason);

  const embed = modEmbed({
    color: COLORS.danger,
    title: '👢 Membro expulso',
    fields: [
      { name: 'Membro', value: `${member.user.tag} (${member.id})`, inline: true },
      { name: 'Por', value: `<@${interaction.user.id}>`, inline: true },
      { name: 'Motivo', value: reason },
    ],
  });

  await logAction(interaction, embed);

  return interaction.editReply({ content: `👢 **${member.user.tag}** foi expulso. Motivo: ${reason}` });
}
