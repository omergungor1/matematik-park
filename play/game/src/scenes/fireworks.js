//
// fireworks.js — port of FireworksSkyView.swift
//
// Blast Off — three shells stand upright on the night field over canonical
// number cards. PRESS AND HOLD a card: the house countdown ring appears
// around it and DRAINS while the shell shakes harder and harder — hold it
// to empty and the shell fires. A quick tap makes the ring dip and spring
// back full: the mechanic teaches itself. The right answer shoots up (and
// stays gone) into a dazzling burst + the sky show; a wrong one slumps,
// deflated, under a red O. No clock. Three questions per level.
//

import { el, img, heartsRow, pauseButton, stageSize } from '../main.js';
import { Sound, Haptics } from '../audio.js';

const W = 390;

// FireworksLayout, verbatim (H-derived rows live inside fireworks)
const shellXf = [0.20, 0.50, 0.80];
const shellX = i => W * shellXf[i];
const shellW = W * 0.16;
const cardW = W * 0.24;                      // AnswerCardChip frame

const HOLD_DURATION = 1.35;                  // full hold to ignition
const SPRING = 'cubic-bezier(0.34,1.56,0.64,1)';

// SkyBurst.palette, verbatim (0–1 components → rgb)
const PALETTE = ['rgb(255,199,64)', 'rgb(242,89,77)', 'rgb(64,199,179)', 'rgb(242,115,191)'];

// ---- the house banner pill (iOS BannerView, StampRushView.swift) ---------
const BANNER_GREEN = ['OLDU!', 'NAKAVT!', 'BİNİN!', 'KAZANDIN!', 'YOLA!',
  'KALK!', 'PATLADI!', 'AÇILDI!', 'SOHBET!', 'UÇTUN!',
  'YAKALADIN!', 'TAKILDI!', 'İŞTE!', 'MUHTEŞEM!', 'TATLI!', 'AFERİN!'];
function bannerPill(text, parent, topY = stageSize().H * 0.42) {
  const bg = BANNER_GREEN.includes(text) ? 'rgb(38,166,77)'
    : text === 'SÜRE!' ? 'rgb(230,153,31)' : 'rgb(209,56,46)';
  const pill = el('div', {
    position: 'absolute', left: `${W / 2}px`, top: `${topY}px`,
    transform: 'translate(-50%,-50%) translateY(0px) scale(0.5)', opacity: '0',
    padding: '14px 42px', borderRadius: '999px', background: bg,
    color: '#fff', fontSize: '46px', fontWeight: '900', whiteSpace: 'nowrap',
    boxShadow: '0 8px 12px rgba(0,0,0,0.3)',
    transition: `transform 0.3s ${SPRING}, opacity 0.25s`,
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
    pill.style.transform = 'translate(-50%,-50%) translateY(0px) scale(1)';
    pill.style.opacity = '1';
  });
  return pill;
}

export function fireworks(engine) {
  const { H } = stageSize();
  const promptY = H * 0.165;
  const shellY = H * 0.60;
  const cardH = H * 0.075;                   // AnswerCardChip frame
  img('FireworksBackground', {
    position: 'absolute', inset: '0', width: '100%', height: '100%', objectFit: 'cover',
  });

  // z-order mirrors the Swift ZStack: bursts UNDER the shells, prompt and
  // HOLD text over them, verdict and banner on top, HUD last
  const burstLayer = el('div', { position: 'absolute', inset: '0', pointerEvents: 'none', zIndex: 1 });
  const shellLayer = el('div', { position: 'absolute', inset: '0', zIndex: 2 });
  const uiLayer = el('div', { position: 'absolute', inset: '0', pointerEvents: 'none', zIndex: 3 });
  const verdictLayer = el('div', { position: 'absolute', inset: '0', pointerEvents: 'none', zIndex: 4 });
  const bannerLayer = el('div', { position: 'absolute', inset: '0', pointerEvents: 'none', zIndex: 5 });

  let hearts = heartsRow(engine.lives, engine.startingLives);
  pauseButton();
  const unsub = engine.onChange(() => {
    if (torn) return;
    hearts.remove();
    hearts = heartsRow(engine.lives, engine.startingLives);
  });

  // ---- state ---------------------------------------------------------------
  let question = null;
  let questionNum = 0;         // correct answers banked this visit (of targetCorrect)
  let spent = new Set();       // the deflated duds
  let holding = null;          // index being held
  let holdProgress = 1;        // 1 = full ring … 0 = ignition
  let ringIndex = null;        // which card shows the ring (held or refilling)
  let launched = null;         // LATCHED — a fired shell never comes back
  let locked = false;          // correct confirmed — inputs off
  let revealStep = 0;          // cards deal one at a time, train-style
  let dealtAt = performance.now();
  let holdToken = 0;           // invalidates release/refill timers
  let lastTick = 4;            // fuse rumble quarters
  let burstID = 0;             // rotates the palette
  let sceneT = 0;              // scene clock — freezes with the pause sheet
  let torn = false;
  const bursts = [];           // live sky bursts, driven by the rAF loop
  const shells = [];           // per-index DOM handles
  const timeouts = new Set();
  const later = (fn, ms) => {
    const id = setTimeout(() => { timeouts.delete(id); fn(); }, ms);
    timeouts.add(id);
    return id;
  };

  // the house timer lerp: gold at full → hot red at empty
  const ringColor = p => {
    const t = 1 - p;
    return `rgb(${Math.round(250 - 26 * t)}, ${Math.round(184 - 133 * t)}, 38)`;
  };

  // ---- prompt card + BASILI TUT, FIRLAT ---------------------------------------
  let promptCard = null;

  const holdLabel = el('div', {
    position: 'absolute', left: `${W / 2}px`, top: `${H * 0.35}px`,
    transform: 'translate(-50%,-50%)', fontSize: '26px', fontWeight: '900',
    color: '#fff', whiteSpace: 'nowrap', letterSpacing: '1px',
    textShadow: '0 2px 4px rgba(0,0,0,0.5)', display: 'none',
  }, uiLayer);
  holdLabel.textContent = 'BASILI TUT, FIRLAT';

  // ---- shell assemblies ---------------------------------------------------
  // Shell above, card below, ONE holdable assembly centred on its layout spot.
  function buildShell(i) {
    const wrap = el('div', {
      position: 'absolute', left: `${shellX(i)}px`, top: `${shellY}px`,
      transform: 'translate(-50%,-50%) translateY(0px) scale(1)',
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px',
      touchAction: 'none', cursor: 'pointer', userSelect: 'none',
      WebkitUserSelect: 'none', transition: `transform 0.25s ${SPRING}`,
    }, shellLayer);

    const shell = img('FireworksShell', {
      width: `${shellW}px`, display: 'block',
      transformOrigin: '50% 100%',
      filter: `hue-rotate(${i * 95}deg) saturate(1)`,   // three liveries, one sprite
    }, wrap);

    // the card BELOW the rocket — dealt in one at a time, puffed away once spent
    const cardBox = el('div', {
      position: 'relative', width: `${cardW}px`, height: `${cardH}px`,
      transform: 'scale(0.1)', opacity: '0',
      transition: `transform 0.32s ${SPRING}, opacity 0.25s`,
    }, wrap);
    const card = el('div', {
      position: 'absolute', inset: '0', borderRadius: '18px',
      background: 'rgb(252,242,219)', border: '4px solid rgb(217,179,89)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: '30px', fontWeight: '900', color: 'rgb(77,41,20)',
      fontVariantNumeric: 'tabular-nums',
      boxShadow: '0 5px 8px rgba(0,0,0,0.3)',
    }, cardBox);

    // the countdown ring — a rounded-rect stroke that trims with the fuse
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    Object.assign(svg.style, { position: 'absolute', inset: '0', overflow: 'visible', pointerEvents: 'none' });
    const ring = document.createElementNS(svgNS, 'rect');
    ring.setAttribute('x', '2'); ring.setAttribute('y', '2');
    ring.setAttribute('width', String(cardW - 4)); ring.setAttribute('height', String(cardH - 4));
    ring.setAttribute('rx', '18');
    ring.setAttribute('fill', 'none');
    ring.setAttribute('stroke-width', '5');
    ring.setAttribute('stroke-linecap', 'round');
    ring.setAttribute('pathLength', '100');
    ring.style.opacity = '0';
    svg.appendChild(ring);
    cardBox.appendChild(svg);

    wrap.addEventListener('pointerdown', () => {
      if (locked || engine.paused || engine.phase !== 'playing' || engine.runEnding) return;
      if (spent.has(i) || launched != null || holding === i) return;
      if (revealStep < i + 1) return;          // no holds before the card is dealt
      beginHold(i);
    });

    return { wrap, shell, cardBox, card, ring };
  }
  for (let i = 0; i < 3; i++) shells.push(buildShell(i));

  // any release, anywhere — the DragGesture's onEnded
  const onRelease = () => endHold();
  window.addEventListener('pointerup', onRelease);
  window.addEventListener('pointercancel', onRelease);

  // ---- deal ----------------------------------------------------------------
  function deal() {
    question = engine.makeChoiceQuestion(3);
    spent = new Set();
    holding = null;
    ringIndex = null;
    holdProgress = 1;
    launched = null;
    locked = false;
    holdToken += 1;
    dealtAt = performance.now();
    verdictLayer.innerHTML = '';
    // a fresh night sky for a fresh question
    bursts.forEach(b => b.root.remove());
    bursts.length = 0;

    // prompt pill pops in — LaunchStyleCard, clockless
    promptCard?.remove();
    promptCard = el('div', {
      position: 'absolute', left: `${W / 2}px`, top: `${promptY}px`,
      transform: 'translate(-50%,-50%) scale(0.6)', opacity: '0',
      padding: '10px 20px', borderRadius: '12px',
      background: 'rgb(250,245,230)', border: '2px solid rgba(115,89,64,0.35)',
      fontSize: '34px', fontWeight: '900', color: 'rgb(51,41,31)',
      fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap',
      boxShadow: '0 5px 6px rgba(0,0,0,0.3)',
      transition: `transform 0.28s ${SPRING}, opacity 0.22s`,
    }, uiLayer);
    promptCard.textContent = `${question.promptText} = ?`;
    requestAnimationFrame(() => {
      promptCard.style.transform = 'translate(-50%,-50%) translateY(0px) scale(1)';
      promptCard.style.opacity = '1';
    });

    // reset the assemblies to standing
    shells.forEach((s, i) => {
      s.wrap.style.transition = `transform 0.25s ${SPRING}`;
      s.wrap.style.transform = 'translate(-50%,-50%) translateY(0px) scale(1)';
      s.wrap.style.opacity = '1';
      s.shell.style.transition = 'none';
      s.shell.style.transform = 'none';
      s.shell.style.filter = `hue-rotate(${i * 95}deg) saturate(1)`;
      s.card.textContent = question.options[i];
      s.cardBox.style.transform = 'scale(0.1)';
      s.cardBox.style.opacity = '0';
      s.ring.style.opacity = '0';
    });

    // the train's reveal beat: cards pop onto the shells one at a time
    revealStep = 0;
    later(() => {
      for (let step = 1; step <= 3; step++) {
        later(() => {
          revealStep = step;
          const s = shells[step - 1];
          s.cardBox.style.transform = 'scale(1)';
          s.cardBox.style.opacity = '1';
        }, (step - 1) * 180);
      }
    }, 700);
  }

  // ---- the hold ------------------------------------------------------------
  function beginHold(i) {
    holdToken += 1;
    holding = i;
    ringIndex = i;
    holdProgress = 1;
    lastTick = 4;
    Sound.play('tap');          // the card is chosen; the rocket speaks later
    Haptics.light();
    const s = shells[i];
    s.wrap.style.transform = 'translate(-50%,-50%) translateY(0px) scale(1.08)';
    s.ring.style.transition = 'none';
    s.ring.style.opacity = '1';
    s.ring.style.strokeDasharray = '100 100';
    s.ring.style.stroke = ringColor(1);
  }

  function endHold() {
    if (holding == null) return;
    const i = holding;
    const token = ++holdToken;
    holding = null;
    const s = shells[i];
    s.wrap.style.transform = 'translate(-50%,-50%) translateY(0px) scale(1)';
    s.shell.style.transition = `transform 0.25s ${SPRING}`;
    s.shell.style.transform = 'none';

    if (holdProgress > 0.9) {
      // a quick TAP: act out a 0.2s hold — the ring dips visibly and
      // springs back, teaching the mechanic
      s.ring.style.transition = 'stroke-dasharray 0.14s ease-out';
      s.ring.style.strokeDasharray = '80 100';
      holdProgress = 0.8;
      later(() => {
        if (holdToken !== token || holding != null) return;
        s.ring.style.transition = `stroke-dasharray 0.4s ${SPRING}`;
        s.ring.style.strokeDasharray = '100 100';
        holdProgress = 1;
        later(() => {
          if (holdToken !== token || holding != null) return;
          s.ring.style.transition = 'opacity 0.25s ease-out';
          s.ring.style.opacity = '0';
          ringIndex = null;
        }, 550);
      }, 170);
    } else {
      // let go mid-fuse — spring back to full, then fade: the
      // dip-and-refill IS the "keep holding" lesson
      s.ring.style.transition = `stroke-dasharray 0.35s ${SPRING}`;
      s.ring.style.strokeDasharray = '100 100';
      holdProgress = 1;
      later(() => {
        if (holdToken !== token || holding != null) return;
        s.ring.style.transition = 'opacity 0.25s ease-out';
        s.ring.style.opacity = '0';
        ringIndex = null;
      }, 450);
    }
  }

  // ---- ignition ------------------------------------------------------------
  function igniteShell(i) {
    if (!question || locked) return;
    holding = null;
    ringIndex = null;
    holdProgress = 1;
    const s = shells[i];
    s.ring.style.opacity = '0';
    s.wrap.style.transform = 'translate(-50%,-50%) translateY(0px) scale(1)';
    s.shell.style.transition = 'none';
    s.shell.style.transform = 'none';
    const rt = (performance.now() - dealtAt) / 1000;

    if (i === question.correctIndex) {
      // UP it goes — and it STAYS gone. Apex explosion, then the sky show.
      locked = true;
      launched = i;
      Sound.play('rocket');
      Haptics.heavy();
      s.wrap.style.transition = 'transform 0.45s ease-in, opacity 0.45s ease-in';
      s.wrap.style.transform = `translate(-50%,-50%) translateY(${-H * 0.9}px) scale(1)`;
      s.wrap.style.opacity = '0';
      later(() => {
        fireApexBurst(i);
        engine.answered(true, rt);
        runFinale();
        questionNum += 1;
        if (questionNum >= engine.targetCorrect) {
          // MUHTEŞEM! lands the moment the sky show starts — banner
          // and bursts are one beat
          showBanner('MUHTEŞEM!');
          engine.finishGame({ won: true, bannerText: 'MUHTEŞEM!' });
        } else {
          later(() => {
            if (engine.phase === 'playing' && !engine.runEnding) deal();
          }, 2100);
        }
      }, 430);
    } else {
      // no bang, no smoke — it just slumps, and the O says the rest
      spent.add(i);
      // the dud slump: squashed down on its stick, leaning tiredly, drained
      s.shell.style.transition = `transform 0.4s ${SPRING}, filter 0.4s`;
      s.shell.style.transform = 'rotate(5deg) scale(1.06, 0.80)';
      s.shell.style.filter = `hue-rotate(${i * 95}deg) saturate(0.25)`;
      // its card puffs away train-style
      s.cardBox.style.transform = 'scale(0.1)';
      s.cardBox.style.opacity = '0';
      showMiss(i);
      engine.answered(false, rt);   // life, streak, red-O sfx live here
    }
  }

  // the O lands ON the firework that fizzled
  function showMiss(i) {
    const mark = el('div', {
      position: 'absolute', left: `${shellX(i)}px`, top: `${shellY}px`,
      transform: 'translate(-50%,-50%) translateY(0px) scale(0.3)',
      fontSize: '72px', fontWeight: '900', color: '#d9302c',
      textShadow: '0 3px 6px rgba(0,0,0,0.4)',
      transition: `transform 0.25s ${SPRING}, opacity 0.2s`,
    }, verdictLayer);
    mark.textContent = 'O';
    requestAnimationFrame(() => mark.style.transform = 'translate(-50%,-50%) translateY(0px) scale(1)');
    later(() => { mark.style.opacity = '0'; later(() => mark.remove(), 220); }, 800);
  }

  function showBanner(text) {
    bannerPill(text, bannerLayer);
  }

  // ---- the sky show --------------------------------------------------------
  // FireworkBurstView: a blurred flash + 12 sparks flying out with a little
  // gravity droop, all fading over 1.1s — driven off the scene clock so the
  // pause sheet freezes the sky mid-bloom.
  function spawnBurst(xf, yf, color, scale) {
    const root = el('div', {
      position: 'absolute', left: `${xf * W}px`, top: `${yf * H}px`,
      width: '0', height: '0', pointerEvents: 'none',
    }, burstLayer);
    const flashSize = 26 * scale;
    const flash = el('div', {
      position: 'absolute', width: `${flashSize}px`, height: `${flashSize}px`,
      marginLeft: `${-flashSize / 2}px`, marginTop: `${-flashSize / 2}px`,
      borderRadius: '50%', background: color, filter: 'blur(3px)',
    }, root);
    const sparks = [];
    const sparkSize = 7 * scale;
    for (let i = 0; i < 12; i++) {
      sparks.push(el('div', {
        position: 'absolute', width: `${sparkSize}px`, height: `${sparkSize}px`,
        marginLeft: `${-sparkSize / 2}px`, marginTop: `${-sparkSize / 2}px`,
        borderRadius: '50%', background: color,
      }, root));
    }
    bursts.push({ root, flash, sparks, scale, born: sceneT });
  }

  // the big first bang where the shell burst — larger than the show bursts
  function fireApexBurst(i) {
    Sound.play('firework');
    burstID += 1;
    spawnBurst(shellXf[i], 0.22, PALETTE[burstID % PALETTE.length], 2.1);
  }

  // the sky fills in the ANSWER'S OWN LAYOUT: bursts bloom column by column
  // over where the three answer cards sat, sweeping upward row by row
  function runFinale() {
    const cols = [0.20, 0.50, 0.80];        // the answer-card columns
    const rows = [0.30, 0.20, 0.11];        // low to high
    let i = 0;
    for (const row of rows) {
      for (const col of cols) {
        const idx = i;
        later(() => {
          if (torn) return;
          spawnBurst(col, row, PALETTE[idx % PALETTE.length], 1.3);
          Haptics.light();
        }, idx * 150);
        i += 1;
      }
    }
  }

  // ---- the 60fps heart: fuse drain, shell shake, label pulse, burst show ---
  let raf = 0, lastNow = performance.now();
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - lastNow) / 1000);
    lastNow = now;
    if (!engine.paused) sceneT += dt;

    // the fuse burns only while held (and the world isn't paused)
    if (holding != null && !engine.paused) {
      holdProgress = Math.max(0, holdProgress - dt / HOLD_DURATION);
      const s = shells[holding];
      s.ring.style.transition = 'none';
      s.ring.style.strokeDasharray = `${Math.max(0.1, holdProgress * 100)} 100`;
      s.ring.style.stroke = ringColor(holdProgress);
      // rumbling ticks as the fuse burns down
      const tick = Math.floor(holdProgress * 4);
      if (tick < lastTick) { lastTick = tick; Haptics.light(); }
      // the shake winds up as the ring drains
      const intensity = 1 - holdProgress;
      const shakeX = Math.sin(sceneT * 46) * (3 + intensity * 12);
      const tilt = Math.sin(sceneT * 39) * (1 + intensity * 6);
      s.shell.style.transition = 'none';
      s.shell.style.transform = `translateX(${shakeX}px) rotate(${tilt}deg)`;
      if (holdProgress <= 0) igniteShell(holding);
    }

    // BASILI TUT, FIRLAT pulses in the sky until the child actually holds a shell
    const showLabel = question && !locked && holding == null && launched == null
      && engine.phase === 'playing' && !engine.runEnding;
    holdLabel.style.display = showLabel ? 'block' : 'none';
    if (showLabel) {
      holdLabel.style.opacity = String(0.45 + 0.55 * (0.5 + 0.5 * Math.sin(sceneT * 4)));
    }

    // the sky bursts bloom on the scene clock
    for (let b = bursts.length - 1; b >= 0; b--) {
      const burst = bursts[b];
      const u = Math.min(1, (sceneT - burst.born) / 1.1);
      const e = 1 - Math.pow(1 - u, 2);      // easeOut
      burst.flash.style.transform = `scale(${0.4 + e * 1.6})`;
      burst.flash.style.opacity = String(0.9 * (1 - e));
      const sizeF = (7 - 4 * e) / 7;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const dist = (14 + 92 * e) * burst.scale;
        const gx = Math.cos(a) * dist;
        const gy = Math.sin(a) * dist + 14 * e * e * burst.scale;
        const sp = burst.sparks[i];
        sp.style.transform = `translate(${gx}px, ${gy}px) scale(${sizeF})`;
        sp.style.opacity = String(1 - e);
      }
      if (u >= 1) { burst.root.remove(); bursts.splice(b, 1); }
    }
  }

  deal();
  raf = requestAnimationFrame(frame);

  return () => {
    torn = true;
    cancelAnimationFrame(raf);
    timeouts.forEach(clearTimeout);
    timeouts.clear();
    window.removeEventListener('pointerup', onRelease);
    window.removeEventListener('pointercancel', onRelease);
    unsub();
  };
}
