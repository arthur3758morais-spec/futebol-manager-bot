import { randomBytes } from 'node:crypto';
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
  SlashCommandBuilder,
} from 'discord.js';
import { COLORS } from '../config.js';
import { getDb } from '../db.js';
import { canManageTeams } from '../permissions.js';
import { allTeams, deleteInviteMessage, getAssistantIds, getCompetition } from '../teams.js';
import { takeAssistantRole, takeTeamRole } from '../roles.js';
import { refreshPanels } from '../panels.js';
import { refreshDashboards } from '../dashboard.js';
import { refreshOwnershipPanels } from '../ownership.js';
import { resetCompetition } from '../reset.js';
import { modEmbed } from '../moderation.js';

const SESSION_TTL_MS = 5 * 60_000;
const sessions = new Map();

function pruneSessions() {
  const now = Date.now();
  for (const [token, session] of sessions) {
    if (session.expiresAt <= now) sessions.delete(token);
  }
}

function countsOf(compKey) {
  const db = getDb();
  const teams = allTeams().filter((team) => team.compKey === compKey);
  const playerIds = new Set();
  for (const team of teams) {
    for (const playerId of team.players ?? []) playerIds.add(playerId);
  }

  return {
    teams: teams.length,
    players: playerIds.size,
    results: (db.results?.[compKey] ?? []).length,
    invites: Object.values(db.invites ?? {}).filter((invite) => invite.compKey === compKey).length,
  };
}

export const data = new SlashCommandBuilder()
  .setName('reset-afcopa')
  .setDescription('Admin: reinicia a AFCOPA (remove times, managers, assistentes, jogadores, resultados e convites)');

export async function execute(interaction) {
  if (!canManageTeams(interaction)) {
    return interaction.reply({
      content: '🚫 Só administradores podem reiniciar a AFCOPA.',
      flags: MessageFlags.Ephemeral,
    });
  }

  const comp = getCompetition('afcopa');
  if (!comp) {
    return interaction.reply({
      content: '❌ Competição AFCOPA não encontrada na configuração.',
      flags: MessageFlags.Ephemeral,
    });
  }

  pruneSessions();
  const counts = countsOf(comp.key);

  if (!counts.teams && !counts.results && !counts.invites) {
    return interaction.reply({
      content: '✅ A AFCOPA já está zerada: nenhum time, resultado ou convite pendente.',
      flags: MessageFlags.Ephemeral,
    });
  }

  const token = randomBytes(6).toString('hex');
  sessions.set(token, {
    userId: interaction.user.id,
    guildId: interaction.guildId,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });

  const embed = modEmbed({
    color: COLORS.danger,
    title: '⚠️ Reiniciar AFCOPA',
    description:
      'Isso vai remover **tudo** da **AFCOPA**:\n' +
      `• **${counts.teams}** time(s), seus managers e assistentes;\n` +
      `• **${counts.players}** jogador(es) vinculados;\n` +
      `• **${counts.results}** resultado(s) lançados;\n` +
      `• **${counts.invites}** convite(s) pendente(s).\n\n` +
      'Os cargos de time dos membros também serão removidos. ' +
      '**Essa ação não pode ser desfeita.**',
  });

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`reset-afcopa:cancel:${token}`)
      .setLabel('Cancelar')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`reset-afcopa:confirm:${token}`)
      .setLabel('Confirmar reset')
      .setStyle(ButtonStyle.Danger),
  );

  return interaction.reply({
    embeds: [embed],
    components: [row],
    flags: MessageFlags.Ephemeral,
  });
}

export async function handleResetAfcopaComponent(interaction) {
  const [, action, token] = interaction.customId.split(':');
  pruneSessions();

  const session = sessions.get(token);
  if (!session) {
    return interaction.reply({
      content: '⌛ Esta confirmação expirou. Rode `/reset-afcopa` de novo.',
      flags: MessageFlags.Ephemeral,
    });
  }

  if (interaction.user.id !== session.userId || interaction.guildId !== session.guildId) {
    return interaction.reply({
      content: '🚫 Esta confirmação não é para você.',
      flags: MessageFlags.Ephemeral,
    });
  }

  if (action === 'cancel') {
    sessions.delete(token);
    return interaction.update({
      embeds: [
        modEmbed({
          color: COLORS.neutral,
          title: 'Reset cancelado',
          description: 'Nada foi alterado na AFCOPA.',
        }),
      ],
      components: [],
    });
  }

  if (action !== 'confirm') return;

  if (!canManageTeams(interaction)) {
    return interaction.reply({
      content: '🚫 Só administradores podem reiniciar a AFCOPA.',
      flags: MessageFlags.Ephemeral,
    });
  }

  sessions.delete(token);
  await interaction.deferUpdate();

  const comp = getCompetition('afcopa');
  if (!comp) {
    return interaction.editReply({
      content: '❌ Competição AFCOPA não encontrada na configuração.',
      components: [],
    });
  }

  const guild = interaction.guild;

  // Remove os cargos de time antes de apagar os dados dos times.
  const teams = allTeams().filter((team) => team.compKey === comp.key);
  const roleTargets = [];
  const assistants = new Set();
  for (const team of teams) {
    if (team.managerId) roleTargets.push([team.managerId, team]);
    for (const assistantId of getAssistantIds(team)) {
      roleTargets.push([assistantId, team]);
      assistants.add(assistantId);
    }
    for (const playerId of team.players ?? []) roleTargets.push([playerId, team]);
  }
  for (const [userId, team] of roleTargets) {
    await takeTeamRole(guild, userId, team).catch(() => {});
  }

  const reset = resetCompetition(comp.key);
  if (!reset) {
    return interaction.editReply({
      content: '❌ Competição AFCOPA não encontrada na configuração.',
      components: [],
    });
  }

  for (const assistantId of assistants) {
    await takeAssistantRole(guild, assistantId).catch(() => {});
  }

  for (const invite of reset.invites) {
    await deleteInviteMessage(interaction.client, invite).catch(() => {});
  }

  await refreshPanels(interaction.client, comp.key).catch(() => {});
  await refreshDashboards(interaction.client, interaction.guildId).catch(() => {});
  await refreshOwnershipPanels(interaction.client, comp.key).catch(() => {});

  const summary = modEmbed({
    color: COLORS.success,
    title: '✅ AFCOPA reiniciada',
    description:
      `Removidos:\n` +
      `• **${reset.teams.length}** time(s), managers e assistentes;\n` +
      `• **${reset.players}** jogador(es) desvinculados;\n` +
      `• **${reset.resultsRemoved}** resultado(s);\n` +
      `• **${reset.invites.length}** convite(s) pendente(s).\n\n` +
      'Todos os times estão livres de novo. Use `/give-team` para entregar os times aos novos managers.',
  });

  return interaction.editReply({ embeds: [summary], components: [] });
}
