import { randomUUID } from 'node:crypto';
import { EmbedBuilder } from 'discord.js';
import { COLORS } from './config.js';
import { getDb, save } from './db.js';
import { allTeams, competitions, getTeam } from './teams.js';
import { resultsOf } from './standings.js';

export function dashboardEmbed(guild) {
  const teams = allTeams();
  const comps = competitions();
  const withManager = teams.filter((team) => team.managerId);
  const active = comps.filter((comp) => teams.some((team) => team.compKey === comp.key));

  const recent = [];
  for (const comp of comps) {
    for (const result of resultsOf(comp.key)) recent.push({ comp, result });
  }
  recent.sort((a, b) => b.result.createdAt - a.result.createdAt);

  const results = recent.length;
  const last = recent.slice(0, 3).map(({ comp, result }) => {
    const home = getTeam(result.homeKey)?.short ?? getTeam(result.homeKey)?.name ?? '?';
    const away = getTeam(result.awayKey)?.short ?? getTeam(result.awayKey)?.name ?? '?';
    return `• ${home} ${result.homeGoals} × ${result.awayGoals} ${away} — ${comp.short}`;
  });

  const compLines = active.length
    ? active.map((comp) => `${comp.emoji} ${comp.name}`).join('\n')
    : 'Nenhuma ainda';

  return new EmbedBuilder()
    .setColor(COLORS.neutral)
    .setTitle(`📊 ${guild.name}`)
    .setDescription('**Painel do Futebol Manager**')
    .addFields(
      { name: 'Membros', value: String(guild.memberCount), inline: true },
      { name: 'Times', value: `${withManager.length} com manager`, inline: true },
      { name: 'Resultados', value: String(results), inline: true },
      { name: 'Competições ativas', value: compLines },
      { name: 'Últimos resultados', value: last.length ? last.join('\n') : 'Nenhum ainda' },
    )
    .setFooter({ text: 'Atualiza automaticamente' })
    .setTimestamp();
}

export function dashboardPanels() {
  return getDb().dashboards ?? [];
}

export async function createDashboard(guild, channel) {
  const db = getDb();
  db.dashboards = db.dashboards ?? [];

  const existing = db.dashboards.find((panel) => panel.channelId === channel.id);
  if (existing) {
    const message = await channel.messages.fetch(existing.messageId).catch(() => null);
    if (message) {
      await message.edit({ embeds: [dashboardEmbed(guild)] });
      return message;
    }
  }

  const message = await channel.send({ embeds: [dashboardEmbed(guild)] });

  if (existing) {
    existing.messageId = message.id;
  } else {
    db.dashboards.push({ id: randomUUID().slice(0, 8), channelId: channel.id, messageId: message.id });
  }

  save();
  return message;
}

export function removeDashboard(channelId) {
  const db = getDb();
  const before = db.dashboards?.length ?? 0;
  db.dashboards = (db.dashboards ?? []).filter((panel) => panel.channelId !== channelId);
  const removed = before - db.dashboards.length;
  if (removed) save();
  return removed;
}

/** Re-edita todos os dashboards (intervalo + ações). */
export async function refreshDashboards(client, guildId) {
  const db = getDb();
  const panels = db.dashboards ?? [];
  let changed = false;

  for (const panel of panels) {
    const channel = await client.channels.fetch(panel.channelId).catch(() => null);
    if (!channel?.isTextBased?.() || !channel.guild) continue;
    if (guildId && channel.guild.id !== guildId) continue;

    const message = await channel.messages.fetch(panel.messageId).catch(() => null);
    if (!message) {
      panel.missing = true;
      changed = true;
      continue;
    }

    await message.edit({ embeds: [dashboardEmbed(channel.guild)] }).catch(() => {});
  }

  if (changed) {
    db.dashboards = panels.filter((panel) => !panel.missing);
    save();
  }
}
