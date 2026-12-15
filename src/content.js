'use strict';

// Тексты бота и банк заданий. Три типа заданий:
//  1) letter  — «Вставь букву»: слово с пропуском, ученик пишет только букву;
//  2) choice  — «Выбери правильное слово»: три варианта, ученик пишет номер или слово;
//  3) error   — «Найди ошибку»: предложение с ошибкой, ученик пишет верное слово.

const WELCOME = [
  'Привет! Я тренажёр по правилам «жи-ши» и «ча-ща» для 2 класса. 📚',
  '',
  'Выбери в меню тип тренировки или нажми «Вся тренировка» — 8 заданий всех типов.',
  'Отвечать нужно сообщением: напиши букву, номер варианта или верное слово.',
  'Если ответишь неверно, я объясню правило и предложу попробовать снова.',
].join('\n');

const RULES = [
  '📜 Правила, которые мы тренируем:',
  '',
  '1️⃣ После ж и ш всегда пишется и:',
  '   жираф, жить, жёлтый, широкий, шум, шить.',
  '   Жы и шы не бывает!',
  '',
  '2️⃣ Ча и ща — пишутся после ч и щ:',
  '   чашка, часто, учить (ча);',
  '   щи, щавель, овощи (ща).',
  '',
  'Отвечать нужно сообщением: напиши букву, номер варианта или верное слово.',
].join('\n');

const FINAL_GOOD = '🎉 Отличный результат! Правило «жи-ши, ча-ща» ты знаешь хорошо!';
const FINAL_OK = '👍 Хорошо! Ещё пара тренировок — и будет идеально.';
const FINAL_LOW = '💪 Ничего страшного! Прочитай правила ещё раз и попробуй снова.';

// ---- 1. Вставь букву ----
// display — слово с пропуском, answer — нужная буква,
// word — слово целиком (для реакции), hint — подсказка при ошибке,
// rule — формулировка правила для реакции «верно».
const LETTER_TASKS = [
  { type: 'letter', topic: 'жи-ши', display: 'маш_на', answer: 'и', word: 'Машина', hint: 'После Ш пиши И!', rule: 'ЖИ-ШИ пиши с И' },
  { type: 'letter', topic: 'жи-ши', display: 'ж_раф', answer: 'и', word: 'Жираф', hint: 'После Ж пиши И!', rule: 'ЖИ-ШИ пиши с И' },
  { type: 'letter', topic: 'ча-ща', display: 'ч_шка', answer: 'а', word: 'Чашка', hint: 'После Ч пиши А!', rule: 'ЧА-ЩА пиши с А' },
  { type: 'letter', topic: 'ча-ща', display: 'щ_ка', answer: 'у', word: 'Щука', hint: 'После Щ пиши У!', rule: 'После Щ пиши У' },
  { type: 'letter', topic: 'жи-ши', display: 'ш_шка', answer: 'и', word: 'Шишка', hint: 'После Ш пиши И!', rule: 'ЖИ-ШИ пиши с И' },
  { type: 'letter', topic: 'ча-ща', display: 'рощ_', answer: 'а', word: 'Роща', hint: 'После Щ пиши А!', rule: 'После Щ пиши А' },
  { type: 'letter', topic: 'ча-ща', display: 'ч_до', answer: 'у', word: 'Чудо', hint: 'После Ч пиши У!', rule: 'После Ч пиши У' },
  { type: 'letter', topic: 'ча-ща', display: 'свеч_', answer: 'а', word: 'Свеча', hint: 'После Ч пиши А!', rule: 'ЧА-ЩА пиши с А' },
  { type: 'letter', topic: 'жи-ши', display: 'ж_знь', answer: 'и', word: 'Жизнь', hint: 'После Ж пиши И!', rule: 'ЖИ-ШИ пиши с И' },
  { type: 'letter', topic: 'ча-ща', display: 'щ_пальце', answer: 'у', word: 'Щупальце', hint: 'После Щ пиши У!', rule: 'После Щ пиши У' },
];

// ---- 2. Выбери правильное слово ----
// variants — три варианта, correct — индекс верного (0-based), rule — правило.
const CHOICE_TASKS = [
  { type: 'choice', topic: 'жи-ши', variants: ['жызнь', 'жизнь', 'жиснь'], correct: 1, rule: 'ЖИ-ШИ пиши с И' },
  { type: 'choice', topic: 'ча-ща', variants: ['чяшка', 'чашка', 'чашшка'], correct: 1, rule: 'ЧА-ЩА пиши с А' },
  { type: 'choice', topic: 'ча-ща', variants: ['щюка', 'щука', 'щушка'], correct: 1, rule: 'После Щ пиши У' },
  { type: 'choice', topic: 'жи-ши', variants: ['машина', 'машына', 'машшина'], correct: 0, rule: 'ЖИ-ШИ пиши с И' },
  { type: 'choice', topic: 'ча-ща', variants: ['чюдо', 'чудо', 'чюдоо'], correct: 1, rule: 'После Ч пиши У' },
  { type: 'choice', topic: 'жи-ши', variants: ['шышка', 'шишка', 'шышша'], correct: 1, rule: 'ЖИ-ШИ пиши с И' },
  { type: 'choice', topic: 'ча-ща', variants: ['рощя', 'роща', 'рощща'], correct: 1, rule: 'После Щ пиши А' },
  { type: 'choice', topic: 'жи-ши', variants: ['жыраф', 'жираф', 'жырафф'], correct: 1, rule: 'ЖИ-ШИ пиши с И' },
];

// ---- 3. Найди ошибку ----
// sentence — предложение с ошибкой, wrong — слово с ошибкой,
// correctWord — верное слово, rule — правило.
const ERROR_TASKS = [
  { type: 'error', topic: 'жи-ши', sentence: 'У Машы новая кукла.', wrong: 'Машы', correctWord: 'Маши', rule: 'ЖИ-ШИ пиши с И' },
  { type: 'error', topic: 'жи-ши', sentence: 'В лесу растут душыстые ландыши.', wrong: 'душыстые', correctWord: 'душистые', rule: 'ЖИ-ШИ пиши с И' },
  { type: 'error', topic: 'ча-ща', sentence: 'Мы пошли в рощю за грибами.', wrong: 'рощю', correctWord: 'рощу', rule: 'После Щ пиши У' },
  { type: 'error', topic: 'ча-ща', sentence: 'На столе лежит чяшка.', wrong: 'чяшка', correctWord: 'чашка', rule: 'ЧА-ЩА пиши с А' },
  { type: 'error', topic: 'жи-ши', sentence: 'Жыраф ест листья.', wrong: 'Жыраф', correctWord: 'Жираф', rule: 'ЖИ-ШИ пиши с И' },
  { type: 'error', topic: 'ча-ща', sentence: 'Я поймал щюку.', wrong: 'щюку', correctWord: 'щуку', rule: 'После Щ пиши У' },
  { type: 'error', topic: 'ча-ща', sentence: 'В небе летит чяйка.', wrong: 'чяйка', correctWord: 'чайка', rule: 'ЧА-ЩА пиши с А' },
  { type: 'error', topic: 'жи-ши', sentence: 'У ежа колючие шышки.', wrong: 'шышки', correctWord: 'шишки', rule: 'ЖИ-ШИ пиши с И' },
];

module.exports = { WELCOME, RULES, FINAL_GOOD, FINAL_OK, FINAL_LOW, LETTER_TASKS, CHOICE_TASKS, ERROR_TASKS };
