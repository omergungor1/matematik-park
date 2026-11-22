//
// duckPrize.js — port of DuckPrizeView.swift
//
// Duck Prize — the carnival hook-a-duck booth. Ducks drift past in a long
// water trough, each wearing one of the three candidate answers. A hook
// dangles from the booth's rod: press ANYWHERE to lower it, let go to
// raise it — its lowest reach is exactly ring height. Catch the ring of
// the duck wearing the right product and it lifts clear of the water:
// right → a carnival prize pops (TAKILDI!); wrong → a red O and a fresh
// question drifts in. One catch wins, no clock.
//

import { el, img, heartsRow, pauseButton, stageSize } from '../main.js';
import { Sound, Haptics } from '../audio.js';

const W = 390;

// DuckLayout, verbatim (H-derived rows live inside duckPrize — mount-time H)
const hookX = 0.5;
const hookTipRaisedY = 0.345;      // hook tip travel: raised → exactly ring height
const hookTipLowY = 0.60;
const duckYf = 0.655;              // the swimming lane, bellies behind the trough lip
const duckW = W * 0.27;

// CarnivalPrizeKind, verbatim — classic carnival wins
const PRIZES = [
  'CarnivalPrizeGoldfish', 'CarnivalPrizeLollipop', 'CarnivalPrizeCottonCandy',
  'CarnivalPrizeBalloonDog', 'CarnivalPrizeCandyApple', 'CarnivalPrizePopcorn',
  'CarnivalPrizePinwheel', 'CarnivalPrizePlushBanana',
];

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

// ---- the little duck world (DuckSim, verbatim) ---------------------------

class DuckSim {
  constructor() {
    this.ducks = [];          // { id, x (fraction of width), optionIndex, bobPhase }
    this.hookT = 0;           // 0 raised … 1 at ring height
    this.pressed = false;
    this.caught = null;       // riding the hook
    this.catchReported = false;
    this.time = 0;
    this.frozen = false;      // resolution happened — stream drifts, no catching
    this.nextOption = 0;
    this.optionCount = 3;
    this.nextId = 1;
    this.onCatch = null;
    this.driftSpeed = 0.13;   // widths per second, lazy carnival pace
    this.lowerTime = 0.5;     // press → full depth
    this.raiseTime = 0.45;
  }

  start(optionCount) {
    this.optionCount = optionCount;
    this.nextOption = Math.floor(Math.random() * Math.max(1, optionCount));
    // never open static: the booth is already mid-parade
    this.ducks = [
      { id: this.nextId++, x: 0.30, optionIndex: this.takeOption(), bobPhase: 0.8 },
      { id: this.nextId++, x: 0.85, optionIndex: this.takeOption(), bobPhase: 2.9 },
    ];
  }

  setPressed(down) {
    if (this.caught || this.frozen) return;
    this.pressed = down;
  }

  // after a wrong catch: the caught duck is let go, the booth reopens
  reopen() {
    this.caught = null;
    this.catchReported = false;
    this.frozen = false;
    this.pressed = false;
    this.hookT = 0;
  }

  takeOption() {
    // the three numbers ride past in rotation
    const option = this.nextOption;
    this.nextOption = (this.nextOption + 1) % Math.max(1, this.optionCount);
    return option;
  }

  step(dt) {
    this.time += dt;

    // the parade never stops — ducks drift right → left
    for (const d of this.ducks) d.x -= this.driftSpeed * dt;
    this.ducks = this.ducks.filter(d => d.x >= -0.25);
    // keep 2 on screen: a fresh duck follows once the last is well in
    const last = this.ducks[this.ducks.length - 1];
    if (!last || last.x < 0.62) {
      this.ducks.push({ id: this.nextId++, x: 1.22, optionIndex: this.takeOption(),
                        bobPhase: Math.random() * 6 });
    }

    // the hook
    if (this.caught) {
      // auto-raise with the catch aboard
      this.hookT = Math.max(0, this.hookT - dt / this.raiseTime);
      if (this.hookT <= 0.02 && !this.catchReported) {
        this.catchReported = true;
        this.frozen = true;
        this.onCatch?.(this.caught.optionIndex);
      }
    } else if (!this.frozen) {
      this.hookT = this.pressed
        ? Math.min(1, this.hookT + dt / this.lowerTime)
        : Math.max(0, this.hookT - dt / this.raiseTime);
      // ring catch: tip near ring depth AND a duck's ring under it.
      // The window is generous on both axes — a hook that "just missed"
      // as the duck slid past still counts. Kind beats strict.
      if (this.hookT > 0.90) {
        const i = this.ducks.findIndex(d => Math.abs(d.x - hookX) < 0.09);
        if (i >= 0) {
          this.caught = this.ducks.splice(i, 1)[0];
          this.pressed = false;
          Sound.play('splash');
          Haptics.heavy();
        }
      }
    }
  }
}

// ---- scene ---------------------------------------------------------------

export function duckPrize(engine) {
  const { H } = stageSize();
  const promptY = H * 0.185;
  const rodY = H * 0.235;          // the wooden rod the string hangs from
  const troughY = H * 0.745;       // the trough front panel the ducks swim behind
  const verdictPos = { x: W * 0.5, y: H * 0.43 };

  const prizeKind = PRIZES[Math.floor(Math.random() * PRIZES.length)];
  const sim = new DuckSim();

  let question = null;
  let locked = false;
  let dealtAt = performance.now();
  let hookedLatched = false;   // celebration survives the banner clear
  let torn = false;
  const timers = [];
  const later = (ms, fn) => timers.push(setTimeout(() => { if (!torn) fn(); }, ms));

  // ---- static scenery, Swift z-order: bg, rod, ducks, hook, trough,
  // prompt/caption, verdict, celebration, HUD, hold surface
  img('CarnivalBackground', { position: 'absolute', inset: '0', width: '100%', height: '100%', objectFit: 'cover' });

  // the booth rod the string hangs from
  el('div', {
    position: 'absolute', left: `${W / 2 - W * 0.28}px`, top: `${rodY - 6}px`,
    width: `${W * 0.56}px`, height: '12px', borderRadius: '999px',
    background: 'linear-gradient(180deg, #9e6b38, #734721)',
    border: '2px solid #4d2e14', boxSizing: 'border-box',
  });

  const duckLayer = el('div', { position: 'absolute', inset: '0', pointerEvents: 'none' });
  const hookLayer = el('div', { position: 'absolute', inset: '0', pointerEvents: 'none' });

  // the string, rod → hook eye (SVG line, updated per frame)
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('width', W); svg.setAttribute('height', H);
  Object.assign(svg.style, { position: 'absolute', inset: '0', pointerEvents: 'none' });
  const string = document.createElementNS(NS, 'line');
  string.setAttribute('stroke', '#ebe0c7');
  string.setAttribute('stroke-width', '3');
  string.setAttribute('stroke-linecap', 'round');
  svg.appendChild(string);
  hookLayer.appendChild(svg);

  const hookW = W * 0.10;
  const hookImg = img('DuckHook', {
    position: 'absolute', width: `${hookW}px`,
    filter: 'drop-shadow(0 2px 2px rgba(0,0,0,0.25))',
  }, hookLayer);

  // the catch, hanging off the hook by its ring
  const caughtImg = img('DuckRing', { position: 'absolute', width: `${duckW}px`, display: 'none' }, hookLayer);
  const caughtTag = tag('', hookLayer);
  caughtTag.style.display = 'none';

  // trough front — the water's near wall, always in front
  img('DuckTrough', {
    position: 'absolute', left: `${W / 2}px`, top: `${troughY}px`,
    width: `${W * 1.06}px`, transform: 'translate(-50%,-50%)', pointerEvents: 'none',
  });

  // question card — canonical face, no clock in this mode
  const promptCard = el('div', {
    position: 'absolute', left: `${W / 2}px`, top: `${promptY}px`,
    transform: 'translate(-50%,-50%)', padding: '10px 20px', borderRadius: '12px',
    background: '#faf5e6', border: '2px solid rgba(115,89,64,0.35)',
    boxShadow: '0 5px 6px rgba(0,0,0,0.3)',
    fontSize: '34px', fontWeight: '900', color: '#33291f',
    fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap',
  });

  // teaching caption, fireworks-style: up until they hold
  const caption = el('div', {
    position: 'absolute', left: '0', right: '0', top: `${H * 0.50}px`,
    transform: 'translateY(-50%)', textAlign: 'center',
    fontSize: '22px', fontWeight: '900', color: '#fff',
    textShadow: '0 2px 4px rgba(0,0,0,0.5)', pointerEvents: 'none',
  });
  caption.textContent = 'BASILI TUT, KANCAYI İNDİR';

  const verdictLayer = el('div', { position: 'absolute', inset: '0', pointerEvents: 'none', zIndex: 22 });

  // ---- HUD
  let hearts = heartsRow(engine.lives, engine.startingLives);
  const pauseBtn = pauseButton();
  const unsub = engine.onChange(() => {
    if (torn) return;
    hearts.remove();
    hearts = heartsRow(engine.lives, engine.startingLives);
    if (hookedLatched) hearts.style.display = 'none';
  });

  // ---- the touch surface: full-bleed, a hold lands anywhere. Port of
  // HoldSurface + the tap-nudge: a bare tap keeps the hook going down long
  // enough to reach ring depth, so a tap can genuinely hook a duck.
  const catcher = el('div', { position: 'absolute', inset: '0', zIndex: 20, cursor: 'pointer' });
  let pressStart = null;
  let nudgeActive = false;     // a tap's stay-down window is live
  let breakingNudge = false;   // this touch is cancelling one
  let nudgeTimer = 0;

  function holdBegan() {
    if (engine.paused || engine.banner || locked) return;
    // touching while a tap's stay-down window is live is a CORRECTION:
    // whatever this touch turns out to be, it ends with the hook recoiling
    breakingNudge = nudgeActive;
    nudgeActive = false;
    clearTimeout(nudgeTimer);
    if (pressStart == null) pressStart = performance.now();
    sim.setPressed(true);
  }

  function holdEnded(cancelled) {
    if (pressStart == null && !breakingNudge) return;
    const began = pressStart;
    pressStart = null;
    if (breakingNudge) {
      breakingNudge = false;
      sim.setPressed(false);
      return;
    }
    const held = began != null ? (performance.now() - began) / 1000 : 1;
    if (cancelled || held < 0.45) {
      // a tap — even a slow, uncertain one — keeps the hook going down long
      // enough to reach ring depth. Only a clearly deliberate hold recoils
      // the moment they let go.
      nudgeActive = true;
      nudgeTimer = setTimeout(() => {
        if (torn) return;
        nudgeActive = false;
        sim.setPressed(false);
      }, 1400);
    } else {
      sim.setPressed(false);
    }
  }

  const onUp = () => holdEnded(false);
  const onCancel = () => holdEnded(true);
  catcher.addEventListener('pointerdown', holdBegan);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onCancel);

  // ---- the mini number card a duck wears — the claw's answer-tag face
  function tag(value, parent) {
    const t = el('div', {
      position: 'absolute', transform: 'translate(-50%,-50%)',
      padding: '5px 14px', borderRadius: '10px',
      background: '#faf5e6', border: '2.5px solid #d9b359',
      boxShadow: '0 4px 4px rgba(0,0,0,0.25)',
      fontSize: '26px', fontWeight: '900', color: '#33291f',
      fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap',
    }, parent);
    t.textContent = value;
    return t;
  }

  // ---- deal a question; after a wrong catch the parade just keeps going
  // and the ducks put on the fresh numbers
  function deal() {
    verdictLayer.innerHTML = '';
    question = engine.makeChoiceQuestion(3);
    locked = false;
    dealtAt = performance.now();
    sim.reopen();
    promptCard.textContent = `${question.promptText} = ?`;
    promptCard.style.transition = 'none';
    promptCard.style.transform = 'translate(-50%,-50%) scale(0.6)';
    promptCard.style.opacity = '0';
    requestAnimationFrame(() => {
      promptCard.style.transition = 'transform 0.3s cubic-bezier(0.34,1.56,0.64,1), opacity 0.2s';
      promptCard.style.transform = 'translate(-50%,-50%) scale(1)';
      promptCard.style.opacity = '1';
    });
  }

  // the red O lands front and centre, over the water
  function showMiss() {
    const mark = el('div', {
      position: 'absolute', left: `${verdictPos.x}px`, top: `${verdictPos.y}px`,
      transform: 'translate(-50%,-50%) scale(0.3)',
      fontSize: '64px', fontWeight: '900', color: '#d9302c',
      textShadow: '0 3px 6px rgba(0,0,0,0.4)',
      transition: 'transform 0.25s cubic-bezier(0.34,1.56,0.64,1)',
    }, verdictLayer);
    mark.textContent = 'O';
    requestAnimationFrame(() => mark.style.transform = 'translate(-50%,-50%) scale(1)');
  }

  // TAKILDI! — rotating ray burst + the carnival prize pops HUGE, pill low.
  // Latched: the celebration survives the engine clearing the banner.
  let celebrationRays = null;
  function showCelebration() {
    hookedLatched = true;
    hearts.style.display = 'none';
    pauseBtn.style.display = 'none';
    caption.style.display = 'none';
    const overlay = el('div', { position: 'absolute', inset: '0', pointerEvents: 'none', zIndex: 25 });
    // PrizeCelebration spotlight: frost the playfield out of legibility
    // (.ultraThinMaterial), then flatten it into one warm golden field —
    // Color(1.0, 0.86, 0.55) at 0.78. Where backdrop-filter is unsupported
    // the rgba fill alone still reads.
    el('div', {
      position: 'absolute', inset: '0',
      backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)',
      background: 'rgba(255,219,140,0.78)',
    }, overlay);
    el('div', {
      position: 'absolute', left: `${W / 2}px`, top: `${H * 0.42}px`, width: '540px', height: '540px',
      transform: 'translate(-50%,-50%)', borderRadius: '50%',
      background: 'radial-gradient(circle, rgba(255,236,170,0.9) 0%, rgba(255,236,170,0.4) 45%, transparent 70%)',
    }, overlay);
    celebrationRays = el('div', {
      position: 'absolute', left: `${W / 2}px`, top: `${H * 0.42}px`, width: '620px', height: '620px',
      borderRadius: '50%', opacity: '0.65',
      background: 'repeating-conic-gradient(rgba(255,224,120,0.75) 0deg 11deg, transparent 11deg 30deg)',
      WebkitMaskImage: 'radial-gradient(circle, black 0%, transparent 68%)',
      maskImage: 'radial-gradient(circle, black 0%, transparent 68%)',
    }, overlay);
    const prize = img(prizeKind, {
      position: 'absolute', left: `${W / 2}px`, top: `${H * 0.42}px`, width: `${W * 0.62}px`,
      transform: 'translate(-50%,-50%) scale(0.1)', opacity: '0',
      filter: 'drop-shadow(0 12px 18px rgba(0,0,0,0.35))',
      transition: 'transform 0.45s cubic-bezier(0.34,1.7,0.64,1), opacity 0.2s',
    }, overlay);
    requestAnimationFrame(() => {
      prize.style.transform = 'translate(-50%,-50%) scale(1)';
      prize.style.opacity = '1';
    });
    // a prize win puts the pill low, under the centred prize
    bannerPill('TAKILDI!', overlay, H * 0.82);
  }

  // ---- the duck was hooked and lifted clear of the water (submitDuck)
  sim.onCatch = option => {
    if (locked || !question) return;
    locked = true;
    const rt = (performance.now() - dealtAt) / 1000;
    if (option === question.correctIndex) {
      engine.answered(true, Math.min(rt, 5));
      engine.wonPrize(prizeKind);
      // the caught duck gets its lift-and-admire beat, then TAKILDI!
      later(900, () => {
        if (engine.phase !== 'playing') return;
        showCelebration();
        engine.finishGame({ won: true, bannerText: 'TAKILDI!' });
      });
    } else {
      // the O lands once the wrong duck is up out of the water; iOS ends
      // the visit on a wrong catch — one shot at the pond
      later(500, () => {
        engine.answered(false, rt);   // the life goes here
        showMiss();
        later(1400, () => {
          if (engine.phase === 'playing' && !engine.runEnding && !engine.banner) {
            engine.finishGame({ won: false, bannerText: null });
          }
        });
      });
    }
  };

  // ---- per-duck DOM, created and retired as the sim's parade changes
  const duckNodes = new Map();   // id -> { im, tg }

  function render() {
    // sync duck nodes with the sim
    const alive = new Set();
    for (const d of sim.ducks) {
      alive.add(d.id);
      if (!duckNodes.has(d.id)) {
        const im = img('DuckRing', { position: 'absolute', width: `${duckW}px` }, duckLayer);
        const tg = tag('', duckLayer);
        duckNodes.set(d.id, { im, tg });
      }
    }
    for (const [id, n] of duckNodes) {
      if (!alive.has(id)) { n.im.remove(); n.tg.remove(); duckNodes.delete(id); }
    }

    // ducks swimming in the trough
    for (const d of sim.ducks) {
      const n = duckNodes.get(d.id);
      const bob = Math.sin(sim.time * 2.1 + d.bobPhase) * 4;
      const tilt = Math.sin(sim.time * 1.7 + d.bobPhase) * 3;
      const x = W * d.x, y = H * duckYf + bob;
      n.im.style.left = `${x}px`;
      n.im.style.top = `${y}px`;
      n.im.style.transform = `translate(-50%,-50%) rotate(${tilt}deg)`;
      n.tg.style.left = `${x}px`;
      n.tg.style.top = `${y + duckW * 0.14}px`;
      if (question) n.tg.textContent = question.options[d.optionIndex];
    }

    // the hook + string + (maybe) its catch
    const tipY = (hookTipRaisedY + (hookTipLowY - hookTipRaisedY) * sim.hookT) * H;
    const sway = !sim.caught && !sim.pressed ? Math.sin(sim.time * 1.4) * 2.5 : 0;
    const hx = W * hookX + sway;
    string.setAttribute('x1', W * hookX); string.setAttribute('y1', rodY);
    string.setAttribute('x2', hx); string.setAttribute('y2', tipY - hookW * 0.9);
    hookImg.style.left = `${hx}px`;
    hookImg.style.top = `${tipY - hookW * 0.45}px`;
    // opening faces the ducks drifting in
    hookImg.style.transform = 'translate(-50%,-50%) scaleX(-1)';

    if (sim.caught) {
      caughtImg.style.display = 'block';
      caughtImg.style.left = `${hx}px`;
      caughtImg.style.top = `${tipY + duckW * 0.36}px`;
      caughtImg.style.transform = 'translate(-50%,-50%)';
      if (question) {
        caughtTag.style.display = 'block';
        caughtTag.textContent = question.options[sim.caught.optionIndex];
        caughtTag.style.left = `${hx}px`;
        caughtTag.style.top = `${tipY + duckW * 0.36 + duckW * 0.14}px`;
      }
    } else {
      caughtImg.style.display = 'none';
      caughtTag.style.display = 'none';
    }

    // teaching caption pulses until they hold
    const showCaption = !sim.pressed && !sim.caught && !locked
      && !engine.banner && !hookedLatched;
    caption.style.display = showCaption ? 'block' : 'none';
    if (showCaption) {
      caption.style.opacity = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(sim.time * 4));
    }

    if (celebrationRays) {
      celebrationRays.style.transform = `translate(-50%,-50%) rotate(${sim.time * 26}deg)`;
    }
  }

  // ---- fixed-step 60fps loop; the pause sheet freezes the booth mid-parade
  const DT = 1 / 60;
  let raf = 0, last = performance.now(), acc = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const elapsed = Math.min(0.25, (now - last) / 1000);
    last = now;
    if (!engine.paused) {
      acc += elapsed;
      while (acc >= DT) { sim.step(DT); acc -= DT; }
    } else {
      acc = 0;
    }
    render();
  }

  sim.start(3);
  deal();
  render();
  raf = requestAnimationFrame(frame);

  return () => {
    torn = true;
    cancelAnimationFrame(raf);
    timers.forEach(clearTimeout);
    clearTimeout(nudgeTimer);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
    unsub();
  };
}
