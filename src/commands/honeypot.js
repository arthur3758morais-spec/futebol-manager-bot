import { ChannelType, EmbedBuilder, MessageFlags, SlashCommandBuilder } from 'discord.js';
import { COLORS } from '../config.js';
import { canManageServer } from '../permissions.js';
import {
  actionLabel,
  configureHoneypot,
  disableHoneypot,
  getHoneypot,
  resetHoneypot,
} from '../honeypot.js';

function caughtLines(honeypot) {
  if (honeypot.caught.length === 0) return '_Nenhuma captura ainda._';

  return honeypot.caught
    .slice(0, 10)
    .map((entry) => {
      const when = `<t:${Math.floor(entry.at / 1000)}:R>`;
      const fail = entry.ok === false ? ' ⚠️' : '';
      return `• <@${entry.userId}> — ${actionLabel(entry.action, entry.timeoutMs)} · ${when}${fail}`;
    })
    .join('\n');
}

async function configure(interaction) {
  const current = getHoneypot();

  let channel = interaction.options.getChannel('canal');

  if (!channel) {
    channel = interaction.guild.channels.cache.find(
      (candidate) => candidate.name?.toLowerCase() === 'honeypot' && candidate.isTextBased?.(),
    );

    if (!channel) {
      channel = await interaction.guild.channels
        .create({
          name: 'honeypot',
          topic: '🚨 Canal armadilha: não envie mensagens aqui.',
          reason: `Honeypot configurado por ${interaction.user.tag}`,
        })
        .catch(() => null);

      if (!channel) {
        return interaction.editReply({
          content:
            '❌ Não consegui criar o canal `#honeypot`. Confira minha permissão de ' +
            '**Gerenciar Canais** ou escolha um canal existente com `canal:<#canal>`.',
        });
      }
    }
  }

  if (!channel?.isTextBased?.() || !channel.isSendable?.()) {
    return interaction.editReply({ content: '❌ Escolha um canal de texto onde eu possa enviar mensagens.' });
  }

  const action = interaction.options.getString('acao') ?? current.action;
  const duration = interaction.options.getInteger('duracao');
  const logChannel = interaction.options.getChannel('logs');

  if (logChannel && (!logChannel.isTextBased?.() || !logChannel.isSendable?.())) {
    return interaction.editReply({ content: '❌ O canal de logs precisa ser um canal de texto.' });
  }

  const timeoutMs =
    action === 'timeout'
      ? (duration ?? Math.round(current.timeoutMs / 60_000)) * 60_000
      : current.timeoutMs;

  const honeypot = configureHoneypot({
    channelId: channel.id,
    logChannelId: logChannel?.id ?? current.logChannelId ?? null,
    action,
    timeoutMs,
  });

  return interaction.editReply({
    embeds: [
      new EmbedBuilder()
        .setColor(COLORS.success)
        .setTitle('🪤 Honeypot ativado')
        .setDescription(
          `Toda mensagem em <#${channel.id}> vai ser apagada e o autor punido.\n\n` +
            '**Quem é ignorado:** bots, dono do servidor e membros com **Administrador** ' +
            'ou **Gerenciar Servidor**.',
        )
        .addFields(
          { name: 'Ação', value: actionLabel(honeypot.action, honeypot.timeoutMs), inline: true },
          {
            name: 'Logs',
            value: honeypot.logChannelId ? `<#${honeypot.logChannelId}>` : 'DM do dono do servidor',
            inline: true,
          },
          { name: 'Membros pegos', value: String(honeypot.total), inline: true },
        )
        .setFooter({ text: 'Use /honeypot status para ver a contagem e as capturas' })
        .setTimestamp(),
    ],
  });
}

function status(interaction) {
  const honeypot = getHoneypot();

  const embed = new EmbedBuilder()
    .setColor(honeypot.channelId ? COLORS.danger : COLORS.neutral)
    .setTitle('🪤 Honeypot')
    .setDescription(
      honeypot.channelId
        ? `Canal armadilha: <#${honeypot.channelId}>`
        : '_Honeypot desativado._',
    )
    .addFields(
      { name: 'Ação', value: actionLabel(honeypot.action, honeypot.timeoutMs), inline: true },
      { name: 'Membros pegos', value: String(honeypot.total), inline: true },
      {
        name: 'Logs',
        value: honeypot.logChannelId ? `<#${honeypot.logChannelId}>` : 'DM do dono do servidor',
        inline: true,
      },
      { name: 'Últimas capturas', value: caughtLines(honeypot) },
    )
    .setTimestamp();

  return interaction.editReply({ embeds: [embed] });
}

export const data = new SlashCommandBuilder()
  .setName('honeypot')
  .setDescription('Admin: canal armadilha para pegar contas invadidas')
  .addSubcommand((subcommand) =>
    subcommand
      .setName('configurar')
      .setDescription('Ativa ou atualiza o canal armadilha')
      .addChannelOption((option) =>
        option
          .setName('canal')
          .setDescription('Canal armadilha (se vazio, cria/usa #honeypot)')
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
          .setRequired(false),
      )
      .addStringOption((option) =>
        option
          .setName('acao')
          .setDescription('O que fazer com quem digitar no canal')
          .setRequired(false)
          .addChoices(
            { name: 'Silenciar (timeout de 24h por padrão)', value: 'timeout' },
            { name: 'Expulsar do servidor', value: 'kick' },
            { name: 'Banir do servidor', value: 'ban' },
          ),
      )
      .addIntegerOption((option) =>
        option
          .setName('duracao')
          .setDescription('Minutos de silêncio (só para timeout; padrão 1440)')
          .setMinValue(1)
          .setMaxValue(40_320)
          .setRequired(false),
      )
      .addChannelOption((option) =>
        option
          .setName('logs')
          .setDescription('Canal que recebe os avisos de captura (padrão: MOD_LOG_CHANNEL_ID)')
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
          .setRequired(false),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand.setName('status').setDescription('Mostra o canal, a ação e a contagem de pegos'),
  )
  .addSubcommand((subcommand) =>
    subcommand.setName('desativar').setDescription('Desliga o honeypot (mantém a contagem)'),
  )
  .addSubcommand((subcommand) =>
    subcommand.setName('resetar').setDescription('Zera a contagem de membros pegos'),
  );

export async function execute(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  if (!canManageServer(interaction)) {
    return interaction.editReply({
      content: '❌ Só administradores (ou IDs em `ADMIN_IDS`) podem configurar o honeypot.',
    });
  }

  const subcommand = interaction.options.getSubcommand();

  if (subcommand === 'configurar') return configure(interaction);
  if (subcommand === 'status') return status(interaction);

  if (subcommand === 'desativar') {
    const honeypot = disableHoneypot();
    return interaction.editReply({
      content:
        `🪤 Honeypot desativado. A contagem continua em **${honeypot.total}** membro(s) pego(s).`,
    });
  }

  if (subcommand === 'resetar') {
    resetHoneypot();
    return interaction.editReply({ content: '🧹 Contagem de membros pegos zerada.' });
  }

  return interaction.editReply({
    content: 'Use `/honeypot configurar`, `/honeypot status`, `/honeypot desativar` ou `/honeypot resetar`.',
  });
}
