import { resultsOf } from './standings.js';
import { getTeam } from './teams.js';

/** Soma gols/assistências dos relatórios lançados, por competição. */
export function topScorers(compKey) {
  const rows = new Map();

  for (const result of resultsOf(compKey)) {
    for (const player of result.report?.players ?? []) {
      const key = player.userId ?? `nome:${String(player.name).toLowerCase()}`;
      const row =
        rows.get(key) ??
        {
          key,
          name: player.name,
          userId: player.userId ?? null,
          teamKey: player.teamKey ?? null,
          goals: 0,
          assists: 0,
          matches: 0,
        };

      row.goals += player.goals ?? 0;
      row.assists += player.assists ?? 0;
      row.matches += 1;
      if (!row.teamKey && player.teamKey) row.teamKey = player.teamKey;

      rows.set(key, row);
    }
  }

  return [...rows.values()].sort(
    (a, b) =>
      b.goals - a.goals ||
      b.assists - a.assists ||
      a.name.localeCompare(b.name, 'pt-BR'),
  );
}

export function scorerBlock(compKey, limit = 15) {
  const rows = topScorers(compKey).slice(0, limit);

  if (!rows.length) {
    return '_Nenhum relatório com gols lançado ainda._';
  }

  const width = Math.max(4, ...rows.map((row) => row.name.length));
  const lines = [`#  ${'JOGADOR'.padEnd(width)}  TIME  G  A`];

  rows.forEach((row, index) => {
    lines.push(
      [
        String(index + 1).padStart(2),
        row.name.padEnd(width),
        (getTeam(row.teamKey)?.short ?? '---').padEnd(4),
        String(row.goals).padStart(2),
        String(row.assists).padStart(2),
      ].join(' '),
    );
  });

  return '```\n' + lines.join('\n') + '\n```';
}

/** Usado pelo dashboard para contar gols totais. */
export function totalGoals(compKey) {
  return resultsOf(compKey).reduce((sum, result) => sum + (result.homeGoals ?? 0) + (result.awayGoals ?? 0), 0);
}
