const ESCAPES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ESCAPES[char]);
}

function attachmentsOf(message) {
  const list = message.attachments;
  if (!list) return [];
  if (Array.isArray(list)) return list;
  return typeof list.values === 'function' ? [...list.values()] : [];
}

function timestamp(date) {
  return new Date(date).toLocaleString('pt-BR');
}

/** Gera um HTML simples e legível do ticket para guardar no canal de logs. */
export function buildTranscript({ guildName, channelName, number, categoryLabel, record, messages = [] }) {
  const rows = messages
    .map((message) => {
      const author = message.author?.tag ?? message.author?.username ?? 'Desconhecido';
      const bot = message.author?.bot ? ' <span class="bot">BOT</span>' : '';
      const content = escapeHtml(message.content || '').replace(/\n/g, '<br>');

      const embeds = (message.embeds ?? [])
        .map((embed) => {
          const title = embed.title ? `<strong>${escapeHtml(embed.title)}</strong><br>` : '';
          const description = escapeHtml(embed.description ?? '').replace(/\n/g, '<br>');
          return `<div class="embed">${title}${description}</div>`;
        })
        .join('');

      const files = attachmentsOf(message)
        .map((file) => `<div class="file">📎 <a href="${escapeHtml(file.url)}">${escapeHtml(file.name)}</a></div>`)
        .join('');

      return `<div class="msg"><div class="head"><span class="author">${escapeHtml(author)}</span>${bot}<span class="time">${timestamp(message.createdTimestamp)}</span></div><div class="body">${content}${embeds}${files}</div></div>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>Ticket #${number} — ${escapeHtml(guildName)}</title>
<style>
  body { margin: 0; padding: 24px; background: #313338; color: #dbdee1; font-family: "gg sans", "Segoe UI", Arial, sans-serif; }
  h1 { font-size: 20px; margin: 0 0 4px; color: #f2f3f5; }
  .meta { color: #949ba4; font-size: 13px; margin-bottom: 20px; }
  .msg { padding: 10px 12px; border-radius: 8px; margin-bottom: 8px; background: #2b2d31; }
  .head { display: flex; gap: 8px; align-items: baseline; font-size: 13px; margin-bottom: 4px; }
  .author { color: #f2f3f5; font-weight: 600; }
  .bot { background: #5865f2; color: #fff; border-radius: 4px; padding: 0 4px; font-size: 10px; }
  .time { color: #949ba4; font-size: 11px; }
  .body { white-space: normal; line-height: 1.4; word-wrap: break-word; }
  .embed { border-left: 4px solid #5865f2; background: #232428; padding: 8px 10px; margin-top: 6px; border-radius: 4px; }
  .file a { color: #00a8fc; }
  .empty { color: #949ba4; }
</style>
</head>
<body>
  <h1>Ticket #${number} — ${escapeHtml(channelName)}</h1>
  <div class="meta">
    Servidor: ${escapeHtml(guildName)} ·
    ${categoryLabel ? `Categoria: ${escapeHtml(categoryLabel)} ·` : ''}
    Aberto por: ${escapeHtml(record?.userTag ?? record?.userId ?? '?')} ·
    Fechado por: ${escapeHtml(record?.closedByTag ?? '?')} ·
    Motivo: ${escapeHtml(record?.reason ?? 'não informado')} ·
    Mensagens: ${messages.length}
  </div>
  ${rows || '<div class="empty">Nenhuma mensagem.</div>'}
</body>
</html>`;
}
