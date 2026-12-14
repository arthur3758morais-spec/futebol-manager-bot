import { EmbedBuilder, PermissionFlagsBits } from 'discord.js';
import { COLORS, config } from './config.js';
import { getDb, save } from './db.js';
import { HONEYPOT_ACTIONS, defaultHoneypot } from './honeypot-defaults.js';

const MAX_CAUGHT = 50;
const RECENT_TTL_MS = 10 * 60_000;
const recentlyCaught = new Map();

export function formatDuration(ms) {
  const minutes = Math.max(1, Math.round(ms / 60_000));
  if (minutes < 60) return `${minutes} min`;
  if (minutes % 1440 === 0) return `${minutes / 1440} dia(s)`;
  if (minutes % 60 === 0) return `${minutes / 60}h`;
  return `${Math.floor(minutes / 60)}h${minutes % 60}min`;
}

export function getHoneypot() {
  const db = getDb();
  db.honeypot = { ...defaultHoneypot(), ...(db.honeypot ?? {}) };
  return db.honeypot;
}

export function configureHoneypot({ channelId, logChannelId, action, timeoutMs }) {
  const honeypot = getHoneypot();

  if (channelId !== undefined) honeypot.channelId = channelId;
  if (logChannelId !== undefined) honeypot.logChannelId = logChannelId;
  if (HONEYPOT_ACTIONS.includes(action)) honeypot.action = action;

  if (Number.isFinite(timeoutMs) && timeoutMs > 0) {
    honeypot.timeoutMs = Math.min(timeoutMs, 28 * 24 * 60 * 60 * 1000);
  }

  save();
  return honeypot;
}

export function disableHoneypot() {
  const honeypot = getHoneypot();
  honeypot.channelId = null;
  save();
  return honeypot;
}

export function resetHoneypot() {
  const honeypot = getHoneypot();
  honeypot.total = 0;
  honeypot.caught = [];
  save();
  return honeypot;
}

/** Conta um membro pego (só a primeira vez de cada pessoa entra no total). */
export function recordCatch({ userId, userTag, action, timeoutMs, ok }) {
  const honeypot = getHoneypot();
  const alreadyCounted = honeypot.caught.some((entry) => entry.userId === userId);

  if (!alreadyCounted) honeypot.total += 1;

  honeypot.caught.unshift({
    userId,
    userTag,
    action,
    timeoutMs,
    ok,
    at: Date.now(),
  });

  if (honeypot.caught.length > MAX_CAUGHT) honeypot.caught.length = MAX_CAUGHT;

  save();
  return honeypot;
}

export function actionLabel(action, timeoutMs) {
  if (action === 'ban') return 'Banido';
  if (action === 'kick') return 'Expulso';
  return `Silenciado por ${formatDuration(timeoutMs)}`;
}

async function notifyUser(member, guildName, label) {
  const extra =
    'Se não foi você, troque a senha e ative a verificação em dois fatores. ' +
    'Depois fale com a staff do servidor.';

  await member
    .send({
      embeds: [
        new EmbedBuilder()
          .setColor(COLORS.danger)
          .setTitle('🚨 Sua conta pode ter sido comprometida')
          .setDescription(
            `Detectamos uma mensagem automática sua no canal armadilha do servidor ` +
              `**${guildName}**.\n\n**Ação aplicada:** ${label}\n\n${extra}`,
          )
          .setTimestamp(),
      ],
    })
    .catch(() => {});
}

async function sendLog(message, honeypot, member, label, ok, error) {
  const embed = new EmbedBuilder()
    .setColor(ok ? COLORS.danger : COLORS.neutral)
    .setTitle('🚨 Honeypot acionado')
    .setDescription(
      `<@${member.id}> (\`${member.user.tag}\`) enviou uma mensagem em <#${message.channelId}>.`,
    )
    .addFields(
      { name: 'Ação', value: label, inline: true },
      { name: 'Membros pegos', value: String(honeypot.total), inline: true },
    )
    .setFooter({ text: `ID: ${member.id}` })
    .setTimestamp();

  if (!ok) {
    embed.addFields({ name: '⚠️ Falha ao punir', value: String(error ?? 'erro desconhecido') });
  }

  const logChannelId = honeypot.logChannelId || config.modLogChannelId;

  if (logChannelId) {
    const channel = await message.client.channels.fetch(logChannelId).catch(() => null);
    if (channel?.isSendable?.()) {
      await channel.send({ embeds: [embed] }).catch(() => {});
      return;
    }
  }

  // Sem canal de log: avisa o dono do servidor por DM.
  const owner = await message.guild.fetchOwner().catch(() => null);
  await owner?.send({ embeds: [embed] }).catch(() => {});
}

/**
 * Chamado em toda mensagem do servidor. Só age se a mensagem cair no canal
 * configurado e o autor não for staff/bot.
 */
export async function handleHoneypotMessage(message) {
  if (!message.inGuild() || message.author?.bot) return;

  const honeypot = getHoneypot();
  if (!honeypot.channelId || message.channelId !== honeypot.channelId) return;

  const member =
    message.member ?? (await message.guild.members.fetch(message.author.id).catch(() => null));
  if (!member) return;

  // Staff e dono do servidor não entram na armadilha.
  if (member.id === message.guild.ownerId) return;
  if (member.permissions?.has(PermissionFlagsBits.Administrator)) return;
  if (member.permissions?.has(PermissionFlagsBits.ManageGuild)) return;

  const now = Date.now();
  const lastCaught = recentlyCaught.get(member.id);
  if (lastCaught && now - lastCaught < RECENT_TTL_MS) return;

  recentlyCaught.set(member.id, now);

  await message.delete().catch(() => {});

  const label = actionLabel(honeypot.action, honeypot.timeoutMs);
  await notifyUser(member, message.guild.name, label);

  let ok = true;
  let error = null;

  try {
    if (honeypot.action === 'ban') {
      await member.ban({ reason: 'Honeypot: mensagem no canal armadilha' });
    } else if (honeypot.action === 'kick') {
      await member.kick('Honeypot: mensagem no canal armadilha');
    } else {
      await member.timeout(honeypot.timeoutMs, 'Honeypot: mensagem no canal armadilha');
    }
  } catch (err) {
    ok = false;
    error = err.message;
    console.error('[honeypot] falha ao punir', member.user.tag, err.message);
  }

  const updated = recordCatch({
    userId: member.id,
    userTag: member.user.tag,
    action: honeypot.action,
    timeoutMs: honeypot.timeoutMs,
    ok,
  });

  await sendLog(message, updated, member, label, ok, error);
}
