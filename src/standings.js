import { randomUUID } from 'node:crypto';
import { getDb, save } from './db.js';
import { getTeam } from './teams.js';

export function resultsOf(compKey) {
  return getDb().results?.[compKey] ?? [];
}

export function addResult({ compKey, homeKey, awayKey, homeGoals, awayGoals, createdBy, report = null }) {
  const db = getDb();
  db.results = db.results ?? {};
  db.results[compKey] = db.results[compKey] ?? [];

  const result = {
    id: randomUUID().slice(0, 8),
    homeKey,
    awayKey,
    homeGoals,
    awayGoals,
    createdBy,
    createdAt: Date.now(),
    report,
  };

  db.results[compKey].push(result);
  save();
  return result;
}

export function removeLastResult(compKey) {
  const list = getDb().results?.[compKey];
  if (!list?.length) return null;

  const removed = list.pop();
  save();
  return removed;
}

function emptyRow(key) {
  const team = getTeam(key);
  return {
    key,
    name: team?.name ?? key,
    short: team?.short ?? null,
    played: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    points: 0,
    diff: 0,
  };
}

/** Monta a classificação da competição a partir dos resultados lançados. */
export function computeStandings(comp) {
  const rows = new Map();
  const ensure = (key) => {
    if (!rows.has(key)) rows.set(key, emptyRow(key));
    return rows.get(key);
  };

  for (const team of Object.values(getDb().teams)) {
    if (team.compKey === comp.key) ensure(team.key);
  }

  for (const result of resultsOf(comp.key)) {
    const home = ensure(result.homeKey);
    const away = ensure(result.awayKey);

    home.played += 1;
    away.played += 1;
    home.goalsFor += result.homeGoals;
    home.goalsAgainst += result.awayGoals;
    away.goalsFor += result.awayGoals;
    away.goalsAgainst += result.homeGoals;

    if (result.homeGoals > result.awayGoals) {
      home.wins += 1;
      home.points += 3;
      away.losses += 1;
    } else if (result.homeGoals < result.awayGoals) {
      away.wins += 1;
      away.points += 3;
      home.losses += 1;
    } else {
      home.draws += 1;
      away.draws += 1;
      home.points += 1;
      away.points += 1;
    }
  }

  return [...rows.values()]
    .map((row) => ({ ...row, diff: row.goalsFor - row.goalsAgainst }))
    .sort(
      (a, b) =>
        b.points - a.points ||
        b.wins - a.wins ||
        b.diff - a.diff ||
        b.goalsFor - a.goalsFor ||
        a.name.localeCompare(b.name, 'pt-BR'),
    );
}

export function teamStats(compKey, teamKey) {
  const table = computeStandings({ key: compKey });
  const index = table.findIndex((row) => row.key === teamKey);
  if (index === -1) return null;

  return { position: index + 1, total: table.length, row: table[index] };
}

function label(row) {
  return row.short ? row.short : row.name.slice(0, 12);
}

/** Texto monoespaçado da tabela. */
export function standingsBlock(comp) {
  const rows = computeStandings(comp);

  if (rows.length === 0) return '_Nenhum time atribuído ainda._';

  const width = Math.max(3, ...rows.map((row) => label(row).length));
  const lines = [`#  ${'TIME'.padEnd(width)}  P  J  V  E  D  GP GC  SG`];

  rows.forEach((row, index) => {
    lines.push(
      [
        String(index + 1).padStart(2),
        label(row).padEnd(width),
        String(row.points).padStart(2),
        String(row.played).padStart(2),
        String(row.wins).padStart(2),
        String(row.draws).padStart(2),
        String(row.losses).padStart(2),
        String(row.goalsFor).padStart(2),
        String(row.goalsAgainst).padStart(2),
        `${row.diff >= 0 ? '+' : ''}${row.diff}`.padStart(3),
      ].join(' '),
    );
  });

  return '```\n' + lines.join('\n') + '\n```';
}
