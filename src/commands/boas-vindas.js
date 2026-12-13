import { EmbedBuilder, GatewayIntentBits, MessageFlags, SlashCommandBuilder } from 'discord.js';
import { COLORS } from '../config.js';
import { canManageTeams } from '../permissions.js';
import { parseColor, welcomeEmbed } from '../welcome.js';
import { getDb, save } from '../db.js';

export const data = new SlashCommandBuilder()
  .setName('boas-vindas')
  .setDescription('Admin: configura a mensagem de boas-vindas (embed)')
  .addChannelOption((option) =>
    option.setName('canal').setDescription('Canal onde a mensagem será enviada').setRequired(true),
  )
  .addStringOption((option) =>
    option.setName('titulo').setDescription('Título do embed').setRequired(false),
  )
  .addStringOption((option) =>
    option
      .setName('mensagem')
      .setDescription('Texto. Use {usuario}, {nome}, {servidor}, {membros}')
      .setRequired(false),
  )
  .addStringOption((option) =>
    option.setName('cor').setDescription('Cor em hex, ex.: #2ecc71').setRequired(false),
  )
  .addStringOption((option) =>
    option.setName('imagem').setDescription('URL de imagem/banner (opcional)').setRequired(false),
  )
  .addBooleanOption((option) =>
    option.setName('testar').setDescription('Envia uma mensagem de teste no canal').setRequired(false),
  );

export async function execute(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  if (!canManageTeams(interaction)) {
    return interaction.editReply({ content: '⛔ Só administradores configuram o boas-vindas.' });
  }

  const channel = interaction.options.getChannel('canal', true);
  if (!channel?.isSendable?.()) {
    return interaction.editReply({ content: '❌ Não consigo enviar mensagens nesse canal.' });
  }

  const db = getDb();
  const current = db.welcome ?? {};

  db.welcome = {
    channelId: channel.id,
    title: interaction.options.getString('titulo') ?? current.title ?? 'Bem-vindo(a)!',
    message:
      interaction.options.getString('mensagem') ??
      current.message ??
      'Seja bem-vindo(a) ao **{servidor}**, {usuario}!',
    color: interaction.options.getString('cor') ?? current.color ?? COLORS.gold,
    image: interaction.options.getString('imagem') ?? current.image ?? null,
  };
  save();

  const preview = welcomeEmbed(db.welcome, interaction.member);
  const testar = interaction.options.getBoolean('testar') ?? false;

  if (testar) {
    await channel
      .send({ content: `${interaction.user}`, embeds: [welcomeEmbed(db.welcome, interaction.member)] })
      .catch(() => {});
  }

  const missingIntent = !interaction.client.options.intents.has(GatewayIntentBits.GuildMembers);

  return interaction.editReply({
    content:
      `✅ Boas-vindas configurado para <#${channel.id}>.` +
      (testar ? ' Enviei um teste no canal.' : '') +
      (missingIntent
        ? '\n⚠️ O intent **Server Members** não está ativo — ative no Developer Portal e reinicie o bot, senão a mensagem não dispara quando alguém entrar.'
        : ''),
    embeds: [preview],
  });
}
