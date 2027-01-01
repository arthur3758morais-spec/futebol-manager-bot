import { EmbedBuilder, MessageFlags } from 'discord.js';
import { COLORS } from '../config.js';
import {
  addPlayer,
  deleteInvite,
  getCompetition,
  getInvite,
  getPlayerTeam,
  getTeam,
} from '../teams.js';
import { giveTeamRole } from '../roles.js';
import { deleteFreeAgentAnnouncement, removeFreeAgent } from '../free-agents.js';

async function notifyManager(client, managerId, embed) {
  const manager = await client.users.fetch(managerId).catch(() => null);
  await manager?.send({ embeds: [embed] }).catch(() => {});
}

function finish(interaction, embed) {
  return interaction.update({ embeds: [embed], components: [] });
}

export async function handleContractButton(interaction) {
  const [, action, inviteId] = interaction.customId.split(':');
  const invite = getInvite(inviteId);

  if (!invite) {
    return interaction.reply({
      content: '⚠️ Este convite não existe mais (ou já foi usado).',
      flags: MessageFlags.Ephemeral,
    });
  }

  if (interaction.user.id !== invite.targetId) {
    return interaction.reply({
      content: '⛔ Este convite não é para você.',
      flags: MessageFlags.Ephemeral,
    });
  }

  if (Date.now() > invite.expiresAt) {
    deleteInvite(invite.id);
    return finish(
      interaction,
      new EmbedBuilder()
        .setColor(COLORS.danger)
        .setTitle('⌛ Convite expirado')
        .setDescription('Peça outro convite ao manager ou assistente do time.'),
    );
  }

  const team = getTeam(invite.teamKey);
  if (!team) {
    deleteInvite(invite.id);
    return finish(
      interaction,
      new EmbedBuilder()
        .setColor(COLORS.danger)
        .setTitle('❌ Time não existe mais')
        .setDescription('O time deste convite foi removido.'),
    );
  }

  const comp = getCompetition(team.compKey);
  const compName = comp?.name ?? team.compKey;

  if (action === 'decline') {
    deleteInvite(invite.id);
    await notifyManager(
      interaction.client,
      invite.managerId,
      new EmbedBuilder()
        .setColor(COLORS.danger)
        .setTitle('❌ Convite recusado')
        .setDescription(`<@${invite.targetId}> recusou jogar no **${team.name}** (${compName}).`),
    );

    return finish(
      interaction,
      new EmbedBuilder()
        .setColor(COLORS.neutral)
        .setTitle('❌ Proposta recusada')
        .setDescription(`Você recusou jogar no **${team.name}** (${compName}).`),
    );
  }

  const currentTeam = getPlayerTeam(invite.targetId, team.compKey);
  if (currentTeam) {
    deleteInvite(invite.id);
    return finish(
      interaction,
      new EmbedBuilder()
        .setColor(COLORS.danger)
        .setTitle('❌ Não deu para entrar')
        .setDescription(
          currentTeam.key === team.key
            ? `Você já joga no **${team.name}**.`
            : `Você já joga no **${currentTeam.name}** na ${compName}. Saia com \`/leave\` antes de trocar.`,
        ),
    );
  }

  addPlayer(team, invite.targetId);
  deleteInvite(invite.id);

  const freeAgentEntry = removeFreeAgent(invite.targetId);
  if (freeAgentEntry) {
    await deleteFreeAgentAnnouncement(interaction.client, freeAgentEntry);
  }

  const guild = interaction.client.guilds.cache.get(invite.guildId);
  if (guild) {
    await giveTeamRole(guild, invite.targetId, team).catch(() => null);
  }

  await notifyManager(
    interaction.client,
    invite.managerId,
    new EmbedBuilder()
      .setColor(COLORS.success)
      .setTitle('✅ Contratação aceita')
      .setDescription(`<@${invite.targetId}> entrou no **${team.name}** (${compName}).`)
      .setTimestamp(),
  );

  if (invite.channelId) {
    const channel = interaction.client.channels.cache.get(invite.channelId);
    if (channel?.isSendable?.()) {
      await channel
        .send({
          content: `⚽ <@${invite.targetId}> assinou com o **${team.name}** (${compName})!`,
        })
        .catch(() => {});
    }
  }

  return finish(
    interaction,
    new EmbedBuilder()
      .setColor(COLORS.success)
      .setTitle('✅ Contrato assinado')
      .setDescription(`Bem-vindo ao **${team.name}**!`)
      .addFields(
        { name: '🏆 Competição', value: compName, inline: true },
        invite.managerId === team.managerId
          ? { name: '👔 Manager', value: `<@${invite.managerId}>`, inline: true }
          : {
              name: '📨 Enviado por',
              value: `<@${invite.managerId}> (assistente)`,
              inline: true,
            },
      )
      .setFooter({ text: `Convite ${invite.id}` })
      .setTimestamp(),
  );
}
