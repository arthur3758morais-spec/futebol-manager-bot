import 'dotenv/config';
import { REST, Routes } from 'discord.js';
import { config } from './config.js';
import { commands } from './commands/index.js';

const body = commands.map((command) => command.data.toJSON());

if (!config.token || !config.clientId) {
  console.error('❌ Defina DISCORD_TOKEN e CLIENT_ID no .env antes de registrar os comandos.');
  process.exit(1);
}

const rest = new REST().setToken(config.token);

try {
  if (config.guildId) {
    await rest.put(Routes.applicationGuildCommands(config.clientId, config.guildId), { body });
    console.log(`✅ ${body.length} comando(s) registrado(s) no servidor ${config.guildId} (instantâneo).`);
  } else {
    await rest.put(Routes.applicationCommands(config.clientId), { body });
    console.log(`✅ ${body.length} comando(s) registrado(s) globalmente (pode levar até 1h para aparecer).`);
  }
} catch (err) {
  console.error('❌ Falha ao registrar comandos:', err.message);
  process.exit(1);
}
