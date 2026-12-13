import { MessageFlags, SlashCommandBuilder } from 'discord.js';
import { canManageTeams } from '../permissions.js';
import { createDashboard, refreshDashboards, removeDashboard } from '../dashboard.js';

export const data = new SlashCommandBuilder()
  .setName('dashboard')
  .setDescription('Admin: painel de estatísticas que se atualiza sozinho')
  .addSubcommand((sub) =>
    sub
      .setName('criar')
      .setDescription('Cria/atualiza o painel em um canal')
      .addChannelOption((option) =>
        option.setName('canal').setDescription('Canal do painel').setRequired(true),
      ),
  )
  .addSubcommand((sub) =>
    sub.setName('remover').setDescription('Remove o painel do canal atual'),
  )
  .addSubcommand((sub) =>
    sub.setName('atualizar').setDescription('Força a atualização do painel agora'),
  );

export async function execute(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  if (!canManageTeams(interaction)) {
    return interaction.editReply({ content: '⛔ Só administradores mexem no dashboard.' });
  }

  const sub = interaction.options.getSubcommand();

  if (sub === 'criar') {
    const channel = interaction.options.getChannel('canal', true);
    if (!channel?.isSendable?.()) {
      return interaction.editReply({ content: '❌ Não consigo enviar mensagens nesse canal.' });
    }

    await createDashboard(interaction.guild, channel);
    return interaction.editReply({
      content: `📊 Dashboard criado em <#${channel.id}>. Ele se atualiza sozinho a cada 5 minutos.`,
    });
  }

  if (sub === 'remover') {
    const removed = removeDashboard(interaction.channelId);
    return interaction.editReply({
      content: removed
        ? '🗑️ Dashboard deste canal removido (a mensagem antiga continua no canal).'
        : 'ℹ️ Não existe dashboard configurado neste canal.',
    });
  }

  await refreshDashboards(interaction.client, interaction.guildId);
  return interaction.editReply({ content: '🔄 Dashboard atualizado.' });
}
