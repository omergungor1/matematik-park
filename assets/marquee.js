//
// marquee.js — the onboarding mini-game marquee, on the website.
//
// Two rows of LIVE mini-game preview scenes drifting past each other (top
// row rightward, bottom row leftward), exactly like the app's paywall
// marquee (MiniGameMarquee in ClawDemoView.swift). The scene builders are
// extracted verbatim from the web game's onboarding port
// (webgame/src/scenes/onboarding.js) — same beats, same layout fractions —
// so any change to the game's scenes should be mirrored here.
//
// Self-contained: mounts into #game-marquee if present, serves the game's
// 400px thumbnails, animates only while on screen, and honours
// prefers-reduced-motion with a frozen mid-scene snapshot.
//

const ASSET_BASE = '/play/game/assets';

function el(tag, style = {}, parent) {
  const node = document.createElement(tag);
  Object.assign(node.style, style);
  parent.appendChild(node);
  return node;
}

// thumbnails first (tiles are small), full sprite as the fallback
function img(name, style = {}, parent) {
  const node = el('img', style, parent);
  node.draggable = false;
  node.alt = '';
  // the site stylesheet's global `img { max-width: 100% }` collapses sprites
  // that live inside the scenes' 0×0 anchor wrappers — opt these out
  node.style.maxWidth = 'none';
  node.style.maxHeight = 'none';
  node.src = `${ASSET_BASE}/thumb/${name}.png`;
  node.onerror = () => { node.onerror = null; node.src = `${ASSET_BASE}/img/${name}.png`; };
  return node;
}

// ---- everything below down to buildScene() is VERBATIM from the game's
// onboarding.js (helpers, loop maths, the seven preview scenes) -----------

const W = 390;

// the house faces (OnboardingView / OnboardingScenes colors)
const INK = '#4d2914';          // (0.30, 0.16, 0.08)
const INK_SOFT = '#734720';     // (0.45, 0.28, 0.12)
const HOT = '#d94d26';          // (0.85, 0.30, 0.15)
const GOLD = '#ffc733';         // (1.0, 0.78, 0.20)
const CARD_CREAM = '#faf5e6';   // cardCream
const CHIP_CREAM = '#fcf2db';   // chipCream
const CHIP_GOLD = '#d9b359';    // chipGold
const CARD_INK = '#33291f';     // cardInk
const VERDICT_GREEN = '#26b84d';

// ---- loop maths (OnboardingScenes.swift, verbatim) -----------------------

const clamp = (v, lo = 0, hi = 1) => Math.min(Math.max(v, lo), hi);
const ramp = (p, from, to) =>
  to > from ? clamp((p - from) / (to - from)) : (p >= to ? 1 : 0);
const easeOut = x => 1 - Math.pow(1 - x, 3);
const easeIn = x => x * x * x;
const easeInOut = x =>
  x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const swell = (p, from, to) => Math.sin(ramp(p, from, to) * Math.PI);
function popIn(x) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  return 1 + 0.3 * Math.pow(2, -8 * x)
    * Math.sin((x * 8 - 0.75) * (2 * Math.PI) / 3);
}

// ---- shared miniature widgets --------------------------------------------

// the canonical cream question card (EquationChip), scaled
function chipEl(text, scale, parent) {
  const c = el('div', {
    position: 'absolute', transform: 'translate(-50%,-50%)',
    padding: `${6.5 * scale}px ${13 * scale}px`,
    borderRadius: `${9 * scale}px`, background: CARD_CREAM,
    border: `${1.6 * scale}px solid rgba(115,89,64,0.35)`,
    boxShadow: `0 3px 4px rgba(0,0,0,0.3)`,
    fontSize: `${24 * scale}px`, fontWeight: '900', color: CARD_INK,
    fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap',
    lineHeight: '1.15',
  }, parent);
  c.textContent = text;
  return c;
}

// the canonical train answer chip (MiniAnswerChip), sized off the frame
function answerChipEl(text, sw, parent) {
  const g = sw / 393;
  const c = el('div', {
    position: 'absolute', transform: 'translate(-50%,-50%)',
    width: `${sw * 0.24}px`, height: `${sw * 0.163}px`,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    borderRadius: `${18 * g}px`, background: CHIP_CREAM,
    border: `${4 * g}px solid ${CHIP_GOLD}`,
    boxShadow: `0 ${5 * g}px ${8 * g}px rgba(0,0,0,0.3)`,
    fontSize: `${30 * g}px`, fontWeight: '900', color: INK,
    fontVariantNumeric: 'tabular-nums',
  }, parent);
  c.textContent = text;
  return c;
}

// the house verdict: a bare green tick with the white glow, never a badge
function tickEl(s, parent) {
  const t = el('div', {
    position: 'absolute', transform: 'translate(-50%,-50%)',
    fontSize: `${58 * s}px`, fontWeight: '900', color: VERDICT_GREEN,
    textShadow: '0 0 6px rgba(255,255,255,0.85)', opacity: '0',
    pointerEvents: 'none',
  }, parent);
  t.textContent = '✓';
  return t;
}
function setTick(t, amount) {
  t.style.opacity = String(clamp(amount * 2.5));
  t.style.transform =
    `translate(-50%,-50%) scale(${0.3 + 0.8 * clamp(amount * 1.4)})`;
}

// the game's DuckTag / MiniAnswerTag, width-scaled
function tagEl(text, s, parent) {
  const t = el('div', {
    position: 'absolute', transform: 'translate(-50%,-50%)',
    padding: `${5 * s}px ${14 * s}px`, borderRadius: `${10 * s}px`,
    background: CARD_CREAM, border: `${2.5 * s}px solid ${CHIP_GOLD}`,
    boxShadow: `0 3px 4px rgba(0,0,0,0.25)`,
    fontSize: `${26 * s}px`, fontWeight: '900', color: CARD_INK,
    fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap',
  }, parent);
  t.textContent = text;
  return t;
}

function sceneBg(name, parent) {
  return img(name, {
    position: 'absolute', inset: '0', width: '100%', height: '100%',
    objectFit: 'cover',
  }, parent);
}

// MiniPrizePop: warm field + glow + rotating ray burst + the prize popping
function prizePopEl(imageName, sw, parent) {
  const root = el('div', {
    position: 'absolute', inset: '0', opacity: '0', pointerEvents: 'none',
  }, parent);
  const field = el('div', {
    position: 'absolute', inset: '0', background: 'rgb(255,219,140)',
  }, root);
  const glow = el('div', {
    position: 'absolute', left: '50%', top: '50%', width: `${sw * 1.9}px`,
    height: `${sw * 1.9}px`, transform: 'translate(-50%,-50%)',
    borderRadius: '50%',
    background: 'radial-gradient(circle, rgba(255,240,179,0.95) 0%,' +
      ' rgba(255,224,140,0.6) 50%, transparent 100%)',
  }, root);
  const rays = el('div', {
    position: 'absolute', left: '50%', top: '50%', width: `${sw * 1.9}px`,
    height: `${sw * 1.9}px`, borderRadius: '50%',
    background: 'repeating-conic-gradient(rgba(255,212,77,0.38) 0deg 15deg,' +
      ' rgba(255,212,77,0.14) 15deg 30deg)',
    WebkitMaskImage: 'radial-gradient(circle, #000 0%, transparent 70%)',
    maskImage: 'radial-gradient(circle, #000 0%, transparent 70%)',
  }, root);
  const im = img(imageName, {
    position: 'absolute', left: '50%', top: '50%', width: `${sw * 0.54}px`,
    transform: 'translate(-50%,-50%) scale(0)',
    filter: 'drop-shadow(0 0 14px rgba(255,199,51,0.8))',
  }, root);
  return (amount, spin) => {
    const a = clamp(amount);
    root.style.opacity = amount > 0 ? '1' : '0';
    field.style.opacity = String(0.78 * a);
    glow.style.opacity = String(a);
    rays.style.opacity = String(a);
    rays.style.transform = `translate(-50%,-50%) rotate(${spin}deg)`;
    im.style.transform = `translate(-50%,-50%) scale(${popIn(amount)})`;
  };
}

// ---- the scene catalogue (GameplayScene approximations) ------------------
// each builder: (root, sw, sh, s) -> update(p). Same beats as the Swift.

// Stamp Rush — parcel rests on the bench, guides pulse, swiped RIGHT
function stampScene(root, sw, sh, s) {
  sceneBg('RoomBackground', root);
  el('div', {
    position: 'absolute', inset: '0',
    background: 'radial-gradient(circle at 50% 60%, transparent 45%,' +
      ' rgba(0,0,0,0.30) 100%)',
  }, root);
  img('PropBench', {
    position: 'absolute', left: `${sw * 0.5}px`, top: `${sh * 0.705}px`,
    width: `${sw * 0.74}px`, transform: 'translate(-50%,-50%)',
    filter: 'drop-shadow(0 9px 12px rgba(0,0,0,0.35))',
  }, root);
  img('PropConveyor', {
    position: 'absolute', left: `${sw * 1.04}px`, top: `${sh * 0.668}px`,
    width: `${sw * 0.56}px`, transform: 'translate(-50%,-50%)',
  }, root);
  const restY = sh * 0.50;
  const guideL = img('GuideDiscard', {
    position: 'absolute', left: `${sw * 0.115}px`, top: `${restY}px`,
    width: `${sw * 0.19}px`, transform: 'translate(-50%,-50%)',
  }, root);
  const guideR = img('GuideSend', {
    position: 'absolute', left: `${sw * 0.885}px`, top: `${restY}px`,
    width: `${sw * 0.19}px`, transform: 'translate(-50%,-50%)',
  }, root);
  const itemW = sw * 0.40;
  const parcel = el('div', {
    position: 'absolute', width: '0', height: '0',
  }, root);
  img('ItemParcel', {
    position: 'absolute', left: '0', top: '0', width: `${itemW}px`,
    transform: 'translate(-50%,-50%)',
    filter: 'drop-shadow(0 7px 8px rgba(0,0,0,0.3))',
  }, parcel);
  const eq = chipEl('6 × 7 = 42', s * 0.78, parcel);
  eq.style.left = '0';
  eq.style.top = `${itemW * 0.115}px`;
  eq.style.transform = 'translate(-50%,-50%) rotate(-1.5deg)';
  const caption = chipEl('KAYDIR, AYIR', s * 0.72, root);
  caption.style.left = `${sw * 0.5}px`;
  caption.style.top = `${sh * 0.10}px`;
  const tick = tickEl(s, root);
  tick.style.left = `${sw * 0.68}px`;
  tick.style.top = `${sh * 0.42}px`;
  img('PropBoxes', {
    position: 'absolute', left: `${sw * 0.165}px`, top: `${sh * 0.885}px`,
    width: `${sw * 0.66}px`, transform: 'translate(-50%,-50%)',
  }, root);
  img('PropBoxes', {
    position: 'absolute', left: `${sw * 0.85}px`, top: `${sh * 0.90}px`,
    width: `${sw * 0.60}px`, transform: 'translate(-50%,-50%) scaleX(-1)',
  }, root);

  return p => {
    const send = easeIn(ramp(p, 0.60, 0.82));
    const itemY = restY + (sh * 0.594 - restY) * send;
    const itemX = sw * (0.5 + 0.95 * send);
    const guidesAlive = 1 - ramp(p, 0.56, 0.64);
    const pulse = Math.sin(p * Math.PI * 8);
    guideL.style.opacity = String(guidesAlive);
    guideL.style.transform =
      `translate(calc(-50% + ${-5 * s * pulse}px), -50%)`;
    guideR.style.opacity = String(guidesAlive);
    guideR.style.transform =
      `translate(calc(-50% + ${5 * s * pulse}px), -50%)`;
    parcel.style.left = `${itemX}px`;
    parcel.style.top = `${itemY}px`;
    parcel.style.transform = `rotate(${9 * send}deg)`;
    caption.style.transform =
      `translate(-50%,-50%) rotate(-1.5deg) scale(${popIn(ramp(p, 0.02, 0.10))})`;
    setTick(tick, swell(p, 0.58, 0.76));
  };
}

// Factor Fishing — school swims in, cards pop, two fish picked, all scatter
function fishingScene(root, sw, sh, s) {
  const xs = [0.21, 0.53, 0.84];
  const ys = [0.57, 0.53, 0.58];
  const numbers = [5, 3, 7];
  sceneBg('FishingBackground', root);
  const fish = xs.map((x, i) => img('FishingFish', {
    position: 'absolute', left: `${sw * x}px`, top: `${sh * ys[i]}px`,
    width: `${sw * 0.24}px`,
  }, root));
  sceneBg('FishingReeds', root);   // reeds and lilies IN FRONT — pond depth
  const chips = xs.map((x, i) => {
    const c = answerChipEl(String(numbers[i]), sw, root);
    c.style.left = `${sw * x}px`;
    c.style.top = `${sh * (ys[i] + 0.085)}px`;
    return c;
  });
  const eq = chipEl('? × ? = 35', s, root);
  eq.style.left = `${sw * 0.5}px`;
  eq.style.top = `${sh * 0.165}px`;
  const tick = tickEl(s, root);
  tick.style.left = `${sw * xs[2]}px`;
  tick.style.top = `${sh * (ys[2] - 0.02)}px`;

  return p => {
    const scatterP = ramp(p, 0.78, 0.98);
    const solved = p > 0.62;
    for (let i = 0; i < 3; i++) {
      const facesLeft = i % 2 === 0;
      const dir = facesLeft ? 1 : -1;
      const swimIn = easeOut(ramp(p, 0.02 + i * 0.03, 0.26 + i * 0.03));
      const travel = dir * 1.25 * (1 - swimIn) - dir * 1.45 * easeIn(scatterP);
      const bob = Math.sin(p * Math.PI * 4 + i * 1.9) * 5;
      const picked = (i === 0 && p > 0.50 && p < 0.82)
        || (i === 2 && p > 0.58 && p < 0.82);
      const rot = picked ? -8 : Math.sin(p * Math.PI * 2 + i * 2.7) * 3;
      fish[i].style.transform =
        `translate(calc(-50% + ${sw * travel}px), calc(-50% + ${bob}px))` +
        ` scaleX(${facesLeft ? 1 : -1}) rotate(${rot}deg)` +
        ` scale(${picked ? 1.28 : 1})`;
    }
    for (let i = 0; i < 3; i++) {
      const shown = ramp(p, 0.32 + i * 0.045, 0.40 + i * 0.045)
        * (1 - ramp(p, 0.78, 0.84));
      const picked = (i === 0 && p > 0.50) || (i === 2 && p > 0.58);
      const hi = picked && p < 0.82;
      chips[i].style.opacity = shown > 0 ? '1' : '0';
      chips[i].style.transform =
        `translate(-50%,-50%) scale(${popIn(shown) * (hi ? 1.15 : 1)})`;
      chips[i].style.borderColor = hi ? GOLD : CHIP_GOLD;
    }
    eq.textContent = solved ? '5 × 7 = 35' : '? × ? = 35';
    eq.style.opacity =
      String(ramp(p, 0.26, 0.32) * (1 - ramp(p, 0.80, 0.86)));
    eq.style.transform =
      `translate(-50%,-50%) scale(${popIn(ramp(p, 0.26, 0.36))})`;
    setTick(tick, swell(p, 0.62, 0.78));
  };
}

// Gumball — machine judders, two capsules tumble out, WINNER bursts open
function gumballScene(root, sw, sh, s) {
  const mW = sw * 0.52;
  const machineY = sh * 0.44;
  const hole = { x: sw * 0.5 - 0.03 * mW, y: machineY + 0.636 * mW };
  sceneBg('GumballBackground', root);
  const machine = el('div', {
    position: 'absolute', left: `${sw * 0.5}px`, top: `${machineY}px`,
    width: '0', height: '0',
  }, root);
  img('GumballMachine', {
    position: 'absolute', left: '0', top: '0', width: `${mW}px`,
    transform: 'translate(-50%,-50%)',
  }, machine);
  // a handful of dome capsules riding the judder with the machine
  const domeBalls = [
    { x: -0.255, y: -0.075, k: 0.19, hue: 20 },
    { x: -0.130, y: -0.010, k: 0.225, hue: 205 },
    { x: 0.005, y: 0.008, k: 0.215, hue: 95 },
    { x: 0.140, y: -0.015, k: 0.205, hue: 275 },
    { x: -0.055, y: -0.120, k: 0.235, hue: 60 },
  ];
  domeBalls.forEach((b, i) => img('GumballCapsule', {
    position: 'absolute', left: `${b.x * mW}px`, top: `${b.y * mW}px`,
    width: `${mW * b.k}px`,
    transform: `translate(-50%,-50%) rotate(${i * 47}deg)`,
    filter: `hue-rotate(${b.hue}deg)`,
  }, machine));
  const caps = [0, 1].map(side => img('GumballCapsule', {
    position: 'absolute', width: `${sw * 0.24}px`, opacity: '0',
    filter: side === 0 ? 'none' : 'hue-rotate(155deg)',
  }, root));
  const eq = chipEl('6 × ? = 42', 1.42 * sw / 393, root);
  eq.style.left = `${sw * 0.5}px`;
  eq.style.top = `${sh * 0.185}px`;
  eq.style.zIndex = '10';
  const chips = [0, 1].map(side => {
    const c = answerChipEl(side === 0 ? '7' : '8', sw, root);
    c.style.left = `${sw * (side === 0 ? 0.26 : 0.74)}px`;
    c.style.top = `${sh * 0.878}px`;
    return c;
  });
  const pop = prizePopEl('GumballPrizeSquishy', sw, root);

  return p => {
    const shake = 0.8 * (1 - ramp(p, 0.10, 0.16));
    const judder = Math.sin(p * Math.PI * 46) * 5 * shake;
    const tilt = Math.sin(p * Math.PI * 38) * 1.6 * shake;
    machine.style.transform = `translateX(${judder}px) rotate(${tilt}deg)`;
    for (let side = 0; side < 2; side++) {
      const out = easeOut(ramp(p, 0.16 + side * 0.08, 0.32 + side * 0.08));
      const restX = sw * (side === 0 ? 0.26 : 0.74);
      const restY = sh * 0.79;
      const punch = side === 0 ? 1 + 0.5 * ramp(p, 0.33, 0.37) : 1;
      caps[side].style.opacity = out > 0.01 ? '1' : '0';
      caps[side].style.left = `${hole.x + (restX - hole.x) * out}px`;
      caps[side].style.top = `${hole.y + (restY - hole.y) * out}px`;
      caps[side].style.transform =
        `translate(-50%,-50%) rotate(${(side === 0 ? -720 : 720) * (1 - out)}deg)` +
        ` scale(${punch})`;
    }
    eq.textContent = p > 0.40 ? '6 × 7 = 42' : '6 × ? = 42';
    for (let side = 0; side < 2; side++) {
      const shown = ramp(p, 0.18 + side * 0.06, 0.26 + side * 0.06);
      const hi = side === 0 && p > 0.33;
      chips[side].style.opacity = shown > 0 ? '1' : '0';
      chips[side].style.transform =
        `translate(-50%,-50%) scale(${popIn(shown)})`;
      chips[side].style.borderColor = hi ? GOLD : CHIP_GOLD;
    }
    pop(ramp(p, 0.35, 0.47), p * 220);
  };
}

// Crack the Safe — LED types 4-8, boom-boom-BOOM, door open on the loot
function safeScene(root, sw, sh, s) {
  sceneBg('VaultBackground', root);
  const safe = el('div', {
    position: 'absolute', left: `${sw * 0.5}px`, top: `${sh * 0.50}px`,
    width: '0', height: '0',
  }, root);
  const closed = img('SafeClosed', {
    position: 'absolute', left: '0', top: '0', width: `${sw * 0.76}px`,
    transform: 'translate(-50%,-50%)',
  }, safe);
  const open = img('SafeOpen', {
    position: 'absolute', left: '0', top: '0', width: `${sw * 0.76}px`,
    transform: 'translate(-50%,-50%)', opacity: '0',
  }, safe);
  const eq = chipEl('6 × 8 = ?', 1.42 * sw / 393, root);
  eq.style.left = `${sw * 0.5}px`;
  eq.style.top = `${sh * 0.185}px`;
  eq.style.zIndex = '10';
  // the LED combination display — typed digits glow solid green
  const led = el('div', {
    position: 'absolute', left: `${sw * 0.5}px`, top: `${sh * 0.86}px`,
    transform: 'translate(-50%,-50%)', display: 'flex', gap: `${7 * s}px`,
    padding: `${6 * s}px ${8 * s}px`, borderRadius: `${8 * s}px`,
    background: 'linear-gradient(180deg, #292e36, #171a1f)',
    border: '1.4px solid rgba(255,255,255,0.14)',
    boxShadow: '0 3px 6px rgba(0,0,0,0.45)',
  }, root);
  const cells = [0, 1].map(() => el('div', {
    width: `${40 * s}px`, height: `${48 * s}px`, borderRadius: `${5 * s}px`,
    background: '#0a1210', border: '1px solid rgba(255,255,255,0.10)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontSize: `${32 * s}px`, fontWeight: '900',
    fontVariantNumeric: 'tabular-nums', color: 'rgba(255,255,255,0.12)',
  }, led));
  cells.forEach(c => c.textContent = '–');
  const pop = prizePopEl('PrizeGold', sw, root);

  return p => {
    const opened = p > 0.45;
    const punch = 1 + 0.14 * swell(p, 0.33, 0.37) + 0.20 * swell(p, 0.38, 0.42)
      + 0.5 * ramp(p, 0.42, 0.45) * (1 - ramp(p, 0.45, 0.48));
    closed.style.opacity = opened ? '0' : '1';
    open.style.opacity = opened ? '1' : '0';
    safe.style.transform = `scale(${punch})`;
    eq.textContent = opened ? '6 × 8 = 48' : '6 × 8 = ?';
    const typed = [p > 0.06, p > 0.18];
    for (let i = 0; i < 2; i++) {
      cells[i].textContent = typed[i] ? (i === 0 ? '4' : '8') : '–';
      cells[i].style.color = typed[i] ? '#59ff8c' : 'rgba(255,255,255,0.12)';
      cells[i].style.textShadow =
        typed[i] ? '0 0 5px rgba(89,255,140,0.8)' : 'none';
    }
    pop(ramp(p, 0.45, 0.59), p * 220);
  };
}

// Duck Prize — ducks drift by, the hook lowers, catches the 25. TAKILDI!
function duckScene(root, sw, sh, s) {
  const duckStarts = [0.30, 0.85, 1.35];
  const tags = ['20', '25', '30'];
  const drift = 0.98;
  const caughtAt = (duckStarts[1] - 0.5) / drift;   // ≈ 0.357
  const hookW = sw * 0.10;
  const duckW = sw * 0.27;
  const g = sw / 393;

  sceneBg('CarnivalBackground', root);
  el('div', {   // the booth rod the string hangs from
    position: 'absolute', left: `${sw * 0.5}px`, top: `${sh * 0.235}px`,
    transform: 'translate(-50%,-50%)', width: `${sw * 0.56}px`,
    height: `${9 * s}px`, borderRadius: '999px',
    background: 'linear-gradient(180deg, #9e6b38, #734721)',
    border: '1.5px solid #4d2e14',
  }, root);
  const string = el('div', {
    position: 'absolute', left: `${sw * 0.5 - 1.25}px`, top: `${sh * 0.235}px`,
    width: '2.5px', background: '#ebe0c7',
    boxShadow: '0 1px 1px rgba(0,0,0,0.25)',
  }, root);
  const hook = img('DuckHook', {
    position: 'absolute', left: `${sw * 0.5}px`, width: `${hookW}px`,
    transform: 'translate(-50%,-50%) scaleX(-1)',
  }, root);
  const ducks = duckStarts.map((_, i) => {
    const d = el('div', { position: 'absolute', width: '0', height: '0' }, root);
    img('DuckRing', {
      position: 'absolute', left: '0', top: '0', width: `${duckW}px`,
      transform: 'translate(-50%,-50%)',
    }, d);
    const t = tagEl(tags[i], g, d);
    t.style.left = '0';
    t.style.top = `${duckW * 0.14}px`;
    return d;
  });
  img('DuckTrough', {   // trough front — the water's near wall, in front
    position: 'absolute', left: `${sw * 0.5}px`, top: `${sh * 0.84}px`,
    width: `${sw * 1.06}px`, transform: 'translate(-50%,-50%)',
  }, root);
  const eq = chipEl('5 × 5 = ?', 1.42 * g, root);
  eq.style.left = `${sw * 0.5}px`;
  eq.style.top = `${sh * 0.185}px`;
  eq.style.zIndex = '10';
  const pop = prizePopEl('CarnivalPrizeDuck', sw, root);

  return p => {
    const hookT = easeInOut(ramp(p, 0.14, caughtAt))
      * (1 - easeInOut(ramp(p, caughtAt + 0.01, 0.54)));
    const tipY = sh * (0.345 + (0.535 - 0.345) * hookT);
    const caught = p > caughtAt;
    string.style.height = `${Math.max(1, tipY - hookW * 0.9 - sh * 0.235)}px`;
    hook.style.top = `${tipY - hookW * 0.45}px`;
    const laneY = sh * 0.535 + duckW * 0.36;
    for (let i = 0; i < 3; i++) {
      const isCaught = i === 1 && caught;
      if (isCaught) {   // hanging off the hook by its ring
        ducks[i].style.left = `${sw * 0.5}px`;
        ducks[i].style.top = `${tipY + duckW * 0.36}px`;
      } else {
        const x = duckStarts[i] - drift * p;
        const bob = Math.sin(p * Math.PI * 6 + i * 2.3) * 4;
        ducks[i].style.left = `${sw * x}px`;
        ducks[i].style.top = `${laneY + bob}px`;
      }
    }
    eq.textContent = caught ? '5 × 5 = 25' : '5 × 5 = ?';
    pop(ramp(p, caughtAt, caughtAt + 0.14), p * 220);
  };
}

// Candy Count — the grid pours in as a wave, ‹3› guides, middle chip wins
function candyScene(root, sw, sh, s) {
  const candyNames = ['CandyWrap', 'CandyMint', 'CandyGumdrop',
                      'CandyStar', 'CandyBean'];
  const options = ['6', '9', '12'];
  const gridW = sw * 0.58;
  const cell = gridW / 3;
  const left = sw / 2 - gridW / 2 + cell / 2;
  const top = sh * 0.535 - gridW / 2 + cell / 2;
  sceneBg('CandyBackground', root);
  const candies = [];
  for (let i = 0; i < 9; i++) {
    const row = Math.floor(i / 3), col = i % 3;
    candies.push(img(candyNames[(i * 2 + row) % candyNames.length], {
      position: 'absolute', left: `${left + col * cell}px`,
      top: `${top + row * cell}px`, width: `${cell * 0.92}px`,
      height: `${cell * 0.92}px`, objectFit: 'contain', opacity: '0',
    }, root));
  }
  // count guides, simplified: painted line + the ‹3› chip on each axis
  const mkGuide = horizontal => {
    const guide = el('div', {
      position: 'absolute', width: '0', height: '0', opacity: '0',
    }, root);
    el('div', {
      position: 'absolute', left: '0', top: '0',
      transform: 'translate(-50%,-50%)',
      width: horizontal ? `${gridW}px` : `${3.4 * s}px`,
      height: horizontal ? `${3.4 * s}px` : `${gridW}px`,
      borderRadius: '999px', background: '#f27389',
      boxShadow: '0 0 0 1.6px rgba(255,255,255,0.95)',
    }, guide);
    const n = el('div', {
      position: 'absolute', left: '0', top: '0',
      transform: 'translate(-50%,-50%)',
      padding: `${2 * s}px ${8 * s}px`, borderRadius: `${7 * s}px`,
      background: CHIP_CREAM, border: `${2 * s}px solid ${CHIP_GOLD}`,
      fontSize: `${17 * s}px`, fontWeight: '900', color: INK,
      boxShadow: '0 2px 3px rgba(0,0,0,0.3)',
    }, guide);
    n.textContent = '3';
    return guide;
  };
  const guideH = mkGuide(true);
  guideH.style.left = `${sw / 2}px`;
  guideH.style.top = `${sh * 0.535 - gridW / 2 - sh * 0.030}px`;
  const guideV = mkGuide(false);
  guideV.style.left = `${sw / 2 - gridW / 2 - sw * 0.085}px`;
  guideV.style.top = `${sh * 0.535}px`;
  const caption = chipEl('ŞEKERLERİ SAY!', s * 0.72, root);
  caption.style.left = `${sw * 0.5}px`;
  caption.style.top = `${sh * 0.10}px`;
  const chips = options.map((o, i) => {
    const c = answerChipEl(o, sw, root);
    c.style.left = `${sw * [0.22, 0.50, 0.78][i]}px`;
    c.style.top = `${sh * 0.875}px`;
    return c;
  });
  const tick = tickEl(s, root);
  tick.style.left = `${sw * 0.50}px`;
  tick.style.top = `${sh * 0.79}px`;

  return p => {
    const out = 1 - ramp(p, 0.92, 0.98);
    for (let i = 0; i < 9; i++) {
      const row = Math.floor(i / 3), col = i % 3;
      const delay = row * 0.045 + col * 0.015;
      const land = ramp(p, 0.06 + delay, 0.16 + delay);
      candies[i].style.opacity = land > 0 ? '1' : '0';
      candies[i].style.transform = `scale(${popIn(land) * out})`;
    }
    const guides = ramp(p, 0.30, 0.38);
    for (const gd of [guideH, guideV]) {
      gd.style.opacity = guides > 0 ? '1' : '0';
      gd.style.transform = `scale(${(0.2 + 0.8 * easeOut(guides)) * out})`;
    }
    caption.style.transform = `translate(-50%,-50%) rotate(-1.5deg)` +
      ` scale(${popIn(ramp(p, 0.02, 0.10)) * out})`;
    for (let i = 0; i < 3; i++) {
      const shown = ramp(p, 0.42 + i * 0.04, 0.50 + i * 0.04);
      const hi = i === 1 && p > 0.62;
      chips[i].style.opacity = shown > 0 ? '1' : '0';
      chips[i].style.transform =
        `translate(-50%,-50%) scale(${popIn(shown) * (hi ? 1.1 : 1) * out})`;
      chips[i].style.borderColor = hi ? GOLD : CHIP_GOLD;
    }
    setTick(tick, swell(p, 0.62, 0.80));
  };
}

// Firework Finale — HOLD the right shell, shake builds, launch + sky show
function fireworksScene(root, sw, sh, s) {
  const options = ['12', '16', '20'];
  sceneBg('FireworksBackground', root);
  const burstDefs = [
    { x: 0.50, y: 0.26, t0: 0.56, k: 1.25 },
    { x: 0.26, y: 0.18, t0: 0.66, k: 0.9 },
    { x: 0.74, y: 0.22, t0: 0.74, k: 1.0 },
    { x: 0.50, y: 0.12, t0: 0.82, k: 0.85 },
  ];
  const burstColors = ['#ff9e40', '#8cc7ff', '#ff738c', '#a6f28c'];
  const bursts = burstDefs.map((b, i) => {
    const wrap = el('div', {
      position: 'absolute', left: `${sw * b.x}px`, top: `${sh * b.y}px`,
      width: '0', height: '0', opacity: '0',
    }, root);
    const color = burstColors[i % burstColors.length];
    const size = 76 * b.k * s;
    el('div', {   // the flash
      position: 'absolute', left: '0', top: '0',
      transform: 'translate(-50%,-50%)', width: `${size * 0.35}px`,
      height: `${size * 0.35}px`, borderRadius: '50%', background: color,
      filter: 'blur(2px)',
    }, wrap);
    el('div', {   // the spark ring flying out
      position: 'absolute', left: '0', top: '0',
      transform: 'translate(-50%,-50%)', width: `${size}px`,
      height: `${size}px`, borderRadius: '50%',
      border: `${Math.max(2, 3 * s)}px dotted ${color}`,
    }, wrap);
    return wrap;
  });
  const shells = options.map((o, i) => {
    const grp = el('div', {
      position: 'absolute', left: `${sw * [0.20, 0.50, 0.80][i]}px`,
      top: `${sh * 0.62}px`, width: '0', height: '0',
    }, root);
    const inner = el('div', {
      position: 'absolute', transform: 'translate(-50%,-50%)',
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      gap: `${6 * s}px`,
    }, grp);
    const shell = img('FireworksShell', {
      width: `${sw * 0.16}px`, filter: `hue-rotate(${i * 95}deg)`,
    }, inner);
    const chip = answerChipEl(o, sw, inner);
    chip.style.position = 'relative';
    chip.style.transform = 'none';
    return { grp, inner, shell, chip };
  });
  const eq = chipEl('4 × 4 = ?', s * 0.9, root);
  eq.style.left = `${sw * 0.5}px`;
  eq.style.top = `${sh * 0.10}px`;
  const hold = el('div', {
    position: 'absolute', left: `${sw * 0.5}px`, top: `${sh * 0.34}px`,
    transform: 'translate(-50%,-50%)', fontSize: `${16 * s}px`,
    fontWeight: '900', color: '#fff', whiteSpace: 'nowrap',
    textShadow: '0 2px 3px rgba(0,0,0,0.5)',
  }, root);
  hold.textContent = 'BASILI TUT, FIRLAT';
  const tick = tickEl(s, root);
  tick.style.left = `${sw * 0.5}px`;
  tick.style.top = `${sh * 0.46}px`;

  return p => {
    const holdP = ramp(p, 0.28, 0.50);
    const holding = p > 0.28 && p < 0.50;
    const launch = easeIn(ramp(p, 0.50, 0.60));
    for (let i = 0; i < burstDefs.length; i++) {
      const b = ramp(p, burstDefs[i].t0, burstDefs[i].t0 + 0.22);
      const wrap = bursts[i];
      if (b > 0 && b < 1) {
        wrap.style.opacity = String(1 - b);
        wrap.style.transform = `scale(${0.25 + b * 0.95})`;
      } else {
        wrap.style.opacity = '0';
      }
    }
    for (let i = 0; i < 3; i++) {
      const isHeld = i === 1 && holding;
      const launched = i === 1 ? launch : 0;
      const shake = isHeld
        ? Math.sin(p * Math.PI * 52) * (1 + holdP * 3.5) : 0;
      const cardIn = ramp(p, 0.06 + i * 0.04, 0.14 + i * 0.04);
      shells[i].shell.style.transform =
        `translateX(${shake}px) rotate(${shake * 0.6}deg)`;
      shells[i].chip.style.opacity = cardIn > 0 ? '1' : '0';
      shells[i].chip.style.transform = `scale(${popIn(cardIn)})`;
      shells[i].grp.style.transform =
        `translateY(${-sh * 0.9 * launched}px) scale(${isHeld ? 1.08 : 1})`;
      shells[i].grp.style.opacity = String(1 - launched);
    }
    eq.textContent = p > 0.56 ? '4 × 4 = 16' : '4 × 4 = ?';
    hold.style.opacity = String(
      (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(p * Math.PI * 22)))
      * (1 - ramp(p, 0.24, 0.30)));
    setTick(tick, swell(p, 0.60, 0.76));
  };
}

const SCENE_DEFS = {
  stampRush: { period: 3.8, cut: 0.99, build: stampScene },
  fishing:   { period: 5.6, cut: 0.99, build: fishingScene },
  gumball:   { period: 5.2, cut: 0.62, build: gumballScene },
  safe:      { period: 5.8, cut: 0.79, build: safeScene },
  duckPrize: { period: 6.0, cut: 0.79, build: duckScene },
  candy:     { period: 5.4, cut: 0.99, build: candyScene },
  fireworks: { period: 5.6, cut: 0.99, build: fireworksScene },
};

function buildScene(kind, parent, sw, sh, s) {
  const root = el('div', {
    position: 'absolute', inset: '0', overflow: 'hidden',
  }, parent);
  return { root, update: SCENE_DEFS[kind].build(root, sw, sh, s) };
}

// ---- the marquee itself (MiniGameMarquee port) ---------------------------

// one row, all seven loops — prize payoffs (duck, gumball, safe) spread out
// along the line so the golden bursts never bunch up
const ROW = ['duckPrize', 'stampRush', 'gumball', 'candy', 'safe', 'fireworks', 'fishing'];

const TILE_W = 300;
const TILE_H = 260;
const GAP = 18;
const DRIFT = 11;      // px/s — an even lazier carnival glide
const BLEED = 18;      // room inside the clip so tile shadows aren't sliced
const CHROME = 0.82;   // GameplaySceneView(chrome:) — the widget scale

function mountMarquee(host) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rows = [];

  for (const [kinds, leftward] of [[ROW, true]]) {
    const unit = TILE_W + GAP;
    const rowW = unit * kinds.length;
    const clip = el('div', {
      position: 'relative', width: '100%', height: `${TILE_H + BLEED * 2}px`,
      overflow: 'hidden',
    }, host);
    const strip = el('div', {
      position: 'absolute', top: `${BLEED}px`, left: '0',
      display: 'flex', gap: `${GAP}px`, willChange: 'transform',
    }, clip);
    const scenes = [];
    // three copies of the row slide by one row-width and wrap — seamless in
    // both directions because the copies are identical
    for (let copy = 0; copy < 3; copy++) {
      for (const k of kinds) {
        const tile = el('div', {
          position: 'relative', flex: 'none',
          width: `${TILE_W}px`, height: `${TILE_H}px`,
          borderRadius: '18px', overflow: 'hidden',
          border: '2px solid rgba(255,255,255,0.65)',
          boxShadow: '0 5px 8px rgba(0,0,0,0.18)',
        }, strip);
        scenes.push({ kind: k, ...buildScene(k, tile, TILE_W, TILE_H, CHROME) });
      }
    }
    rows.push({ strip, scenes, rowW, leftward });
  }

  if (reduced) {
    // no drift, no loops: a frozen mid-scene snapshot of every tile
    for (const row of rows) {
      row.strip.style.transform = `translateX(${-row.rowW}px)`;
      row.scenes.forEach(s => s.update(0.35));
    }
    return;
  }

  // drive drift + scene phases only while the marquee is actually on screen
  let raf = 0;
  const start = performance.now();
  function tick(now) {
    raf = requestAnimationFrame(tick);
    const t = (now - start) / 1000;
    for (const row of rows) {
      const cycle = (t * DRIFT) % row.rowW;
      const x = row.leftward ? -cycle : cycle - row.rowW;
      row.strip.style.transform = `translateX(${x}px)`;
      row.scenes.forEach(s => s.update((t / SCENE_DEFS[s.kind].period) % 1));
    }
  }
  new IntersectionObserver(entries => {
    const visible = entries.some(e => e.isIntersecting);
    if (visible && !raf) raf = requestAnimationFrame(tick);
    if (!visible && raf) { cancelAnimationFrame(raf); raf = 0; }
  }).observe(host);
}

const host = document.getElementById('game-marquee');
if (host) mountMarquee(host);
