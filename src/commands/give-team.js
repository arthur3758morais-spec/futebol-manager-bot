import { EmbedBuilder, MessageFlags, SlashCommandBuilder } from 'discord.js';
import { COLORS } from '../config.js';
import { competitionChoices, teamChoices } from '../choices.js';
import { canManageTeams } from '../permissions.js';
import {
  createTeam,
  findCompetitionTeam,
  getAssistantTeams,
  getCompetition,
  getManagerTeams,
  getPlayerTeam,
  getTeamInComp,
  removeAssistant,
  removePlayer,
  setManager,
} from '../teams.js';
import { giveTeamRole, takeAssistantRole, takeTeamRole } from '../roles.js';
import { refreshPanels } from '../panels.js';
import { refreshDashboards } from '../dashboard.js';
import { refreshOwnershipPanels } from '../ownership.js';

export const data = new SlashCommandBuilder()
  .setName('give-team')
  .setDescription('Admin: entrega um time de uma competição para alguém (vira manager)')
  .addUserOption((option) =>
    option.setName('usuario').setDescription('Quem vai ser o manager').setRequired(true),
  )
  .addStringOption((option) =>
    option
      .setName('competicao')
      .setDescription('Campeonato/temporada')
      .setRequired(true)
      .setAutocomplete(true),
  )
  .addStringOption((option) =>
    option
      .setName('time')
      .setDescription('Time ou seleção')
      .setRequired(true)
      .setAutocomplete(true),
  );

export async function autocomplete(interaction) {
  const focused = interaction.options.getFocused(true);

  if (!canManageTeams(interaction)) return interaction.respond([]);

  if (focused.name === 'competicao') {
    return interaction.respond(competitionChoices(focused.value));
  }

  if (focused.name === 'time') {
    const compKey = interaction.options.getString('competicao');
    return interaction.respond(compKey ? teamChoices(compKey, focused.value, { status: true }) : []);
  }

  return interaction.respond([]);
}

export async function execute(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  if (!canManageTeams(interaction)) {
    return interaction.editReply({ content: '⛔ Só administradores podem entregar times.' });
  }

  const target = interaction.options.getUser('usuario', true);
  const comp = getCompetition(interaction.options.getString('competicao', true));

  if (!comp) {
    return interaction.editReply({ content: '❌ Competição inválida. Veja com `/teams`.' });
  }

  const catalogTeam = findCompetitionTeam(comp, interaction.options.getString('time', true));
  if (!catalogTeam) {
    return interaction.editReply({
      content: `❌ **${comp.name}** não tem o time informado. Veja a lista com \`/teams competicao:\`.`,
    });
  }

  if (target.bot) {
    return interaction.editReply({ content: '❌ Bots não podem ser managers.' });
  }

  const currentTeam = getManagerTeams(target.id).find((team) => team.compKey === comp.key);
  const team = getTeamInComp(comp.key, catalogTeam.name);

  if (currentTeam && currentTeam.key !== team?.key) {
    return interaction.editReply({
      content:
        `❌ ${target} já gerencia o **${currentTeam.name}** na ${comp.name}. ` +
        'Remova com `/remove-team` antes de entregar outro.',
    });
  }

  if (team?.managerId === target.id) {
    return interaction.editReply({
      content: `ℹ️ ${target} já é o manager do **${team.name}** na ${comp.name}.`,
    });
  }

  const asPlayer = getPlayerTeam(target.id, comp.key);
  if (asPlayer) {
    removePlayer(asPlayer, target.id);
    takeTeamRole(interaction.guild, target.id, asPlayer).catch(() => {});
  }

  const asAssistant = getAssistantTeams(target.id).filter((t) => t.compKey === comp.key);
  for (const assisted of asAssistant) removeAssistant(assisted, target.id);

  const oldManagerId = team?.managerId ?? null;
  const finalTeam = team ? setManager(team, target.id) : createTeam(comp, catalogTeam, target.id);

  giveTeamRole(interaction.guild, target.id, finalTeam).catch(() => {});
  if (oldManagerId && oldManagerId !== target.id) {
    takeTeamRole(interaction.guild, oldManagerId, finalTeam).catch(() => {});
  }
  if (asAssistant.length) {
    takeAssistantRole(interaction.guild, target.id).catch(() => {});
  }

  await refreshPanels(interaction.client, comp.key);
  await refreshDashboards(interaction.client, interaction.guildId).catch(() => {});
  await refreshOwnershipPanels(interaction.client, comp.key).catch(() => {});

  const notes = [];
  if (oldManagerId && oldManagerId !== target.id) notes.push(`Antes era de <@${oldManagerId}>.`);
  if (asPlayer) notes.push(`Removi ${target} do time anterior nessa competição.`);
  if (asAssistant.length) notes.push(`Removi ${target} do cargo de assistente nessa competição.`);

  await target
    .send({
      embeds: [
        new EmbedBuilder()
          .setColor(COLORS.gold)
          .setTitle(`${comp.emoji} Você agora é manager!`)
          .setDescription(
            `Você recebeu o **${finalTeam.name}** na **${comp.name}**.\n` +
              'Use `/contract` para convidar jogadores.',
          ),
      ],
    })
    .catch(() => {});

  return interaction.editReply({
    content:
      `✅ **${finalTeam.name}** (${comp.name}) agora é de ${target}.\n` +
      (notes.length ? `${notes.join(' ')}\n` : '') +
      'A pessoa já pode usar `/contract`.',
  });
}
