import { EmbedBuilder, MessageFlags, SlashCommandBuilder } from 'discord.js';
import { COLORS } from '../config.js';
import { competitionChoices, teamChoices } from '../choices.js';
import { canManageTeams } from '../permissions.js';
import {
  addAssistant,
  findCompetitionTeam,
  getAssistantIds,
  getCompetition,
  getManagerTeams,
  getAssistantTeams,
  getPlayerTeam,
  getTeamInComp,
  removePlayer,
} from '../teams.js';
import { giveAssistantRole, takeTeamRole } from '../roles.js';

export const data = new SlashCommandBuilder()
  .setName('give-assistant')
  .setDescription('Admin: coloca alguém como assistente (assistant manager) de um time')
  .addUserOption((option) =>
    option.setName('usuario').setDescription('Quem vai ser o assistente').setRequired(true),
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
  if (!canManageTeams(interaction)) return interaction.respond([]);

  const focused = interaction.options.getFocused(true);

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
    return interaction.editReply({
      content: '❌ Só administradores podem adicionar assistentes.',
    });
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
    return interaction.editReply({ content: '❌ Bots não podem ser assistentes.' });
  }

  const team = getTeamInComp(comp.key, catalogTeam.name);
  if (!team) {
    return interaction.editReply({
      content:
        `❌ O **${catalogTeam.name}** ainda não tem manager na **${comp.name}**. ` +
        'Entregue o time primeiro com `/give-team`.',
    });
  }

  if (team.managerId === target.id) {
    return interaction.editReply({
      content: `❌ ${target} já é o manager do **${team.name}** na ${comp.name}.`,
    });
  }

  if (getAssistantIds(team).includes(target.id)) {
    return interaction.editReply({
      content: `ℹ️ ${target} já é assistente do **${team.name}** na ${comp.name}.`,
    });
  }

  const otherManagerTeam = getManagerTeams(target.id).find((t) => t.compKey === comp.key);
  if (otherManagerTeam) {
    return interaction.editReply({
      content:
        `❌ ${target} já gerencia o **${otherManagerTeam.name}** na ${comp.name}. ` +
        'Remova com `/remove-team` antes de torná-lo assistente.',
    });
  }

  const otherAssistantTeam = getAssistantTeams(target.id).find((t) => t.compKey === comp.key);
  if (otherAssistantTeam) {
    return interaction.editReply({
      content:
        `❌ ${target} já é assistente do **${otherAssistantTeam.name}** na ${comp.name}. ` +
        'Remova com `/remove-assistant` antes de adicionar em outro time.',
    });
  }

  const asPlayer = getPlayerTeam(target.id, comp.key);
  if (asPlayer) {
    removePlayer(asPlayer, target.id);
    takeTeamRole(interaction.guild, target.id, asPlayer).catch(() => {});
  }

  addAssistant(team, target.id);
  const role = await giveAssistantRole(interaction.guild, target.id).catch(() => null);

  await target
    .send({
      embeds: [
        new EmbedBuilder()
          .setColor(COLORS.gold)
          .setTitle(`${comp.emoji} Você agora é Assistant Manager!`)
          .setDescription(
            `Você agora é assistente do **${team.name}** na **${comp.name}**.\n` +
              `Manager: <@${team.managerId}>\n\n` +
              'Use `/contract` para convidar jogadores, `/release` para dispensar e `/scouting` para ver o elenco.',
          ),
      ],
    })
    .catch(() => {});

  const notes = [];
  if (asPlayer) notes.push(`Removi ${target} do elenco de ${asPlayer.name}.`);
  if (!role) {
    notes.push(
      'Não encontrei/criei o cargo **Assistant Manager** (confira a permissão Gerenciar Cargos do bot).',
    );
  }

  return interaction.editReply({
    content:
      `✅ ${target} agora é assistente do **${team.name}** na **${comp.name}**.\n` +
      (notes.length ? `${notes.join('\n')}\n` : '') +
      'A pessoa pode usar `/contract`, `/release` e `/scouting`.',
  });
}
