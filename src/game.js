'use strict';

// Логика тренажёра. Не зависит от API: на входе — текст сообщения,
// на выходе — массив сообщений для отправки: { text, buttons?: [[{ label, payload }]] }
// Типы заданий: letter (буква), choice (номер/слово), error (верное слово).

const content = require('./content');

const SESSION_SIZE = 8;

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function newSession() {
  return { phase: 'menu', tasks: buildTasks('all'), pos: 0, firstTry: 0, mistakes: 0, attempt: 0 };
}

// Сборка заданий по режиму: all | letter | choice | error
function buildTasks(mode) {
  if (mode === 'letter') return shuffle(content.LETTER_TASKS).slice(0, 8);
  if (mode === 'choice') return shuffle(content.CHOICE_TASKS).slice(0, 8);
  if (mode === 'error') return shuffle(content.ERROR_TASKS).slice(0, 8);
  // all: 3 буквы + 3 выбор + 2 ошибки, вперемешку
  return shuffle([
    ...shuffle(content.LETTER_TASKS).slice(0, 3),
    ...shuffle(content.CHOICE_TASKS).slice(0, 3),
    ...shuffle(content.ERROR_TASKS).slice(0, 2),
  ]);
}

// Постоянное меню: бот не удаляет его, пока не вернётся в меню заново
function menuMessage() {
  return {
    menu: true,
    text: content.WELCOME,
    buttons: [
      [{ label: '🚀 Вся тренировка (8 заданий)', payload: 'm:all' }],
      [
        { label: '✍️ Вставь букву', payload: 'm:letter' },
        { label: '🔢 Выбери слово', payload: 'm:choice' },
      ],
      [{ label: '🔎 Найди ошибку', payload: 'm:error' }],
      [{ label: '📜 Правила', payload: 'm:rules' }],
    ],
  };
}

function rulesMessage() {
  return {
    text: content.RULES,
    buttons: [[{ label: '◀️ Назад', payload: 'm:menu' }]],
  };
}

function questionMessage(session) {
  const t = session.tasks[session.pos];
  const header = `📝 Задание ${session.pos + 1}/${session.tasks.length} · ${t.type === 'letter' ? 'Вставь букву' : t.type === 'choice' ? 'Выбери слово' : 'Найди ошибку'}\n\n`;

  if (t.type === 'letter') {
    return {
      text: `${header}${t.display}\n\n✍️ Напиши только букву.`,
      buttons: [[{ label: '🛑 Выйти из теста', payload: 'm:exit' }]],
    };
  }
  if (t.type === 'choice') {
    const list = t.variants.map((v, i) => `${i + 1}) ${v}`).join('\n');
    return {
      text: `${header}${list}\n\n✍️ Напиши номер (1, 2 или 3) или слово целиком.`,
      buttons: [[{ label: '🛑 Выйти из теста', payload: 'm:exit' }]],
    };
  }
  return {
    text: `${header}${t.sentence}\n\n✍️ Напиши верное слово.`,
    buttons: [[{ label: '🛑 Выйти из теста', payload: 'm:exit' }]],
  };
}

function finalMessage(session) {
  const total = session.tasks.length;
  let grade;
  if (session.firstTry >= total - 1) grade = content.FINAL_GOOD;
  else if (session.firstTry >= Math.ceil(total / 2)) grade = content.FINAL_OK;
  else grade = content.FINAL_LOW;

  const text = [
    '🏁 Тренировка окончена!',
    `Заданий выполнено: ${total}`,
    `С первой попытки: ${session.firstTry}`,
    `Ошибок: ${session.mistakes}`,
    '',
    grade,
  ].join('\n');
  return {
    text,
    buttons: [
      [{ label: '🔁 Ещё раз', payload: 'm:again' }],
      [{ label: '🏠 В меню', payload: 'm:menu' }],
    ],
  };
}

function startSession(session, mode) {
  session.mode = mode || session.mode || 'all';
  session.tasks = buildTasks(session.mode);
  session.phase = 'quiz';
  session.pos = 0;
  session.firstTry = 0;
  session.mistakes = 0;
  session.attempt = 0;
  const q = questionMessage(session);
  q.fresh = true; // индекс: перед этим сообщением удалить старые сообщения теста
  return q;
}

function nextQuestion(session) {
  session.pos += 1;
  session.attempt = 0;
  if (session.pos >= session.tasks.length) {
    session.phase = 'menu';
    return finalMessage(session);
  }
  return questionMessage(session);
}

function normalize(s) {
  return String(s || '').trim().toLowerCase().replace(/ё/g, 'е');
}

function cap(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// Проверка ответа ученика. Возвращает true/false или null (не понял ответ).
function checkAnswer(t, raw) {
  const ans = normalize(raw);
  if (!ans) return null;

  if (t.type === 'letter') {
    if (ans === normalize(t.answer)) return true;
    // ученик написал слово целиком — тоже засчитываем
    if (ans === normalize(t.display.replace('_', t.answer))) return true;
    if (ans.length === 1) return false;
    return null;
  }

  if (t.type === 'choice') {
    const num = Number(ans);
    if (Number.isInteger(num) && num >= 1 && num <= t.variants.length) {
      return num - 1 === t.correct;
    }
    for (let k = 0; k < t.variants.length; k++) {
      if (normalize(t.variants[k]) === ans) return k === t.correct;
    }
    return null;
  }

  // error
  if (ans === normalize(t.correctWord)) return true;
  if (ans === normalize(t.wrong)) return false;
  return null;
}

// Реакция на ответ: { ok, text }
function reaction(t, ok) {
  if (t.type === 'letter') {
    return ok
      ? `✅ Молодец! ${t.word} — ${t.rule}.`
      : `❌ Попробуй ещё. ${t.hint} ${t.word}.`;
  }
  if (t.type === 'choice') {
    return ok
      ? `✅ Точно! ${t.rule}.`
      : `❌ Вспомни правило: ${t.rule}. Правильно: ${t.variants[t.correct]}.`;
  }
  return ok
    ? `✅ Ты нашёл ошибку! ${cap(t.correctWord)} — ${t.rule}.`
    : `❌ Посмотри внимательно. Ошибка в слове «${t.wrong}» — правильно «${t.correctWord}».`;
}

function unknownMessage(t) {
  if (t.type === 'letter') return 'Не понял 😊 Напиши только одну букву (например: и).';
  if (t.type === 'choice') return 'Не понял 😊 Напиши номер (1, 2 или 3) или слово из вариантов.';
  return 'Не понял 😊 Напиши верное слово из задания.';
}

// Обработка текстового сообщения. Возвращает массив сообщений или null.
function handleText(session, raw) {
  const text = normalize(raw);
  if (!text) return null;

  if (['/start', 'старт', 'начать', 'начало', 'привет', 'помощь', '/help'].includes(text)) {
    return session.phase === 'quiz' ? [questionMessage(session)] : [menuMessage()];
  }
  if (['правила', '/rules'].includes(text)) return [rulesMessage()];
  if (['ещё раз', 'еще раз', 'заново', '/again'].includes(text)) return [startSession(session)];
  if (['меню', '/menu', 'home'].includes(text)) {
    session.phase = 'menu';
    return [menuMessage()];
  }

  if (session.phase !== 'quiz') return [menuMessage()];

  const t = session.tasks[session.pos];
  const ok = checkAnswer(t, text);
  if (ok === null) return [unknownMessage(t)];

  if (ok) {
    if (session.attempt === 0) session.firstTry += 1;
    return [reaction(t, true), nextQuestion(session)];
  }

  session.mistakes += 1;
  session.attempt += 1;
  return [reaction(t, false), questionMessage(session)];
}

// Обработка нажатия кнопки (payload из inline-клавиатуры)
function handlePayload(session, payload) {
  if (payload === 'm:start' || payload === 'm:all') return [startSession(session, 'all')];
  if (payload === 'm:letter') return [startSession(session, 'letter')];
  if (payload === 'm:choice') return [startSession(session, 'choice')];
  if (payload === 'm:error') return [startSession(session, 'error')];
  if (payload === 'm:again') return [startSession(session)];
  if (payload === 'm:exit') {
    session.phase = 'menu';
    return [{ clearTest: true }];
  }
  if (payload === 'm:rules') return [rulesMessage()];
  if (payload === 'm:menu') {
    session.phase = 'menu';
    return [menuMessage()];
  }
  return null;
}

module.exports = { newSession, menuMessage, handleText, handlePayload };
