import { PermissionFlagsBits } from 'discord.js';
import { config } from './config.js';

/**
 * Quem pode entregar/remover times:
 * - IDs em ADMIN_IDS (.env), ou
 * - quem tem a permissão "Gerenciar Servidor" no servidor.
 */
export function canManageTeams(interaction) {
  if (!interaction.inGuild()) return false;
  if (config.adminIds.includes(interaction.user.id)) return true;
  return interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild) ?? false;
}
