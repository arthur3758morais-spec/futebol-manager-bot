import { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { COLORS } from '../config.js';
import { hierarchyError, logAction, missingPermission, modEmbed, tellUser } from '../moderation.js';

const MINUTE = 60_000;

export const data = new SlashCommandBuilder()
  .setName('timeout')
  .setDescription('Silencia (timeout) um membro temporariamente')
  .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
  .addUserOption((option) =>
    option.setName('usuario').setDescription('Quem silenciar').setRequired(true),
  )
  .addStringOption((option) =>
    option
      .setName('duracao')
      .setDescription('Por quanto tempo')
      .setRequired(true)
      .addChoices(
        { name: '1 minuto', value: '1' },
        { name: '5 minutos', value: '5' },
        { name: '10 minutos', value: '10' },
        { name: '30 minutos', value: '30' },
        { name: '1 hora', value: '60' },
        { name: '6 horas', value: '360' },
        { name: '1 dia', value: '1440' },
        { name: '7 dias', value: '10080' },
      ),
  )
  .addStringOption((option) =>
    option.setName('motivo').setDescription('Motivo').setRequired(false),
  );

export async function execute(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const denied = missingPermission(
    interaction,
    PermissionFlagsBits.ModerateMembers,
    'Moderar membros',
  );
  if (denied) return interaction.editReply({ content: `⛔ ${denied}` });

  const user = interaction.options.getUser('usuario', true);
  const minutes = Number(interaction.options.getString('duracao', true));
  const reason = interaction.options.getString('motivo') ?? 'Sem motivo informado';

  const member = await interaction.guild.members.fetch(user.id).catch(() => null);
  const error = hierarchyError(interaction, member);
  if (error) return interaction.editReply({ content: `❌ ${error}` });

  const ms = Math.min(minutes * MINUTE, 28 * 24 * 60 * MINUTE);

  await tellUser(
    member,
    modEmbed({
      title: '🔇 Você recebeu um timeout',
      description:
        `Servidor: **${interaction.guild.name}**\n` +
        `Duração: **${minutes} minuto(s)**\nMotivo: ${reason}`,
    }),
  );

  await member.timeout(ms, reason);

  await logAction(
    interaction,
    modEmbed({
      color: COLORS.gold,
      title: '🔇 Timeout aplicado',
      fields: [
        { name: 'Membro', value: `${user.tag} (${user.id})`, inline: true },
        { name: 'Duração', value: `${minutes} minuto(s)`, inline: true },
        { name: 'Por', value: `<@${interaction.user.id}>`, inline: true },
        { name: 'Motivo', value: reason },
      ],
    }),
  );

  return interaction.editReply({
    content: `🔇 **${user.tag}** ficou de castigo por ${minutes} minuto(s).`,
  });
}
