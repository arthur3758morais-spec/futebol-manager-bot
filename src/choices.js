import {
  competitions,
  getCompetition,
  getTeamInComp,
  teamKeyOf,
} from './teams.js';

export function competitionChoices(focused) {
  const query = String(focused ?? '').toLowerCase();

  return competitions()
    .filter(
      (comp) =>
        comp.name.toLowerCase().includes(query) ||
        comp.key.includes(query) ||
        comp.short.toLowerCase().includes(query),
    )
    .slice(0, 25)
    .map((comp) => ({
      name: `${comp.emoji} ${comp.name}`.slice(0, 100),
      value: comp.key,
    }));
}

/** Times de uma competição; `status` mostra se já tem manager. */
export function teamChoices(compKey, focused, { status = false } = {}) {
  const comp = getCompetition(compKey);
  if (!comp) return [];

  const query = String(focused ?? '').toLowerCase();

  return comp.teams
    .filter(
      (team) =>
        team.name.toLowerCase().includes(query) ||
        (team.short ?? '').toLowerCase().includes(query),
    )
    .slice(0, 25)
    .map((team) => {
      if (!status) return { name: team.name.slice(0, 100), value: team.name };

      const existing = getTeamInComp(comp.key, team.name);
      const label = existing?.managerId
        ? `${team.name} — ocupado`
        : `${team.name} — livre`;
      return { name: label.slice(0, 100), value: team.name };
    });
}

/** Todos os times de todas as competições (valor = chave única do time). */
export function allTeamChoices(focused) {  const query = String(focused ?? '').toLowerCase();
  const out = [];

  for (const comp of competitions()) {
    for (const team of comp.teams) {
      if (!team.name.toLowerCase().includes(query) && !(team.short ?? '').toLowerCase().includes(query)) {
        continue;
      }

      const key = teamKeyOf(comp.key, team.name);
      const existing = getTeamInComp(comp.key, team.name);
      const state = existing?.managerId ? 'ocupado' : 'livre';
      out.push({
        name: `${comp.emoji} ${team.name} — ${comp.short} (${state})`.slice(0, 100),
        value: key,
      });

      if (out.length >= 25) return out;
    }
  }

  return out;
}
