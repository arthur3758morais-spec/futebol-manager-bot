import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  addResult,
  computeStandings,
  removeLastResult,
  standingsBlock,
  teamStats,
} from '../src/standings.js';

// IMPORTANTE: usa um diretório separado para nunca tocar nos dados reais.
process.env.DATA_DIR = path.resolve('data-test');
fs.rmSync(process.env.DATA_DIR, { recursive: true, force: true });

const { load } = await import('../src/db.js');
const { migrate } = await import('../src/migrate.js');
const {
  addPlayer,
  competitions,
  createInvite,
  createTeam,
  deleteInvite,
  deleteTeam,
  getCompetition,
  getInvite,
  getManagerTeams,
  getPlayerTeam,
  getPlayerTeams,
  getTeamInComp,
  removePlayer,
  resolveTeamRef,
  sweepInvites,
  teamKeyOf,
} = await import('../src/teams.js');

load();

/* ------------------------------ configuração ----------------------------- */

const comps = competitions();
assert.equal(comps.length, 7, '7 competições');

const brasileirao = getCompetition('brasileirao');
const copaDoBrasil = getCompetition('copa-do-brasil');
const euro = getCompetition('euro');
const copa = getCompetition('copa-do-mundo');
const afcopa = getCompetition('afcopa');

assert.equal(brasileirao.teams.length, 20, 'Brasileirão com 20 clubes');
assert.equal(copaDoBrasil.teams.length, 20, 'Copa do Brasil herda os clubes');
assert.ok(euro.teams.some((t) => t.name === 'Portugal'), 'Euro tem seleções');
assert.ok(copa.teams.some((t) => t.name === 'Brasil'), 'Copa tem seleções');
assert.equal(afcopa.teams.length, 8, 'AFCOPA com 8 seleções');
assert.ok(afcopa.teams.some((t) => t.name === 'Marrocos'), 'AFCOPA tem seleções africanas');
assert.ok(afcopa.teams.some((t) => t.name === 'Brasil'), 'AFCOPA tem seleções das Américas');
for (const nome of ['Brasil', 'Canadá', 'Uruguai']) {
  assert.ok(afcopa.teams.some((t) => t.name === nome), `AFCOPA mantém ${nome}`);
}

assert.equal(getCompetition('Copa do Mundo'), copa, 'aceita nome');
assert.equal(getCompetition('copa-do-mundo'), copa, 'aceita key');
assert.equal(getCompetition('inexistente'), undefined);

/* --------------------------------- times --------------------------------- */

const flamengo = brasileirao.teams.find((t) => t.name === 'Flamengo');
const team = createTeam(brasileirao, flamengo, 'manager-1');

assert.equal(team.key, 'brasileirao:flamengo');
assert.equal(team.compKey, 'brasileirao');
assert.equal(getTeamInComp('brasileirao', 'flamengo').key, team.key);
assert.deepEqual(getManagerTeams('manager-1').map((t) => t.key), [team.key]);

addPlayer(team, 'user-1');
assert.equal(getPlayerTeam('user-1', 'brasileirao').key, team.key);
assert.equal(getPlayerTeam('user-1', 'copa-do-brasil'), undefined, 'competições são independentes');

// a mesma pessoa pode jogar em outra competição
const flamengo2 = copaDoBrasil.teams.find((t) => t.name === 'Flamengo');
const team2 = createTeam(copaDoBrasil, flamengo2, 'manager-2');
addPlayer(team2, 'user-1');

assert.equal(getPlayerTeams('user-1').length, 2);
assert.deepEqual(
  getPlayerTeams('user-1').map((t) => t.compKey).sort(),
  ['brasileirao', 'copa-do-brasil'],
);

/* -------------------------------- convites -------------------------------- */

const invite = createInvite({
  teamKey: team.key,
  compKey: 'brasileirao',
  managerId: 'manager-1',
  targetId: 'user-2',
  guildId: 'g1',
  channelId: 'c1',
});

assert.equal(getInvite(invite.id).compKey, 'brasileirao');
deleteInvite(invite.id);
assert.equal(getInvite(invite.id), undefined);

const expiring = createInvite({
  teamKey: team.key,
  compKey: 'brasileirao',
  managerId: 'manager-1',
  targetId: 'user-3',
});
getInvite(expiring.id).expiresAt = Date.now() - 1;
assert.equal(sweepInvites(), 1);

/* ------------------------------ referências ------------------------------- */

assert.equal(resolveTeamRef(teamKeyOf('brasileirao', 'Flamengo')).team.key, team.key);
assert.equal(resolveTeamRef(teamKeyOf('euro', 'Portugal')).catalogTeam.name, 'Portugal');
assert.equal(resolveTeamRef(teamKeyOf('euro', 'Portugal')).team, undefined, 'seleção livre');
assert.equal(resolveTeamRef('nada'), undefined);

/* ------------------------------ agentes livres --------------------------- */

const {
  MAX_POSITION_LENGTH,
  getFreeAgent,
  listFreeAgents,
  normalizePosition,
  removeFreeAgent,
  setFreeAgent,
  setFreeAgentMessage,
} = await import('../src/free-agents.js');

assert.equal(normalizePosition('  Atacante   rápido '), 'Atacante rápido', 'posição é livre');
assert.equal(normalizePosition('   '), undefined);
assert.equal(normalizePosition('x'.repeat(60)).length, MAX_POSITION_LENGTH);

assert.equal(getFreeAgent('user-9'), undefined);
const agent = setFreeAgent('user-9', 'Atacante', 'Jogo de segunda a sexta');
assert.equal(agent.position, 'Atacante');
assert.equal(agent.description, 'Jogo de segunda a sexta');
assert.equal(agent.createdAt, agent.updatedAt);
assert.equal(listFreeAgents().length, 1);

setFreeAgent('user-10', 'GK');
assert.equal(setFreeAgent('user-9', 'Ponta direita').createdAt, agent.createdAt, 'mantém a data');
assert.equal(getFreeAgent('user-9').description, null, 'atualização sem recado limpa o recado');
assert.equal(listFreeAgents({ position: 'ponta' }).length, 1);
assert.equal(listFreeAgents({ position: 'atac' }).length, 0);
assert.equal(listFreeAgents({ position: 'gol' }).length, 0);

setFreeAgentMessage('user-9', { channelId: 'canal-1', messageId: 'msg-1' });
assert.equal(getFreeAgent('user-9').messageId, 'msg-1');

const removedAgent = removeFreeAgent('user-9');
assert.equal(removedAgent.messageId, 'msg-1');
assert.equal(getFreeAgent('user-9'), undefined);
assert.equal(listFreeAgents().length, 1);
assert.equal(removeFreeAgent('user-9'), undefined);

/* --------------------------------- honeypot ------------------------------- */

const {
  actionLabel,
  configureHoneypot,
  disableHoneypot,
  getHoneypot,
  recordCatch,
  resetHoneypot,
} = await import('../src/honeypot.js');

assert.equal(getHoneypot().channelId, null);
assert.equal(getHoneypot().action, 'timeout');

configureHoneypot({
  channelId: 'canal-hp',
  logChannelId: 'canal-log',
  action: 'kick',
  timeoutMs: 60_000,
});
assert.equal(getHoneypot().channelId, 'canal-hp');
assert.equal(getHoneypot().logChannelId, 'canal-log');
assert.equal(getHoneypot().action, 'kick');

recordCatch({ userId: 'hacker-1', userTag: 'hacker#1', action: 'kick', timeoutMs: 0, ok: true });
recordCatch({ userId: 'hacker-1', userTag: 'hacker#1', action: 'kick', timeoutMs: 0, ok: true });
recordCatch({ userId: 'hacker-2', userTag: 'hacker#2', action: 'kick', timeoutMs: 0, ok: false });
assert.equal(getHoneypot().total, 2, 'só conta cada membro uma vez');
assert.equal(getHoneypot().caught.length, 3);
assert.equal(getHoneypot().caught[0].userId, 'hacker-2');

assert.equal(actionLabel('timeout', 86_400_000), 'Silenciado por 1 dia(s)');
assert.equal(actionLabel('kick', 0), 'Expulso');
assert.equal(actionLabel('ban', 0), 'Banido');

disableHoneypot();
assert.equal(getHoneypot().channelId, null);
assert.equal(getHoneypot().total, 2, 'desativar mantém a contagem');

resetHoneypot();
assert.equal(getHoneypot().total, 0);
assert.deepEqual(getHoneypot().caught, []);

/* ------------------------------ placar de donos --------------------------- */

const { ownershipEmbed } = await import('../src/ownership.js');

const ownedBrasileirao = brasileirao.teams.filter(
  (catalogTeam) => getTeamInComp('brasileirao', catalogTeam.name)?.managerId,
).length;
const placar = ownershipEmbed(brasileirao).data;

assert.ok(
  placar.description.includes(`**${ownedBrasileirao}/20 ownados**`),
  'placar mostra a contagem de ownados',
);
const flamengoOwner = getTeamInComp('brasileirao', 'Flamengo').managerId;
assert.ok(
  placar.description.includes(`Flamengo** — <@${flamengoOwner}>`),
  'time ownado mostra o dono',
);
assert.ok(placar.description.includes('Corinthians** — livre'), 'time sem dono aparece como livre');
assert.ok(placar.footer.text.includes('Atualiza automaticamente'));

/* --------------------------------- remoção -------------------------------- */

removePlayer(team, 'user-1');
assert.equal(getPlayerTeam('user-1', 'brasileirao'), undefined);
assert.equal(getPlayerTeam('user-1', 'copa-do-brasil').key, team2.key, 'outra competição intacta');

addPlayer(team, 'user-4');
deleteTeam(team);
assert.equal(getTeamInComp('brasileirao', 'Flamengo'), undefined);
assert.equal(getPlayerTeam('user-4', 'brasileirao'), undefined);

/* ------------------------------ classificação ----------------------------- */

const palmeiras = brasileirao.teams.find((t) => t.name === 'Palmeiras');
const santos = brasileirao.teams.find((t) => t.name === 'Santos');

const t1 = createTeam(brasileirao, flamengo, 'mgr-a');
const t2 = createTeam(brasileirao, palmeiras, 'mgr-b');
const t3 = createTeam(brasileirao, santos, 'mgr-c');

addResult({ compKey: 'brasileirao', homeKey: t1.key, awayKey: t2.key, homeGoals: 2, awayGoals: 1, createdBy: 'adm' });
addResult({ compKey: 'brasileirao', homeKey: t2.key, awayKey: t3.key, homeGoals: 0, awayGoals: 0, createdBy: 'adm' });

const table = computeStandings(brasileirao);
assert.equal(table.length, 3, 'tabela só com os times do Brasileirão');
assert.equal(table[0].key, t1.key);
assert.equal(table[0].points, 3);
assert.equal(table[0].played, 1);
assert.equal(table[0].wins, 1);
assert.equal(table[0].diff, 1);
assert.equal(table[1].key, t3.key, 'empate sobe pelo saldo');
assert.equal(table[1].points, 1);
assert.equal(table[2].key, t2.key);

assert.equal(teamStats('brasileirao', t1.key).position, 1);
assert.equal(teamStats('brasileirao', t2.key).row.points, 1);
assert.ok(standingsBlock(brasileirao).includes('FLA'), 'tabela mostra a sigla');

const removedResult = removeLastResult('brasileirao');
assert.equal(removedResult.homeKey, t2.key);
assert.equal(teamStats('brasileirao', t2.key).row.played, 1, 'só restou o jogo contra o Flamengo');

/* -------------------------------- migração -------------------------------- */

const legacy = {
  teams: {
    flamengo: { key: 'flamengo', name: 'Flamengo', short: 'FLA', managerId: 'm1', players: ['p1'], createdAt: 1 },
  },
  players: { p1: { teamKey: 'flamengo', joinedAt: 1 } },
  invites: {
    abc: { id: 'abc', teamKey: 'flamengo', managerId: 'm1', targetId: 'p2', expiresAt: 9_999_999_999_999 },
  },
};

const { db, changed } = migrate(legacy);
assert.ok(changed, 'migração marca alteração');
assert.equal(db.version, 8);
assert.ok(db.teams['brasileirao:flamengo'], 'time antigo vai para o Brasileirão');
assert.equal(db.teams['brasileirao:flamengo'].compKey, 'brasileirao');
assert.equal(db.players.p1.brasileirao, 'brasileirao:flamengo');
assert.equal(db.invites.abc.compKey, 'brasileirao');
assert.equal(db.invites.abc.teamKey, 'brasileirao:flamengo');
assert.equal(db.welcome, null);
assert.deepEqual(db.dashboards, []);
assert.deepEqual(db.tickets, []);
assert.equal(db.ticketCounter, 0);
assert.deepEqual(db.freeAgents, {});
assert.equal(db.honeypot.channelId, null);
assert.equal(db.honeypot.action, 'timeout');
assert.equal(db.honeypot.total, 0);
assert.deepEqual(db.honeypot.caught, []);
assert.deepEqual(db.ownershipPanels, {});

/* --------------------------- boas-vindas / cores -------------------------- */

const { parseColor } = await import('../src/welcome.js');
const { COLORS } = await import('../src/config.js');
assert.equal(parseColor('#2ecc71'), 0x2ecc71);
assert.equal(parseColor('2ecc71'), 0x2ecc71);
assert.equal(parseColor(0x123456), 0x123456);
assert.equal(parseColor(null), COLORS.gold);

/* --------------------------- relatório da partida ------------------------- */

const { formatReport, parseReport, topPlayers } = await import('../src/report.js');

const emojiIndex = new Map([
  ['Gol', { name: 'Gol', id: '1', animated: false }],
  ['assistencia', { name: 'assistencia', id: '2', animated: false }],
  ['YellowCard', { name: 'YellowCard', id: '3', animated: false }],
  ['RedCard', { name: 'RedCard', id: '4', animated: false }],
  ['Referee', { name: 'Referee', id: '5', animated: false }],
  ['MVP', { name: 'MVP', id: '6', animated: false }],
  ['Trofeu', { name: 'Trofeu', id: '7', animated: false }],
]);

const reportText = `COPA NEW ERA - QUARTAS DE FINAIS
12X1

INICIANDO 6
| nnnattttt (GK) 7,0
| davidisown 🎯🎯⚽⚽⚽⚽ 9,5
| sxvand1 7,0
| julimine1 ⚽⚽🎯⚽🎯⚽ 9.0
| ryanltn51 ⚽⚽⚽🎯🎯🎯⚽ 10,0
| kauan_chefegal 7,0
| aarthurcalegari 7,0 🎯 🎯 🎯

INICIANDO 6
| luck_abcdefhi (GK) 1,0
| miguelpf16 0,5
| vosif0 <:assistencia:999> <:YellowCard:999> 3,0
| chedow19 <:Gol:999> 6,0
| tutulopessss 4,0
| cj23457m 1,0
| scarcelloti 1,5

ARBITRAGEM
<:Referee:999> lutz910
<:Referee:999> JanelinhaPepeu114

MENTIONS
<:MVP:999> ryanltn51
🥈 davidisown
🥉 julimine1`;

const home = { key: 'brasileirao:flamengo', name: 'Flamengo', short: 'FLA' };
const away = { key: 'brasileirao:palmeiras', name: 'Palmeiras', short: 'PAL' };

const parsed = parseReport({ text: reportText, emojiIndex, homeTeam: home, awayTeam: away });
assert.equal(parsed.sections, 2);
assert.equal(parsed.players.length, 14, 'todos os jogadores lidos');
assert.equal(parsed.referees.length, 2);

const david = parsed.players.find((player) => player.name === 'davidisown');
assert.equal(david.goals, 4);
assert.equal(david.assists, 2);
assert.equal(david.rating, 9.5);
assert.equal(david.side, 'home');
assert.equal(david.teamKey, home.key);

const aarthur = parsed.players.find((player) => player.name === 'aarthurcalegari');
assert.equal(aarthur.rating, 7, 'nota antes dos emojis também funciona');
assert.equal(aarthur.assists, 3);

const vosif = parsed.players.find((player) => player.name === 'vosif0');
assert.equal(vosif.assists, 1);
assert.equal(vosif.yellow, 1);
assert.equal(vosif.side, 'away');

const chedow = parsed.players.find((player) => player.name === 'chedow19');
assert.equal(chedow.goals, 1);

const gk = parsed.players.find((player) => player.name === 'nnnattttt');
assert.equal(gk.gk, true);

assert.equal(topPlayers(parsed.players)[0].name, 'ryanltn51', 'MVP é a maior nota');

const messages = formatReport({
  comp: { name: 'Copa New Era' },
  phase: 'QUARTAS DE FINAIS',
  home,
  away,
  homeGoals: 12,
  awayGoals: 1,
  players: parsed.players,
  referees: parsed.referees,
  emojiIndex,
});

assert.ok(messages.length >= 1);
for (const message of messages) {
  assert.ok(message.length <= 1900, 'mensagem cabe no limite do Discord');
}

const full = messages.join('\n');
assert.ok(full.includes('12 × 1'));
assert.ok(full.includes('<:Trofeu:7>'));
assert.ok(full.includes('<:Gol:1>'));
assert.ok(full.includes('<:MVP:6>'));
assert.ok(full.includes('QUARTAS DE FINAIS'));
assert.ok(full.includes('lutz910'));

/* ------------------------------- artilharia ------------------------------- */

const { scorerBlock, topScorers } = await import('../src/scorers.js');

addResult({
  compKey: 'brasileirao',
  homeKey: t1.key,
  awayKey: t2.key,
  homeGoals: 2,
  awayGoals: 1,
  createdBy: 'adm',
  report: { phase: 'Teste', players: parsed.players, referees: parsed.referees, text: '' },
});

const scorers = topScorers('brasileirao');
assert.equal(scorers[0].name, 'ryanltn51', 'artilheiro pelos gols do relatório');
assert.equal(scorers[0].goals, 4);
assert.equal(scorers[0].assists, 3);
assert.ok(scorerBlock('brasileirao').includes('ryanltn51'));

/* --------------------------------- tickets -------------------------------- */

const { buildTranscript } = await import('../src/transcript.js');

const transcript = buildTranscript({
  guildName: 'PSAL',
  channelName: 'ticket-0001',
  number: 1,
  record: { userId: '1', userTag: 'fulano#0001', closedByTag: 'staff#0001', reason: 'teste' },
  messages: [
    {
      author: { tag: 'fulano#0001', bot: false },
      createdTimestamp: Date.now(),
      content: '<b>oi</b> & tchau',
      embeds: [],
      attachments: [],
    },
  ],
});

assert.ok(transcript.includes('&lt;b&gt;oi&lt;/b&gt; &amp; tchau'), 'transcript escapa HTML');
assert.ok(transcript.includes('Ticket #1'));
assert.ok(transcript.includes('fulano#0001'));

console.log('✅ smoke test ok');
