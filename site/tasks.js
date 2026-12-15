'use strict';

// Банк заданий и чистая логика HTML-тренажёра.
// Файл работает и в браузере (window.ZHI_SHI), и в Node (module.exports) — для тестов.

const LETTER = [
  { text: 'ма_шина', answer: 'и', hint: 'После ж и ш — пиши и.', reaction: 'пиши с И.' },
  { text: 'ж_раф', answer: 'и', hint: 'После ж и ш — пиши и.', reaction: 'пиши с И.' },
  { text: 'ж_лтый', answer: 'ё', hint: 'После ж и ш — пиши и (здесь ударное ё).', reaction: 'пиши с И (ё).' },
  { text: 'ш_рох', answer: 'и', hint: 'После ж и ш — пиши и.', reaction: 'пиши с И.' },
  { text: 'ш_ум', answer: 'и', hint: 'После ж и ш — пиши и.', reaction: 'пиши с И.' },
  { text: 'ш_ть', answer: 'и', hint: 'После ж и ш — пиши и.', reaction: 'пиши с И.' },
  { text: 'ч_шка', answer: 'а', hint: 'Ча и ща пишутся после ч и щ.', reaction: 'пиши ЧА.' },
  { text: 'ч_сто', answer: 'а', hint: 'Ча и ща пишутся после ч и щ.', reaction: 'пиши ЧА.' },
  { text: 'ч_лки', answer: 'а', hint: 'Ча и ща пишутся после ч и щ.', reaction: 'пиши ЧА.' },
  { text: 'щ_ни', answer: 'а', hint: 'Ча и ща пишутся после ч и щ.', reaction: 'пиши ЩА.' },
  { text: 'щ_вель', answer: 'а', hint: 'Ча и ща пишутся после ч и щ.', reaction: 'пиши ЩА.' },
  { text: 'ов_щи', answer: 'а', hint: 'Ча и ща пишутся после ч и щ.', reaction: 'пиши ЩА.' },
];

const CHOICE = [
  { text: 'Ма_шина стоит у дома.', options: ['жы', 'жи', 'ши'], correct: 'жи', reaction: 'Машина — ЖИ-ШИ пиши с И.' },
  { text: 'Ж_раф жуёт листья.', options: ['жы', 'жи', 'жэ'], correct: 'жи', reaction: 'Жираф — ЖИ-ШИ пиши с И.' },
  { text: 'Ш_рох в лесу.', options: ['ши', 'шы', 'ша'], correct: 'ши', reaction: 'Шорох — ЖИ-ШИ пиши с И.' },
  { text: 'Он пош_л домой.', options: ['ёл', 'ил', 'ыл'], correct: 'ил', reaction: 'Пошёл — ЖИ-ШИ пиши с И.' },
  { text: 'Ш_рокая дорога.', options: ['ши', 'шы', 'ща'], correct: 'ши', reaction: 'Широкий — ЖИ-ШИ пиши с И.' },
  { text: 'Ч_шка на столе.', options: ['ча', 'ща', 'чо'], correct: 'ча', reaction: 'Чашка — ЧА-ЩА пиши ЧА.' },
  { text: 'Ч_сто идут дожди.', options: ['ча', 'ща', 'тча'], correct: 'ча', reaction: 'Часто — ЧА-ЩА пиши ЧА.' },
  { text: 'Щ_ни в миске.', options: ['ща', 'ча', 'ша'], correct: 'ща', reaction: 'Щи — ЧА-ЩА пиши ЩА.' },
  { text: 'Он ч_стно ответил.', options: ['е', 'я', 'и'], correct: 'е', reaction: 'Честно — после ч пиши Е.' },
  { text: 'В лесу ш_рох.', options: ['ши', 'ша', 'шы'], correct: 'ши', reaction: 'Шорох — ЖИ-ШИ пиши с И.' },
];

const ERROR = [
  { text: 'Он жыл в городе.', correct: 'жил', reaction: 'жи — пиши с И.' },
  { text: 'Мальчик читает шырокую книгу.', correct: 'широкую', reaction: 'ши — пиши с И.' },
  { text: 'На столе стояла щерая кружка.', correct: 'жёлтая', reaction: 'После ж пиши Ё: жёлтая.', soft: true },
  { text: 'Она пила чашку щая.', correct: 'чая', reaction: 'ЧА-ЩА пиши ЧА.' },
  { text: 'В огороде росли овощы.', correct: 'овощи', reaction: 'ЩА-ЩИ пиши с И.' },
  { text: 'Девочка жыгала в мяч.', correct: 'жила', reaction: 'жи — пиши с И.' },
  { text: 'Учитель читал щеткой буквы.', correct: 'щёткой', reaction: 'ЩЁТКА пиши с Ё.', soft: true },
  { text: 'На уроке было чиста и тихо.', correct: 'чисто', reaction: 'После ч пиши Т, а не Ц.' },
  { text: 'Он часто ходил в шыколу.', correct: 'школу', reaction: 'ши — пиши с И.' },
  { text: 'Шар лежал на шыроком столе.', correct: 'широком', reaction: 'ши — пиши с И.' },
];

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Режим: all | letter | choice | error. В all — случайные 8 из всех банков.
function buildTasks(mode) {
  if (mode === 'letter') return shuffle(LETTER).slice(0, 8);
  if (mode === 'choice') return shuffle(CHOICE).slice(0, 8);
  if (mode === 'error') return shuffle(ERROR).slice(0, 8);
  return shuffle([
    ...shuffle(LETTER).slice(0, 4),
    ...shuffle(CHOICE).slice(0, 2),
    ...shuffle(ERROR).slice(0, 2),
  ]);
}

function kindOf(task) {
  if (task.options) return 'choice';
  if (/[ _]/.test(task.text) && !task.correct) return 'letter';
  return 'error';
}

function norm(s) {
  return String(s).toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9 ]/g, '').replace(/\s+/g, ' ').trim();
}

// Проверка ответа. raw — строка (буква, номер варианта или слово).
function checkAnswer(task, raw) {
  const kind = kindOf(task);
  let val = String(raw == null ? '' : raw).trim().toLowerCase();
  if (!val) return false;

  if (kind === 'choice') {
    const n = parseInt(val, 10);
    if (String(n) === val && n >= 1 && n <= task.options.length) {
      val = task.options[n - 1].toLowerCase();
    }
    return val === task.correct.toLowerCase();
  }
  if (kind === 'letter') return val === task.answer.toLowerCase();
  return norm(val) === norm(task.correct);
}

const PRAISE = [
  '✅ Молодец!', '✅ Отлично!', '✅ Супер!', '✅ Точно!', '✅ Правильно!',
  '✅ Гениально!', '✅ Умница!', '✅ Всё верно!',
];

function feedback(task, ok) {
  if (ok) {
    const p = PRAISE[Math.floor(Math.random() * PRAISE.length)];
    return `${p} ${task.text} → ${task.correct || task.answer} — ${task.reaction}`;
  }
  return `❌ Пока нет. ${task.hint || task.reaction} Посмотри ещё раз и попробуй.`;
}

const RULES = [
  '📜 Правила, которые мы тренируем:',
  '1️⃣ После ж и ш всегда пишется и: жираф, жить, жёлтый, широкий, шум, шить. Жы и шы не бывает!',
  '2️⃣ Ча и ща пишутся после ч и щ: чашка, часто, учить; щи, щавель, овощи.',
].join('\n');

const api = { LETTER, CHOICE, ERROR, shuffle, buildTasks, kindOf, checkAnswer, feedback, RULES, PRAISE };

if (typeof module !== 'undefined' && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.ZHI_SHI = api;
