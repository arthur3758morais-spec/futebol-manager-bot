import fs from 'node:fs';
import path from 'node:path';

const dir = path.resolve(process.env.DATA_DIR ?? 'data');
export const logFile = path.join(dir, 'bot.log');
const MAX_BYTES = 5 * 1024 * 1024;

fs.mkdirSync(dir, { recursive: true });

function rotate() {
  try {
    if (fs.statSync(logFile).size > MAX_BYTES) {
      fs.renameSync(logFile, `${logFile}.old`);
    }
  } catch {
    // arquivo ainda não existe ou está em uso
  }
}

function format(args) {
  return args
    .map((arg) => {
      if (typeof arg === 'string') return arg;
      if (arg instanceof Error) return arg.stack ?? arg.message;
      if (typeof arg === 'object' && arg !== null) {
        try {
          return JSON.stringify(arg);
        } catch {
          return String(arg);
        }
      }
      return String(arg);
    })
    .join(' ');
}

export function append(line) {
  try {
    fs.appendFileSync(logFile, `${new Date().toLocaleString('pt-BR')} ${line}\n`);
    rotate();
  } catch {
    // nunca deixa o log derrubar o bot
  }
}

/** Espelha console.log/warn/error em data/bot.log (síncrono, aparece na hora). */
export function installFileConsole() {
  const levels = [
    ['log', ''],
    ['warn', '⚠️ '],
    ['error', '❌ '],
  ];

  for (const [level, prefix] of levels) {
    const original = console[level].bind(console);
    console[level] = (...args) => {
      original(...args);
      append(prefix + format(args));
    };
  }
}
