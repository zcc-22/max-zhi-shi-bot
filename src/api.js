'use strict';

// Минимальный клиент MAX Bot API (без внешних зависимостей).
// Документация: https://dev.max.ru/docs-api/
// Лимиты: 30 rps на платформу, не более 2 сообщений в секунду в один чат.

const BASE = 'https://platform-api2.max.ru';

class MaxApi {
  constructor(token) {
    this.token = token;
  }

  async call(method, path, { query, body, timeoutMs = 45000 } = {}) {
    const url = new URL(BASE + path);
    if (query) {
      for (const [k, v] of Object.entries(query)) {
        if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
      }
    }
    const res = await fetch(url, {
      method,
      headers: {
        Authorization: this.token,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(timeoutMs),
    });
    const raw = await res.text();
    let data = null;
    try {
      data = raw ? JSON.parse(raw) : null;
    } catch (_) {
      /* не JSON */
    }
    if (!res.ok) {
      const code = data && data.code ? data.code : '';
      const msg = data && data.message ? data.message : raw.slice(0, 200);
      throw new Error(`HTTP ${res.status} ${code} ${msg}`.trim());
    }
    if (data && data.success === false) {
      throw new Error(`${data.code || ''} ${data.message || ''}`.trim());
    }
    return data;
  }

  getMe() {
    return this.call('GET', '/me');
  }

  // Long Polling (для разработки и тестирования; production — Webhook)
  getUpdates(marker, timeout = 30) {
    const query = { timeout, limit: 100 };
    if (marker !== undefined && marker !== null) query.marker = marker;
    return this.call('GET', '/updates', { query, timeoutMs: (timeout + 20) * 1000 });
  }

  // Удаление сообщения бота: DELETE /messages?message_id=<mid>
  deleteMessage(mid) {
    return this.call('DELETE', '/messages', { query: { message_id: mid } });
  }

  // target: { userId } для диалога или { chatId } для чата/канала
  async sendMessage(target, msg) {
    const query = target.chatId !== undefined && target.chatId !== null
      ? { chat_id: target.chatId }
      : { user_id: target.userId };
    const text = typeof msg === 'string' ? msg : msg && msg.text;
    const buttons = msg && msg.buttons;
    const body = { text };
    if (buttons && buttons.length) {
      body.attachments = [
        {
          type: 'inline_keyboard',
          payload: {
            buttons: buttons.map((row) =>
              row.map((b) => ({ type: 'callback', text: b.label, payload: b.payload }))
            ),
          },
        },
      ];
    }
    return this.call('POST', '/messages', { query, body });
  }
}

module.exports = { MaxApi, BASE };
