import { config } from './config.js';
import { defaultHoneypot } from './honeypot-defaults.js';

const SCHEMA_VERSION = 10;

function slugify(input) {
  return String(input)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * v1 -> v2: times passaram a existir dentro de uma competição (temporada).
 * Dados antigos viram times da primeira competição do config.
 */
export function migrate(db) {
  const patch = { teams: {}, players: {}, invites: {}, results: {}, panels: {}, version: SCHEMA_VERSION };
  const legacyComp = config.competitions[0]?.key ?? 'brasileirao';
  let changed = false;

  for (const [oldKey, team] of Object.entries(db.teams ?? {})) {
    const key = team.compKey ? team.key : `${legacyComp}:${oldKey}`;
    if (key !== oldKey) changed = true;
    if (!Array.isArray(team.assistantIds)) changed = true;
    patch.teams[key] = {
      ...team,
      key,
      compKey: team.compKey ?? legacyComp,
      assistantIds: Array.isArray(team.assistantIds) ? team.assistantIds : [],
    };
  }

  for (const [userId, link] of Object.entries(db.players ?? {})) {
    if (!link) continue;

    if (typeof link.teamKey === 'string') {
      // formato antigo: { teamKey: 'flamengo', joinedAt }
      patch.players[userId] = {
        [legacyComp]: link.teamKey.includes(':') ? link.teamKey : `${legacyComp}:${link.teamKey}`,
      };
      changed = true;
      continue;
    }

    patch.players[userId] = link;
  }

  for (const [id, invite] of Object.entries(db.invites ?? {})) {
    patch.invites[id] = {
      ...invite,
      compKey: invite.compKey ?? legacyComp,
      teamKey: invite.teamKey && !invite.teamKey.includes(':')
        ? `${legacyComp}:${slugify(invite.teamKey)}`
        : invite.teamKey,
    };
    if (!invite.compKey) changed = true;
  }

  if (db.version !== SCHEMA_VERSION) changed = true;

  // v2 -> v3: resultados e painéis de classificação
  patch.results = db.results ?? {};
  patch.panels = db.panels ?? {};

  // v3 -> v4: boas-vindas e dashboards
  patch.welcome = db.welcome ?? null;
  patch.dashboards = db.dashboards ?? [];

  // v4 -> v5: tickets
  patch.tickets = db.tickets ?? [];
  patch.ticketCounter = db.ticketCounter ?? 0;

  // v5 -> v6: agentes livres
  patch.freeAgents = db.freeAgents ?? {};

  // v6 -> v7: honeypot
  patch.honeypot = { ...defaultHoneypot(), ...(db.honeypot ?? {}) };

  // v7 -> v8: painéis de donos dos times
  patch.ownershipPanels = db.ownershipPanels ?? {};

  // v8 -> v9: configurações do servidor (ex.: cargo do /fechar-tudo)
  patch.settings = db.settings ?? {};

  // v9 -> v10: assistentes (assistant managers) por time
  // (normalizado no loop de times acima)

  return { db: { ...db, ...patch }, changed };
}
