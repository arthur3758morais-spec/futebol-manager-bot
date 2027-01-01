import { PermissionFlagsBits } from 'discord.js';
import { config } from './config.js';
import { getAssistantTeams } from './teams.js';

function roleName(team) {
  const comp = config.competitions.find((c) => c.key === team.compKey);
  const suffix = comp ? ` · ${comp.short}` : '';
  return `${config.rolePrefix}${team.name}${suffix}`;
}

async function findOrCreateRole(guild, team) {
  const name = roleName(team);
  const existing = guild.roles.cache.find((role) => role.name === name);
  if (existing) return existing;

  if (!config.autoTeamRoles) return null;
  if (!guild.members.me?.permissions.has(PermissionFlagsBits.ManageRoles)) return null;

  try {
    return await guild.roles.create({
      name,
      reason: 'Cargo criado automaticamente para um time do bot de futebol',
    });
  } catch (err) {
    console.warn(`[roles] não criei o cargo "${name}":`, err.message);
    return null;
  }
}

/** Dá o cargo do time ao jogador. Retorna o cargo ou null (sem permissão/sem membro). */
export async function giveTeamRole(guild, userId, team) {
  if (!guild) return null;

  const role = await findOrCreateRole(guild, team);
  if (!role) return null;

  const member = await guild.members.fetch(userId).catch(() => null);
  if (!member) return null;
  if (!member.roles.cache.has(role.id)) {
    await member.roles.add(role).catch((err) => console.warn('[roles] add falhou:', err.message));
  }

  return role;
}

/** Remove o cargo do time do jogador, se existir. */
export async function takeTeamRole(guild, userId, team) {
  if (!guild) return;

  const name = roleName(team);
  const role = guild.roles.cache.find((r) => r.name === name);
  if (!role) return;

  const member = await guild.members.fetch(userId).catch(() => null);
  if (!member || !member.roles.cache.has(role.id)) return;

  await member.roles.remove(role).catch((err) => console.warn('[roles] remove falhou:', err.message));
}

/** Acha o cargo global de Assistant Manager (ID no .env ou pelo nome). */
export function findAssistantRole(guild) {
  if (!guild) return null;

  if (config.assistantManagerRoleId) {
    const byId = guild.roles.cache.get(config.assistantManagerRoleId);
    if (byId) return byId;
  }

  return (
    guild.roles.cache.find((role) => role.name.toLowerCase() === 'assistant manager') ?? null
  );
}

/** Acha ou cria o cargo global de Assistant Manager. */
async function findOrCreateAssistantRole(guild) {
  const existing = findAssistantRole(guild);
  if (existing) return existing;

  if (!guild.members.me?.permissions.has(PermissionFlagsBits.ManageRoles)) return null;

  try {
    return await guild.roles.create({
      name: 'Assistant Manager',
      reason: 'Cargo global criado automaticamente para assistentes de manager',
    });
  } catch (err) {
    console.warn('[roles] não criei o cargo "Assistant Manager":', err.message);
    return null;
  }
}

/** Dá o cargo global de Assistant Manager. Retorna o cargo ou null. */
export async function giveAssistantRole(guild, userId) {
  if (!guild) return null;

  const role = await findOrCreateAssistantRole(guild);
  if (!role) return null;

  const member = await guild.members.fetch(userId).catch(() => null);
  if (!member) return null;

  if (!member.roles.cache.has(role.id)) {
    await member.roles
      .add(role)
      .catch((err) => console.warn('[roles] add assistente falhou:', err.message));
  }

  return role;
}

/**
 * Remove o cargo global de Assistant Manager.
 * Por padrão só remove se a pessoa não for mais assistente de nenhum time.
 */
export async function takeAssistantRole(guild, userId, { force = false } = {}) {
  if (!guild) return;
  if (!force && getAssistantTeams(userId).length > 0) return;

  const role = findAssistantRole(guild);
  if (!role) return;

  const member = await guild.members.fetch(userId).catch(() => null);
  if (!member || !member.roles.cache.has(role.id)) return;

  await member.roles
    .remove(role)
    .catch((err) => console.warn('[roles] remove assistente falhou:', err.message));
}
