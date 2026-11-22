//
// fishing.js — port of FishingView.swift (Factor Fishing)
//
// Work BACKWARDS from the product. The card asks "? × ? = 35"; a school of
// fish swims INTO the pond bare, then their answer cards pop on one by one,
// train-style. Tap the fish whose numbers answer the question — one fish in
// 1-pick mode (the card shows the given factor), a pair past 80% skill.
// Either way the verdict lands, the cards blink away and the whole school
// scatters off screen in a rush of bubbles; a fresh school swims in for the
// next question. The reeds sit on a foreground layer, so the fish swim
// BEHIND them. A missed catch swims back ONCE — same product, same school.
//

import { el, img, heartsRow, pauseButton, stageSize } from '../main.js';
import { Sound, Haptics } from '../audio.js';

const W = 390;

// FishingLayout, verbatim (screen fractions → stage px; H-derived rows —
// fishY/cardY/promptY — live inside fishing, mount-time H)
// a 3-fish school cruises the middle of the pond; 6 swim in two rows,
// spread apart so no card ever overlaps the other row's fish
const XS3 = [0.21, 0.53, 0.84], XS6 = [0.20, 0.53, 0.85, 0.22, 0.55, 0.83];
const YS3 = [0.57, 0.53, 0.58], YS6 = [0.46, 0.43, 0.47, 0.70, 0.73, 0.69];
const fishX = (i, n) => W * (n <= 3 ? XS3 : XS6)[Math.min(i, (n <= 3 ? XS3 : XS6).length - 1)];
const fishW = W * 0.24;

const CREAM = '#fdf3dc', INK = '#3d2413', GOLD = '#f0a830';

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

export function fishing(engine) {
  const { H } = stageSize();
  const promptY = H * 0.165;
  const fishY = (i, n) => H * (n <= 3 ? YS3 : YS6)[Math.min(i, (n <= 3 ? YS3 : YS6).length - 1)];
  const cardY = (i, n) => fishY(i, n) + H * 0.085;

  // fishingQuestionLimit: the pair hunt needs longer than a single-tap
  // answer — round 1: 14.8s, floor 7s
  const limit = Math.max(7.0, 16.0 - 1.2 * engine.round);

  // ---- round state -------------------------------------------------------
  let round = null;            // { product, numbers, solution, given, pickCount }
  let retry = null;            // a first miss brings the SAME school back once
  let isRetry = false;
  let catches = 0;             // right OR wrong, every judged catch counts
  let picked = [];             // hooked fish indices
  let lastHooked = 1;          // the verdict lands on this fish
  let phase = 'entering';      // entering | idle | scattering
  let revealStep = 0;          // cards shown so far (train beat)
  let roundToken = 0;          // bumps to cancel a stale reveal sequence
  let locked = false;
  let timerArmed = false;
  let timeRemaining = limit;
  let spawnedAt = 0;
  let finished = false;
  let fishes = [];             // { travelEl, bobEl, imEl, cardEl, facesLeft, wiggling }

  const timeouts = new Set();
  const later = (fn, ms) => {
    const id = setTimeout(() => { timeouts.delete(id); fn(); }, ms);
    timeouts.add(id);
    return id;
  };

  // ---- layers ------------------------------------------------------------
  img('FishingBackground', {
    position: 'absolute', inset: '0', width: '100%', height: '100%', objectFit: 'cover',
  });

  // the pond's own clouds — a barely-there drift so the sky feels alive
  const clouds = [
    { w: W * 0.32, x: W * 0.24, y: H * 0.075, mirror: false, speed: 0.07, ph: 0, amp: 16 },
    { w: W * 0.24, x: W * 0.79, y: H * 0.055, mirror: true, speed: 0.055, ph: 2.1, amp: 20 },
  ].map(c => {
    c.el = img('FishingCloud', {
      position: 'absolute', left: `${c.x}px`, top: `${c.y}px`, width: `${c.w}px`,
      transform: 'translate(-50%,-50%)', pointerEvents: 'none',
    });
    return c;
  });

  const fishLayer = el('div', { position: 'absolute', inset: '0', zIndex: 1 });
  // the reeds and lilies sit IN FRONT of the fish — the pond has depth;
  // they never catch touches
  img('FishingReeds', {
    position: 'absolute', inset: '0', width: '100%', height: '100%',
    objectFit: 'cover', zIndex: 2, pointerEvents: 'none',
  });
  const cardLayer = el('div', { position: 'absolute', inset: '0', zIndex: 3, pointerEvents: 'none' });
  const tickLayer = el('div', { position: 'absolute', inset: '0', zIndex: 4, pointerEvents: 'none' });
  const verdictLayer = el('div', { position: 'absolute', inset: '0', zIndex: 5, pointerEvents: 'none' });

  // the question card (LaunchStyleCard): prompt + depleting timer bar
  const promptEl = el('div', {
    position: 'absolute', left: '50%', top: `${promptY}px`,
    transform: 'translate(-50%,-50%) scale(0.6)', opacity: '0',
    padding: '12px 24px', borderRadius: '16px',
    background: CREAM, border: `3px solid ${GOLD}`,
    fontSize: '30px', fontWeight: '900', color: INK, whiteSpace: 'nowrap',
    fontVariantNumeric: 'tabular-nums', textAlign: 'center',
    boxShadow: '0 5px 8px rgba(0,0,0,0.3)', zIndex: 6, pointerEvents: 'none',
    transition: 'transform 0.3s cubic-bezier(0.34,1.56,0.64,1), opacity 0.22s',
  });
  const promptTextEl = el('div', {}, promptEl);
  const timerTrack = el('div', {
    marginTop: '8px', height: '7px', borderRadius: '999px',
    background: 'rgba(61,36,19,0.15)', overflow: 'hidden',
  }, promptEl);
  const timerFill = el('div', {
    height: '100%', width: '100%', borderRadius: '999px', background: 'rgb(250,184,38)',
  }, timerTrack);

  // banner (BannerView) rides engine.banner, like the other scenes
  let bannerNode = null;

  let hearts = heartsRow(engine.lives, engine.startingLives);
  pauseButton();
  const unsub = engine.onChange(() => {
    hearts.remove();
    hearts = heartsRow(engine.lives, engine.startingLives);
    if (engine.banner && !bannerNode) {
      bannerNode = bannerPill(engine.banner);
    } else if (!engine.banner && bannerNode) {
      bannerNode.remove();
      bannerNode = null;
    }
  });

  // ---- question generation (spawnFishingRound, verbatim rules) -----------

  const rand = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));

  function makeRound() {
    const cap = engine.tableCap;
    const f1 = rand(2, cap), f2 = rand(2, cap);
    const product = f1 * f2;
    const solution = [Math.min(f1, f2), Math.max(f1, f2)];
    const pickCount = engine.skill > 0.80 ? 2 : 1;
    const schoolSize = engine.skill > 0.60 ? 6 : 3;
    let given = null, numbers;
    if (pickCount === 2) {
      // decoys may accidentally form another valid pair — that's fine, any
      // true pair counts (multiple right answers is the whole point)
      numbers = [f1, f2];
      while (numbers.length < schoolSize) numbers.push(rand(2, 12));
    } else {
      // one factor sits on the card; exactly ONE fish completes it
      given = Math.random() < 0.5 ? f1 : f2;
      numbers = [product / given];
      while (numbers.length < schoolSize) {
        const decoy = rand(2, 12);
        if (given * decoy !== product) numbers.push(decoy);
      }
    }
    for (let i = numbers.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [numbers[i], numbers[j]] = [numbers[j], numbers[i]];
    }
    return { product, numbers, solution, given, pickCount };
  }

  // ---- the school --------------------------------------------------------

  function buildSchool() {
    fishLayer.innerHTML = '';
    cardLayer.innerHTML = '';
    fishes = round.numbers.map((value, i) => {
      const n = round.numbers.length;
      const x = fishX(i, n), y = fishY(i, n);
      // even-index fish face LEFT (sprite's natural pose), odd face right;
      // each enters from the side it's swimming FROM
      const facesLeft = i % 2 === 0;
      const dir = facesLeft ? 1 : -1;
      const pos = el('div', {
        position: 'absolute', left: `${x}px`, top: `${y}px`, width: '0', height: '0',
      }, fishLayer);
      const travelEl = el('div', {
        position: 'absolute', left: '0', top: '0',
        transform: `translateX(${dir * W * 1.25}px)`,   // offscreen, no transition: SNAP
      }, pos);
      const bobEl = el('div', { position: 'absolute', left: '0', top: '0' }, travelEl);
      const imEl = img('FishingFish', {
        position: 'absolute', left: `${-fishW / 2}px`, top: `${-fishW / 2}px`,
        width: `${fishW}px`, height: `${fishW}px`, objectFit: 'contain',
        transform: `scaleX(${facesLeft ? 1 : -1}) scale(1)`, cursor: 'pointer',
        transition: 'transform 0.3s cubic-bezier(0.34,1.56,0.64,1)',
      }, bobEl);
      imEl.addEventListener('pointerdown', () => hook(i));
      // the answer card, dealt later — IN PLACE, above the fauna
      const cardEl = el('div', {
        position: 'absolute', left: `${x}px`, top: `${cardY(i, n)}px`,
        transform: 'translate(-50%,-50%) scale(0.3)', opacity: '0',
        padding: '5px 15px', borderRadius: '12px',
        background: CREAM, border: `3px solid ${GOLD}`,
        fontSize: '26px', fontWeight: '900', color: INK,
        fontVariantNumeric: 'tabular-nums', cursor: 'pointer', pointerEvents: 'auto',
        boxShadow: '0 4px 6px rgba(0,0,0,0.3)',
        transition: 'transform 0.3s cubic-bezier(0.34,1.56,0.64,1), opacity 0.25s',
      }, cardLayer);
      cardEl.textContent = value;
      cardEl.addEventListener('pointerdown', () => hook(i));
      return { travelEl, bobEl, imEl, cardEl, facesLeft, wiggling: false };
    });
  }

  function setPicked(arr) {
    picked = arr;
    fishes.forEach((f, i) => {
      const on = picked.includes(i);
      f.imEl.style.transform = `scaleX(${f.facesLeft ? 1 : -1}) scale(${on ? 1.28 : 1})`;
      if (revealStep >= i + 1 && phase === 'idle') {
        f.cardEl.style.transform = `translate(-50%,-50%) scale(${on ? 1.15 : 1})`;
      }
    });
  }

  function wiggle(i) {
    const f = fishes[i];
    if (!f) return;
    f.wiggling = true;
    later(() => { f.wiggling = false; }, 300);
  }

  // ---- prompt ------------------------------------------------------------

  function setPromptText(text) { promptTextEl.textContent = text; }

  function showPrompt() {
    promptEl.style.transform = 'translate(-50%,-50%) scale(1)';
    promptEl.style.opacity = '1';
  }

  function hidePrompt() {
    promptEl.style.transform = 'translate(-50%,-50%) scale(0.6)';
    promptEl.style.opacity = '0';
  }

  function updateBar() {
    const f = Math.max(0, Math.min(1, timeRemaining / limit));
    timerFill.style.width = `${f * 100}%`;
    const t = 1 - f;
    timerFill.style.background =
      `rgb(${Math.round(250 - 26 * t)}, ${Math.round(184 - 133 * t)}, 38)`;
  }

  // the moment the catch is judged, the card stops asking and TEACHES:
  // the full worked fact, right or wrong
  function revealAnswer(correct) {
    timerTrack.style.display = 'none';    // the clock leaves with the question
    const p = round.product;
    if (round.pickCount === 1) {
      setPromptText(`${round.given} × ${p / round.given} = ${p}`);
      return;
    }
    let a, b;
    if (correct && picked.length === 2) {
      a = Math.min(round.numbers[picked[0]], round.numbers[picked[1]]);
      b = Math.max(round.numbers[picked[0]], round.numbers[picked[1]]);
    } else {
      [a, b] = round.solution;
    }
    setPromptText(`${a} × ${b} = ${p}`);
  }

  // ---- ticks & verdicts --------------------------------------------------

  // the confirmed first factor wears its own tick, anchored to its fish —
  // so the second catch's verdict can share the screen with it
  function showFirstFactorTick(i) {
    const n = round.numbers.length;
    const mark = el('div', {
      position: 'absolute', left: `${fishX(i, n)}px`, top: `${fishY(i, n) - H * 0.02}px`,
      transform: 'translate(-50%,-50%) scale(0.3)', fontSize: '68px', fontWeight: '900',
      color: '#26b84d', textShadow: '0 0 8px rgba(255,255,255,0.8), 0 3px 6px rgba(0,0,0,0.3)',
      transition: 'transform 0.24s cubic-bezier(0.34,1.56,0.64,1)',
    }, tickLayer);
    mark.textContent = '✓';
    requestAnimationFrame(() => mark.style.transform = 'translate(-50%,-50%) scale(1)');
  }

  // tick/O lands on the LAST fish hooked, not mid-screen
  function showVerdictMark(right, i) {
    const n = round.numbers.length;
    const mark = el('div', {
      position: 'absolute', left: `${fishX(i, n)}px`, top: `${fishY(i, n) - H * 0.02}px`,
      transform: 'translate(-50%,-50%) scale(0.3)', fontSize: '72px', fontWeight: '900',
      color: right ? '#2ca24c' : '#d9302c',
      textShadow: '0 3px 6px rgba(0,0,0,0.4)',
      transition: 'transform 0.25s cubic-bezier(0.34,1.56,0.64,1)',
    }, verdictLayer);
    mark.textContent = right ? '✓' : 'O';
    requestAnimationFrame(() => mark.style.transform = 'translate(-50%,-50%) scale(1)');
    later(() => mark.remove(), right ? 700 : 900);
  }

  // ---- round flow --------------------------------------------------------

  function spawnRound() {
    if (finished || engine.phase !== 'playing') return;
    // a missed catch swims back ONCE — same product, same school
    if (retry) { round = retry; retry = null; isRetry = true; }
    else { round = makeRound(); isRetry = false; }
    // stats attribution: the round IS the fact f1×f2
    engine.lastFact = { a: round.solution[0], b: round.solution[1] };
    picked = [];
    locked = false;
    timerArmed = false;
    timeRemaining = limit;
    timerTrack.style.display = 'block';
    updateBar();
    tickLayer.innerHTML = '';
    verdictLayer.innerHTML = '';
    buildSchool();
    swimIn();
  }

  // the fresh school glides in bare and settles; the QUESTION pops in a
  // beat before the first card, then the cards deal one by one
  function swimIn() {
    const token = ++roundToken;
    revealStep = 0;
    phase = 'entering';
    later(() => {
      if (token !== roundToken) return;
      phase = 'idle';
      // the school cruises at the Times Train's pace: an unhurried 1.9s
      // roll on, staggered per fish so it reads organic
      fishes.forEach((f, i) => {
        f.travelEl.style.transition = `transform 1.9s ease-out ${i * 0.09}s`;
        f.travelEl.style.transform = 'translateX(0px)';
      });
      // wait for the last straggler to settle…
      later(() => {
        if (token !== roundToken || phase !== 'idle') return;
        // 1-pick mode SHOWS its given factor; the pair hunt asks for both
        setPromptText(round.pickCount === 1
          ? `${round.given} × ? = ${round.product}`
          : `? × ? = ${round.product}`);
        showPrompt();
        // …a beat, then the cards
        later(() => { dealCard(1, token); }, 350);
      }, 1900);
    }, 60);
  }

  function dealCard(step, token) {
    if (token !== roundToken || phase !== 'idle') return;
    revealStep = step;
    const c = fishes[step - 1].cardEl;
    c.style.transform = 'translate(-50%,-50%) scale(1)';
    c.style.opacity = '1';
    if (step < fishes.length) { later(() => dealCard(step + 1, token), 120); return; }
    // every card is dealt — now the clock is fair
    later(() => {
      if (token !== roundToken || phase !== 'idle' || locked) return;
      spawnedAt = performance.now();
      timeRemaining = limit;
      timerArmed = true;
      updateBar();
    }, 120);
  }

  function scatter() {
    if (phase === 'scattering') return;
    roundToken++;            // cancels any pending reveal beats
    revealStep = 0;
    phase = 'scattering';
    Sound.play('bubble');    // the school slips away in a rush of bubbles
    hidePrompt();            // the answer leaves WITH the school
    tickLayer.innerHTML = '';   // the anchored tick leaves with its fish
    fishes.forEach((f, i) => {
      // the cards just disappear — they don't ride out
      f.cardEl.style.transform = 'translate(-50%,-50%) scale(0.3)';
      f.cardEl.style.opacity = '0';
      // a fish ONLY ever swims the way it faces: a matching glide off
      const dir = f.facesLeft ? 1 : -1;
      f.travelEl.style.transition = `transform 1.4s ease-in ${i * 0.05}s`;
      f.travelEl.style.transform = `translateX(${-dir * W * 1.45}px)`;
    });
  }

  // ---- hooking -----------------------------------------------------------

  function hook(index) {
    if (finished || engine.paused || engine.phase !== 'playing' || locked
        || phase !== 'idle' || revealStep < index + 1 || !round) return;
    Sound.play('tap');       // picking is a press; bubbles are for swimming
    Haptics.light();
    if (round.pickCount === 1) {
      setPicked([index]);
      lastHooked = index;
      submit(index, null);
      return;
    }
    // pair hunt: every hook is judged the moment it lands
    if (picked.length === 0) {
      lastHooked = index;
      const value = round.numbers[index];
      const works = round.numbers.some((v, j) => j !== index && value * v === round.product);
      setPicked([index]);
      if (works) {
        // right first factor → a tick that STAYS while they hunt the partner
        Sound.play('correct');
        Haptics.success();
        showFirstFactorTick(index);
        // the card banks the found factor: ? × ? = 110 → 10 × ? = 110
        setPromptText(`${value} × ? = ${round.product}`);
      } else {
        // wrong first factor: the O has its beat, the fish shakes off, then
        // settles back to size — a life gone, and the hunt continues
        engine.streak = 0;
        Sound.play('wrong');
        Haptics.error();
        showVerdictMark(false, index);
        wiggle(index);
        engine.loseLife();     // runOver owns the exit at zero
        if (engine.lives <= 0) { finished = true; return; }
        later(() => {
          if (!locked && picked.length === 1 && picked[0] === index) setPicked([]);
        }, 700);
      }
    } else if (picked.length === 1 && index !== picked[0]) {
      const first = picked[0];
      setPicked([first, index]);
      lastHooked = index;
      submit(first, index);
    }
  }

  /// The catch: judged, taught, and the whole school swims off.
  function submit(first, second) {
    const responseTime = (performance.now() - spawnedAt) / 1000;
    const a = round.numbers[first];
    const b = second == null ? round.given : round.numbers[second];
    timerArmed = false;
    locked = true;           // this catch is over — the school leaves
    const correct = a * b === round.product;
    engine.answered(correct, responseTime);   // scoring, meter, lives, sfx
    showVerdictMark(correct, lastHooked);
    revealAnswer(correct);
    if (!correct) {
      picked.forEach(wiggle);   // the pair wriggles off the hook
      if (engine.lives <= 0) { finished = true; return; }
      if (!isRetry) retry = { ...round, numbers: [...round.numbers] };
    }
    // a wrong catch still counts as one of the round's catches
    catches += 1;
    // the verdict has its beat, then the WHOLE school swims off
    later(() => { setPicked([]); scatter(); }, 450);
    if (catches >= engine.targetCorrect) {
      if (correct) {
        later(() => engine.finishGame({ won: true, bannerText: 'YAKALADIN!' }), 1200);
      } else {
        // ended on a miss → no YAKALADIN! pill, straight on
        later(() => engine.finishGame({ won: true, bannerText: null }), 1600);
      }
      return;
    }
    // the school gets its unhurried glide off before the next swims in
    later(() => {
      if (!finished && engine.phase === 'playing' && !engine.banner) spawnRound();
    }, correct ? 2300 : 2500);
  }

  // ---- the question clock (armed only after the full deal) ---------------

  const timerId = setInterval(() => {
    if (engine.paused || finished || locked || !timerArmed
        || engine.phase !== 'playing') return;
    timeRemaining -= 0.05;
    updateBar();
    if (timeRemaining > 0) return;
    timeRemaining = 0;
    timerArmed = false;
    locked = true;
    // dawdled — a timeout burns the same retry the wrong-pair path uses
    engine.answered(false, limit);
    showVerdictMark(false, lastHooked);
    revealAnswer(false);
    picked.forEach(wiggle);     // the school shakes off the hook
    if (engine.lives <= 0) { finished = true; return; }
    if (!isRetry) retry = { ...round, numbers: [...round.numbers] };
    catches += 1;
    later(() => { setPicked([]); scatter(); }, 450);
    if (catches >= engine.targetCorrect) {
      later(() => engine.finishGame({ won: true, bannerText: null }), 1600);
      return;
    }
    later(() => {
      if (!finished && engine.phase === 'playing' && !engine.banner) spawnRound();
    }, 2500);
  }, 50);

  // ---- ambient motion: cloud drift + fish bob/sway/wiggle ----------------

  let raf = 0, t = 0, lastNow = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - lastNow) / 1000);
    lastNow = now;
    if (!engine.paused) t += dt;
    clouds.forEach(c => {
      const dx = Math.sin(t * c.speed + c.ph) * c.amp;
      c.el.style.transform =
        `translate(-50%,-50%) translateX(${dx}px)${c.mirror ? ' scaleX(-1)' : ''}`;
    });
    fishes.forEach((f, i) => {
      const bob = Math.sin(t * 1.6 + i * 1.9) * 6;
      const sway = Math.sin(t * 0.9 + i * 2.7) * 4;
      const rot = f.wiggling ? 14 : (picked.includes(i) ? -8 : sway * 0.8);
      f.bobEl.style.transform = `translateY(${bob}px) rotate(${rot}deg)`;
    });
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  spawnRound();

  return () => {
    unsub();
    clearInterval(timerId);
    cancelAnimationFrame(raf);
    timeouts.forEach(clearTimeout);
    timeouts.clear();
  };
}
