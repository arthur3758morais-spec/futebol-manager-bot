import { config } from './config.js';
import { getDb, save } from './db.js';
import { slugify } from './teams.js';

export const MAX_POSITION_LENGTH = 40;
export const MAX_DESCRIPTION_LENGTH = 200;

/** Deixa a posição digitada livre, só arrumando espaços e limitando o tamanho. */
export function normalizePosition(input) {
  const text = String(input ?? '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!text) return undefined;
  return text.slice(0, MAX_POSITION_LENGTH);
}

export function normalizeDescription(input) {
  const text = String(input ?? '')
    .replace(/\r\n/g, '\n')
    .trim();

  if (!text) return null;
  return text.slice(0, MAX_DESCRIPTION_LENGTH);
}

export function getFreeAgent(userId) {
  return getDb().freeAgents?.[userId];
}

/** Publica ou atualiza o anúncio de agente livre do usuário. */
export function setFreeAgent(userId, positionInput, descriptionInput) {
  const position = normalizePosition(positionInput);
  if (!position) return undefined;

  const db = getDb();
  db.freeAgents = db.freeAgents ?? {};

  const previous = db.freeAgents[userId];
  const now = Date.now();

  db.freeAgents[userId] = {
    position,
    description: normalizeDescription(descriptionInput),
    createdAt: previous?.createdAt ?? now,
    updatedAt: now,
    channelId: previous?.channelId,
    messageId: previous?.messageId,
  };

  save();
  return db.freeAgents[userId];
}

/** Guarda onde o anúncio foi postado, para poder editar/apagar depois. */
export function setFreeAgentMessage(userId, { channelId, messageId }) {
  const entry = getDb().freeAgents?.[userId];
  if (!entry) return undefined;

  entry.channelId = channelId;
  entry.messageId = messageId;
  save();
  return entry;
}

/** Tira o usuário da lista; retorna o anúncio removido (ou undefined). */
export function removeFreeAgent(userId) {
  const db = getDb();
  const entry = db.freeAgents?.[userId];
  if (!entry) return undefined;

  delete db.freeAgents[userId];
  if (Object.keys(db.freeAgents).length === 0) delete db.freeAgents;
  save();
  return entry;
}

/** Agentes livres, opcionalmente filtrados por um trecho da posição. */
export function listFreeAgents({ position } = {}) {
  const query = slugify(position ?? '');

  return Object.entries(getDb().freeAgents ?? {})
    .map(([userId, entry]) => ({ userId, ...entry }))
    .filter((entry) => !query || slugify(entry.position ?? '').includes(query))
    .sort((a, b) => a.createdAt - b.createdAt || a.userId.localeCompare(b.userId));
}

/** Acha o canal #free_agents (ID no .env ou pelo nome). */
export function resolveFreeAgentChannel(guild) {
  if (!guild) return undefined;

  if (config.freeAgentChannelId) {
    const byId = guild.channels.cache.get(config.freeAgentChannelId);
    if (byId?.isSendable?.()) return byId;
  }

  const name = (config.freeAgentChannelName || 'free_agents').toLowerCase();

  return guild.channels.cache.find(
    (channel) => channel.name?.toLowerCase() === name && channel.isSendable?.(),
  );
}

/** Apaga o anúncio antigo (se ainda existir). */
export async function deleteFreeAgentAnnouncement(client, entry) {
  if (!entry?.channelId || !entry?.messageId) return;

  try {
    const channel = await client.channels.fetch(entry.channelId).catch(() => null);
    if (!channel?.isSendable?.()) return;

    const message = await channel.messages.fetch(entry.messageId).catch(() => null);
    await message?.delete().catch(() => {});
  } catch {
    // anúncio já foi apagado ou o bot perdeu acesso ao canal
  }
}
