import { EmbedBuilder } from 'discord.js';
import { COLORS } from './config.js';
import { getDb, save } from './db.js';
import { getCompetition } from './teams.js';
import { standingsBlock } from './standings.js';

export function tableEmbed(comp) {
  return new EmbedBuilder()
    .setColor(comp.kind === 'selecao' ? COLORS.gold : COLORS.neutral)
    .setTitle(`${comp.emoji} ${comp.name} — Classificação`)
    .setDescription(standingsBlock(comp))
    .setFooter({ text: 'Atualiza automaticamente a cada resultado' })
    .setTimestamp();
}

async function findMessage(client, panel) {
  const channel =
    client.channels.cache.get(panel.channelId) ??
    (await client.channels.fetch(panel.channelId).catch(() => null));

  if (!channel?.isTextBased?.()) return null;
  return (await channel.messages.fetch(panel.messageId).catch(() => null)) ?? null;
}

/** Cria (ou reaproveita) o painel fixo da competição no canal da interação. */
export async function sendPanel(interaction, comp) {
  const db = getDb();
  db.panels = db.panels ?? {};

  const existing = db.panels[comp.key];
  if (existing) {
    const message = await findMessage(interaction.client, existing);
    if (message) {
      await message.edit({ embeds: [tableEmbed(comp)] });
      return message;
    }
  }

  const message = await interaction.channel.send({ embeds: [tableEmbed(comp)] });

  db.panels[comp.key] = { channelId: message.channelId, messageId: message.id };
  save();
  return message;
}

/** Edita o painel da competição depois de um resultado novo. */
export async function refreshPanels(client, compKey) {
  const db = getDb();
  const panel = db.panels?.[compKey];
  if (!panel) return;

  const comp = getCompetition(compKey);
  if (!comp) return;

  const message = await findMessage(client, panel);
  if (!message) {
    delete db.panels[compKey];
    save();
    return;
  }

  await message.edit({ embeds: [tableEmbed(comp)] }).catch(() => {});
}
