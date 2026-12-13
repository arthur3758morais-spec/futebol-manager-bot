import { getDb, save } from './db.js';
import { slugify } from './teams.js';

/** Posições usadas nos anúncios de agente livre. */
export const POSITIONS = [
  { key: 'GOL', name: 'Goleiro', emoji: '🧤' },
  { key: 'ZAG', name: 'Zagueiro', emoji: '🛡️' },
  { key: 'LAT', name: 'Lateral', emoji: '↔️' },
  { key: 'VOL', name: 'Volante', emoji: '⚙️' },
  { key: 'MEI', name: 'Meia', emoji: '🎯' },
  { key: 'PON', name: 'Ponta', emoji: '🏃' },
  { key: 'ATA', name: 'Atacante', emoji: '⚽' },
];

export function getPosition(input) {
  if (!input) return undefined;
  const key = slugify(input);

  return POSITIONS.find(
    (position) => slugify(position.key) === key || slugify(position.name) === key,
  );
}

export function getFreeAgent(userId) {
  return getDb().freeAgents?.[userId];
}

/** Publica ou atualiza o anúncio de agente livre do usuário. */
export function setFreeAgent(userId, positionKey) {
  const position = getPosition(positionKey);
  if (!position) return undefined;

  const db = getDb();
  db.freeAgents = db.freeAgents ?? {};

  const previous = db.freeAgents[userId];
  const now = Date.now();

  db.freeAgents[userId] = {
    position: position.key,
    createdAt: previous?.createdAt ?? now,
    updatedAt: now,
  };

  save();
  return db.freeAgents[userId];
}

/** Tira o usuário da lista; retorna true se ele estava nela. */
export function removeFreeAgent(userId) {
  const db = getDb();
  if (!db.freeAgents?.[userId]) return false;

  delete db.freeAgents[userId];
  if (Object.keys(db.freeAgents).length === 0) delete db.freeAgents;
  save();
  return true;
}

/** Agentes livres, opcionalmente filtrados por posição. */
export function listFreeAgents({ position } = {}) {
  const filter = position ? getPosition(position) : undefined;

  return Object.entries(getDb().freeAgents ?? {})
    .map(([userId, entry]) => ({ userId, ...entry }))
    .filter((entry) => !filter || entry.position === filter.key)
    .sort((a, b) => a.createdAt - b.createdAt || a.userId.localeCompare(b.userId));
}
