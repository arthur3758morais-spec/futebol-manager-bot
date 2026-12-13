import { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { COLORS } from '../config.js';
import { logAction, missingPermission, modEmbed } from '../moderation.js';

export const data = new SlashCommandBuilder()
  .setName('unban')
  .setDescription('Remove o banimento de uma pessoa')
  .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
  .addUserOption((option) =>
    option.setName('usuario').setDescription('Quem desbanir').setRequired(true),
  )
  .addStringOption((option) =>
    option.setName('motivo').setDescription('Motivo').setRequired(false),
  );

export async function execute(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const denied = missingPermission(interaction, PermissionFlagsBits.BanMembers, 'Banir membros');
  if (denied) return interaction.editReply({ content: `⛔ ${denied}` });

  const user = interaction.options.getUser('usuario', true);
  const reason = interaction.options.getString('motivo') ?? 'Sem motivo informado';

  const ban = await interaction.guild.bans.fetch(user.id).catch(() => null);
  if (!ban) {
    return interaction.editReply({ content: `ℹ️ **${user.tag}** não está banido.` });
  }

  await interaction.guild.bans.remove(user.id, reason);

  await logAction(
    interaction,
    modEmbed({
      color: COLORS.success,
      title: '🔓 Membro desbanido',
      fields: [
        { name: 'Membro', value: `${user.tag} (${user.id})`, inline: true },
        { name: 'Por', value: `<@${interaction.user.id}>`, inline: true },
        { name: 'Motivo', value: reason },
      ],
    }),
  );

  return interaction.editReply({ content: `🔓 **${user.tag}** foi desbanido.` });
}
