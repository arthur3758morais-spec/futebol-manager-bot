import { EmbedBuilder, PermissionFlagsBits } from 'discord.js';
import { COLORS, config } from './config.js';

/**
 * Verifica se o autor pode agir sobre o membro (hierarquia de cargos).
 * Retorna uma string de erro ou null se estiver tudo certo.
 */
export function hierarchyError(interaction, member) {
  const { guild } = interaction;

  if (!member) return 'Não encontrei essa pessoa no servidor.';
  if (member.id === interaction.user.id) return 'Você não pode fazer isso consigo mesmo.';
  if (member.id === guild.ownerId) return 'Não dá para agir no dono do servidor.';

  const me = guild.members.me;
  if (!me) return 'Não consegui verificar minhas permissões.';

  if (member.roles.highest.position >= me.roles.highest.position) {
    return 'Meu cargo está abaixo (ou no mesmo nível) do cargo dessa pessoa.';
  }

  const author = interaction.member;
  if (guild.ownerId !== author.id && member.roles.highest.position >= author.roles.highest.position) {
    return 'Essa pessoa tem cargo igual ou maior que o seu.';
  }

  return null;
}

export function missingPermission(interaction, permission, label) {
  if (interaction.memberPermissions?.has(permission)) return null;
  return `Você precisa da permissão **${label}** para usar isso.`;
}

export function modEmbed({ color = COLORS.danger, title, description, fields = [], footer }) {
  const embed = new EmbedBuilder().setColor(color).setTitle(title).setTimestamp();

  if (description) embed.setDescription(description);
  if (fields.length) embed.addFields(fields);
  if (footer) embed.setFooter({ text: footer });

  return embed;
}

/** Envia o registro da ação no canal de log, se MOD_LOG_CHANNEL_ID estiver configurado. */
export async function logAction(interaction, embed) {
  const channelId = config.modLogChannelId;
  if (!channelId) return;

  const channel = interaction.guild?.channels.cache.get(channelId);
  if (!channel?.isSendable?.()) return;

  await channel.send({ embeds: [embed] }).catch(() => {});
}

export async function tellUser(user, embed) {
  await user?.send({ embeds: [embed] }).catch(() => {});
}

export { PermissionFlagsBits };
