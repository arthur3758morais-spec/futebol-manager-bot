export const HONEYPOT_ACTIONS = ['timeout', 'kick', 'ban'];

/** Estrutura padrão do honeypot no banco. */
export function defaultHoneypot() {
  return {
    channelId: null,
    logChannelId: null,
    action: 'timeout',
    timeoutMs: 24 * 60 * 60 * 1000,
    total: 0,
    caught: [],
  };
}
