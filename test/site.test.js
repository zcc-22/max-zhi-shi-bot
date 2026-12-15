'use strict';

// Тесты логики HTML-тренажёра (site/tasks.js). Запуск: node test/site.test.js

const assert = require('assert');
const Z = require('../site/tasks');

let passed = 0;
function t(name, fn) {
  try { fn(); passed++; console.log('ok - ' + name); }
  catch (e) { console.error('FAIL - ' + name + ': ' + e.message); process.exitCode = 1; }
}

t('банки заданий: 12 букв, 10 выборов, 10 ошибок', () => {
  assert.ok(Z.LETTER.length >= 12, 'letter ' + Z.LETTER.length);
  assert.ok(Z.CHOICE.length >= 10, 'choice ' + Z.CHOICE.length);
  assert.ok(Z.ERROR.length >= 10, 'error ' + Z.ERROR.length);
});

t('all: ровно 8 заданий, случайных из всех банков', () => {
  const seen = new Set();
  const kinds = new Set();
  const all = [...Z.LETTER, ...Z.CHOICE, ...Z.ERROR];
  for (let i = 0; i < 30; i++) {
    const tasks = Z.buildTasks('all');
    assert.strictEqual(tasks.length, 8);
    tasks.forEach((x) => { seen.add(x.text); kinds.add(Z.kindOf(x)); });
  }
  assert.ok(seen.size > 8, 'уникальных: ' + seen.size);
  assert.ok(kinds.has('letter') && kinds.has('choice') && kinds.has('error'), 'типы: ' + [...kinds]);
});

t('letter: правильные ответы принимаются, неверные — нет', () => {
  Z.LETTER.forEach((task) => {
    assert.strictEqual(Z.checkAnswer(task, task.answer), true, task.text);
    const wrong = task.answer === 'и' ? 'а' : 'и';
    assert.strictEqual(Z.checkAnswer(task, wrong), false, task.text);
    assert.strictEqual(Z.checkAnswer(task, ''), false, task.text);
  });
});

t('choice: ответ словом и номером варианта', () => {
  Z.CHOICE.forEach((task) => {
    assert.strictEqual(Z.checkAnswer(task, task.correct), true, task.text);
    const n = task.options.indexOf(task.correct) + 1;
    assert.strictEqual(Z.checkAnswer(task, String(n)), true, task.text + ' №');
    const wrongOpt = task.options.find((o) => o !== task.correct);
    assert.strictEqual(Z.checkAnswer(task, wrongOpt), false, task.text);
  });
});

t('error: верное слово принимается (ё=е, без пунктуации)', () => {
  Z.ERROR.forEach((task) => {
    assert.strictEqual(Z.checkAnswer(task, task.correct), true, task.text);
    assert.strictEqual(Z.checkAnswer(task, task.correct.replace(/ё/g, 'е')), true, task.text + ' ё/е');
    assert.strictEqual(Z.checkAnswer(task, 'абракадабра'), false, task.text);
  });
});

t('feedback: правильный ответ — похвала с правилом, неверный — объяснение', () => {
  const task = Z.CHOICE[0];
  const ok = Z.feedback(task, true);
  const bad = Z.feedback(task, false);
  assert.ok(ok.startsWith('✅'), ok);
  assert.ok(ok.includes(task.reaction), ok);
  assert.ok(bad.startsWith('❌'), bad);
  assert.ok(bad.includes('попробуй'), bad);
});

t('все задания имеют текст и ответ', () => {
  [...Z.LETTER, ...Z.CHOICE, ...Z.ERROR].forEach((x) => {
    assert.ok(x.text && x.text.length > 2, JSON.stringify(x));
    const ok = x.answer || x.correct;
    assert.ok(ok, JSON.stringify(x));
  });
});

console.log(`\n${passed} passed${process.exitCode ? ', есть ошибки' : ''}`);
