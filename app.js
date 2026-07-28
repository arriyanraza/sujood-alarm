/* ═══════════════════════════════════════════════════════════════════
   Sujood · alarm demo
   A screen-at-a-time state machine. No framework, no build step —
   this app is animation and timing, not data.
   ═══════════════════════════════════════════════════════════════════ */

'use strict';

/* ── Prayers ─────────────────────────────────────────────────────────
   Each prayer sits at a different point on the brand gradient, moving
   with the sun: Fajr lavender-dawn, Dhuhr bright peach, Maghrib
   terracotta-sunset, Isha deep violet.                              */

const PRAYERS = {
  fajr: {
    ar: 'الفجر', en: 'Fajr', at: 3 * 60 + 48,
    glow: { core: '240 220 250', mid: '188 140 196', edge: '108 82 142', text: '#F6EDFA' }
  },
  dhuhr: {
    ar: 'الظهر', en: 'Dhuhr', at: 13 * 60 + 17,
    glow: { core: '255 233 208', mid: '223 174 156', edge: '198 130 122', text: '#FFF3E6' }
  },
  maghrib: {
    ar: 'المغرب', en: 'Maghrib', at: 20 * 60 + 50,
    glow: { core: '255 206 172', mid: '216 133 95', edge: '166 74 86', text: '#FFE6D6' }
  },
  isha: {
    ar: 'العشاء', en: 'Isha', at: 22 * 60 + 42,
    glow: { core: '214 196 236', mid: '150 116 176', edge: '86 66 124', text: '#EDE4F7' }
  }
};

/* Shown on the home list for realism. Sunrise and Asr are not alarms. */
const SCHEDULE = [
  { key: 'fajr', name: 'Fajr', at: PRAYERS.fajr.at },
  { key: 'sunrise', name: 'Sunrise', at: 5 * 60 + 41, passive: true },
  { key: 'dhuhr', name: 'Dhuhr', at: PRAYERS.dhuhr.at },
  { key: 'asr', name: 'Asr', at: 18 * 60 + 30 },
  { key: 'maghrib', name: 'Maghrib', at: PRAYERS.maghrib.at },
  { key: 'isha', name: 'Isha', at: PRAYERS.isha.at }
];

const SOLO_SECONDS = 5 * 60;
const JAMAAT_SECONDS = 30 * 60;
const SHORT_SECONDS = 15;

/* ── State ───────────────────────────────────────────────────────── */

const state = {
  screen: '',          // no screen mounted yet; show() diffs against this

  prayer: 'fajr',
  flow: 'solo',        // 'solo' | 'jamaat'
  speed: 'real',       // 'real' | 'short'
  deadline: 0,
  wuduSkipped: false
};

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

const el = {
  screens: $$('.screen'),
  curtain: $('#curtain'),
  alarm: $('#alarm'),
  armed: $('#armed'),
  armedText: $('#armed-text'),
  panel: $('#panel'),
  video: $('#cap-video'),
  canvas: $('#cap-canvas'),
  shot: $('#cap-shot'),
  file: $('#cap-file'),
  flash: $('#cap-flash')
};

let tickTimer = null;
let blackoutTimer = null;
let armTimer = null;
let doneTimer = null;
let homeTimer = null;
let stream = null;
let wakeLock = null;
let audioReady = false;
let cameraFallback = false;

/* ── Prayer styling ──────────────────────────────────────────────── */

function applyPrayer(key) {
  state.prayer = key;
  const p = PRAYERS[key];
  const root = document.documentElement.style;
  root.setProperty('--g-core', p.glow.core);
  root.setProperty('--g-mid', p.glow.mid);
  root.setProperty('--g-edge', p.glow.edge);
  root.setProperty('--g-text', p.glow.text);

  const jamaat = state.flow === 'jamaat';

  $('#ring-ar').textContent = p.ar;
  $('#ring-en').textContent = jamaat ? `${p.en} Jamaat` : p.en;
  $('#ring-sub').hidden = !jamaat;

  $('#ready-ar').textContent = p.ar;
  $('#ready-ask').textContent = jamaat
    ? `${p.en} jamaat is starting. Head to the masjid.`
    : `Are you ready to pray ${p.en}?`;
  $('#ready-go').textContent = jamaat ? "I'm heading to the masjid" : "I'm ready";

  $('#wudu-ar').textContent = p.ar;
  $('#count-ar').textContent = p.ar;
  $('#done-msg').textContent = `${p.en} logged`;

  $('#cap-title').textContent = jamaat ? 'Masjid check-in' : 'Prayer mat check-in';
  $('#cap-caption').textContent = jamaat ? 'Frame the masjid' : 'Frame your prayer mat';
  $('#cap-shutter').textContent = jamaat ? 'Scan the masjid' : 'Take the photo';
}

/* ── Screen switching ────────────────────────────────────────────── */

const SCREEN_IDS = {
  home: 's-home', ring: 's-ring', ready: 's-ready', wudu: 's-wudu',
  count: 's-count', capture: 's-capture', done: 's-done'
};

function show(name) {
  if (state.screen === name) return;

  // Leaving a screen: tear down whatever it owned.
  if (state.screen === 'ring') stopAlarm();
  if (state.screen === 'count') stopCountdown();
  if (state.screen === 'capture') stopCamera();
  if (state.screen === 'home') clearInterval(homeTimer);
  clearTimeout(doneTimer);

  state.screen = name;
  el.screens.forEach((s) => s.classList.toggle('is-active', s.id === SCREEN_IDS[name]));
  document.querySelector('meta[name=theme-color]')
    .setAttribute('content', name === 'home' ? '#F3DDD1' : '#14100F');

  if (name === 'home') { renderHome(); homeTimer = setInterval(renderHome, 1000); }
  if (name === 'ring') startAlarm();
  if (name === 'capture') startCamera();
  if (name === 'done') doneTimer = setTimeout(() => show('home'), 3600);

  keepAwake(name === 'ring' || name === 'count' || name === 'capture');
}

/* ── Audio ───────────────────────────────────────────────────────── */

/* iOS refuses to play audio until the page has seen a real gesture, so the
   first touch anywhere primes the element silently. */
function unlockAudio() {
  if (audioReady) return;
  const a = el.alarm;
  a.volume = 0;
  a.play().then(() => {
    a.pause();
    a.currentTime = 0;
    a.volume = 1;
    audioReady = true;
  }).catch(() => { a.volume = 1; });
}

function startAlarm() {
  const a = el.alarm;
  a.currentTime = 0;
  a.play().catch(() => {});
  buzz([420, 180, 420]);
}

function stopAlarm() {
  el.alarm.pause();
  el.alarm.currentTime = 0;
}

function buzz(pattern) {
  if (navigator.vibrate) navigator.vibrate(pattern);
}

/* ── The blackout · tap anywhere and the alarm comes straight back ── */

function blackout() {
  if (blackoutTimer) return;
  stopAlarm();
  buzz(24);
  el.curtain.hidden = false;

  blackoutTimer = setTimeout(() => {
    el.curtain.hidden = true;
    blackoutTimer = null;
    if (state.screen !== 'ring') return;
    const ring = $('#s-ring');
    ring.classList.add('is-returning');
    setTimeout(() => ring.classList.remove('is-returning'), 340);
    startAlarm();
  }, 500);
}

/* ── Countdown ───────────────────────────────────────────────────── */

function countdownSeconds() {
  if (state.speed === 'short') return SHORT_SECONDS;
  return state.flow === 'jamaat' ? JAMAAT_SECONDS : SOLO_SECONDS;
}

function startCountdown() {
  const jamaat = state.flow === 'jamaat';
  const total = countdownSeconds();
  state.deadline = Date.now() + total * 1000;

  $('#count-label').textContent = jamaat
    ? 'Head to the masjid and scan when you arrive'
    : 'Get on your mat';

  $('#count-note').textContent = jamaat
    ? "Acknowledging the alarm isn't enough — you still need to travel to the masjid and verify your arrival."
    : state.wuduSkipped
      ? 'Make wudu, then get on your mat. Take a photo of it when you\'re ready.'
      : 'You have 5 minutes. Take a photo of your prayer mat when you\'re ready.';

  $('#count-go').textContent = jamaat ? "I've arrived — scan now" : 'Check in now';

  paintClock();
  clearInterval(tickTimer);
  tickTimer = setInterval(paintClock, 250);
}

function stopCountdown() {
  clearInterval(tickTimer);
  tickTimer = null;
}

function paintClock() {
  const left = Math.max(0, Math.round((state.deadline - Date.now()) / 1000));
  const clock = $('#count-clock');
  const mins = Math.floor(left / 60);
  const secs = left % 60;
  const text = `${mins}:${String(secs).padStart(2, '0')}`;

  clock.innerHTML = Array.from(text)
    .map((c) => (c === ':' ? '<i class="col">:</i>' : `<i class="d">${c}</i>`))
    .join('');
  clock.classList.toggle('is-urgent', left <= 60);

  if (left <= 0) {
    stopCountdown();
    show('ring');   // no check-in, so the alarm starts over
  }
}

/* ── Camera ──────────────────────────────────────────────────────── */

async function startCamera() {
  el.shot.hidden = true;
  el.video.hidden = false;
  cameraFallback = false;

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    return useFileFallback('This browser has no in-app camera.');
  }

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } },
      audio: false
    });
    el.video.srcObject = stream;
    await el.video.play();
    $('#cap-note').textContent = state.flow === 'jamaat'
      ? 'Point the camera at the masjid entrance.'
      : 'Point the camera at your janamaz.';
  } catch (err) {
    useFileFallback('Camera blocked here — the button opens your camera app instead.');
  }
}

function useFileFallback(reason) {
  cameraFallback = true;
  el.video.hidden = true;
  $('#cap-note').textContent = reason;
}

function stopCamera() {
  if (stream) {
    stream.getTracks().forEach((t) => t.stop());
    stream = null;
  }
  el.video.srcObject = null;
}

function capture() {
  if (cameraFallback) { el.file.click(); return; }

  const v = el.video;
  if (!v.videoWidth) { el.file.click(); return; }

  const c = el.canvas;
  c.width = v.videoWidth;
  c.height = v.videoHeight;
  c.getContext('2d').drawImage(v, 0, 0);
  freeze(c.toDataURL('image/jpeg', 0.86));
}

function freeze(src) {
  el.shot.src = src;
  el.shot.hidden = false;
  el.video.hidden = true;
  el.flash.classList.add('is-firing');
  buzz(40);
  setTimeout(() => el.flash.classList.remove('is-firing'), 460);
  setTimeout(() => show('done'), 820);
}

/* ── Wake lock ───────────────────────────────────────────────────── */

async function keepAwake(on) {
  if (!('wakeLock' in navigator)) return;
  try {
    if (on && !wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } else if (!on && wakeLock) {
      await wakeLock.release();
      wakeLock = null;
    }
  } catch (err) { /* not fatal — the screen just dims as usual */ }
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    keepAwake(['ring', 'count', 'capture'].includes(state.screen));
  }
});

/* ── Home ────────────────────────────────────────────────────────── */

function clockLabel(mins) {
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h}:${String(m).padStart(2, '0')} ${h24 < 12 ? 'AM' : 'PM'}`;
}

function renderHome() {
  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes();

  const upcoming = SCHEDULE.filter((s) => !s.passive && PRAYERS[s.key] && s.at > mins);
  const nextKey = upcoming.length ? upcoming[0].key : 'fajr';
  const next = PRAYERS[nextKey];

  $('#home-date').textContent = now.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
  $('#home-ar').textContent = next.ar;
  $('#home-en').textContent = next.en;
  $('#home-time').textContent = clockLabel(next.at);

  let delta = next.at * 60 - (mins * 60 + now.getSeconds());
  if (delta < 0) delta += 24 * 3600;
  const h = Math.floor(delta / 3600);
  const m = Math.floor((delta % 3600) / 60);
  const s = delta % 60;
  const pad = (n) => String(n).padStart(2, '0');
  $('#home-until').textContent = h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;

  const list = $('#home-times');
  list.innerHTML = SCHEDULE.map((row) => {
    const done = row.at <= mins && !row.passive;
    const isNext = row.key === nextKey;
    const cls = row.passive ? ' class="is-passive"' : '';
    const dot = row.passive ? '' : `<span class="dot ${isNext ? 'is-now' : done ? 'is-done' : ''}"></span>`;
    return `<li${cls}><time>${clockLabel(row.at)}</time><b>${row.name}</b>${dot}</li>`;
  }).join('');
}

/* ── Demo panel ──────────────────────────────────────────────────── */

function buildPrayerChips() {
  $('#pick-prayer').innerHTML = Object.entries(PRAYERS).map(([key, p]) =>
    `<button class="chip${key === state.prayer ? ' is-on' : ''}" data-prayer="${key}" type="button">${p.en}<span class="chip__ar">${p.ar}</span></button>`
  ).join('');
}

function markChosen(group, attr, value) {
  $$(`${group} .chip`).forEach((c) => c.classList.toggle('is-on', c.dataset[attr] === value));
}

function openPanel() {
  buildPrayerChips();
  markChosen('#pick-flow', 'flow', state.flow);
  markChosen('#pick-speed', 'speed', state.speed);
  el.panel.hidden = false;
}

function closePanel() { el.panel.hidden = true; }

function cancelArm() {
  clearInterval(armTimer);
  armTimer = null;
  el.armed.hidden = true;
}

function armAlarm(delay) {
  unlockAudio();
  closePanel();
  cancelArm();
  if (state.screen !== 'home') show('home');

  if (delay <= 0) { show('ring'); return; }

  let left = delay;
  el.armedText.textContent = `Alarm in ${left}`;
  el.armed.hidden = false;

  armTimer = setInterval(() => {
    left -= 1;
    if (left <= 0) { cancelArm(); show('ring'); return; }
    el.armedText.textContent = `Alarm in ${left}`;
  }, 1000);
}

/* ── Wiring ──────────────────────────────────────────────────────── */

/* ?prayer=maghrib&flow=jamaat&screen=count — jump straight in. Handy for
   screenshots and for pre-loading a screen before you hand the phone over. */
function applyQuery() {
  const q = new URLSearchParams(location.search);
  if (PRAYERS[q.get('prayer')]) state.prayer = q.get('prayer');
  if (['solo', 'jamaat'].includes(q.get('flow'))) state.flow = q.get('flow');
  if (['real', 'short'].includes(q.get('speed'))) state.speed = q.get('speed');
  return SCREEN_IDS[q.get('screen')] ? q.get('screen') : null;
}

function init() {
  const jumpTo = applyQuery();
  applyPrayer(state.prayer);
  renderHome();
  show('home');
  if (jumpTo && jumpTo !== 'home') {
    if (jumpTo === 'count') startCountdown();
    show(jumpTo);
  }

  document.addEventListener('pointerdown', unlockAudio, { once: true });

  // Long-press the logo from any screen to reach the demo controls.
  $$('.lockup').forEach((lock) => {
    let hold = null;
    const start = () => { hold = setTimeout(() => { buzz(20); openPanel(); }, 600); };
    const stop = () => { clearTimeout(hold); hold = null; };
    lock.addEventListener('pointerdown', start);
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((e) => lock.addEventListener(e, stop));
    lock.addEventListener('contextmenu', (e) => e.preventDefault());
  });

  // Ringing: the button responds, everything else just blacks out.
  $('#s-ring').addEventListener('click', (e) => {
    if (e.target.closest('#ring-respond')) return;
    blackout();
  });
  $('#ring-respond').addEventListener('click', () => {
    stopAlarm();
    show('ready');
  });

  $('#ready-go').addEventListener('click', () => {
    if (state.flow === 'jamaat') { state.wuduSkipped = false; startCountdown(); show('count'); }
    else show('wudu');
  });

  $('#wudu-yes').addEventListener('click', () => { state.wuduSkipped = false; startCountdown(); show('count'); });
  $('#wudu-no').addEventListener('click', () => { state.wuduSkipped = true; startCountdown(); show('count'); });

  $('#count-go').addEventListener('click', () => show('capture'));
  $('#cap-shutter').addEventListener('click', capture);
  $('#finder').addEventListener('click', capture);

  el.file.addEventListener('change', () => {
    const f = el.file.files && el.file.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => freeze(reader.result);
    reader.readAsDataURL(f);
  });

  // Panel
  $('#pick-prayer').addEventListener('click', (e) => {
    const chip = e.target.closest('[data-prayer]');
    if (!chip) return;
    applyPrayer(chip.dataset.prayer);
    markChosen('#pick-prayer', 'prayer', chip.dataset.prayer);
    renderHome();
  });

  $('#pick-flow').addEventListener('click', (e) => {
    const chip = e.target.closest('[data-flow]');
    if (!chip) return;
    state.flow = chip.dataset.flow;
    markChosen('#pick-flow', 'flow', state.flow);
    applyPrayer(state.prayer);
  });

  $('#pick-speed').addEventListener('click', (e) => {
    const chip = e.target.closest('[data-speed]');
    if (!chip) return;
    state.speed = chip.dataset.speed;
    markChosen('#pick-speed', 'speed', state.speed);
  });

  $('#pick-delay').addEventListener('click', (e) => {
    const chip = e.target.closest('[data-delay]');
    if (chip) armAlarm(Number(chip.dataset.delay));
  });

  $('#pick-jump').addEventListener('click', (e) => {
    const chip = e.target.closest('[data-jump]');
    if (!chip) return;
    unlockAudio();
    closePanel();
    cancelArm();
    if (chip.dataset.jump === 'count') startCountdown();
    show(chip.dataset.jump);
  });

  $('#panel-close').addEventListener('click', closePanel);
  $('#panel-home').addEventListener('click', () => { closePanel(); cancelArm(); show('home'); });
  el.panel.addEventListener('click', (e) => { if (e.target === el.panel) closePanel(); });

  el.armed.addEventListener('click', cancelArm);

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
}

init();
