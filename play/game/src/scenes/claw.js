//
// claw.js — port of ClawView.swift
//
// Claw Machine — arcade prize grabber. The claw sweeps left and right on
// its pole below the question card; the prizes sit in the pit, each wearing
// an answer. TAP to send the claw for the prize nearest your tap: it homes
// onto it on the way down, swinging like a real pendulum from the motion.
// Grab, lift… a right answer keeps the prize (KAZANDIN!); a wrong one gets
// the classic claw-machine fumble — the toy slips the weak grip, tumbles
// back into the pit slightly askew, red O, and the claw parks.
//

import { el, img, heartsRow, pauseButton, stageSize } from '../main.js';
import { Sound, Haptics } from '../audio.js';

const W = 390;

// ClawLayout, verbatim (H-derived anchors live inside claw — mount-time H)
const toyXf = (side, count) => (count >= 3 ? [0.17, 0.50, 0.83] : [0.25, 0.75])[side];
const toyW = count => W * (count >= 3 ? 0.30 : 0.40);
const clawW = W * 0.36;

// where each sprite's visible content actually ends (some carry transparent
// padding) — the answer card's centre anchors to the toy's TRUE bottom edge,
// as a multiple of the toy frame's width. ClawToyKind, verbatim.
const BOTTOM_OFFSET = {
  ItemDucky: 0.339, ItemTeddy: 0.493, ToyRobot: 0.661, ToyDino: 0.574,
  ToyBunny: 0.446, ToyUnicorn: 0.652, ToyCat: 0.643, ToyPenguin: 0.651,
};
const TOY_KINDS = Object.keys(BOTTOM_OFFSET);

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

// ---- the claw's little physics world (ClawSim, verbatim) -----------------

// 60fps state machine: sweep → (tap) home down onto the target → grab →
// lift → keep or fumble. The pendulum swing is driven by the trolley's
// actual horizontal acceleration, damped enough to line up by the bottom.
class ClawSim {
  constructor() {
    this.x = 0.5;             // trolley x, fraction of width
    this.depth = 0;           // 0 = rest … 1 = at the prizes
    this.theta = 0;           // pendulum swing (degrees)
    this.closed = false;
    this.carriedSide = null;  // prize in the claw
    this.fallingY = null;     // fumble drop progress 0…1
    this.time = 0;            // ambience clock (toy bob)
    this.grip = 0;            // 0 = arms open … 1 = pinched
    this.releaseDepth = 0.22; // where the fumble lets go
    this.phase = 'sweeping';
    this.targetSide = 0;
    this.vx = 0;
    this.sweepT = Math.random() * 4.2;
    this.prevVx = 0;
    this.omega = 0;
    this.succeed = false;
    this.phaseT = 0;
    this.targetX = 0.5;
    this.onGrab = null;
    this.onWinResolved = null;
    this.onDropResolved = null;
    this.onToyLanded = null;
  }

  // new question: whatever happened last round, the claw is back on patrol
  reset() {
    this.phase = 'sweeping';
    this.closed = false;
    this.carriedSide = null;
    this.fallingY = null;
  }

  tap(side, toyX, succeed) {
    if (this.phase !== 'sweeping') return;
    this.targetSide = side;
    this.targetX = toyX;
    this.succeed = succeed;
    this.phase = 'homing';
    this.phaseT = 0;
  }

  step(dt) {
    switch (this.phase) {
      case 'sweeping': {
        this.sweepT += dt;
        const newX = 0.5 + 0.30 * Math.sin(this.sweepT * 2 * Math.PI / 4.2);
        this.vx = (newX - this.x) / dt;
        this.x = newX;
        this.depth = Math.max(0, this.depth - dt / 1.1);
        break;
      }
      case 'homing': {
        this.phaseT += dt;
        // near-critically-damped slide onto the target x — the descent
        // does NOT wait for it; both run together
        const ax = (this.targetX - this.x) * 26 - this.vx * 10.5;
        this.vx += ax * dt;
        this.x += this.vx * dt;
        this.depth = Math.min(1, this.depth + dt / 1.15);
        if (this.depth >= 1) {
          this.phase = 'grabbing';
          this.phaseT = 0;
          this.closed = true;
          this.vx = 0;
        }
        break;
      }
      case 'grabbing': {
        this.phaseT += dt;
        // the hoist begins the moment the pinch finishes closing (~0.3s)
        // — no held breath between grab and lift
        if (this.phaseT >= 0.30) {
          this.carriedSide = this.targetSide;
          this.phase = 'lifting';
          this.phaseT = 0;
          // hoisting the prize sets it swinging — dampened, but alive
          this.omega += (11 + Math.random() * 6) * (Math.random() < 0.5 ? 1 : -1);
          // the squeak lands HERE, on the hoist — the frame the toy
          // visibly jumps into the claw — not on the earlier pinch
          this.onGrab?.();
        }
        break;
      }
      case 'lifting': {
        this.phaseT += dt;
        this.depth = Math.max(0, this.depth - dt / 1.3);
        // BOTH outcomes lift the same way — no telegraphing, and the
        // moment the claw reaches the top the verdict lands
        if (this.depth <= 0.22) {
          this.phaseT = 0;
          if (this.succeed) {
            this.phase = 'won';         // the prize STAYS in the claw
            this.onWinResolved?.();
          } else {
            // the prize just SLIPS — the claw never opens, the
            // toy simply drops out of the weak grip
            this.carriedSide = null;
            this.releaseDepth = this.depth;
            this.fallingY = 0;
            this.phase = 'dropping';
            this.onDropResolved?.();
          }
        }
        break;
      }
      case 'won':
        break;   // hold the pose — KAZANDIN! plays over it
      case 'dropping': {
        this.depth = Math.max(0, this.depth - dt / 1.3);
        if (this.fallingY != null) {
          let f = this.fallingY;
          f += dt / 0.55 * (0.35 + 1.9 * f);   // gravity: a long, cruel fall
          if (f >= 1) {
            this.fallingY = null;
            this.phase = 'retracting';
            this.onToyLanded?.();
          } else {
            this.fallingY = f;
          }
        }
        break;
      }
      case 'retracting':
        // after the fumble the claw just rises and STAYS — no more
        // patrolling; whatever pendulum momentum is left plays itself out
        this.depth = Math.max(0, this.depth - dt / 1.3);
        if (this.depth <= 0) this.phase = 'parked';
        break;
      case 'parked':
        break;
    }
    this.time += dt;

    // pendulum: swings from the trolley's real acceleration — most
    // visible exactly where the sweep changes direction. Carrying a
    // prize keeps the swing alive but leans on it harder.
    let accel = (this.vx - this.prevVx) / dt;
    accel = Math.max(-14, Math.min(14, accel));
    this.prevVx = this.vx;
    const damping = this.carriedSide != null ? 6.2 : 3.8;
    this.omega += (-9.5 * this.theta - damping * this.omega + accel * 48) * dt;
    this.theta += this.omega * dt;
    this.theta = Math.max(-12, Math.min(12, this.theta));

    // the arms pinch smoothly toward their target — no snap
    const gripTarget = this.closed ? 1.0 : 0.0;
    this.grip += (gripTarget - this.grip) * Math.min(1, dt * 10);
  }
}

// ---- scene ---------------------------------------------------------------

export function claw(engine) {
  const { H } = stageSize();
  const toyY = H * 0.63;
  const restHeadY = H * 0.28;
  const grabHeadY = H * 0.512;
  const leverPos = { x: W * 0.14, y: H * 0.945 };
  const promptCenter = { x: W / 2, y: H * 0.175 };
  const verdictY = H * 0.47;

  // close framing: two prizes fill 40% of the frame each; the high-skill
  // pit squeezes in a third, everything a notch smaller
  const count = engine.skill >= 0.90 ? 3 : 2;   // iOS: high skill adds a third prize
  const toys = [...TOY_KINDS].sort(() => Math.random() - 0.5).slice(0, count);
  const toyXs = toys.map((_, s) => toyXf(s, count));
  const tw = toyW(count);

  const sim = new ClawSim();
  window.__clawSim = sim;   // playtest hook — the bot times taps like a player
  const slotTilt = toys.map(() => 0);
  let pendingTilt = 0;
  let question = null;
  let locked = false;
  let lockedRT = 2.0;
  let dealtAt = performance.now();
  let winnerLatched = false;
  let torn = false;
  let nextTimer = 0;

  // ---- static scenery
  img('ClawBackground', { position: 'absolute', inset: '0', width: '100%', height: '100%', objectFit: 'cover' });
  // gentle vignette, house rule: the playfield stays the star
  el('div', {
    position: 'absolute', inset: '0', pointerEvents: 'none',
    background: 'radial-gradient(circle at 50% 50%, transparent 60%, rgba(0,0,0,0.22) 100%)',
  });

  // ---- layers (Swift z-order: slots, rig, lever, falling/prompt/verdict, celebration)
  const slotLayer = el('div', { position: 'absolute', inset: '0', pointerEvents: 'none' });
  const rig = el('div', { position: 'absolute', inset: '0', pointerEvents: 'none' });
  const fxLayer = el('div', { position: 'absolute', inset: '0', pointerEvents: 'none' });

  // ---- articulated rig: dome body + two independent arms that PINCH,
  // rotating around their red ball joints at the body's shoulders
  const bodyW = clawW * 0.58;
  const bodyH = bodyW * 298 / 397;     // nub-free dome (the pole IS the cable)
  const armH = clawW * 0.92;
  const armW = armH * 327 / 1041;
  const shoulderDX = bodyW * 0.26;
  const poleW = W * 0.022;

  // telescoping pole from the ceiling down into the claw's dome
  const pole = el('div', {
    position: 'absolute', top: '-24px', width: `${poleW}px`, borderRadius: '999px',
    background: 'linear-gradient(90deg, #6b7080, #a9adbd, #6b7080)',
  }, rig);

  // the prize in its grip — pinched between the arms, its answer tag
  // locked to it all the way up. Full seated width — no shrink when grabbed.
  const carriedImg = img(toys[0], {
    position: 'absolute', width: `${tw}px`, display: 'none',
    transform: 'translate(-50%,-50%)',
  }, rig);
  const carriedTag = tag('', rig);
  carriedTag.style.display = 'none';

  // LEFT arm: joint ball sits at (0.78, 0.05) of the sprite
  const armL = img('ClawArm', {
    position: 'absolute', width: `${armW}px`, height: `${armH}px`,
    transformOrigin: '78% 5%',
  }, rig);
  // RIGHT arm: mirrored — the flip lives on an inner wrapper so the joint
  // rotation matches SwiftUI's scaleEffect-then-rotationEffect order
  const armRWrap = el('div', {
    position: 'absolute', width: `${armW}px`, height: `${armH}px`,
    transformOrigin: '22% 5%',
  }, rig);
  img('ClawArm', { width: '100%', height: '100%', transform: 'scaleX(-1)' }, armRWrap);

  const body = img('ClawBody', {
    position: 'absolute', width: `${bodyW}px`, height: `${bodyH}px`,
  }, rig);

  // ---- prizes in the pit, each wearing its answer
  const slotImgs = toys.map((kind, side) => img(kind, {
    position: 'absolute', width: `${tw}px`,
    left: `${W * toyXs[side]}px`, top: `${toyY}px`,
    transform: 'translate(-50%,-50%)',
  }, slotLayer));
  let slotTags = [];

  // ---- the machine's joystick leans wherever the claw is heading
  const leverW = W * 0.10;
  const leverH = leverW * 894 / 377;
  const lever = img('ClawLever', {
    position: 'absolute', width: `${leverW}px`, height: `${leverH}px`,
    left: `${leverPos.x - leverW / 2}px`, top: `${leverPos.y - leverH}px`,
    transformOrigin: '50% 100%', pointerEvents: 'none',
  });

  // ---- per-question fx (prompt card, verdict, fumbled toy)
  let promptCard = null;
  let fallImg = null, fallTag = null;

  // ---- HUD + input
  let hearts = heartsRow(engine.lives, engine.startingLives);
  const pauseBtn = pauseButton();
  const unsub = engine.onChange(() => {
    if (torn) return;
    hearts.remove();
    hearts = heartsRow(engine.lives, engine.startingLives);
    if (winnerLatched) hearts.style.display = 'none';
  });

  // clawPickSide, verbatim from the app: the claw goes for the prize it's
  // HEADING TOWARD — the tap commits to the direction of travel, which is
  // how the eye reads it. Only at a dead stop (the turn) does nearest win.
  function clawPickSide(x, vx, xs) {
    let nearest = 0;
    for (let i = 1; i < xs.length; i++) {
      if (Math.abs(xs[i] - x) < Math.abs(xs[nearest] - x)) nearest = i;
    }
    let directional;
    if (vx > 0.02) {
      directional = xs.findIndex(v => v > x + 0.001);
      if (directional === -1) directional = xs.length - 1;
    } else if (vx < -0.02) {
      directional = xs.length - 1;
      while (directional > 0 && xs[directional] >= x - 0.001) directional--;
    } else {
      directional = nearest;
    }
    if (Math.abs(xs[nearest] - x) < 0.13) return nearest;       // on top of it
    if (Math.abs(xs[directional] - x) > 0.45) return nearest;   // no wild dash
    return directional;
  }

  const catcher = el('div', { position: 'absolute', inset: '0', zIndex: 20, cursor: 'pointer' });
  catcher.addEventListener('pointerdown', () => {
    if (locked || engine.paused || sim.phase !== 'sweeping' || !question) return;
    const side = clawPickSide(sim.x, sim.vx, toyXs);
    locked = true;
    lockedRT = (performance.now() - dealtAt) / 1000;   // countdown freezes HERE
    Sound.play('tap');
    Haptics.light();
    sim.tap(side, toyXs[side], side === question.correctIndex);
  });

  // ---- the mini answer card a prize wears — travels with its toy everywhere
  function tag(value, parent) {
    const t = el('div', {
      position: 'absolute', transform: 'translate(-50%,-50%)',
      padding: '7px 18px', borderRadius: '12px',
      background: '#faf5e6', border: '2px solid rgba(115,89,64,0.35)',
      boxShadow: '0 4px 6px rgba(0,0,0,0.3)',
      fontSize: '30px', fontWeight: '900', color: '#33291f',
      fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap',
    }, parent);
    t.textContent = value;
    return t;
  }

  // ---- deal a question. Cards and tags are simply PRESENT — no entrance
  // choreography — and the previous ones stay frozen until this redraw.
  function deal() {
    fxLayer.innerHTML = '';
    fallImg = fallTag = null;
    slotTags.forEach(t => t.remove());
    question = engine.makeChoiceQuestion(count);
    locked = false;
    dealtAt = performance.now();
    sim.reset();

    // question card — canonical face, no clock in this mode
    promptCard = el('div', {
      position: 'absolute', left: `${promptCenter.x}px`, top: `${promptCenter.y}px`,
      transform: 'translate(-50%,-50%)', padding: '10px 20px', borderRadius: '12px',
      background: '#faf5e6', border: '2px solid rgba(115,89,64,0.35)',
      boxShadow: '0 5px 6px rgba(0,0,0,0.3)',
      fontSize: '34px', fontWeight: '900', color: '#33291f',
      fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap',
    }, fxLayer);
    promptCard.textContent = `${question.promptText} = ?`;

    // the answer each prize is wearing, anchored to the toy's TRUE bottom edge
    slotTags = toys.map((kind, side) => tag(question.options[side], slotLayer));
  }

  // the red O lands front and centre, over the fumbled prize's pit slot
  function showMiss(side) {
    const mark = el('div', {
      position: 'absolute', left: `${W * toyXs[side]}px`, top: `${verdictY}px`,
      transform: 'translate(-50%,-50%) scale(0.3)',
      fontSize: '64px', fontWeight: '900', color: '#d9302c',
      textShadow: '0 3px 6px rgba(0,0,0,0.4)',
      transition: 'transform 0.25s cubic-bezier(0.34,1.56,0.64,1)',
    }, fxLayer);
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
    const prize = img(kind, {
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
    bannerPill('KAZANDIN!', overlay, H * 0.82);
  }

  // ---- wire the sim (wireSim, verbatim beats)
  sim.onGrab = () => { Sound.play('claw-grab'); Haptics.light(); };
  sim.onWinResolved = () => {
    // the verdict lands the moment the claw reaches the lift top
    engine.answered(true, lockedRT);
    engine.wonPrize(toys[sim.targetSide]);
    showCelebration(toys[sim.targetSide]);
    engine.finishGame({ won: true, bannerText: 'KAZANDIN!' });
  };
  sim.onDropResolved = () => {
    Sound.play('fumble');
    pendingTilt = (10 + Math.random() * 9) * (Math.random() < 0.5 ? 1 : -1);
    engine.answered(false, lockedRT);   // the life goes here
    showMiss(sim.targetSide);
  };
  sim.onToyLanded = () => {
    slotTilt[sim.targetSide] = pendingTilt;   // dropped back slightly askew
    Sound.play('thud');
    Haptics.light();
    // single-shot closer, iOS-style: one attempt only — a miss moves the
    // round straight on with no banner ceremony
    nextTimer = setTimeout(() => {
      if (!torn && engine.phase === 'playing' && !engine.runEnding) {
        engine.finishGame({ won: false, bannerText: null });
      }
    }, 900);
  };

  // ---- 60fps render, mirroring ClawAssembly / PrizeSlot / LeverView ------
  function render() {
    const x = W * sim.x;
    const headY = restHeadY + sim.depth * (grabHeadY - restHeadY);
    const shoulderY = headY + bodyH * 0.26;
    // grip 0…1 → arms swing from spread WIDE open down to the pinch
    const armAngle = 36 - sim.grip * 28;

    // the whole rig swings around the ceiling pivot
    rig.style.transformOrigin = `${x}px 0px`;
    rig.style.transform = `rotate(${sim.theta}deg)`;

    const poleH = Math.max(1, headY - bodyH * 0.30 + 24);
    pole.style.left = `${x - poleW / 2}px`;
    pole.style.height = `${poleH}px`;

    armL.style.left = `${x - shoulderDX - armW * 0.78}px`;
    armL.style.top = `${shoulderY - armH * 0.05}px`;
    armL.style.transform = `rotate(${armAngle}deg)`;
    armRWrap.style.left = `${x + shoulderDX - armW * 0.22}px`;
    armRWrap.style.top = `${shoulderY - armH * 0.05}px`;
    armRWrap.style.transform = `rotate(${-armAngle}deg)`;

    body.style.left = `${x - bodyW / 2}px`;
    body.style.top = `${headY - bodyH / 2}px`;

    // the prize in the grip, its answer tag locked to it all the way up
    if (sim.carriedSide != null) {
      const side = sim.carriedSide;
      const cy = shoulderY + armH * 0.52;
      carriedImg.src = `assets/img/${toys[side]}.png`;
      carriedImg.style.display = 'block';
      carriedImg.style.left = `${x}px`;
      carriedImg.style.top = `${cy}px`;
      if (question) {
        carriedTag.textContent = question.options[side];
        carriedTag.style.display = 'block';
        carriedTag.style.left = `${x}px`;
        carriedTag.style.top = `${cy + tw * BOTTOM_OFFSET[toys[side]]}px`;
      }
    } else {
      carriedImg.style.display = 'none';
      carriedTag.style.display = 'none';
    }

    // seated prizes: a slow, offset idle bob; hidden while held or falling
    for (let side = 0; side < count; side++) {
      const held = (sim.carriedSide === side && sim.targetSide === side)
        || (sim.fallingY != null && sim.targetSide === side);
      const bob = Math.sin(sim.time * 1.5 + side * 2.3) * 4;
      const im = slotImgs[side];
      im.style.top = `${toyY + bob}px`;
      im.style.transform = `translate(-50%,-50%) rotate(${slotTilt[side]}deg)`;
      im.style.opacity = held ? '0' : '1';
      const t = slotTags[side];
      if (t) {
        t.style.left = `${W * toyXs[side]}px`;
        t.style.top = `${toyY + tw * BOTTOM_OFFSET[toys[side]] + bob}px`;
        t.style.opacity = held ? '0' : '1';
      }
    }

    // fumbled prize tumbling back into the pit, answer tag riding down with it
    if (sim.fallingY != null) {
      const f = sim.fallingY;
      const side = sim.targetSide;
      // where the fumble let go: claw head at the lift-top height + finger reach
      const releaseHead = restHeadY + sim.releaseDepth * (grabHeadY - restHeadY);
      const releaseY = releaseHead + clawW * 0.70;
      const fallY = releaseY + (toyY - releaseY) * f;
      if (!fallImg) {
        fallImg = img(toys[side], {
          position: 'absolute', width: `${tw}px`, left: `${W * toyXs[side]}px`,
        }, fxLayer);
        fallTag = tag(question ? question.options[side] : '', fxLayer);
        fallTag.style.left = `${W * toyXs[side]}px`;
      }
      fallImg.style.top = `${fallY}px`;
      fallImg.style.transform = `translate(-50%,-50%) rotate(${pendingTilt * f}deg)`;
      fallTag.style.top = `${fallY + tw * BOTTOM_OFFSET[toys[side]]}px`;
    } else if (fallImg) {
      fallImg.remove(); fallTag.remove();
      fallImg = fallTag = null;
    }

    // the control-deck joystick leans with the trolley, pivoting at its base
    const lean = Math.max(-22, Math.min(22, sim.vx * 60));
    lever.style.transform = `rotate(${lean}deg)`;

    if (celebrationRays) celebrationRays.style.transform =
      `translate(-50%,-50%) rotate(${sim.time * 26}deg)`;
  }

  // ---- fixed-step 60fps loop; the pause sheet freezes the claw mid-sweep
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

  deal();
  render();
  raf = requestAnimationFrame(frame);

  return () => {
    torn = true;
    cancelAnimationFrame(raf);
    clearTimeout(nextTimer);
    unsub();
  };
}
