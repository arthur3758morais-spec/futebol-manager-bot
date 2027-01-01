import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';

const COMPETITIONS_FILE = path.resolve('config', 'competitions.json');

function loadCompetitions() {
  try {
    const raw = JSON.parse(fs.readFileSync(COMPETITIONS_FILE, 'utf8'));
    if (!Array.isArray(raw) || raw.length === 0) throw new Error('lista vazia');

    const byKey = new Map(raw.map((comp) => [comp.key, comp]));

    return raw.map((comp) => {
      const inherited = comp.teamsFrom ? byKey.get(comp.teamsFrom)?.teams ?? [] : [];
      const teams = Array.isArray(comp.teams) && comp.teams.length ? comp.teams : inherited;
      return { ...comp, teams };
    });
  } catch (err) {
    console.error(`[config] não consegui ler ${COMPETITIONS_FILE}: ${err.message}`);
    return [];
  }
}

export const config = {
  token: process.env.DISCORD_TOKEN ?? '',
  clientId: process.env.CLIENT_ID ?? '',
  guildId: process.env.GUILD_ID ?? '',
  inviteTtlMs: Math.max(1, Number(process.env.INVITE_TTL_MINUTES ?? 15)) * 60_000,
  autoTeamRoles: (process.env.AUTO_TEAM_ROLES ?? 'true') !== 'false',
  rolePrefix: process.env.TEAM_ROLE_PREFIX ?? '⚽ ',
  assistantManagerRoleId: process.env.ASSISTANT_MANAGER_ROLE_ID ?? '',
  modLogChannelId: process.env.MOD_LOG_CHANNEL_ID ?? '',
  ticketCategoryId: process.env.TICKET_CATEGORY_ID ?? '',
  ticketStaffRoleId: process.env.TICKET_STAFF_ROLE_ID ?? '',
  ticketLogChannelId: process.env.TICKET_LOG_CHANNEL_ID ?? '',
  freeAgentChannelId: process.env.FREE_AGENT_CHANNEL_ID ?? '',
  freeAgentChannelName: process.env.FREE_AGENT_CHANNEL_NAME ?? 'free_agents',
  contractChannelId: process.env.CONTRACT_CHANNEL_ID ?? '',
  contractChannelName: process.env.CONTRACT_CHANNEL_NAME ?? 'contracts',
  adminIds: (process.env.ADMIN_IDS ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean),
  competitions: loadCompetitions(),
};

export const COLORS = {
  success: 0x2ecc71,
  danger: 0xe74c3c,
  neutral: 0x3498db,
  gold: 0xf1c40f,
};
