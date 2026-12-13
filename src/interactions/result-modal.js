import { MessageFlags } from 'discord.js';
import { refreshDashboards } from '../dashboard.js';
import { refreshPanels } from '../panels.js';
import { takePending } from '../pending-results.js';
import {
  buildEmojiIndex,
  buildMemberMatcher,
  formatReport,
  parseReport,
} from '../report.js';
import { addResult } from '../standings.js';
import { getCompetition, getTeam } from '../teams.js';

export async function handleResultModal(interaction) {
  const token = interaction.customId.slice('resultado:'.length);
  const pending = takePending(token);

  if (!pending) {
    return interaction.reply({
      content: '⌛ Esse formulário expirou. Rode `/resultado` de novo.',
      flags: MessageFlags.Ephemeral,
    });
  }

  if (pending.userId !== interaction.user.id) {
    return interaction.reply({
      content: '❌ Só quem rodou `/resultado` pode enviar este formulário.',
      flags: MessageFlags.Ephemeral,
    });
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const comp = getCompetition(pending.compKey);
  const home = getTeam(pending.homeKey);
  const away = getTeam(pending.awayKey);

  if (!comp || !home || !away) {
    return interaction.editReply({
      content: '❌ O time ou a competição foi removido antes de você enviar. Rode `/resultado` de novo.',
    });
  }

  if (!interaction.channel?.isSendable?.()) {
    return interaction.editReply({ content: '❌ Não consigo enviar mensagens neste canal.' });
  }

  const text = interaction.fields.getTextInputValue('relatorio') ?? '';
  const phase = (interaction.fields.getTextInputValue('fase') ?? '').trim();

  const members = await interaction.guild.members.fetch().catch(() => interaction.guild.members.cache);
  const emojiIndex = buildEmojiIndex(interaction.guild);
  const matcher = buildMemberMatcher(members);

  const { players, referees, sections } = parseReport({
    text,
    emojiIndex,
    matcher,
    homeTeam: home,
    awayTeam: away,
  });

  addResult({
    compKey: comp.key,
    homeKey: home.key,
    awayKey: away.key,
    homeGoals: pending.homeGoals,
    awayGoals: pending.awayGoals,
    createdBy: interaction.user.id,
    report: { phase, players, referees, text },
  });

  await refreshPanels(interaction.client, comp.key);
  await refreshDashboards(interaction.client, interaction.guildId).catch(() => {});

  const messages = formatReport({
    comp,
    phase,
    home,
    away,
    homeGoals: pending.homeGoals,
    awayGoals: pending.awayGoals,
    players,
    referees,
    emojiIndex,
  });

  for (const content of messages) {
    await interaction.channel.send({ content, allowedMentions: { parse: [] } });
  }

  const notes = [];
  if (!players.length) notes.push('Não encontrei jogadores no relatório — só o placar foi salvo.');
  if (players.length && sections < 2) {
    notes.push('Achei só um bloco "INICIANDO": todos os jogadores foram para o time da casa.');
  }

  return interaction.editReply({
    content:
      `✅ Resultado lançado: **${home.name} ${pending.homeGoals} × ${pending.awayGoals} ${away.name}**\n` +
      `Tabela e artilharia atualizadas. Veja com \`/artilharia competicao:${comp.name}\`.` +
      (notes.length ? `\n⚠️ ${notes.join(' ')}` : ''),
  });
}
