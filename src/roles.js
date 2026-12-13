import { PermissionFlagsBits } from 'discord.js';
import { config } from './config.js';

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
