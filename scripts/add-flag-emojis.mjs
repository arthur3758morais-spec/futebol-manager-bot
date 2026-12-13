import 'dotenv/config';

const API = 'https://discord.com/api/v10';
const GUILD_ID = process.env.GUILD_ID || '1581130393862668421';
const token = process.env.DISCORD_TOKEN;

if (!token) {
  console.error('DISCORD_TOKEN não definido no .env');
  process.exit(1);
}

// nome do emoji -> código do país no flagcdn.com
const FLAGS = [
  ['bra', 'br'],
  ['arg', 'ar'],
  ['fra', 'fr'],
  ['esp', 'es'],
  ['ing', 'gb-eng'],
  ['por', 'pt'],
  ['ale', 'de'],
  ['hol', 'nl'],
  ['ita', 'it'],
  ['bel', 'be'],
  ['cro', 'hr'],
  ['uru', 'uy'],
  ['col', 'co'],
  ['mex', 'mx'],
  ['eua', 'us'],
  ['jap', 'jp'],
  ['mar', 'ma'],
  ['cor', 'kr'],
  ['sen', 'sn'],
  ['equ', 'ec'],
  ['egi', 'eg'],
  ['alg', 'dz'],
  ['nga', 'ng'],
  ['cmr', 'cm'],
  ['gan', 'gh'],
  ['civ', 'ci'],
  ['afs', 'za'],
  ['tun', 'tn'],
  ['can', 'ca'],
  ['chi', 'cl'],
  ['per', 'pe'],
];

const headers = { Authorization: `Bot ${token}` };
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const listRes = await fetch(`${API}/guilds/${GUILD_ID}/emojis`, { headers });
if (!listRes.ok) {
  console.error('Não consegui listar os emojis:', listRes.status, await listRes.text());
  process.exit(1);
}

const existing = await listRes.json();
const names = new Set(existing.map((emoji) => emoji.name));
console.log(`Emojis atuais no servidor: ${existing.length}`);

let added = 0;
let skipped = 0;
let failed = 0;

for (const [name, code] of FLAGS) {
  if (names.has(name)) {
    console.log(`• ${name} já existe, pulando`);
    skipped += 1;
    continue;
  }

  const imageRes = await fetch(`https://flagcdn.com/w160/${code}.png`);
  if (!imageRes.ok) {
    console.log(`✗ ${name}: bandeira ${code} não encontrada (${imageRes.status})`);
    failed += 1;
    continue;
  }

  const buffer = Buffer.from(await imageRes.arrayBuffer());
  const image = `data:image/png;base64,${buffer.toString('base64')}`;

  const res = await fetch(`${API}/guilds/${GUILD_ID}/emojis`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, image }),
  });

  if (!res.ok) {
    console.log(`✗ ${name}: ${res.status} ${await res.text()}`);
    failed += 1;
  } else {
    const emoji = await res.json();
    console.log(`✓ ${name} criado (${emoji.id})`);
    added += 1;
  }

  await sleep(400);
}

console.log(`\nPronto: ${added} criado(s), ${skipped} já existia(m), ${failed} falha(s).`);
