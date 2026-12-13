import { randomUUID } from 'node:crypto';

const TTL = 15 * 60 * 1000;
const pending = new Map();

export function createPending(data) {
  const token = randomUUID().slice(0, 8);
  pending.set(token, { ...data, createdAt: Date.now() });
  sweepPending();
  return token;
}

export function takePending(token) {
  const data = pending.get(token);
  pending.delete(token);
  if (!data) return null;
  return Date.now() - data.createdAt > TTL ? null : data;
}

export function sweepPending() {
  const now = Date.now();
  for (const [token, data] of pending) {
    if (now - data.createdAt > TTL) pending.delete(token);
  }
}
