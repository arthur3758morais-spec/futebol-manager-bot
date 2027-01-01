import {
  getCompetition,
  getPlayerTeams,
  getStaffTeams,
} from './teams.js';

/**
 * Descobre qual time da competição o usuário gerencia (ou assiste).
 * Retorna { team } ou { error: 'none' | 'comp' | 'not-in-comp' | 'ambiguous', ... }.
 */
export function resolveManagerTeam(userId, compInput) {
  const teams = getStaffTeams(userId);
  if (teams.length === 0) return { error: 'none' };

  if (compInput) {
    const comp = getCompetition(compInput);
    if (!comp) return { error: 'comp' };

    const team = teams.find((t) => t.compKey === comp.key);
    return team ? { team } : { error: 'not-in-comp', comp };
  }

  if (teams.length === 1) return { team: teams[0] };
  return { error: 'ambiguous', teams };
}

/** Descobre em qual time do usuário (como jogador) a competição se aplica. */
export function resolvePlayerTeam(userId, compInput) {
  const teams = getPlayerTeams(userId);
  if (teams.length === 0) return { error: 'none' };

  if (compInput) {
    const comp = getCompetition(compInput);
    if (!comp) return { error: 'comp' };

    const team = teams.find((t) => t.compKey === comp.key);
    return team ? { team } : { error: 'not-in-comp', comp };
  }

  if (teams.length === 1) return { team: teams[0] };
  return { error: 'ambiguous', teams };
}
