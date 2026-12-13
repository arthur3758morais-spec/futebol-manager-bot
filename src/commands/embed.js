import { EmbedBuilder, MessageFlags, SlashCommandBuilder } from 'discord.js';
import { COLORS } from '../config.js';
import { canManageTeams } from '../permissions.js';
import { parseColor } from '../welcome.js';

export const data = new SlashCommandBuilder()
  .setName('embed')
  .setDescription('Admin: envia um embed personalizado em um canal')
  .addChannelOption((option) =>
    option.setName('canal').setDescription('Canal de destino').setRequired(true),
  )
  .addStringOption((option) =>
    option.setName('titulo').setDescription('Título').setRequired(true),
  )
  .addStringOption((option) =>
    option.setName('descricao').setDescription('Texto do embed (aceita markdown)').setRequired(true),
  )
  .addStringOption((option) =>
    option.setName('cor').setDescription('Cor em hex, ex.: #e74c3c').setRequired(false),
  )
  .addStringOption((option) =>
    option.setName('imagem').setDescription('URL de imagem (opcional)').setRequired(false),
  );

export async function execute(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  if (!canManageTeams(interaction)) {
    return interaction.editReply({ content: '⛔ Só administradores postam embeds.' });
  }

  const channel = interaction.options.getChannel('canal', true);
  if (!channel?.isSendable?.()) {
    return interaction.editReply({ content: '❌ Não consigo enviar mensagens nesse canal.' });
  }

  const embed = new EmbedBuilder()
    .setColor(parseColor(interaction.options.getString('cor')))
    .setTitle(interaction.options.getString('titulo', true).slice(0, 256))
    .setDescription(interaction.options.getString('descricao', true).slice(0, 4000))
    .setTimestamp();

  const image = interaction.options.getString('imagem');
  if (image) embed.setImage(image);

  await channel.send({ embeds: [embed] });

  return interaction.editReply({
    content: `✅ Embed enviado em <#${channel.id}>.`,
  });
}
