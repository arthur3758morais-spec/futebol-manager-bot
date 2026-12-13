import 'dotenv/config';

const API = 'https://discord.com/api/v10';
const GUILD_ID = process.env.GUILD_ID || '1581130393862668421';
const token = process.env.DISCORD_TOKEN;

if (!token) {
  console.error('DISCORD_TOKEN não definido no .env');
  process.exit(1);
}

// nome no Discord -> arquivo do Twemoji (CC-BY 4.0, twitter/twemoji)
const ICONS = [
  ['Gol', '26bd'],
  ['assistencia', '1f3af'],
  ['YellowCard', '1f7e8'],
  ['RedCard', '1f7e5'],
  ['Referee', '1f9d1-200d-2696-fe0f'],
  ['MVP', '1f3c5'],
  ['Trofeu', '1f3c6'],
];

const CDN = 'https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.0.3/assets/72x72';
const headers = { Authorization: `Bot ${token}` };
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const existing = await (await fetch(`${API}/guilds/${GUILD_ID}/emojis`, { headers })).json();
const names = new Set(existing.map((emoji) => emoji.name));
console.log(`Emojis atuais: ${existing.length}`);

let added = 0;

for (const [name, code] of ICONS) {
  if (names.has(name)) {
    console.log(`• ${name} já existe`);
    continue;
  }

  const imageRes = await fetch(`${CDN}/${code}.png`);
  if (!imageRes.ok) {
    console.log(`✗ ${name}: ícone não encontrado (${imageRes.status})`);
    continue;
  }

  const buffer = Buffer.from(await imageRes.arrayBuffer());
  const res = await fetch(`${API}/guilds/${GUILD_ID}/emojis`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, image: `data:image/png;base64,${buffer.toString('base64')}` }),
  });

  if (!res.ok) {
    console.log(`✗ ${name}: ${res.status} ${await res.text()}`);
  } else {
    const emoji = await res.json();
    console.log(`✓ ${name} (${emoji.id})`);
    added += 1;
  }

  await sleep(400);
}

console.log(`\n${added} emoji(s) criado(s).`);
