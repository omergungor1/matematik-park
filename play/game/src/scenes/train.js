//
// train.js — port of TrainView.swift (Times Train + its Road Train skin).
//
// One table, in sequence: the engine leads a string of empty flatbeds
// RIGHTWARD; every right answer drops a cargo carriage (wearing its product)
// onto the current flatbed and the TRAIN slides forward to the next one —
// the world never lurches, it just keeps its steady parallax drift.
// One mechanic, two hauls: the rail Times Train and the Road Train share
// every rule and animation — only the sprites and strip differ.
//

import { el, img, heartsRow, pauseButton, stageSize } from '../main.js';
import { Sound, Haptics } from '../audio.js';

const W = 390;

// ---- TrainLayout, verbatim (H-derived rows live inside playTrain) --------

const spacing = W * 0.97;                 // flatbed centre-to-centre
const flatbedW = W * 0.90;
const engineW = W * 0.86;
const wheelD = W * 0.18;
const cargoW = W * 0.84;                  // every cargo body shares ONE width
const flatbedX = n => -(engineW / 2 + W * 0.02 + flatbedW / 2 + (n - 1) * spacing);
const chipX = i => W * [0.22, 0.50, 0.78][i];

const CARD_W = 212, CARD_H = 56, CARD_R = 12;
const CARGO_KINDS = ['passenger', 'toys', 'parcels'];

// ---- TrainSkin, verbatim (colors pre-baked to CSS) -----------------------

const SKINS = {
  rail: {
    sfx: 'train',
    engineImage: 'TrainEngine', engineAspect: 577 / 874, engineFacesLeft: true,
    engineWheelXs: [-0.16, 0.20], engineWheelsInFront: false,
    chassisImage: 'TrainFlatbed', chassisAspect: 102 / 1412, bedAspect: 102 / 1412,
    wheelImage: 'TrainWheel', trackImage: 'TrainTrack',
    fgImage: 'FgCrossing', smokeXFactor: 0.30, couplingYFactor: 0.72,
    hillsImage: 'ParallaxHills',
    scenerySprites: ['FgTree', 'SceneryBarn', 'FgTree', 'SceneryCottage',
                     'FgTree', 'SceneryStation'],
    skyColors: ['#4d94ed', '#99d1f7', '#f7f0d1'],
    groundColors: ['#a1cc61', '#69a64a'],
    cargo: {
      passenger: { image: 'TrainCarriagePassenger', aspect: 1264 / 600 },
      toys:      { image: 'TrainCarriageToys',      aspect: 958 / 635 },
      parcels:   { image: 'TrainCarriageParcels',   aspect: 959 / 641 },
    },
  },
  road: {
    sfx: 'truck',
    engineImage: 'TruckCab', engineAspect: 656 / 957, engineFacesLeft: false,
    // front wheel in the front arch; dual bogie in the rear arch — drawn
    // OVER the cab so the tyres read inside the arches
    engineWheelXs: [-0.42, -0.22, 0.19], engineWheelsInFront: true,
    // full image includes the undercarriage hanging below the 37px bed rail
    chassisImage: 'TrailerChassis', chassisAspect: 139 / 1293, bedAspect: 37 / 1293,
    wheelImage: 'TruckWheel', trackImage: 'RoadStrip',
    fgImage: 'FgRoadSign', smokeXFactor: -0.30,   // exhaust stack behind the cab
    couplingYFactor: 0.99,                        // drawbar meets the bed rail
    // the road train runs the Japanese countryside
    hillsImage: 'JapanHills',
    scenerySprites: ['SakuraTree', 'SceneryPagoda', 'SakuraTree',
                     'SceneryTorii', 'SakuraTree', 'SceneryMinka'],
    skyColors: ['#579af0', '#a3d4f7', '#fcebdb'],
    groundColors: ['#8cc466', '#599c4d'],
    cargo: {
      // the road train shares the rail containers; only the tanker is
      // truck-specific
      passenger: { image: 'TrailerTanker',        aspect: 1229 / 543 },
      toys:      { image: 'TrainCarriageToys',    aspect: 958 / 635 },
      parcels:   { image: 'TrainCarriageParcels', aspect: 959 / 641 },
    },
  },
};

const isTree = s => s === 'FgTree' || s === 'SakuraTree';

// ---- the house banner pill (iOS BannerView, StampRushView.swift) ---------
const BANNER_GREEN = ['OLDU!', 'NAKAVT!', 'BİNİN!', 'KAZANDIN!', 'YOLA!',
  'KALK!', 'PATLADI!', 'AÇILDI!', 'SOHBET!', 'UÇTUN!',
  'YAKALADIN!', 'TAKILDI!', 'İŞTE!', 'MUHTEŞEM!', 'TATLI!', 'AFERİN!'];
function bannerPill(text, parent, topY = stageSize().H * 0.42) {
  const bg = BANNER_GREEN.includes(text) ? 'rgb(38,166,77)'
    : text === 'SÜRE!' ? 'rgb(230,153,31)' : 'rgb(209,56,46)';
  const pill = el('div', {
    position: 'absolute', left: `${W / 2}px`, top: `${topY}px`,
    transform: 'translate(-50%,-50%) scale(0.5)', opacity: '0',
    padding: '14px 42px', borderRadius: '999px', background: bg,
    color: '#fff', fontSize: '46px', fontWeight: '900', whiteSpace: 'nowrap',
    boxShadow: '0 8px 12px rgba(0,0,0,0.3)',
    transition: 'transform 0.3s cubic-bezier(0.34,1.56,0.64,1), opacity 0.25s',
    pointerEvents: 'none', zIndex: 45,
  }, parent);
  pill.textContent = text;
  // single line, shrink to fit — minimumScaleFactor(0.55)
  const maxW = W - 24;
  if (pill.offsetWidth > maxW) {
    pill.style.fontSize = `${Math.max(46 * 0.55,
      46 * (maxW - 84) / (pill.offsetWidth - 84))}px`;
  }
  requestAnimationFrame(() => {
    pill.style.transform = 'translate(-50%,-50%) scale(1)';
    pill.style.opacity = '1';
  });
  return pill;
}

// deterministic per-slot pseudo-random in 0..<1 (SceneryLayer.hash01)
function hash01(k, salt) {
  let x = (Math.imul(k, 2654435761) + salt * 40503) >>> 0;
  x ^= x >>> 16; x = Math.imul(x, 0x45d9f3b) >>> 0; x ^= x >>> 16;
  return (x % 10000) / 10000;
}

const easeOutCubic = p => 1 - Math.pow(1 - p, 3);
const easeInOutCubic = p => p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;

// ---- exports -------------------------------------------------------------

export function train(engine) { return playTrain(engine, SKINS.rail, false); }
export function roadTrain(engine) { return playTrain(engine, SKINS.road, true); }

// ---- the scene -----------------------------------------------------------

function playTrain(engine, skin, isRoad) {
  const { H } = stageSize();
  const horizonY = H * 0.505;
  const trackY = H * 0.715;               // rail top: wheels sit here
  const chipY = H * 0.835;

  // difficulty wiring, decided at game start (GameEngine.configureDifficulty)
  const table = pickTrainTable(engine);
  // the rail train recites the front of the table, sliding deeper as the
  // meter climbs; the road train always hauls the heavy back half:
  // T×1 / T×4 / T×7
  const startN = isRoad ? 7 : engine.skill >= 0.5 ? 4 : 1;
  // only at a FULL meter do the trains drop the multiple choice — keypad only
  const keypadMode = engine.skill >= 1.0;
  // from 90% skill the trains are unforgiving: one wrong answer and the
  // flatbed rolls on EMPTY, no retry
  const oneChance = engine.skill >= 0.90;
  const limit = Math.max(5.4, 13.8 - 1.2 * engine.round);
  const NQ = engine.targetCorrect;          // 5 carriages: T×startN … T×(startN+4)
  const lastN = startN + NQ - 1;

  const wheelR = wheelD / 2;
  const bedH = flatbedW * skin.bedAspect;
  const fullH = flatbedW * skin.chassisAspect;
  // the bed rail must ALWAYS ride above the wheel tops (plus bob room)
  const bedTop = Math.min(-wheelR * 1.45 - bedH, -wheelD - W * 0.012);
  const engineH = engineW * skin.engineAspect;

  // ---- state
  let gt = 0;                  // game-time clock — frozen while paused
  let focusN = -0.6;           // camera hold: 0 = engine, n = flatbed n
  let panAnim = null;
  let panning = true;
  let revealToken = 0;
  let question = null;         // { n, options, correctIndex }
  let removed = new Set();     // puffed-away chip indices
  let locked = false;
  let timerArmed = false;
  let timeRemaining = limit;
  let armedAt = 0;             // reaction time measured from when answers show
  let codeEntry = '';
  const landed = new Set();    // n values with cargo aboard
  const missed = new Set();    // n values that rolled on empty
  const tasks = [];            // game-time scheduler — pause freezes everything

  const schedule = (delay, fn) => tasks.push({ at: gt + delay, fn });

  // ================= DOM =================

  const root = el('div', { position: 'absolute', inset: '0', overflow: 'hidden' });
  // no cover photo — the page bleed continues this sky, hill strip and grass
  root.dataset.bleed = 'paint';
  root.dataset.sky = skin.skyColors.join('|');
  root.dataset.ground = skin.groundColors.join('|');
  root.dataset.hills = `assets/img/${skin.hillsImage}.png`;
  root.dataset.horizon = String(horizonY);
  root.dataset.hillTop = String(horizonY + 2 - W * 0.57);
  root.dataset.hillH = String(W * 0.57);

  // sky + sun (SkyAndSun)
  el('div', {
    position: 'absolute', inset: '0',
    background: `linear-gradient(${skin.skyColors[0]} 0%, ${skin.skyColors[1]} 55%, ${skin.skyColors[2]} 100%)`,
  }, root);
  el('div', {
    position: 'absolute', left: `${W * 0.87 - W * 0.15}px`, top: `${H * 0.185 - W * 0.15}px`,
    width: `${W * 0.30}px`, height: `${W * 0.30}px`, borderRadius: '50%',
    background: 'rgba(255,235,153,0.45)', filter: 'blur(16px)',
  }, root);
  el('div', {
    position: 'absolute', left: `${W * 0.87 - W * 0.085}px`, top: `${H * 0.185 - W * 0.085}px`,
    width: `${W * 0.17}px`, height: `${W * 0.17}px`, borderRadius: '50%',
    background: '#ffed9e',
  }, root);

  // clouds
  const cloudEls = [0, 1, 2].map(i => img('ParallaxCloud', {
    position: 'absolute', left: '0', top: '0',
    width: `${W * [0.32, 0.22, 0.27][i]}px`, opacity: '0.92',
  }, root));

  // hills strip (factor 0.22)
  const hills = tilingStrip(root, skin.hillsImage, W * 0.57, horizonY + 2);

  // mid-scene dressing, procedurally placed (SceneryLayer)
  const sceneryC = el('div', { position: 'absolute', inset: '0' }, root);
  const sceneryPool = new Map();   // slot k -> element

  // ground band
  el('div', {
    position: 'absolute', left: '0', right: '0',
    top: `${horizonY}px`, height: `${H - horizonY}px`,
    background: `linear-gradient(${skin.groundColors[0]}, ${skin.groundColors[1]})`,
  }, root);

  // track strip (factor 1.0)
  const track = tilingStrip(root, skin.trackImage, W * 0.16, trackY + W * 0.058);

  // ---- the train (TrainAssembly): anchored at (offset, trackY)
  const trainC = el('div', { position: 'absolute', left: '0', top: '0' }, root);

  // coupling links: dark bars joining every car, riding the bob
  const couplings = [];
  for (let n = 0; n < NQ; n++) {
    const x = n === 0
      ? -(engineW / 2 + W * 0.01)
      : flatbedX(n) - spacing / 2;
    const bar = el('div', {
      position: 'absolute', left: `${x - W * 0.06}px`, top: `${-W * 0.009}px`,
      width: `${W * 0.12}px`, height: `${W * 0.018}px`, borderRadius: '999px',
      background: '#3d332b',
    }, trainC);
    couplings.push(bar);
  }

  // engine + wheels + smokestack (EngineSprite)
  const engAsm = el('div', { position: 'absolute', left: '0', top: '0' }, trainC);
  const smokeEls = [0, 1, 2].map(() => img('FxPuff', {
    position: 'absolute', left: '0', top: '0', opacity: '0',
  }, engAsm));
  const makeWheel = (parent, cx) => img(skin.wheelImage, {
    position: 'absolute', left: `${cx - wheelR}px`, top: `${-wheelD}px`,
    width: `${wheelD}px`, height: `${wheelD}px`,
  }, parent);
  const engWheels = [];
  if (!skin.engineWheelsInFront) {
    skin.engineWheelXs.forEach(f => engWheels.push(makeWheel(engAsm, engineW * f)));
  }
  const engBody = img(skin.engineImage, {
    position: 'absolute', left: `${-engineW / 2}px`,
    top: `${-wheelR * 0.55 - engineH}px`,
    width: `${engineW}px`, height: `${engineH}px`,
  }, engAsm);
  if (skin.engineWheelsInFront) {
    skin.engineWheelXs.forEach(f => engWheels.push(makeWheel(engAsm, engineW * f)));
  }

  // flatbeds 1…NQ (FlatbedSprite): wheels stay planted, the body bobs
  const beds = [];
  for (let slot = 1; slot <= NQ; slot++) {
    const asm = el('div', { position: 'absolute', left: '0', top: '0' }, trainC);
    asm.style.transform = `translateX(${flatbedX(slot)}px)`;
    const wL = makeWheel(asm, -flatbedW * 0.28);
    const wR = makeWheel(asm, flatbedW * 0.28);
    const body = el('div', { position: 'absolute', left: '0', top: '0' }, asm);
    // anchored by the bed rail's TOP: the undercarriage hangs down toward
    // the wheels without moving where cargo lands
    img(skin.chassisImage, {
      position: 'absolute', left: `${-flatbedW / 2}px`, top: `${bedTop}px`,
      width: `${flatbedW}px`, height: `${fullH}px`,
    }, body);
    const cargoHolder = el('div', { position: 'absolute', left: '0', top: '0' }, body);

    // the tethered question/answer plate (TetherCard)
    const card = el('div', {
      position: 'absolute', left: `${-CARD_W / 2}px`,
      top: `${bedTop - W * 0.17 - CARD_H / 2}px`,
      width: `${CARD_W}px`, height: `${CARD_H}px`,
      borderRadius: `${CARD_R}px`, background: '#faf5e6',
      border: '2px solid rgba(115,89,64,0.35)', boxSizing: 'border-box',
      boxShadow: '0 5px 6px rgba(0,0,0,0.3)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: '26px', fontWeight: '900', color: '#33291f',
      fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap',
    }, body);
    const label = el('span', {}, card);
    // the countdown depletes around the live question's card
    const ring = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    Object.assign(ring.style, {
      position: 'absolute', left: '-4px', top: '-4px',
      width: `${CARD_W + 8}px`, height: `${CARD_H + 8}px`,
      overflow: 'visible', display: 'none', pointerEvents: 'none',
    });
    ring.setAttribute('viewBox', `0 0 ${CARD_W + 8} ${CARD_H + 8}`);
    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    rect.setAttribute('x', '2'); rect.setAttribute('y', '2');
    rect.setAttribute('width', String(CARD_W + 4)); rect.setAttribute('height', String(CARD_H + 4));
    rect.setAttribute('rx', String(CARD_R)); rect.setAttribute('fill', 'none');
    rect.setAttribute('stroke-width', '5'); rect.setAttribute('stroke-linecap', 'round');
    rect.setAttribute('pathLength', '100');
    ring.appendChild(rect); card.appendChild(ring);

    beds.push({ asm, wheels: [wL, wR], body, cargoHolder, card, label, ring, rect });
  }

  // absolute foreground: sweeps past BETWEEN player and train
  const fgProp = img(skin.fgImage, {
    position: 'absolute', left: '0', top: '0', height: `${H * 0.46}px`,
    filter: 'blur(1.2px)', pointerEvents: 'none',
  }, root);

  // lighting grade: golden wash + vignette (SunlightGrade)
  el('div', {
    position: 'absolute', inset: '0', pointerEvents: 'none',
    background: `radial-gradient(circle ${W * 0.95}px at ${W * 0.87}px ${H * 0.16}px, rgba(255,217,115,0.20), transparent 70%)`,
  }, root);
  el('div', {
    position: 'absolute', inset: '0', pointerEvents: 'none',
    background: `radial-gradient(circle ${W * 1.05}px at 50% 52%, transparent 62%, rgba(0,0,0,0.16) 100%)`,
  }, root);

  // ---- interactive layers
  const chipsLayer = el('div', { position: 'absolute', inset: '0', zIndex: '20', pointerEvents: 'none' });
  const markLayer = el('div', { position: 'absolute', inset: '0', zIndex: '30', pointerEvents: 'none' });
  let chipEls = [];

  // keypad-mode input: the compact cream pad sliding up once the train stops
  const keypad = keypadMode ? buildKeypad() : null;
  // physical keyboard mirrors the pad (messages.js pattern): digits echo,
  // Backspace deletes, Enter submits — submission is ALWAYS explicit
  const onKey = e => {
    if (e.key >= '0' && e.key <= '9') tapDigit(Number(e.key));
    else if (e.key === 'Backspace') tapBackspace();
    else if (e.key === 'Enter') codeSubmit();
  };
  if (keypadMode) window.addEventListener('keydown', onKey);

  // banner (BannerView) — the house pill rides engine.banner
  let bannerNode = null;

  let hearts = heartsRow(engine.lives, engine.startingLives);
  pauseButton();

  // pause overlay — freeze is handled by the game-time clock; this just
  // gives the pause button a way back
  const pauseLayer = el('div', {
    position: 'absolute', inset: '0', background: 'rgba(0,0,0,0.55)',
    display: 'none', zIndex: '60', flexDirection: 'column',
    alignItems: 'center', justifyContent: 'center', gap: '18px',
  });
  const pTitle = el('div', {
    fontSize: '40px', fontWeight: '900', color: '#fff',
    textShadow: '0 3px 6px rgba(0,0,0,0.5)', marginBottom: '10px',
  }, pauseLayer);
  pTitle.textContent = 'DURDU';
  const pauseBtn = (text, bg) => {
    const b = el('button', {
      width: '240px', padding: '15px 0', borderRadius: '999px', border: 'none',
      background: bg, color: '#fff', fontSize: '22px', fontWeight: '900',
      fontFamily: 'inherit', cursor: 'pointer', boxShadow: '0 5px 8px rgba(0,0,0,0.3)',
    }, pauseLayer);
    b.textContent = text;
    return b;
  };
  pauseBtn('DEVAM ▶', '#d94d26').onclick = () => { Sound.play('tap'); engine.setPaused(false); };
  pauseBtn('BAŞTAN', 'rgba(255,255,255,0.22)').onclick = () => { engine.setPaused(false); engine.backToTitle(); };

  const unsub = engine.onChange(() => {
    // hearts track lives live; banner + pause overlay mirror engine state
    const fresh = heartsRow(engine.lives, engine.startingLives);
    hearts.replaceWith(fresh); hearts = fresh;
    if (engine.banner && !bannerNode) {
      bannerNode = bannerPill(engine.banner);
    } else if (!engine.banner && bannerNode) {
      bannerNode.remove();
      bannerNode = null;
    }
    pauseLayer.style.display = engine.paused ? 'flex' : 'none';
  });

  // ================= choreography =================

  // one view, two levels: the rig gets a diesel, the loco a whistle wound
  // right down
  Sound.play(skin.sfx, 0.22);

  spawnQuestion(startN, true);
  // rolling from the very first frame: easeOut so the motion is already at
  // speed, decelerating to the stop at the first empty flatbed
  pan(1, { delay: 0, dur: 1.9, easeOut: true });

  // ---- game logic -------------------------------------------------------

  function spawnQuestion(n, first = false) {
    if (engine.phase !== 'playing' && !first) return;
    removed = new Set();
    codeEntry = '';
    locked = false;
    timerArmed = false;
    timeRemaining = limit;
    armedAt = gt;   // baseline; re-stamped the moment the chips finish revealing
    engine.lastFact = { a: table, b: n };   // stats attribution for the next answer
    const correct = n * table;
    // distractors are the table's neighbours first (the classic mix-up when
    // reciting a sequence), then near-misses
    const pool = [(n + 1) * table, correct + 1, correct - 1, correct + 2, correct - 2];
    if (n > 1) pool.splice(1, 0, (n - 1) * table);
    const distractors = [];
    for (const c of pool) {
      if (c > 0 && c !== correct && !distractors.includes(c)) {
        distractors.push(c);
        if (distractors.length === 2) break;
      }
    }
    const options = shuffle([correct, ...distractors]);
    question = { n, options, correctIndex: options.indexOf(correct) };
    buildChips();
    updateCards();
    if (!first) {
      // the same slow ease carries the train to its flatbed; the question
      // is already riding there, tethered to the car
      const slot = n - startN + 1;
      if (slot !== focusN) pan(slot, { delay: 0.1 });
      else { panning = false; runReveal(); }
    }
  }

  // every train movement runs through here — questions and answer chips
  // hide the moment the train starts moving, and the reveal kicks off 0.8s
  // BEFORE the stop, so the question is popping in as the flatbed glides
  // into place
  function pan(to, { delay = 0.1, dur = 1.6, easeOut = false } = {}) {
    panning = true;
    revealToken += 1;   // cancels any reveal in flight — chips stay hidden
    schedule(delay, () => { panAnim = { from: focusN, to, start: gt, dur, easeOut }; });
    schedule(delay + Math.max(0, dur - 0.8), () => {
      panning = false;
      if (question) runReveal();
    });
  }

  // the reveal beat: chips pop in left to right, 0.18s apart; only once the
  // LAST chip is in does the countdown arm
  function runReveal() {
    const token = ++revealToken;
    if (keypadMode) {
      schedule(0.2, () => {
        if (revealToken !== token || !question) return;
        showKeypad(true);
        armTimer();
      });
      return;
    }
    for (let step = 1; step <= 3; step++) {
      schedule(0.18 * step, () => {
        if (revealToken !== token || !question) return;
        revealChip(step - 1);
        if (step === 3) armTimer();
      });
    }
  }

  function armTimer() {
    if (!question || timerArmed) return;
    timerArmed = true;
    armedAt = gt;   // reaction time measured from when answers show
  }

  function submitChip(i) {
    if (locked || engine.paused || panning || !question) return;
    const c = chipEls[i];
    if (!c || !c.revealed || removed.has(i)) return;
    Sound.play('tap');
    const rt = Math.max(0.05, gt - armedAt);
    if (i === question.correctIndex) {
      landCargo(question, rt, i);
    } else {
      // every wrong pick costs a heart — the retry is the mercy
      engine.answered(false, rt, { a: table, b: question.n });
      showMark(false, chipX(i));
      removed.add(i);
      puffChipAway(i);
      if (engine.lives <= 0 || engine.phase !== 'playing') return;
      // at full skill there's no second try — the carriage is lost and the
      // train rolls straight on
      if (oneChance) missCarriage(question);
    }
  }

  // the shared correct path: cargo lands, the train rolls on
  function landCargo(q, rt, tappedIndex) {
    locked = true;
    timerArmed = false;
    engine.answered(true, rt, { a: table, b: q.n });
    showMark(true, keypadMode ? chipX(1) : chipX(tappedIndex));
    landed.add(q.n);
    dropCargo(q.n - startN + 1);
    punchCard(q.n - startN + 1);
    question = null;
    hideAnswers();
    updateCards();
    if (q.n >= lastN) { schedule(1.2, finishSequence); return; }
    // punch + cargo drop get their beat, then straight on — flow beats
    // lingering on a solved carriage
    schedule(0.7, () => { if (engine.phase === 'playing' && !engine.banner) spawnQuestion(q.n + 1); });
  }

  // wrong at the one-chance bar, or the clock ran out: the flatbed rolls on
  // EMPTY, the tethered card quietly shows the right answer
  function missCarriage(q) {
    locked = true;
    timerArmed = false;
    missed.add(q.n);
    question = null;
    hideAnswers();
    updateCards();
    if (q.n >= lastN) { schedule(1.2, finishSequence); return; }
    schedule(1.2, () => { if (engine.phase === 'playing' && !engine.banner) spawnQuestion(q.n + 1); });
  }

  function onTimeout() {
    const q = question;
    if (!q || locked) return;
    locked = true;
    timerArmed = false;
    engine.answered(false, limit, { a: table, b: q.n });
    // the O lands on the correct chip
    showMark(false, keypadMode ? chipX(1) : chipX(q.correctIndex));
    if (engine.lives <= 0 || engine.phase !== 'playing') return;
    locked = false;             // missCarriage re-locks with the full path
    missCarriage(q);
  }

  // haul complete — the rig pulls away and drives clean off screen
  function finishSequence() {
    if (engine.phase !== 'playing') return;
    pan(NQ + 1.7, { delay: 0.1 });
    engine.finishGame({ won: true, bannerText: 'OLDU!' });
  }

  function pickTrainTable(engine) {
    const cap = engine.tableCap;
    if (cap <= 3 || Math.random() < 0.4) return cap;
    return 3 + Math.floor(Math.random() * (cap - 3));
  }

  // ---- keypad (skill >= 1.0): the product gets TYPED ---------------------

  function buildKeypad() {
    const panel = el('div', {
      position: 'absolute', left: '50%', top: `${H * 0.615}px`,
      transform: 'translate(-50%, 60px)', opacity: '0',
      display: 'grid', gridTemplateColumns: 'repeat(3, 92px)', gap: '10px',
      zIndex: '20', transition: 'transform 0.35s cubic-bezier(0.3,1.3,0.5,1), opacity 0.25s',
      pointerEvents: 'none',
    });
    // CodeKeypad rows: 1 2 3 / 4 5 6 / 7 8 9 / ⌫ 0 ↵ — the green ENTER key
    // is the ONLY submit path (iOS never auto-submits on digit count)
    const keys = [1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0, '↵'];
    for (const k of keys) {
      const enter = k === '↵';
      const b = el('button', {
        height: '52px', borderRadius: '14px',
        border: '3px solid #d9b359',
        background: enter ? 'rgb(38,158,77)' : '#fcf2db',
        fontSize: '24px', fontWeight: '900',
        color: enter ? '#fff' : '#4d2914',
        fontFamily: 'inherit', cursor: 'pointer',
        boxShadow: '0 3px 5px rgba(0,0,0,0.25)',
      }, panel);
      b.textContent = String(k);
      b.onclick = () => {
        if (k === '⌫') tapBackspace();
        else if (k === '↵') codeSubmit();
        else tapDigit(k);
      };
    }
    return panel;
  }

  // engine.codeTapDigit: the key click plays even when the entry is full;
  // only an accepted digit haptics + echoes on the tethered card
  function tapDigit(d) {
    if (locked || engine.paused || panning || !question) return;
    Sound.play('key');
    if (codeEntry.length >= 3) return;
    codeEntry += String(d);
    Haptics.light();
    updateCards();
  }

  // engine.codeBackspace: the click plays even on an empty entry
  function tapBackspace() {
    if (locked || engine.paused || panning || !question) return;
    Sound.play('key');
    if (codeEntry === '') return;
    codeEntry = codeEntry.slice(0, -1);
    Haptics.light();
    updateCards();
  }

  // engine.codeSubmit: empty entry = silent no-op; anything typed submits
  // and is judged as-is (there is no length gate on iOS)
  function codeSubmit() {
    if (locked || engine.paused || panning || !question || codeEntry === '') return;
    Sound.play('tap');
    const q = question;
    const rt = Math.max(0.05, gt - armedAt);
    if (parseInt(codeEntry, 10) === q.n * table) {
      codeEntry = '';
      landCargo(q, rt, 1);
    } else {
      codeEntry = '';
      updateCards();
      engine.answered(false, rt, { a: table, b: q.n });
      showMark(false, chipX(1));
      if (engine.lives <= 0 || engine.phase !== 'playing') return;
      // keypad trains are strictly one-chance: a wrong code loses the
      // carriage outright
      missCarriage(q);
    }
  }

  function showKeypad(on) {
    if (!keypad) return;
    keypad.style.pointerEvents = on ? 'auto' : 'none';
    keypad.style.transform = on ? 'translate(-50%, 0)' : 'translate(-50%, 60px)';
    keypad.style.opacity = on ? '1' : '0';
  }

  // ---- answer chips ------------------------------------------------------

  function buildChips() {
    if (keypadMode) return;
    chipsLayer.innerHTML = '';
    chipEls = question.options.map((value, i) => {
      const btn = el('button', {
        position: 'absolute',
        left: `${chipX(i) - W * 0.12}px`, top: `${chipY - H * 0.0375}px`,
        width: `${W * 0.24}px`, height: `${H * 0.075}px`, borderRadius: '18px',
        border: '4px solid #d9b359', background: '#fcf2db',
        fontSize: '30px', fontWeight: '900', color: '#4d2914',
        fontFamily: 'inherit', cursor: 'pointer', pointerEvents: 'none',
        boxShadow: '0 5px 8px rgba(0,0,0,0.3)',
        transform: 'scale(0.3)', opacity: '0',
        transition: 'transform 0.3s cubic-bezier(0.34,1.56,0.64,1), opacity 0.2s',
      }, chipsLayer);
      btn.textContent = String(value);
      btn.onclick = () => submitChip(i);
      return { btn, revealed: false };
    });
  }

  function revealChip(i) {
    const c = chipEls[i];
    if (!c) return;
    c.revealed = true;
    c.btn.style.pointerEvents = 'auto';
    c.btn.style.transform = 'scale(1)';
    c.btn.style.opacity = '1';
  }

  // a wrong pick puffs away, leaving the survivors
  function puffChipAway(i) {
    const c = chipEls[i];
    if (!c) return;
    c.btn.style.pointerEvents = 'none';
    c.btn.style.transform = 'scale(0.1)';
    c.btn.style.opacity = '0';
  }

  function hideAnswers() {
    chipEls.forEach((c, i) => { if (!removed.has(i)) puffChipAway(i); });
    chipEls = [];
    showKeypad(false);
  }

  // ---- verdicts ----------------------------------------------------------

  function showMark(right, x) {
    const mark = el('div', {
      position: 'absolute', left: `${x}px`, top: `${chipY - H * 0.065}px`,
      transform: 'translate(-50%,-50%) scale(0.3)',
      fontSize: '64px', fontWeight: '900', textAlign: 'center', lineHeight: '1',
      color: right ? '#2ca24c' : '#d9302c',
      textShadow: '0 3px 6px rgba(0,0,0,0.4)',
      transition: 'transform 0.25s cubic-bezier(0.34,1.56,0.64,1), opacity 0.3s',
    }, markLayer);
    mark.textContent = right ? '✓' : 'O';
    requestAnimationFrame(() => { mark.style.transform = 'translate(-50%,-50%) scale(1)'; });
    schedule(0.9, () => { mark.style.opacity = '0'; });
    schedule(1.3, () => mark.remove());
  }

  // ---- cards + cargo -----------------------------------------------------

  // what the tethered card reads: solved facts in full, the live question
  // echoing the typed digits in keypad mode, "?" otherwise
  function updateCards() {
    for (let slot = 1; slot <= NQ; slot++) {
      const m = startN + slot - 1;
      let text;
      if (landed.has(m) || missed.has(m)) text = `${table}×${m} = ${table * m}`;
      else if (keypadMode && question?.n === m && codeEntry !== '') text = `${table}×${m} = ${codeEntry}`;
      else text = `${table}×${m} = ?`;
      beds[slot - 1].label.textContent = text;
    }
  }

  // anime landing, same recipe as the parcel drop: the fall stops DEAD on
  // the flatbed, squashes on impact, springs back — dust at the contact point
  function dropCargo(slot) {
    const kind = CARGO_KINDS[Math.floor(Math.random() * CARGO_KINDS.length)];
    const { image, aspect } = skin.cargo[kind];
    const h = cargoW / aspect;
    const holder = el('div', {
      position: 'absolute', left: `${-cargoW / 2}px`, top: `${bedTop - h + 2}px`,
      width: `${cargoW}px`, height: `${h}px`,
      transformOrigin: 'center bottom',
    }, beds[slot - 1].cargoHolder);
    const sprite = img(image, {
      position: 'absolute', inset: '0', width: '100%', height: '100%',
      transform: `translateY(${-H * 0.6}px)`,
      transition: 'transform 0.3s ease-in',
    }, holder);
    // start the 0.30s easeIn fall THIS frame (forced reflow) — a rAF start
    // can slip a frame behind the game-time scheduler, and the squash then
    // fires while the sprite is still airborne: the snap/jitter
    void sprite.offsetWidth;
    sprite.style.transform = 'translateY(0)';
    schedule(0.3, () => {
      // the fall stops DEAD on the bed: dust + the 0.07s easeOut squash
      Haptics.light();
      burst(holder, h);
      holder.style.transition = 'transform 0.07s ease-out';
      holder.style.transform = 'scale(1.12, 0.78)';
    });
    schedule(0.38, () => {
      // spring(response: 0.22, dampingFraction: 0.42) — under-damped, TWO
      // visible bounces settling over ~0.45s; keyframed from the spring
      // solution (ωn≈28.6/s, ζ=0.42: overshoot ×1.051Y at 0.12s, dip
      // ×0.988Y at 0.24s). A single 0.25s overshoot bezier reads as a snap.
      holder.style.transition = 'none';
      holder.style.transform = 'scale(1, 1)';
      holder.animate([
        { transform: 'scale(1.12, 0.78)', easing: 'ease-in-out' },
        { transform: 'scale(0.972, 1.051)', easing: 'ease-in-out', offset: 0.27 },
        { transform: 'scale(1.007, 0.988)', easing: 'ease-in-out', offset: 0.54 },
        { transform: 'scale(0.998, 1.003)', easing: 'ease-in-out', offset: 0.80 },
        { transform: 'scale(1, 1)' },
      ], { duration: 450 });
    });
  }

  function burst(holder, h) {
    for (let i = 0; i < 4; i++) {
      const a = Math.PI * (0.15 + 0.7 * (i / 3));
      const p = img('FxPuff', {
        position: 'absolute', left: `${cargoW * 0.5 - 20}px`, top: `${h - 26}px`,
        width: '40px', opacity: '0.8',
        transition: 'transform 0.5s ease-out, opacity 0.5s ease-out',
      }, holder);
      requestAnimationFrame(() => {
        p.style.transform = `translate(${Math.cos(a) * 70 - 35}px, ${-Math.sin(a) * 46}px) scale(1.6)`;
        p.style.opacity = '0';
      });
      schedule(0.6, () => p.remove());
    }
  }

  // TetherCard punch: the pop to 1.32 is INSTANT (iOS sets punchScale with
  // no animation), then spring(response: 0.32, dampingFraction: 0.5) carries
  // it home. Forced reflow so the pop actually commits before the spring —
  // a rAF handoff can collapse both writes into one frame and the pop is
  // skipped entirely, which reads as a too-quick, janky punch.
  function punchCard(slot) {
    const card = beds[slot - 1].card;
    card.style.transition = 'none';
    card.style.transform = 'scale(1.32)';
    void card.offsetWidth;
    card.style.transition = 'transform 0.32s cubic-bezier(0.34,1.56,0.64,1)';
    card.style.transform = 'scale(1)';
  }

  // ================= per-frame =================

  let raf = 0;
  let last = performance.now();
  let torn = false;

  function frame(now) {
    if (torn) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!engine.paused) {
      gt += dt;
      // due tasks, in the order they come due
      if (tasks.length) {
        tasks.sort((a, b) => a.at - b.at);
        while (tasks.length && tasks[0].at <= gt) tasks.shift().fn();
      }
      // pan interpolation — the wheels see the train's actual travel
      if (panAnim) {
        const p = Math.min(1, Math.max(0, (gt - panAnim.start) / panAnim.dur));
        const e = panAnim.easeOut ? easeOutCubic(p) : easeInOutCubic(p);
        focusN = panAnim.from + (panAnim.to - panAnim.from) * e;
        if (p >= 1) panAnim = null;
      }
      // the clock is loaded but NOT running until the chips reveal
      if (question && timerArmed && !locked) {
        timeRemaining -= dt;
        if (timeRemaining <= 0) { timeRemaining = 0; onTimeout(); }
      }
      render();
    }
    raf = requestAnimationFrame(frame);
  }

  function render() {
    const distance = gt * 48;   // gentle rolling pace, pt/s
    const bob = Math.sin(gt * 2.6) * 2.2;
    const wheelDistance = distance + focusN * spacing;
    const wheelAngle = (wheelDistance / wheelR) * 180 / Math.PI;

    // camera: keep the focused element at screen centre
    const focusLocalX = flatbedX(1) - (focusN - 1) * spacing;
    const offset = W / 2 - focusLocalX;
    trainC.style.transform = `translate(${offset}px, ${trackY}px)`;

    // parallax
    const cycle2 = W * 2;
    hills.style.transform = `translateX(${-((distance * 0.22) % cycle2)}px)`;
    track.style.transform = `translateX(${-((distance * 1.0) % cycle2)}px)`;
    const cloudCycle = W * 1.9;
    cloudEls.forEach((c, i) => {
      const w = W * [0.32, 0.22, 0.27][i];
      const x = cloudCycle - ((distance * 0.10 + i * cloudCycle / 3) % cloudCycle) - w * 0.5;
      c.style.transform = `translate(${x - w / 2}px, ${H * [0.09, 0.17, 0.13][i]}px) translateY(-50%)`;
    });
    renderScenery(distance);
    const fgCycle = W * 3.4;
    const fx = fgCycle - ((distance * 1.7) % fgCycle) - W * 0.4;
    fgProp.style.transform = `translate(${fx}px, ${H * 0.60}px) translate(-50%,-50%)`;

    // wheels roll with ground drift PLUS the train's own forward travel
    engWheels.forEach(w => { w.style.transform = `rotate(${wheelAngle}deg)`; });
    engBody.style.transform =
      `translateY(${bob}px)${skin.engineFacesLeft ? ' scaleX(-1)' : ''}`;
    couplings.forEach(bar => {
      bar.style.transform = `translateY(${-wheelD * skin.couplingYFactor + bob}px)`;
    });
    beds.forEach(b => {
      b.wheels.forEach(w => { w.style.transform = `rotate(${wheelAngle}deg)`; });
      b.body.style.transform = `translateY(${bob}px)`;
    });

    // smoke puffs rising from the stack, drifting backward
    smokeEls.forEach((s, i) => {
      const p = ((gt + i * 0.57) % 1.7) / 1.7;
      const w = engineW * (0.16 + 0.22 * p);
      s.style.width = `${w}px`;
      s.style.opacity = String((1 - p) * 0.55);
      s.style.transform =
        `translate(${engineW * skin.smokeXFactor - p * engineW * 0.16 - w / 2}px,` +
        ` ${-engineH - wheelR - p * H * 0.05 + bob - w / 2}px)`;
    });

    // countdown ring on the live question's card only
    for (let slot = 1; slot <= NQ; slot++) {
      const m = startN + slot - 1;
      const b = beds[slot - 1];
      if (question?.n === m) {
        const frac = Math.max(0.001, Math.min(1, timeRemaining / limit));
        // yellow at full time → red as it runs out
        const t = 1 - frac;
        b.rect.setAttribute('stroke', `rgb(${250 - 26 * t | 0}, ${184 - 133 * t | 0}, 38)`);
        b.rect.setAttribute('stroke-dasharray', `${frac * 100} 100`);
        b.ring.style.display = 'block';
      } else {
        b.ring.style.display = 'none';
      }
    }
  }

  function renderScenery(distance) {
    const scroll = distance * 0.45;
    const gap = W * 0.42;
    const groundY = horizonY + H * 0.012;
    const margin = W * 0.35;
    const first = Math.floor((scroll - margin) / gap);
    const count = Math.ceil((W + 2 * margin) / gap);
    const live = new Set();
    for (let k = first; k <= first + count; k++) {
      live.add(k);
      let node = sceneryPool.get(k);
      if (!node) {
        const sprites = skin.scenerySprites;
        const idx = ((k % sprites.length) + sprites.length) % sprites.length;
        const name = sprites[idx];
        const h = H * (isTree(name) ? 0.128 : 0.158) * (0.85 + 0.35 * hash01(k, 1));
        node = img(name, { position: 'absolute', left: '0', top: `${groundY - h}px`, height: `${h}px` }, sceneryC);
        node.dataset.jitter = String((hash01(k, 2) - 0.5) * gap * 0.5);
        sceneryPool.set(k, node);
      }
      const x = k * gap + Number(node.dataset.jitter) - scroll;
      node.style.transform = `translateX(${x}px) translateX(-50%)`;
    }
    for (const [k, node] of sceneryPool) {
      if (!live.has(k)) { node.remove(); sceneryPool.delete(k); }
    }
  }

  render();
  raf = requestAnimationFrame(frame);

  // scene teardown: cancel the loop, drain the scheduler, unhook the engine
  return () => {
    torn = true;
    cancelAnimationFrame(raf);
    tasks.length = 0;
    if (keypadMode) window.removeEventListener('keydown', onKey);
    unsub();
  };
}

// a strip image tiled horizontally (original + mirrored so seams line up),
// drifting leftward at its parallax factor — TilingStrip
function tilingStrip(parent, image, height, bottomY) {
  const c = el('div', { position: 'absolute', left: '0', top: '0' }, parent);
  const cycle = W * 2;
  for (let k = 0; k <= 2; k++) {
    img(image, {
      position: 'absolute', left: `${k * cycle - W}px`, top: `${bottomY - height}px`,
      width: `${W}px`, height: `${height}px`,
    }, c);
    img(image, {
      position: 'absolute', left: `${k * cycle}px`, top: `${bottomY - height}px`,
      width: `${W}px`, height: `${height}px`, transform: 'scaleX(-1)',
    }, c);
  }
  return c;
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
