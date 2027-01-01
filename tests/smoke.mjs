import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ChannelType, PermissionFlagsBits } from 'discord.js';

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
  addAssistant,
  addPlayer,
  competitions,
  createInvite,
  createTeam,
  deleteInvite,
  deleteTeam,
  getAssistantIds,
  getAssistantTeams,
  getCompetition,
  getInvite,
  getManagerTeams,
  getPlayerTeam,
  getPlayerTeams,
  getStaffTeams,
  getTeamInComp,
  removeAssistant,
  removePlayer,
  resolveTeamRef,
  sweepInvites,
  teamKeyOf,
} = await import('../src/teams.js');
const { resolveManagerTeam } = await import('../src/resolve.js');

load();

/* ------------------------------ configuração ----------------------------- */

const comps = competitions();
assert.equal(comps.length, 1, 'só a AFCOPA');

const afcopa = getCompetition('afcopa');

assert.equal(afcopa.teams.length, 8, 'AFCOPA com 8 seleções');
assert.ok(afcopa.teams.some((t) => t.name === 'Marrocos'), 'AFCOPA tem seleções africanas');
assert.ok(afcopa.teams.some((t) => t.name === 'Brasil'), 'AFCOPA tem seleções das Américas');
for (const nome of ['Brasil', 'Canadá', 'Uruguai']) {
  assert.ok(afcopa.teams.some((t) => t.name === nome), `AFCOPA mantém ${nome}`);
}

assert.equal(getCompetition('AFCOPA'), afcopa, 'aceita nome');
assert.equal(getCompetition('afcopa'), afcopa, 'aceita key');
assert.equal(getCompetition('brasileirao'), undefined, 'outras competições saíram');
assert.equal(getCompetition('inexistente'), undefined);

/* --------------------------------- times --------------------------------- */

const brasil = afcopa.teams.find((t) => t.name === 'Brasil');
const team = createTeam(afcopa, brasil, 'manager-1');

assert.equal(team.key, 'afcopa:brasil');
assert.equal(team.compKey, 'afcopa');
assert.equal(getTeamInComp('afcopa', 'brasil').key, team.key);
assert.deepEqual(getManagerTeams('manager-1').map((t) => t.key), [team.key]);
assert.deepEqual(getAssistantIds(team), [], 'time novo começa sem assistentes');

/* --------------------------- assistant manager --------------------------- */

assert.equal(resolveManagerTeam('assist-1').error, 'none');

addAssistant(team, 'assist-1');
addAssistant(team, 'assist-1');
assert.deepEqual(getAssistantIds(team), ['assist-1'], 'não duplica assistente');
assert.deepEqual(getAssistantTeams('assist-1').map((t) => t.key), [team.key]);
assert.deepEqual(getStaffTeams('assist-1').map((t) => t.key), [team.key]);
assert.deepEqual(getManagerTeams('assist-1'), [], 'assistente não vira manager');
assert.equal(resolveManagerTeam('assist-1').team.key, team.key, 'assistente resolve o time');
assert.equal(resolveManagerTeam('assist-1', 'afcopa').team.key, team.key);
assert.equal(resolveManagerTeam('assist-1', 'inexistente').error, 'comp');

addAssistant(team, 'manager-1');
assert.deepEqual(
  getStaffTeams('manager-1').map((t) => t.key),
  [team.key],
  'manager e assistente no mesmo time não duplica',
);
removeAssistant(team, 'manager-1');

removeAssistant(team, 'assist-1');
assert.deepEqual(getAssistantIds(team), []);
assert.deepEqual(getAssistantTeams('assist-1'), []);
assert.equal(resolveManagerTeam('assist-1').error, 'none');

addAssistant(team, 'assist-1');

addPlayer(team, 'user-1');
assert.equal(getPlayerTeam('user-1', 'afcopa').key, team.key);
assert.equal(getPlayerTeam('user-1', 'brasileirao'), undefined, 'competição inexistente');

// outra seleção da mesma competição é independente
const canada = afcopa.teams.find((t) => t.name === 'Canadá');
const team2 = createTeam(afcopa, canada, 'manager-2');
addPlayer(team2, 'user-2');

assert.equal(getPlayerTeams('user-1').length, 1);
assert.equal(getPlayerTeams('user-2')[0].key, team2.key);
assert.equal(getPlayerTeams('user-2')[0].compKey, 'afcopa');

/* -------------------------------- convites -------------------------------- */

const invite = createInvite({
  teamKey: team.key,
  compKey: 'afcopa',
  managerId: 'manager-1',
  targetId: 'user-3',
  guildId: 'g1',
  channelId: 'c1',
});

assert.equal(getInvite(invite.id).compKey, 'afcopa');
deleteInvite(invite.id);
assert.equal(getInvite(invite.id), undefined);

const expiring = createInvite({
  teamKey: team.key,
  compKey: 'afcopa',
  managerId: 'manager-1',
  targetId: 'user-4',
});
getInvite(expiring.id).expiresAt = Date.now() - 1;
assert.equal(sweepInvites(), 1);

/* ------------------------------ referências ------------------------------- */

assert.equal(resolveTeamRef(teamKeyOf('afcopa', 'Brasil')).team.key, team.key);
assert.equal(resolveTeamRef(teamKeyOf('afcopa', 'Marrocos')).catalogTeam.name, 'Marrocos');
assert.equal(resolveTeamRef(teamKeyOf('afcopa', 'Marrocos')).team, undefined, 'seleção livre');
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

const ownedAfcopa = afcopa.teams.filter(
  (catalogTeam) => getTeamInComp('afcopa', catalogTeam.name)?.managerId,
).length;
const placar = ownershipEmbed(afcopa).data;

assert.equal(ownedAfcopa, 2, 'Brasil e Canadá ownados');
assert.ok(
  placar.description.includes(`**${ownedAfcopa}/8 ownados**`),
  'placar mostra a contagem de ownados',
);
const brasilOwner = getTeamInComp('afcopa', 'Brasil').managerId;
assert.ok(
  placar.description.includes(`Brasil** — <@${brasilOwner}>`),
  'time ownado mostra o dono',
);
assert.ok(placar.description.includes('Marrocos** — livre'), 'time sem dono aparece como livre');
assert.ok(placar.footer.text.includes('Atualiza automaticamente'));

/* --------------------------------- remoção -------------------------------- */

removePlayer(team, 'user-1');
assert.equal(getPlayerTeam('user-1', 'afcopa'), undefined);
assert.equal(getPlayerTeam('user-2', 'afcopa').key, team2.key, 'outro time intacto');

addPlayer(team, 'user-4');
deleteTeam(team);
assert.equal(getTeamInComp('afcopa', 'Brasil'), undefined);
assert.equal(getPlayerTeam('user-4', 'afcopa'), undefined);

deleteTeam(team2);
assert.equal(getTeamInComp('afcopa', 'Canadá'), undefined);

/* ------------------------------ classificação ----------------------------- */

const argentina = afcopa.teams.find((t) => t.name === 'Argentina');
const uruguai = afcopa.teams.find((t) => t.name === 'Uruguai');
const nigeria = afcopa.teams.find((t) => t.name === 'Nigéria');

const t1 = createTeam(afcopa, argentina, 'mgr-a');
const t2 = createTeam(afcopa, uruguai, 'mgr-b');
const t3 = createTeam(afcopa, nigeria, 'mgr-c');
addAssistant(t1, 'assist-reset');

addResult({ compKey: 'afcopa', homeKey: t1.key, awayKey: t2.key, homeGoals: 2, awayGoals: 1, createdBy: 'adm' });
addResult({ compKey: 'afcopa', homeKey: t2.key, awayKey: t3.key, homeGoals: 0, awayGoals: 0, createdBy: 'adm' });

const table = computeStandings(afcopa);
assert.equal(table.length, 3, 'tabela só com os times criados');
assert.equal(table[0].key, t1.key);
assert.equal(table[0].points, 3);
assert.equal(table[0].played, 1);
assert.equal(table[0].wins, 1);
assert.equal(table[0].diff, 1);
assert.equal(table[1].key, t3.key, 'empate sobe pelo saldo');
assert.equal(table[1].points, 1);
assert.equal(table[2].key, t2.key);

assert.equal(teamStats('afcopa', t1.key).position, 1);
assert.equal(teamStats('afcopa', t2.key).row.points, 1);
assert.ok(standingsBlock(afcopa).includes('ARG'), 'tabela mostra a sigla');

const removedResult = removeLastResult('afcopa');
assert.equal(removedResult.homeKey, t2.key);
assert.equal(teamStats('afcopa', t2.key).row.played, 1, 'só restou o jogo contra a Argentina');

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
assert.equal(db.version, 10);
assert.ok(db.teams['afcopa:flamengo'], 'time antigo vai para a competição padrão');
assert.equal(db.teams['afcopa:flamengo'].compKey, 'afcopa');
assert.deepEqual(db.teams['afcopa:flamengo'].assistantIds, [], 'time antigo ganha lista de assistentes');
assert.equal(db.players.p1.afcopa, 'afcopa:flamengo');
assert.equal(db.invites.abc.compKey, 'afcopa');
assert.equal(db.invites.abc.teamKey, 'afcopa:flamengo');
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

const home = { key: 'afcopa:brasil', name: 'Brasil', short: 'BRA' };
const away = { key: 'afcopa:argentina', name: 'Argentina', short: 'ARG' };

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
  compKey: 'afcopa',
  homeKey: t1.key,
  awayKey: t2.key,
  homeGoals: 2,
  awayGoals: 1,
  createdBy: 'adm',
  report: { phase: 'Teste', players: parsed.players, referees: parsed.referees, text: '' },
});

const scorers = topScorers('afcopa');
assert.equal(scorers[0].name, 'ryanltn51', 'artilheiro pelos gols do relatório');
assert.equal(scorers[0].goals, 4);
assert.equal(scorers[0].assists, 3);
assert.ok(scorerBlock('afcopa').includes('ryanltn51'));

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

/* ------------------------------ reset AFCOPA ------------------------------ */

const { resetCompetition } = await import('../src/reset.js');
const { getDb } = await import('../src/db.js');

const reset = resetCompetition('afcopa');
assert.ok(reset.teams.length >= 3, 'reset remove todos os times da AFCOPA');
assert.deepEqual(
  reset.teams.find((t) => t.name === 'Argentina').assistantIds,
  ['assist-reset'],
  'reset devolve os assistentes para remover o cargo',
);
assert.deepEqual(getAssistantTeams('assist-reset'), [], 'assistentes ficam sem time no reset');
assert.ok(reset.resultsRemoved > 0, 'reset remove os resultados da AFCOPA');
assert.equal(getTeamInComp('afcopa', 'Brasil'), undefined, 'Brasil fica livre');
assert.equal(getTeamInComp('afcopa', 'Argentina'), undefined, 'Argentina fica livre');
assert.equal(getPlayerTeams('user-2').length, 0, 'jogadores ficam desvinculados');
assert.equal(getDb().results.afcopa.length, 0, 'tabela da AFCOPA fica zerada');
assert.equal(resetCompetition('inexistente'), null, 'competição inválida retorna null');

/* ------------------------- fechar-tudo (canais) ------------------------- */

const { canUseCloseEverything } = await import('../src/permissions.js');

const fakeInteraction = ({ manageChannels = false, manageGuild = false }) => ({
  inGuild: () => true,
  user: { id: 'some-user' },
  memberPermissions: {
    has: (perm) =>
      perm === PermissionFlagsBits.ManageChannels
        ? manageChannels
        : perm === PermissionFlagsBits.ManageGuild
          ? manageGuild
          : false,
  },
});

assert.equal(canUseCloseEverything(fakeInteraction({ manageChannels: true })), true);
assert.equal(canUseCloseEverything(fakeInteraction({ manageGuild: true })), true, 'admin sempre pode');
assert.equal(canUseCloseEverything(fakeInteraction({})), false);

const { allClosableChannelIds } = await import('../src/channel-close.js');
const fakeGuild = {
  channels: {
    cache: new Map([
      ['c1', { id: 'c1', type: ChannelType.GuildText, rawPosition: 2, isDMBased: () => false }],
      ['c2', { id: 'c2', type: ChannelType.GuildVoice, rawPosition: 1, isDMBased: () => false }],
      ['c3', { id: 'c3', type: ChannelType.GuildAnnouncement, rawPosition: 0, isDMBased: () => false }],
    ]),
  },
};
assert.deepEqual(allClosableChannelIds(fakeGuild), ['c3', 'c1'], 'pega só canais de texto, em ordem');

/* ------------------------- ver-canais (cargo só vê) ------------------------- */

const { allViewableChannelIds, VIEW_ROLE_OPTIONS } = await import('../src/channel-view.js');

assert.deepEqual(allViewableChannelIds(fakeGuild), ['c3', 'c1'], 'ver-canais lista canais de texto em ordem');
assert.equal(allViewableChannelIds(fakeGuild).includes('c2'), false, 'não inclui canal de voz');

assert.equal(VIEW_ROLE_OPTIONS.ViewChannel, true, 'cargo vê o canal');
assert.equal(VIEW_ROLE_OPTIONS.ReadMessageHistory, true, 'cargo lê o histórico');
assert.equal(VIEW_ROLE_OPTIONS.SendMessages, false, 'cargo não envia mensagens');
assert.equal(VIEW_ROLE_OPTIONS.ManageChannels, false, 'cargo não gerencia o canal');
assert.equal(VIEW_ROLE_OPTIONS.ManageRoles, false, 'cargo não altera permissões');
assert.equal(VIEW_ROLE_OPTIONS.ManageMessages, false, 'cargo não apaga mensagens');
assert.equal(VIEW_ROLE_OPTIONS.ManageWebhooks, false, 'cargo não gerencia webhooks');
assert.ok(
  Object.values(VIEW_ROLE_OPTIONS).every((value) => typeof value === 'boolean'),
  'opções de overwrite válidas',
);

console.log('✅ smoke test ok');
