import { PermissionFlagsBits } from 'discord.js';
import { config } from './config.js';
import { getDb, save } from './db.js';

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

/** Cargo configurado para usar o /fechar-tudo (DB tem prioridade sobre o .env). */
export function getCloseAllRoleId() {
  const stored = getDb().settings?.closeAllRoleId;
  if (typeof stored === 'string' && stored) return stored;
  return config.closeAllRoleId || '';
}

export function setCloseAllRoleId(roleId) {
  const db = getDb();
  db.settings = db.settings ?? {};
  if (roleId) db.settings.closeAllRoleId = roleId;
  else delete db.settings.closeAllRoleId;
  save();
}

/**
 * Pode usar o /fechar-tudo:
 * - administradores (Gerenciar Servidor ou ADMIN_IDS) sempre podem;
 * - se houver cargo configurado, só quem tem esse cargo;
 * - sem cargo configurado, vale para quem tem "Gerenciar Canais".
 */
export function canUseCloseEverything(interaction) {
  if (!interaction.inGuild?.()) return false;
  if (canManageServer(interaction)) return true;

  const roleId = getCloseAllRoleId();
  if (roleId) return Boolean(interaction.member?.roles?.cache?.has(roleId));

  return interaction.memberPermissions?.has(PermissionFlagsBits.ManageChannels) ?? false;
}
