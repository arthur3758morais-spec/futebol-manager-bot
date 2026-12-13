const CUSTOM_EMOJI = /<a?:([A-Za-z0-9_~]+):(\d+)>/g;

const UNICODE = {
  goal: '⚽',
  assist: '🎯',
  yellow: '🟨',
  red: '🟥',
};

/** Mapa nome -> emoji do servidor (para trocar IDs de outro servidor pelos locais). */
export function buildEmojiIndex(guild) {
  const map = new Map();
  for (const emoji of guild?.emojis?.cache?.values?.() ?? []) map.set(emoji.name, emoji);
  return map;
}

export function emojiRef(index, name, fallback) {
  const emoji = index?.get?.(name);
  if (!emoji) return fallback;
  return `<${emoji.animated ? 'a' : ''}:${emoji.name}:${emoji.id}>`;
}

/** Troca <:Nome:id> de qualquer servidor pelo emoji local de mesmo nome. */
export function normalizeEmoji(text, index) {
  return String(text ?? '').replace(CUSTOM_EMOJI, (_whole, name) => {
    const local = index?.get?.(name) ?? (name === 'Maracana' ? index?.get?.('Trofeu') : undefined);
    if (!local) return '';
    return `<${local.animated ? 'a' : ''}:${local.name}:${local.id}>`;
  });
}

function countEvents(text, emojiName, unicode) {
  const custom = text.match(new RegExp(`<a?:${emojiName}:\\d+>`, 'g'))?.length ?? 0;
  const native = unicode ? text.split(unicode).length - 1 : 0;
  return custom + native;
}

function parsePlayerLine(line, side, teamKey, matcher) {
  const pipe = line.indexOf('|');
  const body = (pipe >= 0 ? line.slice(pipe + 1) : line).trim();
  if (!body) return null;

  // A nota pode vir antes ou depois dos emojis: "nome 7,0 ⚽" ou "nome ⚽ 7,0".
  let ratingMatch = body.match(/(?:^|\s)(\d{1,2}[.,]\d{1,2})(?=\s|$)/);
  if (!ratingMatch) ratingMatch = body.match(/(\d+(?:[.,]\d+)?)\s*$/);
  if (!ratingMatch) return null;

  const rating = Number(ratingMatch[1].replace(',', '.'));
  const start = ratingMatch.index + (ratingMatch[0].startsWith(' ') ? 1 : 0);
  const rest = `${body.slice(0, start)} ${body.slice(start + ratingMatch[1].length)}`.trim();

  const gk = /\(GK\)/i.test(rest);

  const goals = countEvents(body, 'Gol', UNICODE.goal);
  const assists = countEvents(body, 'assistencia', UNICODE.assist);
  const yellow = countEvents(body, 'YellowCard', UNICODE.yellow);
  const red = countEvents(body, 'RedCard', UNICODE.red);

  const name = rest
    .replace(/\(GK\)/gi, ' ')
    .replace(CUSTOM_EMOJI, ' ')
    .replace(/[⚽🎯🟨🟥]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (name.length < 2) return null;

  return {
    name,
    userId: matcher?.(name) ?? null,
    goals,
    assists,
    yellow,
    red,
    rating,
    gk,
    side,
    teamKey,
  };
}

/**
 * Lê o relatório colado (formato "INICIANDO 6 | jogador (GK) 7,0").
 * Primeiro bloco = time da casa, segundo = visitante.
 */
export function parseReport({ text, emojiIndex, matcher, homeTeam, awayTeam }) {
  const normalized = normalizeEmoji(text, emojiIndex);
  const lines = normalized.split(/\r?\n/);

  const arbIndex = lines.findIndex((line) => /arbitragem/i.test(line));
  const mentionsIndex = lines.findIndex((line) => /mentions/i.test(line));
  const limit = arbIndex >= 0 ? arbIndex : mentionsIndex >= 0 ? mentionsIndex : lines.length;

  const starts = [];
  lines.forEach((line, index) => {
    if (/iniciando/i.test(line)) starts.push(index);
  });

  const sections = [];
  if (starts.length) {
    starts.forEach((start, i) => {
      const end = i + 1 < starts.length ? starts[i + 1] : limit;
      sections.push(lines.slice(start + 1, end));
    });
  } else {
    sections.push(lines.slice(0, limit));
  }

  const players = [];
  sections.forEach((section, i) => {
    const side = i === 0 ? 'home' : 'away';
    const team = side === 'home' ? homeTeam : awayTeam;

    for (const line of section) {
      if (/arbitragem|mentions|iniciando/i.test(line)) continue;
      const player = parsePlayerLine(line, side, team?.key ?? null, matcher);
      if (player) players.push(player);
    }
  });

  const referees = [];
  if (arbIndex >= 0) {
    const end = mentionsIndex > arbIndex ? mentionsIndex : lines.length;
    for (const line of lines.slice(arbIndex + 1, end)) {
      const name = line
        .replace(CUSTOM_EMOJI, ' ')
        .replace(/[⚽🎯🟨🟥]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (name.length >= 2) referees.push(name);
    }
  }

  return { players, referees, sections: sections.length };
}

export function topPlayers(players, count = 3) {
  return [...players]
    .filter((player) => player.rating > 0)
    .sort(
      (a, b) =>
        b.rating - a.rating ||
        b.goals - a.goals ||
        b.assists - a.assists ||
        a.name.localeCompare(b.name, 'pt-BR'),
    )
    .slice(0, count);
}

function rating(value) {
  return value.toFixed(1).replace('.', ',');
}

function chunkLines(lines, max = 1900) {
  const chunks = [];
  let current = '';

  for (const line of lines) {
    if (!current) {
      current = line;
      continue;
    }

    if ((current + '\n' + line).length > max) {
      chunks.push(current);
      current = line;
    } else {
      current += '\n' + line;
    }
  }

  if (current) chunks.push(current);
  return chunks;
}

/** Monta as mensagens (texto puro) no estilo do relatório. */
export function formatReport({
  comp,
  phase,
  home,
  away,
  homeGoals,
  awayGoals,
  players,
  referees,
  emojiIndex,
}) {
  const trophy = emojiRef(emojiIndex, 'Trofeu', '🏆');
  const goal = emojiRef(emojiIndex, 'Gol', '⚽');
  const assist = emojiRef(emojiIndex, 'assistencia', '🎯');
  const yellow = emojiRef(emojiIndex, 'YellowCard', '🟨');
  const red = emojiRef(emojiIndex, 'RedCard', '🟥');
  const ref = emojiRef(emojiIndex, 'Referee', '🧑‍⚖️');
  const mvp = emojiRef(emojiIndex, 'MVP', '🏅');

  const lines = [`${trophy} | **${comp.name}**${phase ? ` — ${phase}` : ''}`];
  lines.push(`**${home.name} ${homeGoals} × ${awayGoals} ${away.name}**`);
  lines.push('');

  for (const side of ['home', 'away']) {
    const team = side === 'home' ? home : away;
    const list = players.filter((player) => player.side === side);

    lines.push(`**${team.name}**`);

    if (!list.length) {
      lines.push('_Sem estatísticas._');
    } else {
      for (const player of list) {
        const events = `${goal.repeat(player.goals)}${assist.repeat(player.assists)}${yellow.repeat(player.yellow)}${red.repeat(player.red)}`;
        const who = `**${player.name}**${player.gk ? ' (GK)' : ''}`;
        lines.push(events ? `${events} ${who} — ${rating(player.rating)}` : `${who} — ${rating(player.rating)}`);
      }
    }

    lines.push('');
  }

  if (referees.length) {
    lines.push(`${ref} **Arbitragem:** ${referees.join(', ')}`);
  }

  const best = topPlayers(players, 3);
  if (best.length) {
    const medals = ['🥇', '🥈', '🥉'];
    const first = best[0].userId ? `<@${best[0].userId}>` : `**${best[0].name}**`;
    lines.push(`${mvp} **MVP:** ${first} (${rating(best[0].rating)})`);

    best.slice(1).forEach((player, i) => {
      const who = player.userId ? `<@${player.userId}>` : `**${player.name}**`;
      lines.push(`${medals[i + 1]} ${who} (${rating(player.rating)})`);
    });
  }

  lines.push(`-# Tabela e artilharia atualizadas · ${comp.name}`);

  return chunkLines(lines);
}

/** Matcher de nomes do relatório -> ID do membro (username, apelido, display). */
export function buildMemberMatcher(members) {
  const normalize = (value) =>
    String(value ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');

  const map = new Map();

  for (const member of members?.values?.() ?? []) {
    const names = [member.user?.username, member.displayName, member.nickname].filter(Boolean);
    for (const name of names) {
      const key = normalize(name);
      if (key && !map.has(key)) map.set(key, member.id);
    }
  }

  return (name) => map.get(normalize(name)) ?? null;
}
