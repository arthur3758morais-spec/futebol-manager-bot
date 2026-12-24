import { MessageFlags, SlashCommandBuilder } from 'discord.js';
import { allClosableChannelIds, MAX_CHANNELS, startCloseSession } from '../channel-close.js';
import { COLORS } from '../config.js';
import { canManageServer, canUseCloseEverything, getCloseAllRoleId, setCloseAllRoleId } from '../permissions.js';
import { modEmbed } from '../moderation.js';

export const data = new SlashCommandBuilder()
  .setName('fechar-tudo')
  .setDescription('Seleciona TODOS os canais de texto do servidor e fecha de uma vez (com confirmação)')
  .setDefaultMemberPermissions('0')
  .addSubcommand((sub) =>
    sub
      .setName('painel')
      .setDescription('Abre o painel com todos os canais já selecionados para fechar')
      .addStringOption((option) =>
        option.setName('motivo').setDescription('Motivo do fechamento').setRequired(false),
      ),
  )
  .addSubcommand((sub) =>
    sub
      .setName('cargo')
      .setDescription('Admin: escolhe o cargo que pode ver e usar este comando')
      .addRoleOption((option) =>
        option
          .setName('cargo')
          .setDescription('Cargo autorizado a usar o /fechar-tudo')
          .setRequired(false),
      )
      .addBooleanOption((option) =>
        option
          .setName('remover')
          .setDescription('Remover a restrição por cargo')
          .setRequired(false),
      ),
  );

export async function execute(interaction) {
  if (!interaction.inGuild()) {
    return interaction.reply({
      content: '❌ Este comando só funciona em servidores.',
      flags: MessageFlags.Ephemeral,
    });
  }

  const sub = interaction.options.getSubcommand();

  if (sub === 'cargo') {
    return configureRole(interaction);
  }

  return openPanel(interaction);
}

function integrationsHint(roleMention) {
  return (
    `Para o comando aparecer **somente** para esse cargo no menu \`/\`:\n` +
    '1. **Configurações do Servidor → Integrações → PSAL - BOT → Gerenciar**\n' +
    `2. Em \`/fechar-tudo\`, adicione o cargo ${roleMention} como permitido ` +
    'e deixe `@everyone` sem acesso.\n\n' +
    'Sem esse ajuste do Discord, o comando fica oculto para todos (menos administradores). ' +
    'O bot já bloqueia o uso por quem não tem o cargo.'
  );
}

async function configureRole(interaction) {
  if (!canManageServer(interaction)) {
    return interaction.reply({
      content: '🚫 Só administradores podem configurar o cargo do `/fechar-tudo`.',
      flags: MessageFlags.Ephemeral,
    });
  }

  const role = interaction.options.getRole('cargo');
  const remove = interaction.options.getBoolean('remover') ?? false;

  if (remove) {
    setCloseAllRoleId('');
    return interaction.reply({
      embeds: [
        modEmbed({
          color: COLORS.success,
          title: '✅ Restrição por cargo removida',
          description:
            'Agora o `/fechar-tudo` vale para quem tem a permissão **Gerenciar canais** e para administradores.\n\n' +
            'Se você restringiu o comando em **Configurações do Servidor → Integrações**, remova a restrição por lá também.',
        }),
      ],
      flags: MessageFlags.Ephemeral,
    });
  }

  if (role) {
    if (role.id === interaction.guild.id) {
      return interaction.reply({
        content: '❌ Não dá para usar `@everyone` como cargo autorizado. Escolha um cargo específico.',
        flags: MessageFlags.Ephemeral,
      });
    }

    if (role.managed) {
      return interaction.reply({
        content: '❌ Esse cargo é gerenciado por uma integração/bot. Escolha um cargo normal.',
        flags: MessageFlags.Ephemeral,
      });
    }

    setCloseAllRoleId(role.id);

    return interaction.reply({
      embeds: [
        modEmbed({
          color: COLORS.success,
          title: '✅ Cargo do /fechar-tudo configurado',
          description:
            `Agora só quem tem o cargo ${role} (e administradores) pode abrir e usar o \`/fechar-tudo\`.\n\n` +
            integrationsHint(role.toString()),
        }),
      ],
      flags: MessageFlags.Ephemeral,
    });
  }

  const currentId = getCloseAllRoleId();
  const current = currentId ? `<@&${currentId}>` : null;

  return interaction.reply({
    embeds: [
      modEmbed({
        color: COLORS.neutral,
        title: '🔒 Cargo do /fechar-tudo',
        description:
          (current
            ? `Cargo autorizado atual: ${current}\n\n${integrationsHint(current)}`
            : 'Nenhum cargo configurado: vale para quem tem **Gerenciar canais** e administradores.') +
          '\n\nUse `/fechar-tudo cargo cargo:@Cargo` para escolher o cargo, ou `remover:true` para tirar a restrição.',
      }),
    ],
    flags: MessageFlags.Ephemeral,
  });
}

async function openPanel(interaction) {
  if (!canUseCloseEverything(interaction)) {
    const roleId = getCloseAllRoleId();
    return interaction.reply({
      content: roleId
        ? `🚫 Só quem tem o cargo <@&${roleId}> (ou administradores) pode usar o \`/fechar-tudo\`.`
        : '🚫 Você não tem permissão para usar o `/fechar-tudo`.',
      flags: MessageFlags.Ephemeral,
    });
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const guild = interaction.guild;
  const channelIds = allClosableChannelIds(guild);

  if (!channelIds.length) {
    return interaction.editReply({ content: '❌ Não encontrei canais de texto para fechar.' });
  }

  if (channelIds.length > MAX_CHANNELS) {
    return interaction.editReply({
      content:
        `❌ O servidor tem ${channelIds.length} canais de texto; o limite é ${MAX_CHANNELS} por vez. ` +
        'Use `/close-all` por categoria.',
    });
  }

  const reason = (interaction.options.getString('motivo') ?? 'Sem motivo informado').slice(0, 300);

  return interaction.editReply(
    startCloseSession(interaction, {
      channelIds,
      reason,
      mode: 'all',
    }),
  );
}
