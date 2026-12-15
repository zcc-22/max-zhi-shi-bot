'use strict';

// Точка входа: long polling MAX Bot API + управление сессиями.
// Запуск: MAX_BOT_TOKEN=<токен> node src/index.js
// или положи токен в файл token.txt рядом с package.json.

const fs = require('fs');
const path = require('path');
const { MaxApi } = require('./api');
const game = require('./game');

function loadToken() {
  if (process.env.MAX_BOT_TOKEN) return process.env.MAX_BOT_TOKEN.trim();
  const file = path.join(__dirname, '..', 'token.txt');
  if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8').trim();
  return null;
}

const token = loadToken();
if (!token) {
  console.error('Не задан токен бота.');
  console.error('Создай файл token.txt (рядом с package.json) или переменную окружения MAX_BOT_TOKEN.');
  process.exit(1);
}

const api = new MaxApi(token);
const sessions = new Map();
let botUserId = null; // ID бота, определяется при старте

// Health-сервер: хостинг (Render) засыпает без входящих запросов,
// внешний пинг каждые 10 мин держит сервис бодрым.
// Локально PORT не задан — сервер не поднимается.
if (process.env.PORT) {
  const http = require('http');
  http
    .createServer((req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('ok');
    })
    .listen(process.env.PORT, () => {
      console.log(`Health: слушаю порт ${process.env.PORT}`);
    });
}

// ID собеседника в диалоге: тот, кто не бот (сообщение с кнопками
// приходит с sender=бот, его получатель — ученик)
function peerId(message) {
  const r = message && message.recipient;
  const s = message && message.sender;
  const ids = [];
  if (s && s.user_id) ids.push(s.user_id);
  if (r && r.user_id) ids.push(r.user_id);
  const peer = ids.find((id) => id !== botUserId);
  return peer || ids[0] || null;
}

function getSession(key) {
  let s = sessions.get(key);
  if (!s) {
    s = game.newSession();
    sessions.set(key, s);
  }
  return s;
}

// Ключ сессии: диалог — по собеседнику, групповой чат — по чату
function sessionKey(message) {
  const r = message && message.recipient;
  if (r && r.chat_type === 'dialog') {
    const peer = peerId(message);
    return peer ? `d${peer}` : null;
  }
  if (r && r.chat_id) return `c${r.chat_id}`;
  const peer = peerId(message);
  return peer ? `d${peer}` : null;
}

// Куда отвечать: в диалоге — собеседнику (не боту)
function targetOf(message) {
  const r = message && message.recipient;
  if (r && r.chat_type === 'dialog') {
    const peer = peerId(message);
    return peer ? { userId: peer } : null;
  }
  if (r && r.chat_id) return { chatId: r.chat_id };
  const peer = peerId(message);
  return peer ? { userId: peer } : null;
}

// mid из ответа POST /messages
function extractMid(res) {
  if (!res) return null;
  if (res.body && res.body.mid) return res.body.mid;
  if (res.mid) return res.mid;
  if (res.message) return extractMid(res.message);
  return null;
}

// Очередь отправки: не чаще 2 сообщений в секунду в один чат.
// Сообщения теста запоминаются в session.testMids и удаляются целиком
// при выходе из теста (clearTest) или его перезапуске (fresh).
// Постоянное меню (msg.menu) не удаляется, пока не приходит новое меню.
const chains = new Map();
const SEND_GAP_MS = 550;

async function delSafe(mid) {
  if (!mid) return;
  try {
    await api.deleteMessage(mid);
  } catch (err) {
    console.error(`[del] ${err.message}`);
  }
}

async function clearTest(session) {
  const mids = session.testMids || [];
  session.testMids = [];
  for (const mid of mids) await delSafe(mid);
}

function enqueue(key, target, msg, session) {
  const prev = chains.get(key) || Promise.resolve();
  const next = prev
    .then(async () => {
      await new Promise((r) => setTimeout(r, SEND_GAP_MS));

      if (msg.clearTest) {
        await clearTest(session); // вышли из теста: удалить всё, кроме меню
        return;
      }

      if (msg.menu) {
        // новое меню: старое меню и остатки теста удаляем
        await clearTest(session);
        await delSafe(session.menuMid);
        session.menuMid = null;
      } else if (msg.fresh) {
        // новый тест: удалить сообщения прошлого теста
        await clearTest(session);
      }

      const res = await api.sendMessage(target, msg);
      const mid = extractMid(res);
      if (!mid) return;
      if (msg.menu) session.menuMid = mid;
      else {
        if (!session.testMids) session.testMids = [];
        session.testMids.push(mid);
      }
    })
    .catch((err) => console.error(`[send] ${err.message}`));
  chains.set(key, next);
}

function sendAll(key, target, messages, session) {
  for (const m of messages) {
    if (m) enqueue(key, target, m, session);
  }
}

async function handleMessage(message) {
  if (message.sender && message.sender.is_bot) return; // не отвечаем другим ботам
  const key = sessionKey(message);
  const target = targetOf(message);
  if (!key || !target) return;
  const session = getSession(key);
  const replies = game.handleText(session, message.body ? message.body.text : message.text);
  if (replies) sendAll(key, target, replies, session);
}

async function handleCallback(update) {
  const cb = update.callback;
  if (!cb || !cb.payload) return;
  const message = update.message;
  let key = sessionKey(message);
  let target = targetOf(message);
  if (!key || !target) {
    key = `d${cb.user.user_id}`;
    target = { userId: cb.user.user_id };
  }
  const session = getSession(key);
  const replies = game.handlePayload(session, cb.payload);
  if (replies) sendAll(key, target, replies, session);
}

async function handleBotStarted(update) {
  // Пользователь нажал «Старт» (в том числе по диплинку https://max.ru/<ник>?start=...)
  const key = `d${update.user.user_id}`;
  const target = { userId: update.user.user_id };
  sendAll(key, target, [game.menuMessage()], getSession(key));
}

async function handleUpdate(update) {
  switch (update.update_type) {
    case 'message_created':
      return handleMessage(update.message);
    case 'message_callback':
      return handleCallback(update);
    case 'bot_started':
      return handleBotStarted(update);
    default:
      return undefined;
  }
}

async function main() {
  const me = await api.getMe();
  botUserId = me.user_id;
  console.log(`Бот запущен: ${me.name || me.first_name} (@${me.username || '-'})`);

  let marker;
  for (;;) {
    try {
      const res = await api.getUpdates(marker, 30);
      if (res.marker !== undefined && res.marker !== null) marker = res.marker;
      for (const u of res.updates || []) {
        try {
          await handleUpdate(u);
        } catch (err) {
          console.error(`[update ${u.update_type}] ${err.message}`);
        }
      }
    } catch (err) {
      console.error(`[poll] ${err.message}`);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
