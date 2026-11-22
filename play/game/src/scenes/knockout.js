//
// knockout.js — port of KnockoutView.swift
//
// First-person boxing. Two answers ride the rival's gloves; tap the LEFT
// half of the screen to throw a left at the left answer, RIGHT half for the
// right. Land the right answer and he staggers; pick wrong — or let the
// question's countdown (the stroke depleting around the prompt card) expire —
// and HE punches: red sting, screen shake, O on the card, he scores. First
// to targetCorrect hits wins: NAKAVT! His side filling first is a TKO —
// the bout just ends, the lost lives were the price.
//

import { el, img, heartsRow, pauseButton, stageSize } from '../main.js';
import { Sound, Haptics } from '../audio.js';

const W = 390;

// KOLayout, verbatim (screen fractions → stage px; H-derived anchors live
// inside knockout — mount-time H)
const boxerAspect = 1.49;
const boxerW = W * 1.12;
const gloveW = W * 0.60;

const CREAM = '#faf5e6', INK = '#332920', GOLD = '#cc9e47';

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

export function knockout(engine) {
  const { H } = stageSize();
  const boxerCenter = { x: W * 0.50, y: H * 0.67 };
  const boxerBottom = boxerCenter.y + boxerW * boxerAspect / 2;
  const cardAnchor = side => side === 0
    ? { x: W * 0.21, y: H * 0.565 }
    : { x: W * 0.79, y: H * 0.505 };
  const promptCenter = { x: W * 0.50, y: H * 0.20 };
  const gloveRest = side => side === 0
    ? { x: W * 0.22, y: H * 0.955 }
    : { x: W * 0.78, y: H * 0.955 };

  // koQuestionLimit: round 1 ≈ 12.6s per question, floor 5.4s
  const limit = Math.max(5.4, 13.8 - 1.2 * engine.round);

  let question = null;
  let questionEls = [];        // prompt card + answer cards, removed together
  let ringEl = null;           // countdown stroke around the prompt
  let timeRemaining = limit;
  let locked = true;           // punch recorded — the clock stops HERE
  let hisHits = 0;
  let spawnedAt = 0;
  let finished = false;
  let jx = 0, jy = 0;          // impact rattle riding the sway
  const timeouts = new Set();
  const later = (fn, ms) => {
    const id = setTimeout(() => { timeouts.delete(id); fn(); }, ms);
    timeouts.add(id);
    return id;
  };

  // ---- scene (everything the hit-shake pans; black strip shows behind) ---
  const sceneEl = el('div', { position: 'absolute', inset: '0', background: '#000' });
  img('BoxingBackground', {
    position: 'absolute', inset: '0', width: '100%', height: '100%', objectFit: 'cover',
  }, sceneEl);
  // top scrim so the HUD reads
  el('div', {
    position: 'absolute', left: '0', right: '0', top: '0', height: `${H * 0.22}px`,
    background: 'linear-gradient(rgba(0,0,0,0.40), transparent)', pointerEvents: 'none',
  }, sceneEl);

  // ---- the rival: soft canvas shadow + nested transform layers -----------
  const shadowEl = el('div', {
    position: 'absolute', left: `${boxerCenter.x}px`, top: `${boxerBottom - H * 0.015}px`,
    width: `${boxerW * 0.66}px`, height: `${H * 0.04}px`,
    marginLeft: `${-boxerW * 0.33}px`, marginTop: `${-H * 0.02}px`,
    background: 'rgba(0,0,0,0.30)', borderRadius: '50%', filter: 'blur(14px)',
  }, sceneEl);
  const rivalPos = el('div', {
    position: 'absolute', left: `${boxerCenter.x}px`, top: `${boxerCenter.y}px`,
    width: '0', height: '0', zIndex: 1,
  }, sceneEl);
  const swayEl = el('div', { position: 'absolute', left: '0', top: '0' }, rivalPos);   // rAF bob/weave/jitter
  const fxEl = el('div', {                                                             // stagger/lunge/finish (CSS transitions)
    position: 'absolute',
    left: `${-boxerW / 2}px`, top: `${-boxerW * boxerAspect / 2}px`,
    width: `${boxerW}px`, height: `${boxerW * boxerAspect}px`,
    transformOrigin: '50% 100%',
    transition: 'transform 0.32s cubic-bezier(0.34,1.56,0.64,1), filter 0.2s',
  }, swayEl);
  img('PropBoxer', {
    width: '100%', height: '100%', objectFit: 'contain',
    filter: 'drop-shadow(0 12px 16px rgba(0,0,0,0.35))',
  }, fxEl);

  // fx state → one transform string
  let fx = { scale: 1, rot: 0, dy: 0, bright: false };
  function applyFx() {
    fxEl.style.transform =
      `translateY(${fx.dy}px) rotate(${fx.rot}deg) scale(${fx.scale})`;
    fxEl.style.filter = fx.bright ? 'brightness(1.6)' : 'none';
  }

  // ---- layers ------------------------------------------------------------
  const qLayer = el('div', { position: 'absolute', inset: '0', zIndex: 2, pointerEvents: 'none' }, sceneEl);
  const burstLayer = el('div', { position: 'absolute', inset: '0', zIndex: 3, pointerEvents: 'none' }, sceneEl);

  // ---- YOUR gloves, first person, bottom corners -------------------------
  const gloves = [0, 1].map(side => {
    const rest = gloveRest(side);
    const wrap = el('div', {   // punch offset (CSS transition)
      position: 'absolute', left: `${rest.x}px`, top: `${rest.y}px`,
      width: '0', height: '0', zIndex: 4, pointerEvents: 'none',
    }, sceneEl);
    const sway = el('div', { position: 'absolute', left: '0', top: '0' }, wrap);   // rAF sway
    const im = img('PropGlove', {
      position: 'absolute',
      left: `${-gloveW / 2}px`, top: `${-gloveW / 2}px`, width: `${gloveW}px`,
      objectFit: 'contain',
      transform: `scaleX(${side === 0 ? -1 : 1}) rotate(${side === 0 ? 6 : 6}deg)`,
      filter: 'drop-shadow(0 8px 12px rgba(0,0,0,0.4))',
    }, sway);
    // (mirrored left glove: scaleX(-1) flips the +6deg into the -6deg lean)
    return { wrap, sway, im };
  });

  // he tagged you — red sting
  const flashEl = el('div', {
    position: 'absolute', inset: '0', background: 'rgb(232,71,79)',
    opacity: '0', transition: 'opacity 0.10s ease-out', zIndex: 5, pointerEvents: 'none',
  }, sceneEl);

  const verdictLayer = el('div', { position: 'absolute', inset: '0', zIndex: 6, pointerEvents: 'none' }, sceneEl);
  const bannerLayer = el('div', { position: 'absolute', inset: '0', zIndex: 7, pointerEvents: 'none' }, sceneEl);

  // ---- HUD: hearts + old-school VS bar (first to target fills a side) ----
  let hearts = heartsRow(engine.lives, engine.startingLives);
  pauseButton();
  const vsWrap = el('div', {
    position: 'absolute', top: '56px', left: '50%', transform: 'translateX(-50%)',
    maxWidth: '300px', width: '76%', display: 'flex', alignItems: 'center', gap: '6px',
    padding: '6px 10px', borderRadius: '999px', background: 'rgba(0,0,0,0.38)',
    border: '2px solid rgba(217,179,89,0.8)', zIndex: 40, pointerEvents: 'none',
  });
  const mineRow = el('div', { display: 'flex', gap: '3px', flex: '1' }, vsWrap);
  const vsLabel = el('div', {
    fontSize: '13px', fontWeight: '900', color: 'rgba(255,255,255,0.95)',
    textShadow: '0 1px 2px rgba(0,0,0,0.5)',
  }, vsWrap);
  vsLabel.textContent = 'VS';
  const hisRow = el('div', { display: 'flex', gap: '3px', flex: '1' }, vsWrap);
  const cells = { mine: [], his: [] };
  for (let i = 0; i < engine.targetCorrect; i++) {
    for (const key of ['mine', 'his']) {
      cells[key].push(el('div', {
        flex: '1', height: '12px', borderRadius: '3px',
        background: 'rgba(255,255,255,0.22)', border: '1px solid rgba(0,0,0,0.25)',
        transition: 'background 0.25s',
      }, key === 'mine' ? mineRow : hisRow));
    }
  }
  function updateHUD() {
    hearts.remove();
    hearts = heartsRow(engine.lives, engine.startingLives);
    // your hits march in from the left (teal), his from the right (red)
    cells.mine.forEach((c, i) =>
      c.style.background = i < engine.correctCount ? '#29a08f' : 'rgba(255,255,255,0.22)');
    cells.his.forEach((c, i) =>
      c.style.background = i >= engine.targetCorrect - hisHits ? '#c9453d' : 'rgba(255,255,255,0.22)');
  }
  const unsub = engine.onChange(updateHUD);

  // ---- tap anywhere: left half throws the left hand ----------------------
  const tapLayer = el('div', { position: 'absolute', inset: '0', zIndex: 20 });
  tapLayer.addEventListener('pointerdown', e => {
    const rect = tapLayer.getBoundingClientRect();
    throwPunch((e.clientX - rect.left) / rect.width < 0.5 ? 0 : 1);
  });

  // ---- questions ---------------------------------------------------------

  function spawnQuestion() {
    if (finished || engine.phase !== 'playing') return;
    question = engine.makeChoiceQuestion(2);   // TWO answers riding his gloves
    timeRemaining = limit + 0.3;               // grace for the card pop-in
    spawnedAt = performance.now();
    locked = false;
    questionEls = [];

    // the equation prompt floats above his head, countdown depleting around it
    const prompt = el('div', {
      position: 'absolute', left: `${promptCenter.x}px`, top: `${promptCenter.y}px`,
      transform: 'translate(-50%,-50%) rotate(-1.5deg) scale(0.6)', opacity: '0',
      padding: '10px 20px', borderRadius: '12px', background: CREAM,
      border: '2px solid rgba(115,89,64,0.35)',
      fontSize: '30px', fontWeight: '900', color: INK, whiteSpace: 'nowrap',
      fontVariantNumeric: 'tabular-nums',
      boxShadow: '0 5px 6px rgba(0,0,0,0.3)',
      transition: 'transform 0.28s cubic-bezier(0.34,1.56,0.64,1), opacity 0.22s',
    }, qLayer);
    prompt.textContent = `${question.promptText} = ?`;
    // countdown stroke, yellow at full time → red as it runs out
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    Object.assign(svg.style, { position: 'absolute', inset: '0', overflow: 'visible' });
    ringEl = document.createElementNS(svgNS, 'rect');
    ringEl.setAttribute('rx', '12');
    ringEl.setAttribute('fill', 'none');
    ringEl.setAttribute('stroke-width', '5');
    ringEl.setAttribute('stroke-linecap', 'round');
    ringEl.setAttribute('pathLength', '100');
    svg.appendChild(ringEl);
    prompt.appendChild(svg);
    const sizeRing = () => {
      ringEl.setAttribute('x', '0'); ringEl.setAttribute('y', '0');
      ringEl.setAttribute('width', String(prompt.offsetWidth));
      ringEl.setAttribute('height', String(prompt.offsetHeight));
    };
    sizeRing();
    updateRing();

    // answer cards riding his gloves
    const cards = [0, 1].map(side => {
      const a = cardAnchor(side);
      const card = el('div', {
        position: 'absolute', left: `${a.x}px`, top: `${a.y}px`,
        transform: 'translate(-50%,-50%) scale(0.2)', opacity: '0',
        padding: '12px 22px', borderRadius: '14px', background: CREAM,
        border: `4px solid ${GOLD}`,
        fontSize: '36px', fontWeight: '900', color: INK,
        fontVariantNumeric: 'tabular-nums',
        boxShadow: '0 6px 8px rgba(0,0,0,0.35)',
        transition: 'transform 0.28s cubic-bezier(0.34,1.56,0.64,1), opacity 0.22s',
      }, qLayer);
      card.textContent = question.options[side];
      return card;
    });

    questionEls = [prompt, ...cards];
    requestAnimationFrame(() => {
      sizeRing();
      prompt.style.transform = 'translate(-50%,-50%) rotate(-1.5deg) scale(1)';
      prompt.style.opacity = '1';
      cards.forEach(c => { c.style.transform = 'translate(-50%,-50%) scale(1)'; c.style.opacity = '1'; });
    });
  }

  function updateRing() {
    if (!ringEl) return;
    const f = Math.max(0, Math.min(1, timeRemaining / limit));
    const t = 1 - f;
    ringEl.setAttribute('stroke',
      `rgb(${Math.round(250 - 26 * t)}, ${Math.round(184 - 133 * t)}, 38)`);
    ringEl.setAttribute('stroke-dasharray', `${Math.max(0.1, f * 100)} 100`);
  }

  // the punched question leaves NOW — prompt and cards animate out together
  function retireQuestion() {
    question = null;
    ringEl = null;
    const els = questionEls;
    questionEls = [];
    els.forEach(e => {
      e.style.transform += ' scale(0.2)';
      e.style.opacity = '0';
    });
    later(() => els.forEach(e => e.remove()), 300);
  }

  // ---- punches -----------------------------------------------------------

  function throwPunch(side) {
    if (locked || finished || engine.paused || engine.phase !== 'playing' || !question) return;
    locked = true;   // punch recorded — the clock stops HERE
    const q = question;
    const correct = side === q.correctIndex;
    const responseTime = (performance.now() - spawnedAt) / 1000;
    const card = cardAnchor(side);
    const rest = gloveRest(side);

    Haptics.light();
    // the jab: glove rockets at the chosen answer
    const wrap = gloves[side].wrap;
    wrap.style.transition = 'transform 0.09s ease-in';
    wrap.style.transform =
      `translate(${(card.x - rest.x) * 0.85}px, ${(card.y - rest.y) * 0.85}px)`;

    later(() => {
      impactBurst(card);
      retireQuestion();

      if (correct) {
        // the jab that landed — alternating so a combo doesn't repeat the thump
        Sound.play(engine.correctCount % 2 === 0 ? 'punch-1' : 'punch-2', 0.5);
        engine.answered(true, responseTime);
        // the jolt is INSTANT — a landed hit snaps him smaller in place
        fxEl.style.transition = 'transform 0.04s linear, filter 0.04s linear';
        fxEl.style.transformOrigin = '50% 50%';
        fx = { scale: 0.93, rot: side === 0 ? 2.5 : -2.5, dy: 0, bright: true };
        applyFx();
        jitterOpponent();
        showVerdict(true, side);
        later(() => {
          fxEl.style.transition = 'transform 0.32s cubic-bezier(0.34,1.56,0.64,1), filter 0.2s';
          fxEl.style.transformOrigin = '50% 100%';
          fx = { scale: 1, rot: 0, dy: 0, bright: false };
          applyFx();
        }, 320);
        if (engine.correctCount >= engine.targetCorrect) { boutWon(); return; }
        // a landed hit keeps the rapid-fire feel: quick crossfade to the next pair
        later(spawnQuestion, 450);
      } else {
        enemyLandsHit(side);
      }
    }, 85);

    // glove snaps home
    later(() => {
      wrap.style.transition = 'transform 0.18s ease-out';
      wrap.style.transform = 'translate(0px, 0px)';
    }, 90);
  }

  // rapid rattle while he's snapped small — the impact ringing through him
  function jitterOpponent() {
    const rattle = [[5, -3], [-5, 2], [4, 2], [-3, -2], [2, 1], [0, 0]];
    rattle.forEach(([x, y], i) => later(() => { jx = x; jy = y; }, i * 35));
  }

  // HE scores — off a wrong punch or an expired question. Lunge, sting, shake.
  // The O lands on the card you punched — or the correct one you missed.
  function enemyLandsHit(verdictSide) {
    hisHits += 1;
    Sound.play('punch-3', 0.5);   // his glove, not yours
    engine.answered(false, limit);   // streak reset, red O sfx, life gone
    showVerdict(false, verdictSide);
    updateHUD();

    // his counter: lunges right into your face
    fxEl.style.transition = 'transform 0.10s ease-out, filter 0.10s ease-out';
    fx = { scale: 1.16, rot: 0, dy: H * 0.03, bright: false };
    applyFx();
    flashEl.style.opacity = '0.45';
    shakeScreen();
    later(() => {
      if (finished) return;
      fxEl.style.transition = 'transform 0.32s cubic-bezier(0.34,1.56,0.64,1), filter 0.2s';
      fx = { scale: 1, rot: 0, dy: 0, bright: false };
      applyFx();
      flashEl.style.opacity = '0';
    }, 380);

    if (engine.lives <= 0) { finished = true; return; }   // runOver owns the exit
    if (hisHits >= engine.targetCorrect) { boutLost(); return; }
    // an O deserves its beat — the longer verdict dwell
    later(spawnQuestion, 650);
  }

  function shakeScreen() {
    [11, -9, 6, -3, 0].forEach((m, i) =>
      later(() => { sceneEl.style.transform = `translateX(${m}px)`; }, i * 50));
  }

  function impactBurst(p) {
    const ring = el('div', {
      position: 'absolute', left: `${p.x}px`, top: `${p.y}px`,
      width: '90px', height: '90px', margin: '-45px 0 0 -45px', borderRadius: '50%',
      background: 'radial-gradient(circle, rgba(255,248,226,0.95) 15%, rgba(255,216,89,0.6) 45%, transparent 70%)',
      transform: 'scale(0.2)', opacity: '1',
      transition: 'transform 0.26s ease-out, opacity 0.26s ease-out',
    }, burstLayer);
    const star = el('div', {
      position: 'absolute', left: `${p.x}px`, top: `${p.y}px`,
      transform: 'translate(-50%,-50%) scale(0.3) rotate(-20deg)',
      fontSize: '52px', color: '#fff8e2', opacity: '1',
      textShadow: '0 0 12px rgba(255,216,89,0.9)',
      transition: 'transform 0.26s ease-out, opacity 0.26s ease-out',
    }, burstLayer);
    star.textContent = '✦';
    requestAnimationFrame(() => {
      ring.style.transform = 'scale(1.4)'; ring.style.opacity = '0';
      star.style.transform = 'translate(-50%,-50%) scale(1.5) rotate(25deg)'; star.style.opacity = '0';
    });
    later(() => { ring.remove(); star.remove(); }, 320);
  }

  // verdict pops ON the answer it belongs to — front and centre at eye level
  function showVerdict(right, side) {
    verdictLayer.innerHTML = '';
    const p = cardAnchor(side);
    const mark = el('div', {
      position: 'absolute', left: `${p.x}px`, top: `${p.y}px`,
      transform: 'translate(-50%,-50%) scale(0.3)',
      fontSize: '72px', fontWeight: '900',
      color: right ? '#2ca24c' : '#d9302c',
      textShadow: '0 3px 6px rgba(0,0,0,0.4)',
      transition: 'transform 0.25s cubic-bezier(0.34,1.56,0.64,1)',
    }, verdictLayer);
    mark.textContent = right ? '✓' : 'O';
    requestAnimationFrame(() => mark.style.transform = 'translate(-50%,-50%) scale(1)');
    later(() => mark.remove(), right ? 450 : 650);
  }

  function showBanner(text) {
    bannerPill(text, bannerLayer);
  }

  // ---- bout ends ---------------------------------------------------------

  function boutWon() {
    finished = true;
    // he takes the final hit and staggers backwards
    later(() => {
      fxEl.style.transition = 'transform 0.55s cubic-bezier(0.3,1.5,0.5,1), filter 0.3s';
      fxEl.style.transformOrigin = '50% 100%';
      fx = { scale: 0.84, rot: -11, dy: -H * 0.015, bright: false };
      applyFx();
    }, 380);
    showBanner('NAKAVT!');
    engine.finishGame({ won: true, bannerText: 'NAKAVT!' });
  }

  // he won — the bout just ends (the lost lives were the price; no extra penalty)
  function boutLost() {
    finished = true;
    later(() => {
      // TKO: he gets right in your face and holds it
      fxEl.style.transition = 'transform 0.3s ease-out, filter 0.3s';
      fx = { scale: 1.28, rot: 0, dy: H * 0.12, bright: false };
      applyFx();
      showBanner('TKO!');
      engine.finishGame({ won: false, bannerText: 'TKO!' });
    }, 420);
  }

  // ---- clocks ------------------------------------------------------------

  // the question countdown: let it expire and he takes the opening
  const timerId = setInterval(() => {
    if (engine.paused || locked || finished || !question || engine.phase !== 'playing') return;
    timeRemaining -= 0.05;
    updateRing();
    if (timeRemaining <= 0) {
      timeRemaining = 0;
      locked = true;
      // dawdled — the O lands on the correct answer: the one you missed
      const side = question.correctIndex;
      retireQuestion();
      enemyLandsHit(side);
    }
  }, 50);

  // constant footwork: bob, weave, never stands still (yours sway too)
  let raf = 0, t = 0, lastNow = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - lastNow) / 1000);
    lastNow = now;
    if (!engine.paused) t += dt;
    const bobX = Math.sin(t * 1.4) * W * 0.022;
    const bobY = Math.sin(t * 2.6) * H * 0.008;
    const weave = Math.sin(t * 1.1) * 2.2;
    swayEl.style.transform = `translate(${bobX + jx}px, ${bobY + jy}px) rotate(${weave}deg)`;
    shadowEl.style.transform = `translateX(${bobX * 0.6}px)`;
    gloves.forEach((g, side) => {
      g.sway.style.transform =
        `translateY(${Math.sin(t * 2.0 + side * 0.9) * H * 0.006}px)`;
    });
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  updateHUD();
  spawnQuestion();

  return () => {
    unsub();
    clearInterval(timerId);
    cancelAnimationFrame(raf);
    timeouts.forEach(clearTimeout);
    timeouts.clear();
  };
}
