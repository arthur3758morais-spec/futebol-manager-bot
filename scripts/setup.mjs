import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import process from 'node:process';

const ENV_FILE = path.resolve('.env');

function parseEnv(text) {
  const out = {};
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (match) out[match[1]] = match[2];
  }
  return out;
}

function validate({ token, clientId }) {
  const problems = [];

  if (!token) problems.push('DISCORD_TOKEN vazio.');
  else if (token.length < 50 || /\s/.test(token)) problems.push('DISCORD_TOKEN parece invalido (copie de novo do Developer Portal).');

  if (!clientId) problems.push('CLIENT_ID vazio.');
  else if (!/^\d{17,20}$/.test(clientId)) problems.push('CLIENT_ID deve ser so numeros (o Application ID).');

  return problems;
}

if (process.argv.includes('--check')) {
  if (!fs.existsSync(ENV_FILE)) {
    console.log('ERRO: .env nao existe. Rode CONFIGURAR.bat');
    process.exit(1);
  }

  const env = parseEnv(fs.readFileSync(ENV_FILE, 'utf8'));
  const problems = validate({ token: env.DISCORD_TOKEN, clientId: env.CLIENT_ID });

  if (problems.length) {
    console.log('ERRO: configuracao incompleta:');
    for (const p of problems) console.log(' - ' + p);
    process.exit(1);
  }

  console.log('OK: token e CLIENT_ID preenchidos.');
  if (!env.GUILD_ID) console.log('Aviso: GUILD_ID vazio -> comandos globais (podem levar ate 1h para aparecer).');
  process.exit(0);
}

// --- modo interativo ---
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

console.log('');
console.log('=== Configuracao do Futebol Manager Bot ===');
console.log('Cole os valores quando pedir. Se errar, rode de novo.');
console.log('');

const token = (await rl.question('1) DISCORD_TOKEN (Developer Portal > Bot > Reset Token): ')).trim();
const clientId = (await rl.question('2) CLIENT_ID (General Information > Application ID): ')).trim();
const guildId = (await rl.question('3) GUILD_ID (opcional - ID do servidor, Enter para pular): ')).trim();

rl.close();

const problems = validate({ token, clientId });

if (problems.length) {
  console.log('');
  console.log('ERRO:');
  for (const p of problems) console.log(' - ' + p);
  console.log('');
  console.log('Rode CONFIGURAR.bat novamente.');
  process.exit(1);
}

const content = [
  '# Gerado automaticamente pelo CONFIGURAR.bat',
  `DISCORD_TOKEN=${token}`,
  `CLIENT_ID=${clientId}`,
  `GUILD_ID=${guildId}`,
  '',
  'INVITE_TTL_MINUTES=15',
  'AUTO_TEAM_ROLES=true',
  'TEAM_ROLE_PREFIX=⚽ ',
  'ADMIN_IDS=',
  '',
].join('\n');

fs.writeFileSync(ENV_FILE, content, 'utf8');

console.log('');
console.log('OK: .env salvo!');
console.log('');
console.log('Link para convidar o bot no seu servidor:');
console.log(`https://discord.com/oauth2/authorize?client_id=${clientId}&permissions=268519424&scope=bot%20applications.commands`);
console.log('');
console.log('Agora abra INICIAR-BOT.bat (ou o atalho "Futebol Bot" na area de trabalho).');
