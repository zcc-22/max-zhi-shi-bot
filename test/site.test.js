'use strict';

// Тесты логики HTML-тренажёра (site/tasks.js). Запуск: node test/site.test.js

const assert = require('assert');
const Z = require('../site/tasks');

let passed = 0;
function t(name, fn) {
  try { fn(); passed++; console.log('ok - ' + name); }
  catch (e) { console.error('FAIL - ' + name + ': ' + e.message); process.exitCode = 1; }
}

const ALL = () => [...Z.LETTER, ...Z.CHOICE, ...Z.ERROR];

t('банки: 16 букв, 12 выборов, 10 ошибок', () => {
  assert.ok(Z.LETTER.length >= 16, 'letter ' + Z.LETTER.length);
  assert.ok(Z.CHOICE.length >= 12, 'choice ' + Z.CHOICE.length);
  assert.ok(Z.ERROR.length >= 10, 'error ' + Z.ERROR.length);
});

t('у каждого задания есть своё пояснение: верно (ok) и неверно (no)', () => {
  ALL().forEach((x) => {
    assert.ok(x.ok && x.ok.length > 15, 'ok: ' + JSON.stringify(x));
    assert.ok(x.no && x.no.length > 15, 'no: ' + JSON.stringify(x));
    assert.ok(x.text && x.text.length > 2, 'text: ' + JSON.stringify(x));
  });
});

t('letter: пропуск стоит сразу после ж/ш/ч/щ, ответ — гласная', () => {
  const vowels = 'иёауэ';
  Z.LETTER.forEach((x) => {
    const i = x.text.indexOf('_');
    assert.ok(i > 0, 'нет пропуска: ' + x.text);
    const before = x.text[i - 1].toLowerCase();
    assert.ok('жшчщ'.includes(before), `пропуск не после согласного: ${x.text}`);
    assert.ok(vowels.includes(x.answer), `ответ не гласная: ${x.text} → ${x.answer}`);
    const word = x.text.replace('_', x.answer);
    assert.ok(!/ы/.test(word) || x.answer === 'ё', `получилось «${word}» — Ы после ж/ш не бывает`);
  });
});

t('letter: слово собирается без «жы/шы» и «чя/щя/чю/щю»', () => {
  Z.LETTER.forEach((x) => {
    const word = x.text.replace('_', x.answer).toLowerCase();
    assert.ok(!/жы|шы/.test(word), word);
    assert.ok(!/чя|щя|чю|щю/.test(word), word);
  });
});

t('choice: верное слово есть в вариантах, варианты уникальны и без пропусков', () => {
  Z.CHOICE.forEach((x) => {
    assert.ok(x.options.length === 3, x.text);
    assert.strictEqual(new Set(x.options).size, 3, 'дубликаты: ' + x.options);
    assert.ok(x.options.includes(x.correct), 'нет верного: ' + x.options);
    x.options.forEach((o) => assert.ok(!o.includes('_'), 'пропуск в варианте: ' + o));
    // верное слово — без ошибок правила, два других — с ошибкой
    assert.ok(!/жы|шы|чя|щя|чю|щю/.test(x.correct), 'в верном варианте ошибка: ' + x.correct);
    const wrongs = x.options.filter((o) => o !== x.correct);
    assert.strictEqual(wrongs.length, 2, 'нужно 2 других варианта: ' + x.options);
  });
});

t('error: верное слово отличается от ошибочного в предложении', () => {
  Z.ERROR.forEach((x) => {
    assert.ok(x.text.endsWith('.'), x.text);
    const sent = x.text.toLowerCase().replace(/ё/g, 'е');
    const cor = x.correct.toLowerCase().replace(/ё/g, 'е');
    assert.ok(!sent.includes(cor), `в предложении уже есть верное слово «${x.correct}»: ${x.text}`);
    assert.ok(/жы|шы|чя|щя|чю|щю/.test(x.text.toLowerCase()), 'нет ошибки правила: ' + x.text);
  });
});

t('all: ровно 8 заданий, случайных из всех банков, все три типа', () => {
  const seen = new Set();
  const kinds = new Set();
  for (let i = 0; i < 30; i++) {
    const tasks = Z.buildTasks('all');
    assert.strictEqual(tasks.length, 8);
    tasks.forEach((x) => { seen.add(x.text); kinds.add(Z.kindOf(x)); });
  }
  assert.ok(seen.size > 8, 'уникальных: ' + seen.size);
  assert.ok(kinds.has('letter') && kinds.has('choice') && kinds.has('error'), 'типы: ' + [...kinds]);
});

t('choice: варианты перемешиваются, но верное слово остаётся', () => {
  let moved = false;
  for (let i = 0; i < 20; i++) {
    const tasks = Z.buildTasks('choice');
    tasks.forEach((x) => {
      assert.ok(x.options.includes(x.correct), x.text);
      if (x.options.indexOf(x.correct) !== 1) moved = true;
    });
  }
  assert.ok(moved, 'варианты никогда не переместились');
});

t('letter: правильный ответ принимается, неверный — нет', () => {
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

t('feedback: верный ответ — похвала + своё пояснение ok', () => {
  ALL().forEach((task) => {
    const text = Z.feedback(task, true);
    assert.ok(text.startsWith('✅'), text);
    assert.ok(text.includes(task.ok), text);
    assert.ok(!text.includes(task.no), text);
  });
});

t('feedback: неверный ответ — своё пояснение no', () => {
  ALL().forEach((task) => {
    const text = Z.feedback(task, false);
    assert.ok(text.startsWith('❌ Пока нет'), text);
    assert.ok(text.includes(task.no), text);
    assert.ok(!text.includes(task.ok), text);
  });
});

console.log(`\n${passed} passed${process.exitCode ? ', есть ошибки' : ''}`);
