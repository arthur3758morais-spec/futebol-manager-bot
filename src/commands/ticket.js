import { MessageFlags, SlashCommandBuilder } from 'discord.js';
import { canManageTeams } from '../permissions.js';
import {
  addMemberToTicket,
  closeTicket,
  openTicket,
  sendTicketPanel,
} from '../tickets.js';

export const data = new SlashCommandBuilder()
  .setName('ticket')
  .setDescription('Sistema de tickets com a equipe (canal privado)')
  .addSubcommand((sub) =>
    sub.setName('abrir').setDescription('Abre um ticket privado com a equipe'),
  )
  .addSubcommand((sub) =>
    sub
      .setName('painel')
      .setDescription('Admin: posta o painel com o botão "Abrir ticket"')
      .addChannelOption((option) =>
        option
          .setName('canal')
          .setDescription('Canal onde o painel será enviado (padrão: este)')
          .setRequired(false),
      ),
  )
  .addSubcommand((sub) =>
    sub
      .setName('fechar')
      .setDescription('Fecha o ticket deste canal e gera o histórico')
      .addStringOption((option) =>
        option.setName('motivo').setDescription('Motivo do fechamento').setRequired(false),
      ),
  )
  .addSubcommand((sub) =>
    sub
      .setName('adicionar')
      .setDescription('Adiciona alguém ao ticket deste canal')
      .addUserOption((option) =>
        option.setName('usuario').setDescription('Quem adicionar').setRequired(true),
      ),
  );

export async function execute(interaction) {
  const sub = interaction.options.getSubcommand();

  if (sub === 'abrir') {
    return openTicket(interaction);
  }

  if (sub === 'painel') {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    if (!canManageTeams(interaction)) {
      return interaction.editReply({ content: '⛔ Só administradores postam o painel de tickets.' });
    }

    const channel = interaction.options.getChannel('canal') ?? interaction.channel;
    if (!channel?.isSendable?.()) {
      return interaction.editReply({ content: '❌ Não consigo enviar mensagens nesse canal.' });
    }

    await sendTicketPanel(channel);
    return interaction.editReply({
      content: `✅ Painel de tickets enviado em <#${channel.id}>.`,
    });
  }

  if (sub === 'fechar') {
    const reason = interaction.options.getString('motivo') ?? '';
    return closeTicket(interaction, { channelId: interaction.channelId, reason });
  }

  if (sub === 'adicionar') {
    const user = interaction.options.getUser('usuario', true);
    return addMemberToTicket(interaction, user);
  }
}
