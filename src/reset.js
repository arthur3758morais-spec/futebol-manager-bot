import { getDb, save } from './db.js';
import { allTeams, getCompetition } from './teams.js';

/**
 * Zera uma competição: remove todos os times (junto com managers e jogadores),
 * os vínculos dos jogadores, convites pendentes e resultados lançados.
 * Os cargos no Discord e as mensagens dos convites são tratados pelo comando.
 */
export function resetCompetition(compKey) {
  const comp = getCompetition(compKey);
  if (!comp) return null;

  const db = getDb();
  const teams = allTeams().filter((team) => team.compKey === compKey);

  const removedTeams = teams.map((team) => ({
    key: team.key,
    name: team.name,
    managerId: team.managerId ?? null,
    assistantIds: [...(team.assistantIds ?? [])],
    players: [...(team.players ?? [])],
  }));

  const removedInvites = [];
  db.invites = db.invites ?? {};
  for (const [id, invite] of Object.entries(db.invites)) {
    if (invite.compKey === compKey) {
      removedInvites.push(invite);
      delete db.invites[id];
    }
  }

  const removedPlayers = new Set();

  for (const team of teams) {
    for (const playerId of team.players ?? []) {
      const links = db.players?.[playerId];
      if (links?.[compKey] === team.key) {
        delete links[compKey];
        removedPlayers.add(playerId);
        if (Object.keys(links).length === 0) delete db.players[playerId];
      }
    }
    delete db.teams[team.key];
  }

  // Garante que não sobrou nenhum vínculo órfão de jogador com essa competição.
  for (const [userId, links] of Object.entries(db.players ?? {})) {
    if (links && Object.prototype.hasOwnProperty.call(links, compKey)) {
      delete links[compKey];
      removedPlayers.add(userId);
      if (Object.keys(links).length === 0) delete db.players[userId];
    }
  }

  const resultsRemoved = (db.results?.[compKey] ?? []).length;
  db.results = db.results ?? {};
  db.results[compKey] = [];

  save();

  return {
    compKey,
    compName: comp.name,
    teams: removedTeams,
    players: removedPlayers.size,
    invites: removedInvites,
    resultsRemoved,
  };
}
