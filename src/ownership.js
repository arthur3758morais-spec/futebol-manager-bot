import { EmbedBuilder } from 'discord.js';
import { COLORS } from './config.js';
import { getDb, save } from './db.js';
import { getCompetition, getTeamInComp } from './teams.js';

/** Embed com todos os times da competição marcando quem tem dono (ownado). */
export function ownershipEmbed(comp) {
  let owned = 0;

  const lines = comp.teams.map((catalogTeam) => {
    const team = getTeamInComp(comp.key, catalogTeam.name);

    if (!team?.managerId) return `⬜ **${catalogTeam.name}** — livre`;

    owned += 1;
    return `🟩 **${catalogTeam.name}** — <@${team.managerId}>`;
  });

  return new EmbedBuilder()
    .setColor(comp.kind === 'selecao' ? COLORS.gold : COLORS.neutral)
    .setTitle(`${comp.emoji} ${comp.name} — Times`)
    .setDescription(`**${owned}/${comp.teams.length} ownados**\n\n${lines.join('\n')}`)
    .setFooter({ text: 'Atualiza automaticamente quando alguém vira dono de um time' })
    .setTimestamp();
}

async function findMessage(client, panel) {
  const channel =
    client.channels.cache.get(panel.channelId) ??
    (await client.channels.fetch(panel.channelId).catch(() => null));

  if (!channel?.isTextBased?.()) return null;
  return (await channel.messages.fetch(panel.messageId).catch(() => null)) ?? null;
}

/** Cria (ou reaproveita) o painel fixo de donos da competição no canal atual. */
export async function sendOwnershipPanel(interaction, comp) {
  const db = getDb();
  db.ownershipPanels = db.ownershipPanels ?? {};

  const existing = db.ownershipPanels[comp.key];
  if (existing) {
    const message = await findMessage(interaction.client, existing);
    if (message) {
      await message.edit({ embeds: [ownershipEmbed(comp)] });
      return message;
    }
  }

  const message = await interaction.channel.send({ embeds: [ownershipEmbed(comp)] });

  db.ownershipPanels[comp.key] = { channelId: message.channelId, messageId: message.id };
  save();
  return message;
}

/** Edita os painéis depois de um time ser entregue/removido. */
export async function refreshOwnershipPanels(client, compKey) {
  const db = getDb();
  const panels = db.ownershipPanels ?? {};
  const keys = compKey ? [compKey] : Object.keys(panels);
  let changed = false;

  for (const key of keys) {
    const panel = panels[key];
    if (!panel) continue;

    const comp = getCompetition(key);
    if (!comp) continue;

    const message = await findMessage(client, panel);
    if (!message) {
      delete panels[key];
      changed = true;
      continue;
    }

    await message.edit({ embeds: [ownershipEmbed(comp)] }).catch(() => {});
  }

  if (changed) save();
}
