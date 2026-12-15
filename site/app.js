'use strict';

// Ёжик Колючка — HTML-тренажёр «жи-ши, ча-ща». Скрипт страницы.
(() => {
  const Z = window.ZHI_SHI;
  const $ = (id) => document.getElementById(id);
  const card = $('card');
  const bubble = $('bubble');
  const stage = $('stage');

  let mode = 'all';
  let tasks = [];
  let pos = 0;
  let right = 0;
  let locked = false;
  let triedOnce = false; // был ли ошибочный ответ в текущем задании

  // ---------- Речь ёжика ----------
  function say(text, mood) {
    bubble.textContent = text;
    if (mood) {
      stage.dataset.mood = mood;
      // перезапуск анимации
      const hog = $('hog');
      hog.style.animation = 'none';
      void hog.offsetWidth;
      hog.style.animation = '';
    }
  }

  // ---------- Музыка (Web Audio API) ----------
  let audioCtx = null;
  let musicOn = false;
  let musicTimer = null;
  const MELODY = [523, 587, 659, 784, 659, 587, 523, 587, 659, 523, 440, 523];
  let step = 0;

  function tone(freq, dur, when, vol) {
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    g.gain.setValueAtTime(vol, when);
    g.gain.exponentialRampToValueAtTime(0.001, when + dur);
    osc.connect(g).connect(audioCtx.destination);
    osc.start(when);
    osc.stop(when + dur);
  }

  function ensureAudio() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  }

  function startMusic() {
    ensureAudio();
    musicOn = true;
    $('musicBtn').textContent = '🎵 Музыка: вкл';
    $('musicBtn').classList.add('on');
    const tick = () => {
      if (!musicOn) return;
      const t = audioCtx.currentTime;
      tone(MELODY[step % MELODY.length], 0.35, t, 0.06);
      tone(MELODY[step % MELODY.length] / 2, 0.35, t, 0.03);
      step++;
    };
    tick();
    musicTimer = setInterval(tick, 420);
    say('Музыка включена 🎵 Давай играть!', 'happy');
    sfx('ok');
  }

  function stopMusic() {
    musicOn = false;
    clearInterval(musicTimer);
    $('musicBtn').textContent = '🎵 Музыка: выкл';
    $('musicBtn').classList.remove('on');
    say('Музыку выключил. Теперь слышу только тебя!', 'think');
  }

  function sfx(kind) {
    if (!audioCtx) return;
    const t = audioCtx.currentTime;
    if (kind === 'ok') { tone(660, 0.12, t, 0.12); tone(880, 0.18, t + 0.1, 0.12); }
    if (kind === 'bad') { tone(220, 0.2, t, 0.12); tone(180, 0.25, t + 0.15, 0.1); }
    if (kind === 'click') tone(520, 0.07, t, 0.08);
  }

  // ---------- Экраны ----------
  function showMenu() {
    locked = false;
    card.innerHTML = `
      <div class="btns">
        <button class="big" data-mode="all">🎯 Вся тренировка (8 заданий)</button>
        <button class="big blue" data-mode="letter">✏️ Вставь букву</button>
        <button class="big orange" data-mode="choice">🔘 Выбери слово</button>
        <button class="big red" data-mode="error">🔍 Найди ошибку</button>
        <button class="big ghost" data-mode="rules">📜 Правила</button>
      </div>
      <div class="hint">Ёжик задаёт вопрос, а ты отвечаешь. Ошибёшься — он объяснит!</div>`;
    card.querySelectorAll('button').forEach((b) => {
      b.addEventListener('click', () => {
        sfx('click');
        const m = b.dataset.mode;
        if (m === 'rules') return showRules();
        startTest(m);
      });
    });
  }

  function showRules() {
    say('Сейчас объясню правила! Слушай внимательно 📖', 'think');
    card.innerHTML = `
      <div class="rules">${Z.RULES}</div>
      <div class="btns" style="margin-top:12px">
        <button class="big" id="backBtn">⬅️ В меню</button>
      </div>`;
    $('backBtn').addEventListener('click', () => { sfx('click'); say('Возвращаемся! Что выбираем?', 'idle'); showMenu(); });
  }

  function startTest(m) {
    mode = m;
    tasks = Z.buildTasks(m);
    pos = 0;
    right = 0;
    triedOnce = false;
    const names = { all: 'вся тренировка', letter: 'вставь букву', choice: 'выбери слово', error: 'найди ошибку' };
    say(`Отлично! Начинаем: «${names[m]}». Заданий: ${tasks.length}. Вперёд! 🦔`, 'wow');
    renderTask();
  }

  function renderTask() {
    locked = false;
    const t = tasks[pos];
    const kind = Z.kindOf(t);
    const title = { letter: '✏️ Вставь букву', choice: '🔘 Выбери правильное слово', error: '🔍 Найди ошибку' }[kind];

    let body = `
      <div class="progress"><div style="width:${(pos / tasks.length) * 100}%"></div></div>
      <div class="meta">Задание ${pos + 1} из ${tasks.length} · Правильно: ${right}</div>
      <div class="taskText">${t.text}</div>`;

    if (kind === 'choice') {
      body += `<div class="variants">${t.options.map((o, i) => `<button data-v="${i + 1}">${i + 1}. ${o}</button>`).join('')}</div>`;
    } else {
      body += `<form id="ansForm"><input id="ansInput" autocomplete="off" placeholder="${kind === 'letter' ? 'одна буква' : 'верное слово'}" maxlength="30"><button>OK</button></form>`;
    }
    body += `<div class="hint">Задание: ${title}</div>
      <div class="btns" style="margin-top:10px"><button class="big ghost" id="quitBtn">🛑 Выйти из теста</button></div>`;

    card.innerHTML = body;
    $('quitBtn').addEventListener('click', () => { sfx('click'); quit(); });

    if (kind === 'choice') {
      card.querySelectorAll('.variants button').forEach((b) => {
        b.addEventListener('click', () => { sfx('click'); answer(b.dataset.v); });
      });
    } else {
      const form = $('ansForm');
      form.addEventListener('submit', (e) => { e.preventDefault(); answer($('ansInput').value); });
      setTimeout(() => $('ansInput') && $('ansInput').focus(), 50);
    }
    say(pos === 0
      ? (kind === 'choice' ? 'Первое задание! Выбирай вариант 💪' : 'Первое задание! Я верю в тебя 💪')
      : `Задание ${pos + 1}. Ты справишься!`, 'idle');
  }

  function answer(raw) {
    if (locked) return;
    const t = tasks[pos];
    if (!String(raw || '').trim()) {
      say('Я жду ответ! Напиши букву или выбери вариант 🙂', 'think');
      sfx('click');
      return;
    }
    const ok = Z.checkAnswer(t, raw);
    const text = Z.feedback(t, ok);
    if (ok) {
      if (!triedOnce) right++;
      sfx('ok');
      say(pick(['Молодец! 🌟', 'Вот это да! 🎉', 'Точно! Я знал, что получится! 🦔', 'Супер-пупер! ⭐']), 'happy');
    } else {
      triedOnce = true;
      sfx('bad');
      say(pick(['Ой, не так. Но не беда — ошибаться нормально! 🌱', 'Почти! Давай подумаем вместе 🤔', 'Хм, я бы иначе написал. Попробуй ещё раз! 💪']), 'sad');
    }
    locked = true;

    card.innerHTML = `
      <div class="progress"><div style="width:${((pos + 1) / tasks.length) * 100}%"></div></div>
      <div class="meta">Задание ${pos + 1} из ${tasks.length} · Правильно: ${right}</div>
      <div class="result">${text}</div>
      <div class="btns" style="margin-top:12px">
        ${ok ? '' : '<button class="big blue" id="retryBtn">🔄 Попробовать ещё раз</button>'}
        <button class="big ${ok ? '' : 'orange'}" id="nextBtn">${pos + 1 >= tasks.length ? '🏁 Завершить' : '➡️ Дальше'}</button>
        <button class="big ghost" id="quitBtn">🛑 Выйти из теста</button>
      </div>`;
    if (!ok) $('retryBtn').addEventListener('click', () => { sfx('click'); renderTask(); });
    $('nextBtn').addEventListener('click', () => { sfx('click'); next(); });
    $('quitBtn').addEventListener('click', () => { sfx('click'); quit(); });
  }

  function next() {
    pos++;
    triedOnce = false;
    if (pos >= tasks.length) return finish();
    renderTask();
  }

  function quit() {
    say('Хорошо, выходим. Всегда можно начать заново! 👋', 'idle');
    showMenu();
  }

  function finish() {
    const pct = Math.round((right / tasks.length) * 100);
    let verdict;
    if (pct === 100) verdict = 'Идеально! Ты настоящий мастер жи-ши! 🏆';
    else if (pct >= 75) verdict = 'Замечательно! Почти без ошибок! 🌟';
    else if (pct >= 50) verdict = 'Неплохо! Ещё немного потренируемся 🌱';
    else verdict = 'Ничего, поучимся правилам и попробуем снова 💪';
    say(`${verdict} Правильных ответов: ${right} из ${tasks.length}.`, pct >= 75 ? 'wow' : 'happy');
    sfx('ok');

    card.innerHTML = `
      <div class="result"><b>🏁 Тест завершён!</b><br>
      Правильных ответов: <b>${right} из ${tasks.length}</b> (${pct}%)<br><br>${verdict}</div>
      <div class="btns" style="margin-top:12px">
        <button class="big" id="againBtn">🔁 Ещё раз (новые 8 заданий)</button>
        <button class="big ghost" id="menuBtn">🏠 Главное меню</button>
      </div>`;
    $('againBtn').addEventListener('click', () => { sfx('click'); startTest(mode); });
    $('menuBtn').addEventListener('click', () => { sfx('click'); say('До встречи! Выбирай задание 🦔', 'happy'); showMenu(); });
  }

  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  // ---------- Кнопка музыки ----------
  $('musicBtn').addEventListener('click', () => {
    if (musicOn) stopMusic();
    else startMusic();
  });

  // ---------- Старт ----------
  say('Привет! Я Ёжик Колючка 🦔 Меня зовут так, потому что я колюсь, когда ошибаюсь. Выбирай задание в меню — я буду подсказывать!', 'happy');
  showMenu();
  const h = location.hash.slice(1);
  if (['all', 'letter', 'choice', 'error'].includes(h)) startTest(h);
})();
