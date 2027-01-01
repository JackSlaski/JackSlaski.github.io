// Potion brewing: the crafting puzzle from Formula and Flask, rebuilt for the web.
// The potions, recipes, prices, and scoring are the game's. Every ingredient has a secret ideal amount from 1 to 10.
// Each brew is graded on how close you got, and the average grade, rounded down, sets the potion's Clarity.
// The loop: work out a recipe, the factory sells it by itself, and the coins buy a better recipe or the next potion.
// Each potion also powers up the factory, and Clarity sets how strongly. A perfect Berserk wins, and your score is your time.
(() => {
  const root = document.querySelector('[data-game="potion-brewing"]');
  if (!root) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // colour, shape, and a darker detail on top, drawn on a 24 by 24 grid
  const ING = {
    Bitterroot: ['#f18708', 'M5 3c4 1 6 4 7 8 1-3 4-5 7-5-3 2-5 5-5 9 0 3-1 5-3 6 1-4 0-7-2-9-3 1-5 3-6 6-1-4 1-7 4-9C6 7 5 5 5 3z'],
    Glowleaf: ['#8fd61f', 'M21 3C10 3 4 9 4 15c0 2 .5 3.5 1 5l2-3c7 1 14-3 14-14z', 'M7 17C9 12 12 9 17 7'],
    'Ash Dust': ['#b98a74', 'M2 20c3-1 5-9 10-9s7 8 10 9zM7 7a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M13 4.5a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0M16 9a1 1 0 1 0 2 0a1 1 0 1 0-2 0'],
    'Nightcap Fungus': ['#9a5cf0', 'M3 12c0-6 4-9 9-9s9 3 9 9c0 1-2 1.5-4 1.5H7C5 13.5 3 13 3 12zM9.5 15h5l1 6h-7z', 'M8 8h.01M13 6.5h.01M16 10h.01'],
    'Ether Crystal': ['#3fb0ff', 'M12 2l4.5 6L12 22 7.5 8zM18.5 10l3 3-4.5 8-1.5-3zM5.5 10l-3 3 4.5 8 1.5-3z', 'M12 3v18'],
    'Beast Blood': ['#e0302f', 'M12 2c4 6 7 9 7 13a7 7 0 0 1-14 0c0-4 3-7 7-13z', 'M8.5 15a3.5 3.5 0 0 0 3.5 3.5'],
    'Slime Oil': ['#41d64b', 'M3 4h18v6a1.8 1.8 0 0 1-3.6 0 1.5 1.5 0 0 0-3 0v8a2 2 0 0 1-4 0v-5a1.7 1.7 0 0 0-3.4 0v1a2 2 0 0 1-4 0z'],
    'Sky Feather': ['#d4f6ff', 'M21 3C12 3 6 8 6 15l-3 6 1.5.5L7 17c8 1 13-5 14-14z', 'M6 16C9 11 13 8 18 6'],
    'Drake Scale': ['#e0672a', 'M12 2c5 2 8 5 8 10 0 5-4 8-8 10-4-2-8-5-8-10 0-5 3-8 8-10z', 'M12 5v14M7.5 9l4.5 4 4.5-4M8 14l4 3.5 4-3.5'],
    'Void Essence': ['#8257ff', 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 3.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM12 7l1.4 3.6L17 12l-3.6 1.4L12 17l-1.4-3.6L7 12l3.6-1.4z'],
  };
  const POTIONS = [   // name, colour, full price, recipe
    ['Speed', '#1ea7ea', 10, ['Bitterroot']],
    ['Wisdom', '#a34dff', 15, ['Glowleaf', 'Nightcap Fungus']],
    ['Fortune', '#f0c02e', 20, ['Bitterroot', 'Glowleaf', 'Slime Oil']],
    ['Low Gravity', '#8fe0e8', 25, ['Ash Dust', 'Ether Crystal', 'Sky Feather', 'Slime Oil']],
    ['Berserk', '#ff4a3a', 30, ['Ash Dust', 'Ether Crystal', 'Beast Blood', 'Drake Scale', 'Void Essence']],
  ];
  const PRICE = { Bitterroot: 5, Glowleaf: 7, 'Ash Dust': 10, 'Nightcap Fungus': 13, 'Ether Crystal': 15, 'Beast Blood': 17, 'Slime Oil': 20, 'Sky Feather': 23, 'Drake Scale': 25, 'Void Essence': 27 };
  // simulated: perfecting everything and moving on at 80% take about the same time, and rushing ahead on bad recipes takes about a minute longer
  const CYCLE = 4, UNLOCK = [0, 40, 150, 500, 1500], BATCH = [1, 1, 3, 5, 10];   // every recipe sells once every 4 seconds, and bigger potions need bigger batches
  const PERK = [   // what each potion does for the factory, before and after you've brewed it
    ['It makes the belt run faster.', (c) => `The belt runs ${c}% faster.`],
    ['It makes every appraisal cross out extra amounts.', (c) => `Every appraisal crosses out ${Math.round(c / 50)} extra per ingredient.`],
    ['It gives bottles a chance to sell for double.', (c) => `${c}% of bottles sell for double.`],
    ['It floats extra bottles above the belt.', (c) => `${c}% of bottles bring a floating extra.`],
    ['Brew a perfect one to win.', (c) => (c === 100 ? 'You brewed a perfect one.' : 'Make it perfect to win.')],
  ];
  const RATING = [['Completely wrong', '5 or more away'], ['Wrong but not far off', '3 or 4 away'], ['Very close', '1 or 2 away'], ['Perfect', 'spot on']];
  const grade = (guess, ideal) => { const d = Math.abs(guess - ideal); return d === 0 ? 3 : d <= 2 ? 2 : d <= 4 ? 1 : 0; };
  const clarity = (grades) => 40 + 20 * Math.floor(grades.reduce((a, b) => a + b, 0) / grades.length);
  // two appraisals from the game's own demo video
  console.assert(clarity([0, 0, 0, 3, 1]) === 40 && clarity([3]) === 100 && grade(2, 6) === 1 && grade(2, 7) === 0, 'potion scoring');

  const icon = (name) => { const [col, shape, detail] = ING[name]; return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${shape}" fill="${col}" fill-rule="evenodd"/>${detail ? `<path d="${detail}" fill="none" stroke="rgba(10,12,17,0.5)" stroke-width="1.8" stroke-linecap="round"/>` : ''}</svg>`; };
  const FLASK = 'M9 2h6v2l-1 .5V9l5.5 8a3.2 3.2 0 0 1-2.7 5H7.2a3.2 3.2 0 0 1-2.7-5L10 9V4.5L9 4z';

  root.innerHTML = `
    <div class="brew">
      <div class="brew__tabs" role="group" aria-label="Potions" data-tabs></div>
      <div class="brew__main">
        <div class="brew__scene">
          <canvas aria-hidden="true"></canvas>
          <div class="brew__hud"><p><span>Coins</span><b data-coins>0</b></p><p><span>Income</span><b data-income></b></p><p><span>Time</span><b data-time></b></p></div>
          <button class="brew__sound" type="button" data-mute aria-pressed="true">Sound on</button>
        </div>
        <div class="brew__bench">
          <p class="brew__about" data-about></p>
          <div class="brew__rows" data-rows></div>
          <ul class="brew__key" aria-label="What each rating means">${RATING.map(([word, far], g) => `<li data-grade="${g}"><b>${word}</b><span>${far}</span></li>`).reverse().join('')}</ul>
          <div class="brew__foot">
            <div class="brew__clarity"><span>Best Clarity</span><b data-clarity></b><i aria-hidden="true"><i data-meter></i></i></div>
            <button class="btn" type="button" data-go></button>
            <p class="brew__msg" data-msg aria-live="polite"></p>
          </div>
        </div>
      </div>
    </div>`;
  const $ = (s) => root.querySelector(s), $$ = (s) => [...root.querySelectorAll(s)];
  const cv = $('canvas'), cx = cv.getContext('2d'), rows = $('[data-rows]'), tabs = $('[data-tabs]');
  const rand = (a, b) => a + Math.random() * (b - a), nap = (ms) => new Promise((r) => setTimeout(r, ms));

  // ---------- sound ----------
  // made on the spot with Web Audio, so there's nothing to download. Silent until the first click
  const VOLUME = 0.5, heard = {};
  let audio = null, out, level, noise, muted = false;
  function rig(ctx) {
    audio = ctx; out = ctx.createDynamicsCompressor(); level = ctx.createGain(); level.gain.value = muted ? 0 : VOLUME; out.connect(level).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rand(-1, 1);
  }
  function wake() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!audio && Ctx) rig(new Ctx());
    audio?.resume();
  }
  // both slide from one pitch to another while they fade out
  const play = (node, pitch, from, to, dur, vol, wait) => {
    const at = audio.currentTime + wait, g = audio.createGain();
    pitch.setValueAtTime(from, at); pitch.exponentialRampToValueAtTime(to, at + dur);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + dur); node.connect(g).connect(out);
    return at;
  };
  const tone = (type, from, to, dur, vol, wait = 0) => { const o = audio.createOscillator(); o.type = type; const at = play(o, o.frequency, from, to, dur, vol, wait); o.start(at); o.stop(at + dur); };
  const hiss = (type, from, to, dur, vol, wait = 0) => { const s = audio.createBufferSource(), f = audio.createBiquadFilter(); s.buffer = noise; f.type = type; s.connect(f); const at = play(f, f.frequency, from, to, dur, vol, wait); s.start(at, Math.random(), dur); };
  const bell = (note, vol, wait = 0, dur = 0.7) => { const f = 523.25 * 2 ** (note / 12); tone('sine', f, f, dur, vol, wait); tone('sine', f * 2.76, f * 2.76, dur * 0.35, vol * 0.25, wait); };   // semitones above C
  const SOUNDS = {
    tap() { tone('triangle', 620, 470, 0.045, 0.16); },
    plop(w) { tone('sine', 210 * w, 560 * w, 0.085, 0.42); hiss('lowpass', 1400, 300, 0.07, 0.22); },
    boil() { hiss('lowpass', 260, 620, 1.1, 0.5); for (let i = 0; i < 16; i++) { const f = rand(150, 330); tone('sine', f, f * rand(1.7, 2.4), rand(0.05, 0.1), rand(0.14, 0.34), rand(0, 0.95)); } },
    cork() { tone('sine', 380, 1050, 0.05, 0.6); hiss('bandpass', 1500, 700, 0.06, 0.8); bell(24, 0.06, 0.05, 0.5); },
    wrong() { tone('triangle', 165, 118, 0.17, 0.6); },
    off() { tone('triangle', 247, 233, 0.17, 0.5); },
    close() { bell(-5, 0.32, 0, 0.3); },
    perfect(w, nth) { bell([0, 2, 4, 7, 9][nth], 0.4); },   // each perfect ingredient in a brew steps up the scale
    done() { [0, 4, 7, 12].forEach((n, i) => bell(n, 0.34, i * 0.085, 0.9)); hiss('highpass', 5200, 9000, 0.7, 0.05, 0.25); },
    finale() { [0, 4, 7, 12, 7, 12, 16, 19].forEach((n, i) => bell(n, 0.32, i * 0.11, 1.1)); [0, 7, 12, 16].forEach((n) => bell(n, 0.2, 0.95, 1.8)); hiss('highpass', 5200, 9000, 1.4, 0.05, 0.8); },
    coin(w, lucky) { const k = lucky ? 1.335 : 1; tone('triangle', 988 * k, 988 * k, 0.08, 0.12); tone('triangle', 1319 * k, 1319 * k, 0.25, 0.12, 0.07); },
    ready() { bell(7, 0.2, 0, 0.4); bell(12, 0.2, 0.1, 0.6); },
  };
  function sound(name, x) {
    if (!audio || !seen || document.hidden || audio.currentTime - heard[name] < (name === 'coin' ? 0.3 : 0.035)) return;
    heard[name] = audio.currentTime; SOUNDS[name](rand(0.85, 1.2), x);
  }

  // ---------- the puzzle ----------
  let all, cur, coins, time, due, turn, started, busy, over, ready, record = 0;
  try { record = Number(localStorage.getItem('jackslaski-potions-time')) || 0; } catch { /* private mode */ }
  const potion = () => all[cur], locked = () => all.find((p) => !p.owned), power = (i) => all[i].best / 100;
  const each = (p, r) => Math.round(PRICE[r.id] * BATCH[p.i] * 1.5 ** p.tries);   // each retry costs half as much again
  const cost = (p) => (p.owned ? p.recipe.reduce((sum, r) => sum + each(p, r), 0) : UNLOCK[p.i]);
  const sells = (p) => (p.price * p.best) / 100;
  const income = () => (all.reduce((sum, p) => sum + sells(p), 0) / CYCLE) * (1 + power(0)) * (1 + power(2)) * (1 + power(3));
  const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const set = (key, text) => { const el = $(`[data-${key}]`); if (el.textContent !== text) el.textContent = text; };
  const say = (text) => set('msg', text);
  function newGame() {
    all = POTIONS.map(([name, col, price, recipe], i) => ({
      i, name, col, price, owned: !i, done: false, best: 0, tries: 0,
      recipe: recipe.map((id) => ({ id, ideal: 1 + Math.floor(Math.random() * 10), could: new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]), pick: 0, tried: {} })),
    }));
    coins = 10; time = due = turn = 0; started = busy = over = ready = false; belt.length = 0; vial = null;
    open(0); say('Brew a perfect Berserk potion as fast as you can. Start with Speed: its ingredient has a secret amount from 1 to 10, so pick a guess and brew it.');
  }
  function hud() {
    const next = locked(), rate = income(), was = ready;
    set('coins', String(coins)); set('income', `+${rate.toFixed(rate && rate < 10 ? 1 : 0)}/s`); set('time', mmss(time));
    ready = Boolean(next) && coins >= cost(next);
    if (ready && !was) sound('ready');
    if (next) tabs.children[next.i].classList.toggle('is-ready', ready);
    button();
  }

  // ---------- the factory ----------
  const bank = (b) => { coins += b.price; sound('coin', b.lucky); hud(); };
  function ship(p) {
    for (let up = 0; up < (Math.random() < power(3) ? 2 : 1); up++) {
      const lucky = Math.random() < power(2), b = { x: -16 - up * 32, y: BELT - up * 26, up, lucky, col: p.col, price: sells(p) * (lucky ? 2 : 1) };
      if (reduced) bank(b); else belt.push(b);
    }
  }
  function earn(dt) {
    const made = all.filter((p) => p.best), was = Math.floor(time);
    if (started && !over) { time += dt; if (Math.floor(time) > was) hud(); }
    due += (dt * (1 + power(0)) * made.length) / CYCLE;
    while (due >= 1) { due--; ship(made[turn++ % made.length]); }
  }

  function open(i) {
    cur = i; const p = potion();
    rows.classList.toggle('is-locked', !p.owned);
    rows.innerHTML = p.recipe.map((r, n) => `
      <fieldset class="brew__row">
        <legend>${icon(r.id)}<span>${r.id}</span><em></em></legend>
        <p class="brew__rate" data-rate></p>
        <div class="brew__pips">${Array.from({ length: 10 }, (_, k) => `<label><input type="radio" name="brew-${n}" value="${k + 1}" data-row="${n}"><span>${k + 1}</span></label>`).join('')}</div>
      </fieldset>`).join('');
    paint();
  }
  function paintRow(n) {
    const r = potion().recipe[n], el = rows.children[n], last = r.last;
    el.querySelector('em').textContent = each(potion(), r);
    el.querySelector('[data-rate]').textContent = !last ? 'Not appraised' : last.grade < 3 && r.could.size === 1 ? 'Worked out' : RATING[last.grade][0];
    el.dataset.grade = !last ? '' : r.could.size === 1 ? 3 : last.grade;
    el.querySelectorAll('input').forEach((input) => {
      const v = Number(input.value), out = !r.could.has(v);
      input.checked = v === r.pick; input.disabled = out;
      input.parentElement.className = out ? 'is-out' : ''; input.parentElement.dataset.tried = r.tried[v] ?? '';
    });
  }
  function paint() {
    const p = potion();
    tabs.innerHTML = all.map((q, i) => `<button type="button" data-tab="${i}" aria-pressed="${i === cur}" class="${q.done ? 'is-done' : q.best ? '' : q.owned ? 'is-new' : 'is-new is-locked'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${FLASK}" fill="${q.col}"/></svg><span><b>${q.name}</b><i>${!q.owned ? `<s>${i === 4 ? 'Goal' : 'Unlock'}: </s>${UNLOCK[i]}` : q.done ? 'Perfect' : q.best ? `${q.best}%<s> Clarity</s>` : 'Brew it'}</i></span></button>`).join('');
    set('about', `Sells for ${p.best ? `${sells(p)} of ${p.price}` : `up to ${p.price}`}. ${p.best ? PERK[cur][1](p.best) : PERK[cur][0]}`);
    p.recipe.forEach((_, n) => paintRow(n));
    showClarity(p.best); hud();
    if (still()) draw();
  }
  const showClarity = (v) => { $('[data-clarity]').textContent = v ? `${v}%` : '?'; $('[data-meter]').style.width = `${v}%`; };
  const still = () => reduced || !running;
  function button() {
    const go = $('[data-go]'), p = potion(), next = locked(), price = cost(p), idle = !busy && !over;
    const saving = idle && !p.done && (p.owned || p === next) && coins < price;   // the button fills up as the coins come in
    set('go', busy ? 'Brewing' : over ? 'Play again' : p.done ? `Next: ${(next || all[4]).name}` : p.owned ? `Brew for ${price}` : p === next ? `Unlock for ${price}` : `Unlock ${next.name} first`);
    go.setAttribute('aria-disabled', String(busy || saving || (idle && p.owned && p.recipe.some((r) => !r.pick))));
    go.classList.toggle('is-saving', saving); go.style.setProperty('--fill', `${saving ? (100 * coins) / price : 100}%`);
    rows.inert = busy || over || !p.owned; tabs.inert = busy;
  }
  const spend = (n) => { coins -= n; if (!reduced) nums.push({ x: 60, y: 128 - top, v: `-${n}`, col: '#ff9a8a', age: 0 }); };
  function unlock() {
    const p = potion();
    spend(cost(p)); p.owned = true; sound('done'); open(cur);
    say(p.i === 4 ? 'This is the one you need. Make every ingredient perfect to win.' : `${p.name} is unlocked. Pick an amount of each ingredient and brew it.`);
  }

  async function brew() {
    const p = potion(), missing = p.recipe.find((r) => !r.pick);
    if (missing) { say(`Pick an amount of ${missing.id} first.`); return; }
    const extra = Math.round(2 * power(1));   // Wisdom
    busy = started = true; spend(cost(p)); p.tries++; hud();
    say(''); showClarity(0);
    boil = 1; sound('boil'); await nap(reduced ? 200 : 900);
    vial = { age: 0, p, text: '' }; sound('cork'); burst(POT.x, POT.y - 10, 14, p.col); await nap(reduced ? 0 : 350);
    // the appraisal: each ingredient in turn, crossing out every amount that grade rules out
    const grades = [];
    for (const [n, r] of p.recipe.entries()) {
      const g = grade(r.pick, r.ideal); grades.push(g);
      r.last = { pick: r.pick, grade: g }; r.tried[r.pick] = g;
      r.could = new Set([...r.could].filter((v) => grade(r.pick, v) === g));
      const wrong = [...r.could].filter((v) => v !== r.ideal);
      for (let i = 0; i < extra && wrong.length; i++) { const [v] = wrong.splice(Math.floor(Math.random() * wrong.length), 1); r.could.delete(v); r.tried[v] = 'wise'; }
      r.pick = r.could.size === 1 ? r.ideal : 0;
      paintRow(n); sound(['wrong', 'off', 'close', 'perfect'][g], grades.filter((v) => v === 3).length - 1); await nap(190);
    }
    const now = clarity(grades), before = p.best;
    p.best = Math.max(before, now); p.done = now === 100; over = p.done && p.i === 4;   // the factory keeps your best recipe
    vial.text = `${now}%`;
    if (p.done && !reduced) { glow = 1; burst(POT.x, VIAL, 46, p.col); }
    if (over) {
      const was = record; if (!was || time < was) { record = time; try { localStorage.setItem('jackslaski-potions-time', time); } catch { /* private mode */ } }
      sound('finale'); say(`A perfect Berserk in ${mmss(time)}. ${!was ? 'Can you do it faster with new recipes?' : time < was ? `That beats your best of ${mmss(was)}.` : `Your best is ${mmss(was)}.`}`);
    } else {
      if (p.done) sound('done');
      const [word, far] = RATING[grades[0]];
      say(p.done ? `Perfect, so that's ${p.name} at full strength.`
        : p.tries === 1 && !p.i ? `${word} means ${far}. The factory sells Speed by itself now. Improve the recipe, or save up for Wisdom.`
        : !before ? `The factory sells ${p.name} now too. Every retry costs more, so decide if this is good enough.`
        : now > before ? `That's a better ${p.name}, so it sells for more and works better.`
        : `That's no better, so the factory keeps your best ${p.name}.`);
    }
    busy = false; paint();
    const mine = vial, first = { x: POT.x + 110, y: VIAL, vy: -120, up: 0, fall: true, col: p.col, price: sells(p) };
    await nap(reduced ? 0 : 900);
    if (vial !== mine) return;
    vial = null;
    if (reduced) bank(first); else belt.push(first);
    if (still()) draw();
  }

  root.addEventListener('change', (e) => {
    const n = e.target.dataset.row; if (n === undefined) return;
    wake(); sound('tap');
    const r = potion().recipe[n], was = r.pick; r.pick = Number(e.target.value);
    for (let i = 0; !still() && i < r.pick - was; i++) drops.push({ id: r.id, x: POT.x + rand(-58, 58), y: -top - 20 - i * 30, vy: 260, rot: rand(0, 6), spin: rand(-5, 5) });
    button(); if (still()) draw();
  });
  root.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-tab]'), mute = e.target.closest('[data-mute]');
    wake();
    if (mute) { muted = !muted; mute.textContent = muted ? 'Sound off' : 'Sound on'; mute.setAttribute('aria-pressed', String(!muted)); if (audio) level.gain.value = muted ? 0 : VOLUME; sound('tap'); }
    if (tab && !busy) { open(Number(tab.dataset.tab)); $(`[data-tab="${cur}"]`).focus({ preventScroll: true }); say(''); }
    if (!e.target.closest('[data-go]') || busy) return;
    const p = potion(), next = locked();
    if (over) newGame();
    else if (p.done || (!p.owned && p !== next)) { open((next || all[4]).i); say(''); }
    else if (coins < cost(p)) say(`You need ${cost(p) - coins} more coins. Better recipes bring them in faster.`);
    else if (p.owned) brew();
    else unlock();
  });

  // ---------- the workshop ----------
  const W = 560, H = 440, POT = { x: 236, y: 196, rx: 96, ry: 23 }, VIAL = 106, BELT = 384, SHOP = 478;
  const shapes = Object.fromEntries(Object.entries(ING).map(([id, [col, d, detail]]) => [id, { col, d: new Path2D(d), detail: detail && new Path2D(detail) }])), flask = new Path2D(FLASK);
  let belt = [], drops = [], bits = [], bubbles = [], nums = [], vial = null, boil = 0, glow = 0, clock = 0, top = 0, pace = 45, roll = 0, mix = [43, 74, 88];
  const bg = document.createElement('canvas');
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), css = (c, a = 1) => `rgba(${c.map(Math.round).join(',')},${a})`;
  const shade = (c, k) => c.map((v) => (k < 0 ? v * (1 + k) : v + (255 - v) * k));
  const burst = (x, y, n, col) => { for (let i = 0; i < n && !reduced; i++) { const a = rand(0, 7), v = rand(30, 190); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, g: 260, age: 0, life: rand(0.4, 0.95), size: rand(1.5, 3.5), col }); } };

  // the liquid takes the average colour of what's in it, and turns into the potion's own once it's brewed
  function tint(by) {
    const inPot = potion().recipe.flatMap((r) => Array((r.pick || (busy && r.last?.pick) || 0)).fill(rgb(ING[r.id][0])));
    const want = vial ? rgb(vial.p.col) : inPot.length ? [0, 1, 2].map((i) => inPot.reduce((s, c) => s + c[i], 0) / inPot.length) : [43, 74, 88];
    mix = mix.map((v, i) => v + (want[i] - v) * by);
  }
  function step(dt) {
    clock += dt; boil = Math.max(0, boil - dt * 0.7); glow = Math.max(0, glow - dt * 0.8); tint(Math.min(1, dt * 5));
    for (const d of drops) {
      d.vy += 900 * dt; d.y += d.vy * dt; d.rot += d.spin * dt;
      if (d.y > POT.y) { d.gone = true; sound('plop'); burst(d.x, POT.y - 4, 5, ING[d.id][0]); bubbles.push({ x: d.x, y: POT.y + rand(-4, 8), r: 2, max: rand(9, 15), ring: true }); }
    }
    drops = drops.filter((d) => !d.gone);
    if (Math.random() < dt * (3 + boil * 45)) { const a = rand(0, 7), k = Math.sqrt(Math.random()) * 0.84; bubbles.push({ x: POT.x + Math.cos(a) * POT.rx * k, y: POT.y + 2 + Math.sin(a) * POT.ry * k, r: 1, max: rand(3, 8 + boil * 5) }); }
    for (const b of bubbles) b.r += dt * (b.ring ? 34 : 11 + boil * 20);
    bubbles = bubbles.filter((b) => b.r < b.max);
    if (Math.random() < dt * (4 + boil * 26)) bits.push({ x: POT.x + rand(-60, 60), y: POT.y - 6, vx: rand(-6, 10), vy: rand(-46, -22), g: -6, age: 0, life: rand(1.1, 2), size: rand(9, 17), steam: true });
    for (const b of bits) { b.age += dt; b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; }
    bits = bits.filter((b) => b.age < b.life);
    if (vial) vial.age += dt;
    pace += ((all.some((p) => p.best) ? 140 * (1 + power(0)) : 45) - pace) * Math.min(1, dt * 5); roll += pace * dt;
    for (const b of belt) {
      if (b.fall) { b.vy += 900 * dt; b.y = Math.min(BELT, b.y + b.vy * dt); b.x += 20 * dt; b.fall = b.y < BELT; }
      else if (!belt.some((o) => !o.fall && o.up === b.up && o.x > b.x && o.x - b.x < 27)) b.x += pace * dt;   // wait for a gap
      if (b.x > SHOP + 34) {
        b.sold = true; bank(b);
        const till = nums.find((n) => n.till && n.age < 0.5);   // bottles close together add up to one number
        if (till) till.sum += b.price; else nums.push({ x: SHOP + 41, y: BELT - 70, till: true, sum: b.price, age: 0 });
      }
    }
    belt = belt.filter((b) => !b.sold);
    nums = nums.filter((n) => (n.age += dt) < 1);
  }

  const ramp = (c, x0, y0, x1, y1, ...stops) => { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
  const halo = (c, x, y, r, col, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = a; c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; };
  const oval = (fill, x, y, rx, ry) => { cx.fillStyle = fill; cx.beginPath(); cx.ellipse(x, y, rx, ry, 0, 0, 7); cx.fill(); };

  // standing on x, y. An empty one is just an outline on the shelf
  function bottle(x, y, size, col, full = 1) {
    const empty = !full, liquid = 22.5 - 10 * full;
    cx.save(); cx.translate(x - 12 * size, y - 22 * size); cx.scale(size, size);
    cx.fillStyle = 'rgba(214,232,255,0.16)'; cx.fill(flask); cx.strokeStyle = empty ? 'rgba(200,212,230,0.28)' : 'rgba(226,238,255,0.75)'; cx.lineWidth = 1; cx.stroke(flask);
    if (!empty) {
      cx.save(); cx.clip(flask); cx.fillStyle = col; cx.fillRect(0, liquid, 24, 12); cx.fillStyle = 'rgba(255,255,255,0.35)'; cx.fillRect(0, liquid, 24, 1.2); cx.fillStyle = 'rgba(0,0,0,0.18)'; cx.fillRect(14, liquid, 10, 12); cx.restore();
      cx.fillStyle = 'rgba(255,255,255,0.7)'; cx.beginPath(); cx.ellipse(8.2, 17, 0.9, 2.6, 0.5, 0, 7); cx.fill();
      cx.fillStyle = '#b57a3c'; cx.fillRect(9.8, 0, 4.4, 3.4);
    }
    cx.restore();
  }

  function paintRoom(k) {
    bg.width = cv.width; bg.height = cv.height; const c = bg.getContext('2d'); c.setTransform(k, 0, 0, k, 0, top * k);
    c.fillStyle = ramp(c, 0, -top, 0, H, '#141925', '#1b2130', '#12161f'); c.fillRect(0, -top, W, H + top);
    c.strokeStyle = 'rgba(6,8,12,0.55)'; c.lineWidth = 1.5;
    for (let row = -Math.ceil(top / 22), y = row * 22; y < 352; y += 22, row++) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); for (let x = row % 2 ? 24 : 0; x < W; x += 48) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 22); c.stroke(); } }
    halo(c, POT.x, 300, 260, '#ff8a3d', 0.28); halo(c, 430, 60, 170, '#ffd9a0', 0.1);
    c.fillStyle = '#4a3524'; c.fillRect(366, 104, 176, 8); c.fillStyle = '#6b4d33'; c.fillRect(366, 104, 176, 2.5); c.fillStyle = '#35261a'; c.fillRect(380, 112, 6, 13); c.fillRect(522, 112, 6, 13);
    c.fillStyle = ramp(c, 0, 352, 0, H, '#2a303d', '#171b24'); c.fillRect(0, 352, W, H - 352); c.fillStyle = 'rgba(255,255,255,0.07)'; c.fillRect(0, 352, W, 1.5);
  }

  function drawPot() {
    // fire, then the iron pot, then what's in it
    cx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i++) { const x = POT.x - 52 + i * 13, h = (20 + 11 * Math.sin(clock * 9 + i * 2.3) + 6 * Math.sin(clock * 17 + i)) * (1 + boil * 0.7); oval(ramp(cx, 0, 356 - h * 1.6, 0, 358, 'rgba(255,90,20,0)', 'rgba(255,120,30,0.75)', 'rgba(255,214,120,0.9)'), x, 354 - h * 0.7, 8.5, h); }
    halo(cx, POT.x, 340, 120 + boil * 40, '#ff8a3d', 0.3 + boil * 0.25);
    cx.globalCompositeOperation = 'source-over';
    cx.fillStyle = '#3b2a1c'; for (const [x, a] of [[-46, 0.16], [44, -0.2], [0, 0.05]]) { cx.save(); cx.translate(POT.x + x, 358); cx.rotate(a); cx.beginPath(); cx.roundRect(-34, -6, 68, 11, 5); cx.fill(); cx.restore(); }
    cx.strokeStyle = '#0c0f15'; cx.lineWidth = 9; cx.lineCap = 'round'; for (const s of [-1, 1]) { cx.beginPath(); cx.moveTo(POT.x + s * 62, 296); cx.lineTo(POT.x + s * 74, 346); cx.stroke(); }
    cx.fillStyle = ramp(cx, POT.x - 112, 0, POT.x + 112, 0, '#3c4554', '#262d39', '#151a22', '#0d1117');
    cx.beginPath(); cx.moveTo(POT.x - POT.rx, POT.y); cx.bezierCurveTo(POT.x - 132, POT.y + 70, POT.x - 78, POT.y + 132, POT.x, POT.y + 132); cx.bezierCurveTo(POT.x + 78, POT.y + 132, POT.x + 132, POT.y + 70, POT.x + POT.rx, POT.y); cx.fill();
    cx.globalCompositeOperation = 'lighter'; cx.fillStyle = ramp(cx, 0, POT.y + 60, 0, POT.y + 132, 'rgba(255,120,40,0)', `rgba(255,120,40,${0.28 + boil * 0.25})`); cx.fill(); cx.globalCompositeOperation = 'source-over';
    oval('#4b5566', POT.x, POT.y, POT.rx + 9, POT.ry + 7); oval('#0b0e13', POT.x, POT.y + 1, POT.rx, POT.ry + 1);
    cx.save(); cx.beginPath(); cx.ellipse(POT.x, POT.y + 2, POT.rx - 2, POT.ry - 1, 0, 0, 7); cx.clip();
    cx.fillStyle = ramp(cx, 0, POT.y - POT.ry, 0, POT.y + POT.ry, css(shade(mix, -0.45)), css(mix), css(shade(mix, 0.25))); cx.fillRect(POT.x - POT.rx, POT.y - 30, POT.rx * 2, 60);
    const spin = clock * (0.5 + boil * 9);
    cx.strokeStyle = css(shade(mix, 0.5), 0.35); cx.lineWidth = 3; for (const k of [0.35, 0.62]) { cx.beginPath(); cx.ellipse(POT.x, POT.y + 2, POT.rx * k, POT.ry * k, 0, spin + k * 5, spin + k * 5 + 2.6); cx.stroke(); }
    for (const b of bubbles) { cx.globalAlpha = 1 - (b.r / b.max) * 0.6; cx.strokeStyle = css(shade(mix, 0.6)); cx.lineWidth = 1.4; cx.fillStyle = css(shade(mix, 0.3), b.ring ? 0 : 0.6); cx.beginPath(); cx.ellipse(b.x, b.y, b.r * (b.ring ? 1.7 : 1), b.r * 0.62, 0, 0, 7); cx.fill(); cx.stroke(); }
    cx.restore(); cx.globalAlpha = 1;
    // a wooden spoon that goes round as it boils
    const sx = POT.x + Math.cos(spin) * 44, sy = POT.y + 2 + Math.sin(spin) * 9;
    cx.strokeStyle = '#7a5433'; cx.lineWidth = 7; cx.beginPath(); cx.moveTo(sx, sy); cx.lineTo(sx + 46, sy - 104); cx.stroke(); cx.strokeStyle = 'rgba(255,220,170,0.25)'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(sx - 1.5, sy - 4); cx.lineTo(sx + 44, sy - 103); cx.stroke();
    cx.lineCap = 'butt';
  }

  function drawLine() {
    // the same black and white chevrons as the game's conveyors
    cx.fillStyle = '#0c0f15'; cx.fillRect(0, BELT + 1, W, 24); cx.save(); cx.beginPath(); cx.rect(0, BELT + 3, W, 16); cx.clip(); cx.fillStyle = '#d9dee6';
    for (let x = -40 + ((reduced ? 0 : roll) % 34); x < W; x += 34) { cx.beginPath(); for (const [dx, dy] of [[0, 3], [13, 3], [21, 11], [13, 19], [0, 19], [8, 11]]) cx.lineTo(x + dx, BELT + dy); cx.fill(); }
    cx.restore(); cx.fillStyle = ramp(cx, 0, BELT + 1, 0, BELT + 24, 'rgba(0,0,0,0.05)', 'rgba(0,0,0,0.55)'); cx.fillRect(0, BELT + 1, W, 24); cx.fillStyle = '#4b5566'; cx.fillRect(0, BELT + 19, W, 5);
    if (reduced) all.forEach((p, i) => p.best && bottle(60 + i * 84, BELT + 2, 1.6, p.col));
    for (const b of belt) {
      const y = b.y + 2 + (b.up ? Math.sin(clock * 4 + b.x * 0.03) * 3 : 0);
      if (b.lucky) { cx.globalCompositeOperation = 'lighter'; halo(cx, b.x, y - 14, 34, '#ffc933', 0.9); cx.globalCompositeOperation = 'source-over'; }
      bottle(b.x, y, 1.6, b.col);
    }
    // the sell point
    cx.fillStyle = ramp(cx, SHOP, 0, W, 0, '#39414f', '#232934'); cx.fillRect(SHOP, BELT - 62, W - SHOP, H - BELT + 62); cx.fillStyle = '#0b0e13'; cx.fillRect(SHOP, BELT - 40, 9, 42);
    cx.fillStyle = '#ff5a36'; cx.fillRect(SHOP, BELT - 62, W - SHOP, 3); cx.font = '700 19px "Barlow Condensed", sans-serif'; cx.textAlign = 'center'; cx.fillStyle = '#eef1f6'; cx.fillText('SELL', SHOP + 44, BELT - 34);
    oval('#8a6410', SHOP + 44, BELT - 6, 13, 13); oval('#f0c02e', SHOP + 44, BELT - 7.5, 12, 12); oval('#c9981c', SHOP + 44, BELT - 7.5, 8, 8);
    for (const n of nums) { cx.globalAlpha = Math.min(1, 2 - 2 * n.age); cx.font = '800 26px "Barlow Condensed", sans-serif'; cx.lineWidth = 4; cx.strokeStyle = '#0a0c11'; cx.fillStyle = n.col || '#ffd34d'; const v = n.v || `+${n.sum}`; const y = n.y - n.age * (n.till ? 56 : 30); cx.strokeText(v, n.x, y); cx.fillText(v, n.x, y); cx.globalAlpha = 1; }
  }

  function draw() {
    if (!all) return;
    if (reduced) tint(1);
    if (bg.width) cx.drawImage(bg, 0, -top, W, H + top);
    all.forEach((p, i) => bottle(385 + i * 34, 105, 1.25, p.col, p.best / 100));
    drawPot();
    for (const b of bits) if (b.steam) { const k = b.age / b.life; cx.globalAlpha = 0.16 * Math.sin(k * Math.PI); oval(css(shade(mix, 0.55)), b.x, b.y, b.size * (0.7 + k), b.size * (0.7 + k)); }
    cx.globalAlpha = 1;
    for (const d of drops) { const s = shapes[d.id]; cx.save(); cx.translate(d.x, d.y); cx.rotate(d.rot); cx.scale(1.15, 1.15); cx.translate(-12, -12); cx.fillStyle = s.col; cx.fill(s.d, 'evenodd'); if (s.detail) { cx.strokeStyle = 'rgba(10,12,17,0.45)'; cx.lineWidth = 1.8; cx.stroke(s.detail); } cx.restore(); }
    drawLine();
    if (glow > 0) { cx.globalCompositeOperation = 'lighter'; halo(cx, POT.x, VIAL, 90 + (1 - glow) * 190, potion().col, glow * 0.8); cx.globalCompositeOperation = 'source-over'; }
    if (vial) {
      const up = reduced ? 1 : Math.min(1, vial.age / 0.35), y = POT.y + (VIAL + 42 - POT.y) * (1 - (1 - up) ** 3) + Math.sin(clock * 3) * 2;
      cx.globalCompositeOperation = 'lighter'; halo(cx, POT.x, y - 26, 84, vial.p.col, 0.55 * up); cx.globalCompositeOperation = 'source-over';
      bottle(POT.x, y, 2.7 * (0.5 + 0.5 * up), vial.p.col);
      if (vial.text) { cx.font = '800 34px "Barlow Condensed", sans-serif'; cx.textAlign = 'left'; cx.lineWidth = 5; cx.lineJoin = 'round'; cx.strokeStyle = '#0a0c11'; cx.fillStyle = '#ffffff'; cx.strokeText(vial.text, POT.x + 38, y - 18); cx.fillText(vial.text, POT.x + 38, y - 18); }
    }
    for (const b of bits) if (!b.steam) { cx.globalAlpha = 1 - b.age / b.life; oval(b.col, b.x, b.y, b.size, b.size); }
    cx.globalAlpha = 1;
  }

  // ---------- running ----------
  let running = false, last = 0, seen = false;
  function frame(t) {
    if (!running) return;
    const dt = Math.max(0, Math.min(0.05, (t - last) / 1000)); last = t;
    earn(dt); if (!reduced) { step(dt); draw(); }
    requestAnimationFrame(frame);
  }
  function run() {   // the clock and the factory both pause while you can't see them
    const on = seen && !document.hidden;
    if (on && !running) { last = performance.now(); requestAnimationFrame(frame); }
    running = on;
  }
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }, { threshold: 0.05 }).observe(cv);
  document.addEventListener('visibilitychange', run);
  new ResizeObserver(() => {
    if (!cv.clientWidth) return;
    // when the bench is taller than the picture, the room just gets more wall at the top
    const dpr = Math.min(devicePixelRatio || 1, 2); cv.width = Math.round(cv.clientWidth * dpr); cv.height = Math.round(cv.clientHeight * dpr);
    const k = cv.width / W; top = Math.max(0, cv.height / k - H); paintRoom(k); cx.setTransform(k, 0, 0, k, 0, top * k); draw();
  }).observe(cv);

  newGame();
})();
