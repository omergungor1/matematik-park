//
// main.js — the RootView/ContentView of the web build.
//
// The site build is a lightbox arcade: loading bar (banks the shell, all
// sfx, the opening track and the whole first round) → PLAY, whose tap is
// the audio unlock → Mathalley splash, scored → straight into a run →
// ROUND card → mini game → round tally → game over (App Store badge /
// YENİDEN OYNA) → straight into the next run. No menu, no onboarding.
//

import { Engine } from './engine.js';
import { Sound, Haptics } from './audio.js';
import { scenes } from './scenes/index.js';
import { Prefetch, registerServiceWorker, warmWithProgress } from './prefetch.js';

const stage = document.getElementById('stage');
export const engine = new Engine();
window.__engine = engine;   // playtest hook — harmless in production

// ---- per-table embed mode (site splice) ----------------------------------
// /play/game/?tables=7 (or ?tables=3,4) locks one factor of every question
// to the given tables — the site's per-table pages and embeds use this. The
// run is otherwise the full game: rounds, prizes, meter, the lot.
{
  const params = new URLSearchParams(location.search);
  const raw = params.get('tables') ?? params.get('table');
  if (raw) {
    const tables = raw.split(',').map(Number)
      .filter(n => Number.isInteger(n) && n >= 1 && n <= 12);
    if (tables.length) {
      engine.lockedTables = tables;
    }
  }
}

// ---- adaptive stage ------------------------------------------------------
// Logical width stays 390 (every layout fraction holds); the HEIGHT adapts
// to the device's real aspect at boot, clamped to sane portrait shapes — so
// on a phone the game fills the screen exactly. Scenes read these live via
// stageSize() instead of hardcoding 844.
const STAGE_W = 390;
const STAGE_H = Math.round(Math.max(700, Math.min(950,
  STAGE_W * (innerHeight / Math.max(1, innerWidth)))));
export function stageSize() { return { W: STAGE_W, H: STAGE_H }; }
stage.style.width = `${STAGE_W}px`;
stage.style.height = `${STAGE_H}px`;

// boot-time restores: mute prefs and lives survive launches like on iOS
Sound.sfxEnabled = localStorage.getItem('soundMuted') !== '1';
if (localStorage.getItem('musicMuted') === '1') Sound.music(false);
const savedLives = Number(localStorage.getItem('startingLives'));
if (savedLives >= 1 && savedLives <= 5) engine.startingLives = savedLives;

// the round card refuses to hand over until the game's assets are banked
engine.beforePlay = kind => Prefetch.kind(kind);

// fit the fixed 390×844 stage to the window (same as the phone canvas)
function fit() {
  // contain-fit against the ADAPTIVE stage — in portrait this is an exact
  // fill (the stage aspect matches the screen); landscape/desktop letterbox
  // onto the bleed, CAPPED so the art never blows up crazy-large.
  // An iframe that has not been laid out yet reports 0×0; scaling then
  // hides the whole game on a black page, so wait for a real size.
  if (!innerWidth || !innerHeight) return;
  const s = Math.min(innerWidth / STAGE_W, innerHeight / STAGE_H, 1.3);
  stage.style.transform = `translate(-50%, -50%) scale(${s})`;
  syncBleed();
}

function clearBleedPaint(bleed) {
  bleed.querySelectorAll('.bleed-paint').forEach(n => n.remove());
  bleed.style.backgroundColor = '';
  bleed.style.backgroundImage = '';
  bleed.style.backgroundSize = '';
  bleed.style.backgroundPosition = '';
  bleed.style.backgroundRepeat = '';
  bleed.style.filter = '';
}

// Photo scenes hand over a cover image. The train has no single backdrop,
// so it marks its root with data-bleed and the bars continue its sky,
// mirrored hills and grass instead of falling back to black.
function syncBleed() {
  const bleed = document.getElementById('bleed');
  if (!bleed) return;
  const bg = [...stage.querySelectorAll('img')]
    .find(i => i.style.objectFit === 'cover');
  if (bg) {
    clearBleedPaint(bleed);
    bleed.style.backgroundImage = `url("${bg.src}")`;
    return;
  }
  const painted = stage.querySelector('[data-bleed="paint"]');
  if (painted) {
    paintSceneBleed(bleed, painted);
    return;
  }
  clearBleedPaint(bleed);
  bleed.style.backgroundImage = 'none';
}

function paintSceneBleed(bleed, node) {
  clearBleedPaint(bleed);
  const s = (!innerWidth || !innerHeight) ? 1
    : Math.min(innerWidth / STAGE_W, innerHeight / STAGE_H, 1.3);
  const stageLeft = (innerWidth - STAGE_W * s) / 2;
  const stageTop = (innerHeight - STAGE_H * s) / 2;
  const horizon = parseFloat(node.dataset.horizon) || 0;
  const hillTop = parseFloat(node.dataset.hillTop) || 0;
  const hillH = parseFloat(node.dataset.hillH) || 0;
  const sky = (node.dataset.sky || '').split('|');
  const ground = (node.dataset.ground || '').split('|');
  const hillsSrc = node.dataset.hills || '';

  // flat colour next to flat colour shows the photo dimming as a hard edge
  bleed.style.filter = 'none';
  bleed.style.backgroundImage = 'none';
  bleed.style.backgroundColor = sky[0] || '#4d94ed';

  const skyEl = document.createElement('div');
  skyEl.className = 'bleed-paint';
  Object.assign(skyEl.style, {
    position: 'absolute', left: '0', right: '0',
    top: `${stageTop}px`, height: `${STAGE_H * s}px`,
    background: `linear-gradient(${sky[0]} 0%, ${sky[1]} 55%, ${sky[2]} 100%)`,
    pointerEvents: 'none',
  });
  bleed.appendChild(skyEl);

  const groundTop = stageTop + horizon * s;
  const groundH = Math.max(0, (STAGE_H - horizon) * s);
  const groundEl = document.createElement('div');
  groundEl.className = 'bleed-paint';
  Object.assign(groundEl.style, {
    position: 'absolute', left: '0', right: '0',
    top: `${groundTop}px`, height: `${groundH}px`,
    background: `linear-gradient(${ground[0]}, ${ground[1]})`,
    pointerEvents: 'none',
  });
  bleed.appendChild(groundEl);

  const below = document.createElement('div');
  below.className = 'bleed-paint';
  Object.assign(below.style, {
    position: 'absolute', left: '0', right: '0',
    top: `${groundTop + groundH}px`, bottom: '0',
    background: ground[1] || ground[0] || '#69a64a',
    pointerEvents: 'none',
  });
  bleed.appendChild(below);

  if (!hillsSrc || !hillH || !innerWidth) return;
  const strip = document.createElement('div');
  strip.className = 'bleed-paint';
  Object.assign(strip.style, {
    position: 'absolute', left: '0', width: '100%',
    top: `${stageTop + hillTop * s}px`, height: `${hillH * s}px`,
    overflow: 'hidden', pointerEvents: 'none',
  });
  const tileW = STAGE_W * s;
  const i0 = Math.floor(-stageLeft / tileW) - 1;
  const i1 = Math.ceil((innerWidth - stageLeft) / tileW) + 1;
  for (let i = i0; i <= i1; i++) {
    const im = document.createElement('img');
    im.src = hillsSrc;
    im.alt = '';
    im.draggable = false;
    Object.assign(im.style, {
      position: 'absolute', top: '0', height: '100%',
      left: `${stageLeft + i * tileW}px`, width: `${tileW}px`,
      transform: i % 2 === 0 ? 'scaleX(-1)' : 'none',
      pointerEvents: 'none',
    });
    strip.appendChild(im);
  }
  bleed.appendChild(strip);
}
addEventListener('resize', fit);
fit();
if (window.ResizeObserver) new ResizeObserver(fit).observe(document.documentElement);
requestAnimationFrame(fit);
setTimeout(fit, 60);
setTimeout(fit, 300);

// ---- tiny DOM helpers shared by every scene ------------------------------

export function el(tag, style = {}, parent = stage) {
  const node = document.createElement(tag);
  Object.assign(node.style, style);
  parent.appendChild(node);
  return node;
}

export function img(name, style = {}, parent = stage) {
  const node = el('img', style, parent);
  node.src = `assets/img/${name}.png`;
  node.draggable = false;
  return node;
}

export function clearStage() { stage.innerHTML = ''; }

// hearts row — HUDView: big, centered, top 62pt
export function heartsRow(lives, total) {
  const row = el('div', {
    // no notch on the web — the HUD rides high (iOS used 62 for the safe area)
    position: 'absolute', top: '18px', left: '0', right: '0',
    display: 'flex', justifyContent: 'center', gap: '6px',
    pointerEvents: 'none', zIndex: 40,
  });
  for (let i = 0; i < total; i++) {
    const h = el('span', {
      fontSize: '28px', fontWeight: '800',
      color: i < lives ? '#e63848' : 'rgba(255,255,255,0.55)',
      textShadow: '0 1px 2px rgba(0,0,0,0.35)',
    }, row);
    h.textContent = i < lives ? '♥' : '♡';
  }
  return row;
}

// pause button — top-left circle on the hearts row
export function pauseButton() {
  const b = el('button', {
    position: 'absolute', top: '12px', left: '18px', width: '41px', height: '41px',
    borderRadius: '50%', border: 'none', background: 'rgba(0,0,0,0.45)',
    color: '#fff', fontSize: '15px', fontWeight: '900', cursor: 'pointer', zIndex: 41,
  });
  b.textContent = '⏸';
  b.onclick = () => { Sound.play('tap'); Haptics.light(); engine.setPaused(true); };
  return b;
}

// ---- scene switching -----------------------------------------------------

let currentTeardown = null;

function show(sceneFn, ...args) {
  currentTeardown?.();
  clearStage();
  currentTeardown = sceneFn(engine, ...args) ?? null;
  syncBleed();
  setTimeout(syncBleed, 120);   // scenes that mount their bg a beat late
}

function route() {
  if (splashActive) return;
  switch (engine.phase) {
    // there is no menu on the web — anything that lands on the title phase
    // (a pause-restart, a lost custom run) rolls straight into a fresh run
    case 'title':      setTimeout(() => { if (engine.phase === 'title') engine.startRun(); }, 0); break;
    case 'intro':      show(scenes.introCard); break;
    case 'playing':    show(scenes[engine.currentGameKind] ?? scenes.missing); break;
    case 'roundTally': show(scenes.roundTally); break;
    case 'gameOver':   show(scenes.gameOver); break;
  }
}

let lastPhase = null, lastKind = null;
engine.onChange(() => {
  if (engine.phase !== lastPhase || engine.currentGameKind !== lastKind) {
    const phaseChanged = engine.phase !== lastPhase;
    lastPhase = engine.phase; lastKind = engine.currentGameKind;
    route();
    // the music runs from launch and never pauses for a screen — the only
    // interruption is a run ending (cut for the game-over sting); any other
    // phase change brings the playlist back (mirrors ContentView.onChange)
    if (phaseChanged && !splashActive && engine.phase !== 'gameOver') {
      Sound.gameplayMusic();
    }
    // intelligent prefetch: the moment a round card shows, warm the WHOLE
    // remaining lineup (current game first — the card also gates on it via
    // engine.beforePlay), so later games in the round arrive pre-banked
    if (engine.phase === 'intro') {
      if (engine.isCustomGame) {
        Prefetch.kinds(engine.customKinds ?? []);
      } else {
        const order = engine.roundGameOrder ?? [];
        for (let i = engine.gameInRound - 1; i < order.length; i++) {
          Prefetch.kind(order[i]);
        }
      }
    }
  }
  syncPauseSheet();
});

// ---- DURDU sheet (PauseMenu port): overlays the frozen game -------------

let pauseSheet = null;

function syncPauseSheet() {
  if (engine.paused && !pauseSheet) pauseSheet = buildPauseSheet();
  if (!engine.paused && pauseSheet) { pauseSheet.remove(); pauseSheet = null; }
}

function buildPauseSheet() {
  const scrim = el('div', {
    position: 'absolute', inset: '0', background: 'rgba(0,0,0,0.78)',
    display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100,
  });
  const card = el('div', {
    width: '310px', padding: '28px', borderRadius: '22px',
    background: '#fdf3dc', boxShadow: '0 10px 18px rgba(0,0,0,0.35)',
    display: 'grid', gap: '18px', textAlign: 'center',
  }, scrim);

  const title = el('div', { fontSize: '28px', fontWeight: '900', color: '#4d2914' }, card);
  title.textContent = 'DURDU';

  const mkToggle = (label, get, set) => {
    const row = el('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, card);
    const l = el('span', { fontSize: '18px', fontWeight: '900', color: '#4d2914' }, row);
    l.textContent = label;
    const t = el('button', {
      width: '52px', height: '31px', borderRadius: '999px', border: 'none', cursor: 'pointer',
      background: get() ? '#27a04d' : '#bbb', position: 'relative', transition: 'background 0.2s',
    }, row);
    const knob = el('span', {
      position: 'absolute', top: '2px', left: get() ? '23px' : '2px',
      width: '27px', height: '27px', borderRadius: '50%', background: '#fff',
      transition: 'left 0.2s',
    }, t);
    t.onclick = () => {
      set(!get()); Sound.play('tap');
      t.style.background = get() ? '#27a04d' : '#bbb';
      knob.style.left = get() ? '23px' : '2px';
    };
  };
  mkToggle('SES', () => Sound.sfxEnabled, v => Sound.sfxEnabled = v);
  let musicOn = true;
  mkToggle('MÜZİK', () => musicOn, v => { musicOn = v; Sound.music(v); });

  const resume = el('button', {
    padding: '15px 0', borderRadius: '999px', border: 'none', background: '#d94d26',
    color: '#fff', fontSize: '22px', fontWeight: '900', fontFamily: 'inherit', cursor: 'pointer',
  }, card);
  resume.textContent = 'DEVAM ▶';
  resume.onclick = () => { Sound.play('tap'); Haptics.heavy(); engine.setPaused(false); };

  // no menu to quit to — the escape hatch starts a fresh run instead
  const quit = el('button', {
    padding: '15px 0', borderRadius: '999px', background: 'rgba(0,0,0,0.35)',
    border: '2px solid rgba(255,255,255,0.65)', color: '#fff',
    fontSize: '22px', fontWeight: '900', fontFamily: 'inherit', cursor: 'pointer',
  }, card);
  quit.textContent = 'BAŞTAN';
  quit.onclick = () => { Sound.play('tap'); Haptics.light(); engine.backToTitle(); };

  return scrim;
}

// ---- launch splash (MathalySplash port) ----------------------------------

let splashActive = true;

export function brandMark(extra, parent) {
  const opts = Object.assign({}, extra || {});
  const size = parseFloat(opts.fontSize) || 42;
  const node = el('img', Object.assign({
    display: 'block', width: `${Math.round(size * 5.2)}px`, height: 'auto',
    objectFit: 'contain',
  }, opts), parent);
  node.src = 'assets/img/logo.png';
  node.alt = 'Matematik Park';
  node.draggable = false;
  return node;
}

function playSplash() {
  clearStage();
  const bg = img('SplashBackground', {
    position: 'absolute', inset: '0', width: '100%', height: '100%',
    objectFit: 'cover', transform: 'scale(1)', transition: 'transform 2.4s ease-out',
  });
  requestAnimationFrame(() => bg.style.transform = 'scale(1.06)');
  syncBleed();

  const glow = el('div', {
    position: 'absolute', left: '50%', top: '42%', width: '350px', height: '350px',
    transform: 'translate(-50%,-50%) scale(0.2)', opacity: '0', borderRadius: '50%',
    background: 'radial-gradient(circle, rgba(255,242,191,0.85) 0%, transparent 70%)',
    transition: 'transform 0.42s cubic-bezier(0.34,1.56,0.64,1), opacity 0.3s',
  });

  const logo = brandMark({
    position: 'absolute', left: '50%', top: '40%', fontSize: '62px',
    transform: 'translate(-50%,-50%) scale(0.001) rotate(-14deg)', opacity: '0',
    filter: 'drop-shadow(0 10px 16px rgba(0,0,0,0.35))',
    transition: 'transform 0.42s cubic-bezier(0.34,1.8,0.64,1), opacity 0.15s',
  });

  setTimeout(() => {
    if (window.parent === window) Sound.play('park');
    Haptics.heavy();
    glow.style.transform = 'translate(-50%,-50%) scale(1)';
    glow.style.opacity = '1';
    logo.style.transform = 'translate(-50%,-50%) scale(1) rotate(0deg)';
    logo.style.opacity = '1';
    sparkleBurst();
  }, 350);

  // after landing, a gentle plush breathe
  setTimeout(() => {
    logo.style.transition = 'transform 0.9s ease-in-out';
    let grow = true;
    logo._breathe = setInterval(() => {
      logo.style.transform = `translate(-50%,-50%) scale(${grow ? 1.03 : 1.0})`;
      grow = !grow;
    }, 900);
  }, 900);

  setTimeout(() => {
    clearInterval(logo._breathe);
    splashActive = false;
    stage.style.transition = 'none';
    // straight into a run — no onboarding, no menu on the web
    engine.startRun();
    route();
    Sound.gameplayMusic();
  }, 2050);
}

function sparkleBurst() {
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const dist = i % 2 === 0 ? 190 : 140;
    const star = el('div', {
      position: 'absolute', left: '50%', top: '42%',
      fontSize: i % 3 === 0 ? '30px' : '20px',
      color: i % 3 === 0 ? '#ffd859' : '#fff8e2',
      transform: 'translate(-50%,-50%)', opacity: '0.95',
      transition: 'transform 0.7s ease-out, opacity 0.7s ease-out',
      pointerEvents: 'none', zIndex: 5,
    });
    star.textContent = i % 2 === 0 ? '✦' : '★';
    requestAnimationFrame(() => {
      star.style.transform =
        `translate(calc(-50% + ${Math.cos(angle) * dist}px),` +
        `calc(-50% + ${Math.sin(angle) * dist}px)) scale(0.4) rotate(160deg)`;
      star.style.opacity = '0';
    });
  }
}

// ---- boot loader: logo + progress bar until ROUND 1 is fully IN HAND ----
// The engine pre-plans the first round's lineup and the bar gates on the
// shell PLUS every sprite and sfx those games touch — so the first round
// never downloads mid-play. With the immutable asset caching (service
// worker on https, HTTP cache elsewhere), a returning visit is instant.
async function boot() {
  registerServiceWorker();

  // the run's opening lineup, decided NOW so the loader knows what to bank;
  // a ?game= override (playtest hook) joins the gate so it's warm too
  const lineup = engine.plannedLineup = engine.planRoundLineup();
  const forced = new URLSearchParams(location.search).get('game');
  const gateKinds = forced ? [...new Set([forced, ...lineup])] : lineup;

  clearStage();
  el('div', { position: 'absolute', inset: '0', background: '#241a12' });
  const logo = brandMark({
    position: 'absolute', left: '50%', top: '38%', fontSize: '52px',
    transform: 'translate(-50%,-50%)',
    filter: 'drop-shadow(0 8px 12px rgba(0,0,0,0.45))',
  });
  const track = el('div', {
    position: 'absolute', left: '75px', right: '75px', top: '54%', height: '14px',
    borderRadius: '999px', background: 'rgba(255,255,255,0.18)', overflow: 'hidden',
  });
  const fill = el('div', {
    width: '0%', height: '100%', borderRadius: '999px',
    background: 'linear-gradient(90deg, #faad26, #f2731f)',
    transition: 'width 0.15s ease-out',
  }, track);

  await warmWithProgress(Prefetch.bootUrls(gateKinds),
    (done, total) => fill.style.width = `${Math.round(done / total * 100)}%`);

  // everything the first round needs — sprites, every sfx, the opening
  // track — is banked. The bar hands over to PLAY, and THAT tap is the
  // browser's audio-unlock gesture: music and the splash voice start the
  // instant it lands, already local.
  track.remove();
  const begin = () => {
    Sound.unlock();
    Sound.gameplayMusic();
    playSplash();
  };
  if (window.parent !== window) {
    begin();
  } else {
    const tap = el('div', {
      position: 'absolute', left: '50%', top: '54%', transform: 'translate(-50%,-50%)',
      padding: '15px 36px', borderRadius: '999px', background: '#d94d26',
      color: '#fff', fontSize: '24px', fontWeight: '900', cursor: 'pointer',
      boxShadow: '0 6px 10px rgba(0,0,0,0.4)', transition: 'opacity 0.6s',
    });
    tap.textContent = 'OYNA ▶';
    let dim = false;
    const pulse = setInterval(() => tap.style.opacity = (dim = !dim) ? '0.6' : '1', 600);
    stage.addEventListener('pointerdown', () => {
      clearInterval(pulse);
      begin();
    }, { once: true });
  }

  // round 1 is banked — now quietly bank the REST of the catalogue (later
  // rounds' games, prizes, the other music tracks) so a whole session
  // never fetches mid-game
  Prefetch.warmEverything({ batch: 5, pauseMs: 250 });
}
boot();
