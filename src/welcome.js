import { EmbedBuilder } from 'discord.js';
import { COLORS } from './config.js';
import { getDb } from './db.js';

export function parseColor(input) {
  if (typeof input === 'number' && Number.isInteger(input) && input >= 0 && input <= 0xffffff) {
    return input;
  }

  if (!input) return COLORS.gold;
  const clean = String(input).replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return COLORS.gold;
  return Number.parseInt(clean, 16);
}

function replacePlaceholders(text, member) {
  return String(text ?? '')
    .replaceAll('{usuario}', `<@${member.id}>`)
    .replaceAll('{nome}', member.user.username)
    .replaceAll('{servidor}', member.guild.name)
    .replaceAll('{membros}', String(member.guild.memberCount));
}

export function welcomeEmbed(settings, member) {
  const embed = new EmbedBuilder()
    .setColor(parseColor(settings.color))
    .setTitle(replacePlaceholders(settings.title || 'Bem-vindo(a)!', member).slice(0, 256))
    .setDescription(
      replacePlaceholders(
        settings.message || 'Seja bem-vindo(a) ao **{servidor}**, {usuario}!',
        member,
      ).slice(0, 4000),
    )
    .setThumbnail(member.user.displayAvatarURL({ size: 256 }))
    .setFooter({ text: `Membro nº ${member.guild.memberCount}` })
    .setTimestamp();

  if (settings.image) embed.setImage(settings.image);

  return embed;
}

/** Envia a mensagem de boas-vindas quando alguém entra. */
export async function sendWelcome(member) {
  const settings = getDb().welcome;
  if (!settings?.channelId) return;

  const channel =
    member.guild.channels.cache.get(settings.channelId) ??
    (await member.guild.channels.fetch(settings.channelId).catch(() => null));

  if (!channel?.isSendable?.()) return;

  await channel
    .send({ content: `${member}`, embeds: [welcomeEmbed(settings, member)] })
    .catch(() => {});
}
