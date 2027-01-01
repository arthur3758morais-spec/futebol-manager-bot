import { randomUUID } from 'node:crypto';
import { config } from './config.js';
import { getDb, save } from './db.js';

export function slugify(input) {
  return String(input)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/* ------------------------------- competições ------------------------------ */

export function competitions() {
  return config.competitions;
}

export function getCompetition(input) {
  if (!input) return undefined;
  const key = slugify(input);
  return config.competitions.find(
    (comp) => comp.key === input || comp.key === key || slugify(comp.name) === key,
  );
}

export function findCompetitionTeam(comp, input) {
  if (!comp) return undefined;
  const key = slugify(input);
  return comp.teams.find(
    (team) => slugify(team.name) === key || (team.short && slugify(team.short) === key),
  );
}

/* --------------------------------- times ---------------------------------- */

export function teamKeyOf(compKey, teamName) {
  return `${compKey}:${slugify(teamName)}`;
}

export function allTeams() {
  return Object.values(getDb().teams).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

export function getTeam(key) {
  return getDb().teams[key];
}

export function getTeamInComp(compKey, teamName) {
  return getDb().teams[teamKeyOf(compKey, teamName)];
}

/** Resolve uma referência "comp:slug" (usada em autocomplete) para time ou time do config. */
export function resolveTeamRef(ref) {
  if (!ref) return undefined;

  const existing = getTeam(ref);
  if (existing) return { team: existing, comp: getCompetition(existing.compKey) };

  const index = ref.indexOf(':');
  if (index === -1) return undefined;

  const comp = getCompetition(ref.slice(0, index));
  const slug = ref.slice(index + 1);
  const catalogTeam = comp?.teams.find((team) => slugify(team.name) === slug);

  if (!comp || !catalogTeam) return undefined;
  return { comp, catalogTeam };
}

export function getManagerTeams(userId) {
  return allTeams().filter((team) => team.managerId === userId);
}

export function getAssistantIds(team) {
  return Array.isArray(team?.assistantIds) ? team.assistantIds : [];
}

export function getAssistantTeams(userId) {
  return allTeams().filter((team) => getAssistantIds(team).includes(userId));
}

/** Times que a pessoa gerencia ou assiste (manager tem prioridade). */
export function getStaffTeams(userId) {
  const teams = new Map();
  for (const team of getManagerTeams(userId)) teams.set(team.key, team);
  for (const team of getAssistantTeams(userId)) teams.set(team.key, team);
  return [...teams.values()];
}

export function addAssistant(team, userId) {
  team.assistantIds = [...new Set([...getAssistantIds(team), userId])];
  save();
  return team;
}

export function removeAssistant(team, userId) {
  team.assistantIds = getAssistantIds(team).filter((id) => id !== userId);
  save();
  return team;
}

export function getPlayerTeam(userId, compKey) {
  const link = getDb().players[userId]?.[compKey];
  return link ? getTeam(link) : undefined;
}

export function getPlayerTeams(userId) {
  const links = getDb().players[userId] ?? {};
  return Object.values(links).map((key) => getTeam(key)).filter(Boolean);
}

export function createTeam(comp, catalogTeam, managerId) {
  const key = teamKeyOf(comp.key, catalogTeam.name);
  const team = {
    key,
    compKey: comp.key,
    name: catalogTeam.name,
    short: catalogTeam.short ?? null,
    managerId,
    assistantIds: [],
    players: [],
    createdAt: Date.now(),
  };

  getDb().teams[key] = team;
  save();
  return team;
}

export function setManager(team, managerId) {
  team.managerId = managerId;
  save();
  return team;
}

export function addPlayer(team, userId) {
  if (!team.players.includes(userId)) team.players.push(userId);

  const db = getDb();
  db.players[userId] = db.players[userId] ?? {};
  db.players[userId][team.compKey] = team.key;
  save();
}

export function removePlayer(team, userId) {
  team.players = team.players.filter((id) => id !== userId);

  const db = getDb();
  if (db.players[userId]?.[team.compKey] === team.key) {
    delete db.players[userId][team.compKey];
    if (Object.keys(db.players[userId]).length === 0) delete db.players[userId];
  }

  save();
}

/** Apaga o time, desvincula os jogadores e cancela convites pendentes. */
export function deleteTeam(team) {
  const db = getDb();

  for (const playerId of team.players) {
    if (db.players[playerId]?.[team.compKey] === team.key) {
      delete db.players[playerId][team.compKey];
      if (Object.keys(db.players[playerId]).length === 0) delete db.players[playerId];
    }
  }

  for (const [id, invite] of Object.entries(db.invites)) {
    if (invite.teamKey === team.key) delete db.invites[id];
  }

  for (const [compKey, list] of Object.entries(db.results ?? {})) {
    db.results[compKey] = list.filter(
      (result) => result.homeKey !== team.key && result.awayKey !== team.key,
    );
  }

  delete db.teams[team.key];
  save();
}

/* -------------------------------- convites -------------------------------- */

/** Cria um convite pendente (substitui convites antigos iguais). */
export function createInvite({ teamKey, compKey, managerId, targetId, guildId, channelId }) {
  const db = getDb();

  for (const [id, invite] of Object.entries(db.invites)) {
    if (invite.teamKey === teamKey && invite.targetId === targetId) delete db.invites[id];
  }

  const invite = {
    id: randomUUID().slice(0, 8),
    teamKey,
    compKey,
    managerId,
    targetId,
    guildId: guildId ?? null,
    channelId: channelId ?? null,
    createdAt: Date.now(),
    expiresAt: Date.now() + config.inviteTtlMs,
  };

  db.invites[invite.id] = invite;
  save();
  return invite;
}

export function getInvite(id) {
  return getDb().invites[id];
}

/** Convites pendentes de um time para uma pessoa. */
export function findInvites({ teamKey, targetId }) {
  return Object.values(getDb().invites).filter(
    (invite) => invite.teamKey === teamKey && invite.targetId === targetId,
  );
}

/** Guarda a mensagem do convite para poder editar/apagar depois. */
export function setInviteMessage(id, { channelId, messageId }) {
  const invite = getDb().invites[id];
  if (!invite) return undefined;

  invite.channelId = channelId;
  invite.messageId = messageId;
  save();
  return invite;
}

/** Apaga a mensagem do convite no Discord (se ela ainda existir). */
export async function deleteInviteMessage(client, invite) {
  if (!invite?.channelId || !invite?.messageId) return;

  const channel = await client.channels.fetch(invite.channelId).catch(() => null);
  if (!channel?.isTextBased?.()) return;

  const message = await channel.messages.fetch(invite.messageId).catch(() => null);
  await message?.delete().catch(() => {});
}

export function deleteInvite(id) {
  if (!getDb().invites[id]) return;
  delete getDb().invites[id];
  save();
}

/** Remove convites vencidos; retorna quantos saíram. */
export function sweepInvites() {
  const db = getDb();
  const now = Date.now();
  let removed = 0;

  for (const [id, invite] of Object.entries(db.invites)) {
    if (invite.expiresAt <= now) {
      delete db.invites[id];
      removed += 1;
    }
  }

  if (removed) save();
  return removed;
}
