import fs from 'node:fs';
import path from 'node:path';
import { migrate } from './migrate.js';
import { defaultHoneypot } from './honeypot-defaults.js';

// Resolvido em tempo de execução para que testes possam usar DATA_DIR próprio.
const dataDir = () => path.resolve(process.env.DATA_DIR ?? 'data');
const dbFile = () => path.join(dataDir(), 'db.json');
const tmpFile = () => path.join(dataDir(), 'db.json.tmp');

const EMPTY = () => ({
  teams: {},
  players: {},
  invites: {},
  welcome: null,
  dashboards: [],
  tickets: [],
  ticketCounter: 0,
  freeAgents: {},
  honeypot: defaultHoneypot(),
  ownershipPanels: {},
  settings: {},
});

let db = EMPTY();

/** Carrega data/db.json (cria estrutura vazia se não existir). */
export function load() {
  const file = dbFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });

  const read = (target) => {
    const parsed = JSON.parse(fs.readFileSync(target, 'utf8'));
    return migrate({ ...EMPTY(), ...parsed });
  };

  if (!fs.existsSync(file)) {
    db = EMPTY();
    return db;
  }

  try {
    const { db: migrated, changed } = read(file);
    db = migrated;
    if (changed) {
      console.log('[db] dados migrados para o novo formato.');
      save();
    }
  } catch (err) {
    const backup = `${file}.bak`;
    if (fs.existsSync(backup)) {
      console.warn('[db] db.json inválido, restaurando backup:', err.message);
      try {
        db = read(backup).db;
        save();
        return db;
      } catch (backupErr) {
        console.error('[db] backup também inválido:', backupErr.message);
      }
    }

    console.error('[db] falha ao ler data/db.json, começando vazio:', err.message);
    db = EMPTY();
  }

  return db;
}

export function getDb() {
  return db;
}

/** Grava de forma atômica (tmp + rename) para não corromper em queda no meio. */
export function save() {
  const file = dbFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });

  if (fs.existsSync(file)) {
    fs.copyFileSync(file, `${file}.bak`);
  }

  fs.writeFileSync(tmpFile(), JSON.stringify(db, null, 2));
  fs.renameSync(tmpFile(), file);
}
