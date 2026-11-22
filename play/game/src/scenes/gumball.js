//
// gumball.js — port of GumballView.swift
//
// Gumball Machine — the reward closer, a SHOW: the machine judders, the
// capsules inside jostle, then one gacha ball rolls out of the hole and
// bounces left, another bounces right. Only THEN the question and the two
// answer cards fade in — each dispensed ball wears one candidate. ONE pick:
// the right ball punches boom-boom-BOOM and pops into a prize (KAZANDIN!);
// a wrong pick is a red O, costs a heart, and a fresh question re-deals.
// No clock.
//

import { el, img, heartsRow, pauseButton, stageSize } from '../main.js';
import { Sound, Haptics } from '../audio.js';

const W = 390;

// GumballLayout, verbatim (H-derived rows live inside gumball — mount-time H)
const machineX = W * 0.5;
const mW = W * 0.64;
const mH = mW * 1173 / 664;            // sprite is 664×1173
const holeX = machineX + (0.47 - 0.5) * mW;
const ballRestX = side => W * (side === 0 ? 0.28 : 0.72);
const ballW = W * 0.30;

// the gacha capsules heaped inside the glass dome — offsets from machine
// centre in machine widths, own scale, own hue (domeBalls, verbatim)
const DOME_BALLS = [
  // bottom layer, resting on the curved glass floor
  { x: -0.255, y: -0.075, scale: 0.19,  hue: 20  },
  { x: -0.130, y: -0.010, scale: 0.225, hue: 205 },
  { x:  0.005, y:  0.008, scale: 0.215, hue: 95  },
  { x:  0.140, y: -0.015, scale: 0.205, hue: 275 },
  { x:  0.260, y: -0.080, scale: 0.185, hue: 150 },
  // middle layer, nestled into the gaps
  { x: -0.185, y: -0.140, scale: 0.205, hue: 315 },
  { x: -0.055, y: -0.120, scale: 0.235, hue: 60  },
  { x:  0.080, y: -0.135, scale: 0.20,  hue: 240 },
  { x:  0.200, y: -0.155, scale: 0.185, hue: 340 },
  // top of the heap
  { x: -0.095, y: -0.240, scale: 0.195, hue: 130 },
  { x:  0.045, y: -0.250, scale: 0.20,  hue: 0   },
];

// its own prize universe, nothing shared (GumballPrizeKind, verbatim)
const PRIZES = [
  'GumballPrizeKeyring', 'GumballPrizeSquishy', 'GumballPrizeBouncyBall',
  'GumballPrizeFigure', 'GumballPrizePin', 'GumballPrizeBracelet',
  'GumballPrizeStickers', 'GumballPrizeRing',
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

export function gumball(engine) {
  const { H } = stageSize();
  const promptY = H * 0.185;
  const machineY = H * 0.50;
  const holeY = machineY + 0.636 * mW;
  const ballRestY = H * 0.745;
  const chipY = H * 0.878;

  let torn = false;
  let winnerLatched = false;    // celebrationLatched — survives banner clears
  let clock = 0;                // scene seconds; frozen while paused
  const events = [];            // pause-aware scheduled beats
  const schedule = (delay, fn) => events.push({ at: clock + delay, fn });

  let question = null;
  let prize = PRIZES[0];
  let locked = false;
  let ready = false;
  let revealStep = 0;
  let shaking = false;
  let dealtAt = 0;              // itemSpawnedAt, on the scene clock

  // ---- static scenery ----------------------------------------------------
  img('GumballBackground', {
    position: 'absolute', inset: '0', width: '100%', height: '100%', objectFit: 'cover',
  });

  // ---- the machine and its dome full of capsules — judders as one --------
  const machineWrap = el('div', {
    position: 'absolute', left: `${machineX - mW / 2}px`, top: `${machineY - mH / 2}px`,
    width: `${mW}px`, height: `${mH}px`,
    transformOrigin: '50% 100%', pointerEvents: 'none',
  });
  img('GumballMachine', { position: 'absolute', inset: '0', width: '100%', height: '100%', objectFit: 'contain' }, machineWrap);
  const domeImgs = DOME_BALLS.map((b, i) => img('GumballCapsule', {
    position: 'absolute',
    left: `${mW / 2 + b.x * mW}px`, top: `${mH / 2 + b.y * mW}px`,
    width: `${mW * b.scale}px`,
    transform: `translate(-50%,-50%) rotate(${i * 47}deg)`,   // each tipped its own way
    filter: `hue-rotate(${b.hue}deg)`,                        // one sprite, a jumble of colours
  }, machineWrap));
  // glass shine over the balls so they read as INSIDE the dome
  el('div', {
    position: 'absolute',
    left: `${mW / 2 - 0.12 * mW - mW * 0.19}px`, top: `${mH / 2 - 0.42 * mW - mW * 0.14}px`,
    width: `${mW * 0.38}px`, height: `${mW * 0.28}px`, borderRadius: '50%',
    background: 'linear-gradient(135deg, rgba(255,255,255,0.30), rgba(255,255,255,0.02))',
  }, machineWrap);

  // ---- per-question layer (dispensed balls, prompt, chips, verdict) ------
  const layer = el('div', { position: 'absolute', inset: '0' });
  let capsuleWraps = [], capsuleImgs = [], restSpin = [-720, 720];

  // ---- HUD (hidden the moment KAZANDIN! takes over)
  let hearts = heartsRow(engine.lives, engine.startingLives);
  const pauseBtn = pauseButton();
  const unsub = engine.onChange(() => {
    if (torn) return;
    hearts.remove();
    hearts = heartsRow(engine.lives, engine.startingLives);
    if (winnerLatched) hearts.style.display = 'none';
  });

  // ---- the question: the claw's nemesis fact worn gumball-style ----------
  // (spawnGumballQuestion, verbatim maths — no per-run nemesis stats on web,
  // so the fact is the Swift fallback draw: 2…cap × cap)
  function makeQuestion() {
    const cap = engine.tableCap;
    const t = 2 + Math.floor(Math.random() * (cap - 1));
    const m = cap;
    // working BACKWARDS from the product is the harder ask — below 50% the
    // gumball asks the plain product instead
    if (engine.skill >= 0.50) {
      let wrong = m + [1, -1, 2][Math.floor(Math.random() * 3)];
      if (wrong < 1 || wrong === m) wrong = m + 1;
      return koQuestion(t, m, m, [wrong, m - 1, m + 1], `${t} × ? = ${t * m}`);
    }
    const product = t * m;
    let wrong = product + [1, -1, t, -t][Math.floor(Math.random() * 4)];
    if (wrong < 1 || wrong === product) wrong = product + t;
    return koQuestion(t, m, product, [wrong, product + t, product - t], `${t} × ${m} = ?`);
  }

  // koQuestion, verbatim: correct + first valid distractors, 2 options
  function koQuestion(a, b, correct, distractors, prompt) {
    const options = [correct];
    for (const c of distractors) {
      if (c > 0 && !options.includes(c) && options.length < 2) options.push(c);
    }
    while (options.length < 2) options.push(Math.max(...options) + 1);
    options.sort(() => Math.random() - 0.5);
    return { a, b, options, correctIndex: options.indexOf(correct), prompt };
  }

  // ---- choreography: shake, jostle, dispense left, dispense right, then
  // question + cards (runChoreography, verbatim beats)
  function deal() {
    events.length = 0;            // stale beats from the last visit die here
    layer.innerHTML = '';
    capsuleWraps = []; capsuleImgs = [];
    locked = false;
    ready = false;
    revealStep = 0;
    shaking = false;
    question = makeQuestion();
    engine.lastFact = { a: question.a, b: question.b };   // stats attribution
    prize = PRIZES[Math.floor(Math.random() * PRIZES.length)];
    dealtAt = clock;
    restSpin = [-720 + (Math.random() * 100 - 50), 720 + (Math.random() * 100 - 50)];

    // the two dispensed balls, parked in the hole until their pop
    for (let side = 0; side < 2; side++) {
      const wrap = el('div', {
        position: 'absolute', left: `${holeX}px`, top: `${holeY}px`,
        width: '0px', height: '0px', opacity: '0', cursor: 'pointer', zIndex: 5,
        transition: 'left 0.62s cubic-bezier(0.34,1.56,0.64,1), top 0.62s cubic-bezier(0.34,1.56,0.64,1), opacity 0.2s',
      }, layer);
      const ball = img('GumballCapsule', {
        position: 'absolute', left: '0px', top: '0px', width: `${ballW}px`,
        transform: 'translate(-50%,-50%) rotate(0deg) scale(1)',
        transition: 'transform 0.62s cubic-bezier(0.34,1.56,0.64,1)',
        filter: side === 0 ? 'none' : 'hue-rotate(155deg)',   // two liveries, one sprite
      }, wrap);
      wrap.onclick = () => pick(side);
      capsuleWraps.push(wrap); capsuleImgs.push(ball);
    }

    // question card — hidden until the balls are out
    const prompt = el('div', {
      position: 'absolute', left: `${W / 2}px`, top: `${promptY}px`,
      transform: 'translate(-50%,-50%) scale(0.6)', opacity: '0',
      padding: '10px 20px', borderRadius: '12px',
      background: '#faf5e6', border: '2px solid rgba(115,89,64,0.35)',
      boxShadow: '0 5px 6px rgba(0,0,0,0.3)',
      fontSize: '34px', fontWeight: '900', color: '#33291f',
      fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap',
      transition: 'transform 0.3s cubic-bezier(0.34,1.56,0.64,1), opacity 0.25s',
      zIndex: 6,
    }, layer);
    prompt.textContent = question.prompt;

    // answer cards on the floor row, dealt train-style
    const chips = [0, 1].map(side => {
      const chip = el('button', {
        position: 'absolute', left: `${ballRestX(side) - 55}px`, top: `${chipY - 34}px`,
        width: '110px', height: '68px', borderRadius: '16px',
        border: '3px solid #d9b26a', background: '#fdf3dc',
        fontSize: '28px', fontWeight: '900', color: '#3d2413',
        fontFamily: 'inherit', cursor: 'pointer',
        boxShadow: '0 4px 6px rgba(0,0,0,0.25)',
        transform: 'scale(0.3)', opacity: '0',
        transition: 'transform 0.3s cubic-bezier(0.34,1.56,0.64,1), opacity 0.2s',
        zIndex: 6,
      }, layer);
      chip.textContent = question.options[side];
      chip.onclick = () => pick(side);
      return chip;
    });

    // a settled beat before the machine wakes up
    schedule(0.6, () => { shaking = true; Sound.play('shake'); });
    schedule(2.0, () => {           // 0.6 + 1.4 of juddering
      shaking = false;
      Sound.play('pop');
      Haptics.heavy();
      dispense(0);
    });
    schedule(2.65, () => { Sound.play('pop'); Haptics.heavy(); dispense(1); });
    schedule(3.35, () => {
      ready = true;
      dealtAt = clock;              // the pick clock runs from the reveal
      prompt.style.transform = 'translate(-50%,-50%) scale(1)';
      prompt.style.opacity = '1';
      for (let step = 0; step < 2; step++) {
        schedule(step * 0.18, () => {
          revealStep = step + 1;
          chips[step].style.transform = 'scale(1)';
          chips[step].style.opacity = '1';
        });
      }
    });
  }

  // out of the hole, tumbling, bouncing up against the machine's lower body
  function dispense(side) {
    const wrap = capsuleWraps[side];
    wrap.style.opacity = '1';
    wrap.style.left = `${ballRestX(side)}px`;
    wrap.style.top = `${ballRestY}px`;
    capsuleImgs[side].style.transform =
      `translate(-50%,-50%) rotate(${restSpin[side]}deg) scale(1)`;   // lands at its own tilt
  }

  // ---- ONE pick ----------------------------------------------------------
  function pick(side) {
    if (!ready || revealStep < side + 1 || locked || engine.paused) return;
    locked = true;
    const rt = clock - dealtAt;
    Sound.play('tap');
    Haptics.light();
    runBallPunch(side, side === question.correctIndex, rt);
  }

  // the picked ball's boom-boom-BOOM, matching the safe: two building
  // punches that pop back, then a third that swells biggest. A correct
  // pick HOLDS big while the prize takes over; a wrong one springs back.
  // The reveal lands on the third punch's peak (0.74s).
  function runBallPunch(side, correct, rt) {
    const ball = capsuleImgs[side];
    const setScale = (s, transition) => {
      ball.style.transition = transition;
      ball.style.transform = `translate(-50%,-50%) rotate(${restSpin[side]}deg) scale(${s})`;
    };
    [1.14, 1.20].forEach((s, i) => {
      schedule(i * 0.32, () => { setScale(s, 'transform 0.08s ease-out'); Haptics.light(); });
      schedule(i * 0.32 + 0.09, () => setScale(1, 'transform 0.20s cubic-bezier(0.34,1.56,0.64,1)'));
    });
    schedule(0.64, () => { setScale(1.5, 'transform 0.12s ease-out'); Haptics.heavy(); });
    schedule(0.74, () => reveal(side, correct, rt));
  }

  function reveal(side, correct, rt) {
    if (correct) {
      // right → the ball holds big and bursts into its prize
      engine.answered(true, rt);
      engine.wonPrize(prize);
      showCelebration(prize);
      engine.finishGame({ won: true, bannerText: 'KAZANDIN!' });
      return;
    }
    // wrong → red O over the picked ball; the life goes in answered()
    engine.answered(false, rt);
    showMiss(side);
    schedule(0.14, () => {
      capsuleImgs[side].style.transition = 'transform 0.30s cubic-bezier(0.34,1.56,0.64,1)';
      capsuleImgs[side].style.transform =
        `translate(-50%,-50%) rotate(${restSpin[side]}deg) scale(1)`;
    });
    // single-shot closer on iOS ends the visit; the web build, claw-style,
    // shakes up a fresh question until the prize is won (or hearts run out)
    schedule(1.2, () => {
      // iOS ends the visit on a wrong pick — one shot at the machine
      if (!torn && engine.phase === 'playing' && !engine.runEnding) {
        engine.finishGame({ won: false, bannerText: null });
      }
    });
  }

  // the red O lands just above the picked ball (VerdictOverlay position)
  function showMiss(side) {
    const mark = el('div', {
      position: 'absolute', left: `${ballRestX(side)}px`, top: `${ballRestY - H * 0.03}px`,
      transform: 'translate(-50%,-50%) scale(0.3)',
      fontSize: '64px', fontWeight: '900', color: '#d9302c',
      textShadow: '0 3px 6px rgba(0,0,0,0.4)',
      transition: 'transform 0.25s cubic-bezier(0.34,1.56,0.64,1)',
      pointerEvents: 'none', zIndex: 30,
    }, layer);
    mark.textContent = 'O';
    requestAnimationFrame(() => mark.style.transform = 'translate(-50%,-50%) scale(1)');
  }

  // KAZANDIN! — rotating ray burst + the prize pops HUGE into view. Latched:
  // the celebration survives the engine clearing the banner mid-crossfade.
  let celebrationRays = null;
  function showCelebration(kind) {
    winnerLatched = true;
    hearts.style.display = 'none';
    pauseBtn.style.display = 'none';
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
    const prizeImg = img(kind, {
      position: 'absolute', left: `${W / 2}px`, top: `${H * 0.42}px`, width: `${W * 0.62}px`,
      transform: 'translate(-50%,-50%) scale(0.1)', opacity: '0',
      filter: 'drop-shadow(0 12px 18px rgba(0,0,0,0.35))',
      transition: 'transform 0.45s cubic-bezier(0.34,1.7,0.64,1), opacity 0.2s',
    }, overlay);
    requestAnimationFrame(() => {
      prizeImg.style.transform = 'translate(-50%,-50%) scale(1)';
      prizeImg.style.opacity = '1';
    });
    // a prize win puts the pill low, under the centred prize
    bannerPill('KAZANDIN!', overlay, H * 0.82);
  }

  // ---- frame loop: the scene clock, the judder, the jostle ---------------
  let raf = 0, last = performance.now();
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    if (engine.paused) return;      // the pause sheet freezes the machine mid-judder
    clock += dt;

    // fire due beats (a fired beat may reschedule — snapshot first)
    for (let i = events.length - 1; i >= 0; i--) {
      if (events[i].at <= clock) {
        const [ev] = events.splice(i, 1);
        ev.fn();
      }
    }

    // machine judder + tilt, anchored at its base (MachineWithBalls, verbatim)
    const judder = shaking ? Math.sin(clock * 42) * 5 : 0;
    const tilt = shaking ? Math.sin(clock * 33) * 1.6 : 0;
    machineWrap.style.transform = `translateX(${judder}px) rotate(${tilt}deg)`;

    // every capsule in the dome jostles on its own
    for (let i = 0; i < domeImgs.length; i++) {
      const jx = shaking ? Math.sin(clock * (34 + i * 3.1) + i) * 5 : 0;
      const jy = shaking ? Math.cos(clock * (29 + i * 2.3) + i * 1.7) * 4 : 0;
      domeImgs[i].style.transform =
        `translate(calc(-50% + ${jx}px), calc(-50% + ${jy}px)) rotate(${i * 47}deg)`;
    }

    if (celebrationRays) {
      celebrationRays.style.transform = `translate(-50%,-50%) rotate(${clock * 26}deg)`;
    }
  }

  deal();
  raf = requestAnimationFrame(frame);

  return () => {
    torn = true;
    cancelAnimationFrame(raf);
    events.length = 0;
    unsub();
  };
}
