import { PermissionFlagsBits } from 'discord.js';
import { config } from './config.js';

/**
 * Quem pode configurar coisas do servidor:
 * - IDs em ADMIN_IDS (.env), ou
 * - quem tem a permissão "Gerenciar Servidor" no servidor.
 */
export function canManageServer(interaction) {
  if (!interaction.inGuild()) return false;
  if (config.adminIds.includes(interaction.user.id)) return true;
  return interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild) ?? false;
}

/** Entrega/remoção de times usa a mesma regra de admin do servidor. */
export function canManageTeams(interaction) {
  return canManageServer(interaction);
}

/** Pode fechar todos os canais: administradores ou quem tem "Gerenciar canais". */
export function canUseCloseEverything(interaction) {
  if (!interaction.inGuild?.()) return false;
  if (canManageServer(interaction)) return true;
  return interaction.memberPermissions?.has(PermissionFlagsBits.ManageChannels) ?? false;
}
