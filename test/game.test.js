'use strict';

// Проверка логики тренажёра без подключения к API: node test/game.test.js

const assert = require('assert');
const game = require('../src/game');
const content = require('../src/content');

let failures = 0;
function check(name, fn) {
  try {
    fn();
    console.log(`ok   ${name}`);
  } catch (err) {
    failures += 1;
    console.error(`FAIL ${name}: ${err.message}`);
  }
}

// Правильный ответ для задания любого типа
function rightAnswer(t) {
  if (t.type === 'letter') return t.answer;
  if (t.type === 'choice') return String(t.correct + 1);
  return t.correctWord;
}

// Любой неправильный ответ для задания любого типа
function wrongAnswer(t) {
  if (t.type === 'letter') return t.answer === 'и' ? 'ы' : 'и';
  if (t.type === 'choice') {
    const bad = t.variants.findIndex((_, i) => i !== t.correct);
    return String(bad + 1);
  }
  return t.wrong;
}

check('приветствие открывает меню', () => {
  const s = game.newSession();
  const replies = game.handleText(s, 'привет');
  assert.strictEqual(replies.length, 1);
  assert.ok(replies[0].text.includes('жи-ши'));
  assert.ok(replies[0].buttons.length >= 1);
});

check('кнопка «Начать» показывает первое задание', () => {
  const s = game.newSession();
  const [q] = game.handlePayload(s, 'm:start');
  assert.strictEqual(s.phase, 'quiz');
  assert.ok(q.text.includes('Задание 1/'));
  assert.ok(q.text.includes('Задание 1/8'));
});

check('в сессии 8 заданий трёх типов (3+3+2)', () => {
  const s = game.newSession();
  const byType = (ty) => s.tasks.filter((t) => t.type === ty).length;
  assert.strictEqual(s.tasks.length, 8);
  assert.strictEqual(byType('letter'), 3);
  assert.strictEqual(byType('choice'), 3);
  assert.strictEqual(byType('error'), 2);
});

check('неправильный ответ даёт пояснение и повторяет задание', () => {
  const s = game.newSession();
  game.handlePayload(s, 'm:start');
  const t = s.tasks[0];
  const [wrong, repeat] = game.handleText(s, wrongAnswer(t));
  assert.ok(wrong.startsWith('❌'), wrong);
  assert.ok(wrong.length > 15, 'нет пояснения');
  assert.strictEqual(s.mistakes, 1);
  assert.strictEqual(s.pos, 0, 'задание должно повториться');
  assert.ok(repeat.text.includes('Задание 1/'));
});

check('правильный ответ переводит к следующему заданию', () => {
  const s = game.newSession();
  game.handlePayload(s, 'm:start');
  const [ok, next] = game.handleText(s, rightAnswer(s.tasks[0]));
  assert.ok(ok.startsWith('✅'), ok);
  assert.strictEqual(s.firstTry, 1);
  assert.strictEqual(s.pos, 1);
  assert.ok(next.text.includes('Задание 2/'));
});

check('задание «буква» принимает букву', () => {
  const s = game.newSession();
  game.handlePayload(s, 'm:start');
  const idx = s.tasks.findIndex((t) => t.type === 'letter');
  assert.ok(idx >= 0, 'нет задания типа letter');
  while (s.pos < idx) {
    game.handleText(s, rightAnswer(s.tasks[s.pos]));
  }
  const t = s.tasks[s.pos];
  const [ok] = game.handleText(s, t.answer.toUpperCase());
  assert.ok(ok.startsWith('✅'), ok);
});

check('задание «выбор» принимает номер и слово', () => {
  const s = game.newSession();
  game.handlePayload(s, 'm:start');
  const idx = s.tasks.findIndex((t) => t.type === 'choice');
  while (s.pos < idx) {
    game.handleText(s, rightAnswer(s.tasks[s.pos]));
  }
  const t = s.tasks[s.pos];
  const [ok] = game.handleText(s, t.variants[t.correct]); // слово целиком
  assert.ok(ok.startsWith('✅'), ok);
});

check('задание «ошибка» принимает верное слово', () => {
  const s = game.newSession();
  game.handlePayload(s, 'm:start');
  const idx = s.tasks.findIndex((t) => t.type === 'error');
  while (s.pos < idx) {
    game.handleText(s, rightAnswer(s.tasks[s.pos]));
  }
  const t = s.tasks[s.pos];
  const [ok] = game.handleText(s, t.correctWord);
  assert.ok(ok.startsWith('✅'), ok);
});

check('неразборчивый ответ просит уточнить', () => {
  const s = game.newSession();
  game.handlePayload(s, 'm:start');
  const [msg] = game.handleText(s, 'что-то непонятное');
  assert.ok(msg.includes('Не понял'), msg);
  assert.strictEqual(s.pos, 0, 'задание не должно меняться');
});

check('тренировка завершается итогом', () => {
  const s = game.newSession();
  game.handlePayload(s, 'm:start');
  for (let i = 0; i < s.tasks.length; i++) {
    const res = game.handleText(s, rightAnswer(s.tasks[i]));
    if (i < s.tasks.length - 1) {
      assert.ok(res[1].text.includes(`Задание ${i + 2}/`), res[1].text);
    } else {
      assert.ok(res[1].text.includes('Тренировка окончена'), res[1].text);
      assert.ok(res[1].buttons.length === 2);
    }
  }
  assert.strictEqual(s.firstTry, s.tasks.length);
});

check('банки заданий заполнены и содержат все поля', () => {
  assert.ok(content.LETTER_TASKS.length >= 10);
  assert.ok(content.CHOICE_TASKS.length >= 8);
  assert.ok(content.ERROR_TASKS.length >= 8);

  for (const t of content.LETTER_TASKS) {
    assert.ok(t.display.includes('_'), `нет пропуска: ${t.display}`);
    assert.ok(t.answer && t.answer.length === 1, `нет буквы: ${t.display}`);
    assert.ok(t.word && t.hint && t.rule, `нет полей: ${t.display}`);
  }
  for (const t of content.CHOICE_TASKS) {
    assert.strictEqual(t.variants.length, 3, `не 3 варианта: ${t.variants}`);
    assert.ok(t.correct >= 0 && t.correct < 3, `bad correct: ${t.variants}`);
    assert.ok(t.rule, 'нет правила');
  }
  for (const t of content.ERROR_TASKS) {
    assert.ok(t.sentence && t.wrong && t.correctWord && t.rule, 'нет полей');
    assert.ok(t.sentence.toLowerCase().includes(t.wrong.toLowerCase()), `нет ошибки в предложении: ${t.sentence}`);
  }
});

if (failures) {
  console.error(`\nПровалено проверок: ${failures}`);
  process.exit(1);
}
console.log('\nВсе проверки пройдены.');
