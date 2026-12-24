import 'dotenv/config';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { Client, Collection, Events, GatewayIntentBits, MessageFlags } from 'discord.js';
import { config } from './config.js';
import { installFileConsole } from './logger.js';
import { load } from './db.js';
import { sweepInvites } from './teams.js';
import { sweepPending } from './pending-results.js';
import { commands as commandList } from './commands/index.js';
import { handleContractButton } from './interactions/contract-buttons.js';
import { handleCloseAllComponent } from './channel-close.js';
import { handleViewChannelsComponent } from './channel-view.js';
import { handleResetAfcopaComponent } from './commands/reset-afcopa.js';
import { handleResultModal } from './interactions/result-modal.js';
import { handleTicketButton, handleTicketCloseModal, handleTicketSelect } from './tickets.js';
import { sendWelcome } from './welcome.js';
import { refreshDashboards } from './dashboard.js';
import { handleHoneypotMessage } from './honeypot.js';
import { refreshOwnershipPanels } from './ownership.js';

installFileConsole();

// Só uma instância: dois processos ao mesmo tempo sobrescrevem o data/db.json.
const lockDir = path.resolve(process.env.DATA_DIR ?? 'data');
const lockFile = path.join(lockDir, 'bot.lock');
fs.mkdirSync(lockDir, { recursive: true });

function processAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

if (fs.existsSync(lockFile)) {
  const otherPid = Number(fs.readFileSync(lockFile, 'utf8').trim());
  if (Number.isInteger(otherPid) && otherPid > 0 && otherPid !== process.pid && processAlive(otherPid)) {
    console.error(`❌ Já existe um bot rodando (PID ${otherPid}). Feche o outro antes de abrir de novo.`);
    process.exit(1);
  }
}

fs.writeFileSync(lockFile, String(process.pid));

function releaseLock() {
  try {
    if (Number(fs.readFileSync(lockFile, 'utf8').trim()) === process.pid) fs.unlinkSync(lockFile);
  } catch {
    // arquivo já removido
  }
}

process.on('exit', releaseLock);
process.on('SIGINT', () => {
  releaseLock();
  process.exit(0);
});
process.on('SIGTERM', () => {
  releaseLock();
  process.exit(0);
});

load();

const commands = new Collection(commandList.map((command) => [command.data.name, command]));

function createClient(intents) {
  const client = new Client({ intents });

  client.once(Events.ClientReady, (readyClient) => {
    const members = readyClient.guilds.cache.reduce((total, guild) => total + guild.memberCount, 0);
    console.log(
      `✅ Logado como ${readyClient.user.tag} em ${readyClient.guilds.cache.size} servidor(es) ` +
        `(${members} membros visíveis — boas-vindas ${members ? 'ativo' : 'sem membros em cache'}).`,
    );
    refreshDashboards(readyClient).catch(() => {});
  });

  client.on(Events.GuildMemberAdd, (member) => {
    sendWelcome(member).catch((err) => console.error('[welcome]', err.message));
  });

  client.on(Events.MessageCreate, (message) => {
    handleHoneypotMessage(message).catch((err) => console.error('[honeypot]', err.message));
  });

  client.on(Events.InteractionCreate, async (interaction) => {
    try {
      if (interaction.isAutocomplete()) {
        await commands.get(interaction.commandName)?.autocomplete?.(interaction);
        return;
      }

      if (interaction.isChatInputCommand()) {
        const command = commands.get(interaction.commandName);
        if (!command) return;
        await command.execute(interaction);
        return;
      }

      if (
        (interaction.isButton() || interaction.isChannelSelectMenu()) &&
        interaction.customId.startsWith('close-all:')
      ) {
        await handleCloseAllComponent(interaction);
        return;
      }

      if (
        (interaction.isButton() || interaction.isChannelSelectMenu()) &&
        interaction.customId.startsWith('ver-canais:')
      ) {
        await handleViewChannelsComponent(interaction);
        return;
      }

      if (interaction.isButton() && interaction.customId.startsWith('reset-afcopa:')) {
        await handleResetAfcopaComponent(interaction);
        return;
      }

      if (interaction.isButton() && interaction.customId.startsWith('contract:')) {
        await handleContractButton(interaction);
        return;
      }

      if (interaction.isButton() && interaction.customId.startsWith('ticket:')) {
        await handleTicketButton(interaction);
        return;
      }

      if (interaction.isStringSelectMenu() && interaction.customId.startsWith('ticket:')) {
        await handleTicketSelect(interaction);
        return;
      }

      if (interaction.isModalSubmit() && interaction.customId.startsWith('resultado:')) {
        await handleResultModal(interaction);
        return;
      }

      if (interaction.isModalSubmit() && interaction.customId.startsWith('ticket-fechar:')) {
        await handleTicketCloseModal(interaction);
      }
    } catch (err) {
      console.error(`[interaction] ${interaction.commandName ?? interaction.customId}:`, err);

      const payload = {
        content: '💥 Algo deu errado aqui. Tente de novo em instantes.',
        flags: MessageFlags.Ephemeral,
      };

      if (interaction.deferred || interaction.replied) {
        await interaction.followUp(payload).catch(() => {});
      } else {
        await interaction.reply(payload).catch(() => {});
      }
    }
  });

  return client;
}

// GuildMembers é necessário para o boas-vindas (e é privileged, pode estar
// desligado no portal); GuildMessages é necessário para o honeypot e não é.
let client = createClient([
  GatewayIntentBits.Guilds,
  GatewayIntentBits.GuildMembers,
  GatewayIntentBits.GuildMessages,
]);

setInterval(() => {
  const removed = sweepInvites();
  if (removed) console.log(`[invites] ${removed} convite(s) expirado(s) removido(s).`);
  sweepPending();
}, 60_000).unref();

setInterval(() => {
  refreshDashboards(client).catch(() => {});
  refreshOwnershipPanels(client).catch(() => {});
}, 5 * 60_000).unref();

if (!config.token) {
  console.error('❌ DISCORD_TOKEN não definido. Copie .env.example para .env e preencha.');
  process.exit(1);
}

client.login(config.token).catch(async (err) => {
  const message = String(err?.message ?? '');
  const disallowedIntent = err?.code === 4014 || /disallowed intents/i.test(message);

  if (disallowedIntent) {
    console.warn(
      '⚠️ O intent "Server Members" não está ativado no Developer Portal. ' +
        'O bot vai rodar sem o boas-vindas automático.',
    );

    try {
      client.destroy();
    } catch {
      // ignora
    }

    client = createClient([GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages]);
    await client.login(config.token).catch((retryErr) => {
      console.error('❌ Falha no login:', retryErr.message);
      process.exit(1);
    });
    return;
  }

  console.error('❌ Falha no login:', message);
  process.exit(1);
});

// Servidor de health check para hosts que exigem uma porta HTTP (Render etc.)
if (process.env.PORT) {
  const port = Number(process.env.PORT);
  http
    .createServer((_req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('ok');
    })
    .listen(port, '0.0.0.0', () => {
      console.log(`[health] ouvindo na porta ${port}`);
    });
}
