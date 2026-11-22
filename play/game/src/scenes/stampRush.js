//
// stampRush.js — port of StampRushView.swift (+ a trimmed PilePhysics.swift)
//
// The parcel-swipe mechanic: an item drops from the chute onto the bench
// wearing a true/false equation. Swipe RIGHT to send a TRUE equation down
// the outbound conveyor, swipe LEFT to bin a FALSE one. Each package is on
// its own countdown (the depleting ring around the equation card); a
// timed-out package acts out the left swipe by itself. Binned boxes heap on
// the floor via a tiny rigid-body sim; parcel piles frame the bottom corners.
//

import { el, img, heartsRow, pauseButton, stageSize } from '../main.js';
import { Sound, Haptics } from '../audio.js';

const W = 390;

// ---- SceneLayout, verbatim (H-derived anchors live inside stampRush) ----
const PILE_BOX_W = W * 0.32;
const GUIDE_W = W * 0.19;

const KINDS = [
  { name: 'ItemParcel', sprite: 312, labelOffset: 36 },
  { name: 'ItemTeddy', sprite: 282, labelOffset: 100 },
  { name: 'ItemDucky', sprite: 270, labelOffset: 96 },
];
const LANDED_SCALE = PILE_BOX_W / 318;   // the toss shrinks the item to pile size
const DT = 1 / 60;
const VERDICT_DWELL = 0.8;               // next package waits for the verdict to fade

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

export function stampRush(engine) {
  const { H } = stageSize();
  const REST = { x: W * 0.50, y: H * 0.545 };          // itemRest
  const DROP_DISTANCE = REST.y + 300;
  const BENCH = { x: W * 0.50, y: H * 0.705, w: W * 0.74 };
  const discardDropPoint = jx => ({ x: W * (0.23 + jx), y: H * 0.60 });
  const pileFloorY = depth => H * (0.852 + 0.03 * depth);
  const CONVEYOR = { x: W * 1.10, y: H * 0.668, w: W * 0.56 };
  const BELT_START = { x: W * 0.90, y: H * 0.594 };
  const FG_LEFT = { x: W * 0.165, y: H * 0.885, w: W * 0.66 };
  const FG_RIGHT = { x: W * 0.85, y: H * 0.90, w: W * 0.60 };

  // ---- backdrop: room, vignette, top scrim, bench -----------------------
  img('RoomBackground', {
    position: 'absolute', inset: '0', width: '100%', height: '100%', objectFit: 'cover',
  });
  el('div', {   // soft vignette keeping the eye on the lit play zone
    position: 'absolute', inset: '0', pointerEvents: 'none',
    background: `radial-gradient(circle ${W * 1.05}px at 50% 60%, transparent ${W * 0.22}px, transparent 55%, rgba(0,0,0,0.30) 100%)`,
  });
  el('div', {   // cinematic top scrim so the HUD reads over the scene
    position: 'absolute', left: '0', right: '0', top: '0', height: `${H * 0.22}px`,
    background: 'linear-gradient(rgba(0,0,0,0.38), transparent)', pointerEvents: 'none',
  });
  img('PropBench', {
    position: 'absolute', width: `${BENCH.w}px`,
    left: `${BENCH.x - BENCH.w / 2}px`, top: `${BENCH.y - BENCH.w / 2}px`,
    filter: 'drop-shadow(0 14px 18px rgba(0,0,0,0.35))',
  });

  // ---- layers (painters' order mirrors the ZStack) ----------------------
  const pileLayer = el('div', { position: 'absolute', inset: '0', pointerEvents: 'none', zIndex: 2 });
  img('PropConveyor', {
    position: 'absolute', width: `${CONVEYOR.w}px`,
    left: `${CONVEYOR.x - CONVEYOR.w / 2}px`, top: `${CONVEYOR.y - CONVEYOR.w / 2}px`,
    filter: 'drop-shadow(0 8px 12px rgba(0,0,0,0.3))', zIndex: 3,
  });
  const beltLayer = el('div', { position: 'absolute', inset: '0', pointerEvents: 'none', zIndex: 4 });
  const guideLayer = el('div', { position: 'absolute', inset: '0', pointerEvents: 'none', zIndex: 5 });
  const itemLayer = el('div', { position: 'absolute', inset: '0', pointerEvents: 'none', zIndex: 6 });
  const fgLayer = el('div', { position: 'absolute', inset: '0', pointerEvents: 'none', zIndex: 7, filter: 'brightness(0.96)' });
  const fxLayer = el('div', { position: 'absolute', inset: '0', pointerEvents: 'none', zIndex: 8 });

  // foreground parcel piles cutting in from the bottom corners
  img('PropBoxes', {
    position: 'absolute', width: `${FG_LEFT.w}px`,
    left: `${FG_LEFT.x - FG_LEFT.w / 2}px`, top: `${FG_LEFT.y - FG_LEFT.w / 2}px`,
    filter: 'drop-shadow(0 8px 14px rgba(0,0,0,0.4))',
  }, fgLayer);
  img('PropBoxes', {
    position: 'absolute', width: `${FG_RIGHT.w}px`,
    left: `${FG_RIGHT.x - FG_RIGHT.w / 2}px`, top: `${FG_RIGHT.y - FG_RIGHT.w / 2}px`,
    transform: 'scaleX(-1)', filter: 'drop-shadow(0 8px 14px rgba(0,0,0,0.4))',
  }, fgLayer);

  // swipe guides flanking the parcel: ← bin, package →
  const guideL = img('GuideDiscard', {
    position: 'absolute', width: `${GUIDE_W}px`,
    left: `${W * 0.115 - GUIDE_W / 2}px`, top: `${REST.y - GUIDE_W / 2}px`,
    filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.3))', transition: 'opacity 0.22s',
  }, guideLayer);
  const guideR = img('GuideSend', {
    position: 'absolute', width: `${GUIDE_W}px`,
    left: `${W * 0.885 - GUIDE_W / 2}px`, top: `${REST.y - GUIDE_W / 2}px`,
    filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.3))', transition: 'opacity 0.22s',
  }, guideLayer);
  guideL.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-7px)' }],
    { duration: 900, direction: 'alternate', iterations: Infinity, easing: 'ease-in-out' });
  guideR.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(7px)' }],
    { duration: 900, direction: 'alternate', iterations: Infinity, easing: 'ease-in-out' });

  // "KAYDIR, AYIR" — the teaching caption, pulsing until a swipe is underway
  const caption = el('div', {
    position: 'absolute', left: '0', right: '0', top: `${H * 0.335 - 18}px`,
    textAlign: 'center', fontSize: '26px', fontWeight: '900', color: '#fff',
    textShadow: '0 2px 4px rgba(0,0,0,0.5)', pointerEvents: 'none',
    transition: 'opacity 0.22s',
  }, guideLayer);
  caption.textContent = 'KAYDIR, AYIR';
  caption.animate([{ opacity: 0.45 }, { opacity: 1 }],
    { duration: 780, direction: 'alternate', iterations: Infinity, easing: 'ease-in-out' });

  let hearts = heartsRow(engine.lives, engine.startingLives);
  pauseButton();

  // ---- run state --------------------------------------------------------
  // lofi chill pacing, straight from configureDifficulty(): round 1 ≈ 21s
  const itemTimeLimit = Math.max(7.5, 22.8 - 1.8 * engine.round);
  let item = null;            // { kind, eq, isTrue, mover, squash, ring, jitterX }
  let locked = true;          // no live package yet
  let timedOut = false;
  let spawnedAt = 0;
  let remaining = 0;
  let resolvedCount = 0;      // every package burns a slot, right or wrong
  let retryEq = null;         // a missed parcel comes back ONCE
  let isRetry = false;
  let swiping = false;
  const timeouts = new Set();

  function after(s, fn) {
    const id = setTimeout(() => { timeouts.delete(id); fn(); }, s * 1000);
    timeouts.add(id);
  }
  // like after(), but a fire while the pause sheet is up re-queues itself
  function afterPlay(s, fn) {
    after(s, function fire() {
      if (engine.paused) { after(0.2, fire); return; }
      fn();
    });
  }

  // ---- pile simulation (PilePhysics.swift, trimmed) ---------------------
  const bodies = [];   // { x,y,vx,vy,angle,spin,radius,floorY,depth,restTime,age,asleep,el }

  function addPileBody(kindName, jitterX, jitter) {
    const drop = discardDropPoint(jitterX);
    const radius = PILE_BOX_W * 0.32;
    const depth = Math.random();
    const node = img(kindName, {
      position: 'absolute', width: `${PILE_BOX_W}px`, left: '0', top: '0',
      filter: 'drop-shadow(0 6px 8px rgba(0,0,0,0.3))',
      zIndex: String(1 + Math.round(depth * 50)),
    }, pileLayer);
    const body = {
      x: drop.x, y: drop.y,
      vx: (drop.x - REST.x) / 0.16 * 0.30,   // gentle toss: drop NEAR the heap so it stacks
      vy: Math.max(140, (drop.y - REST.y) / 0.16 * 0.55) + 120,
      angle: -9,                              // matches the toss animation exactly
      spin: (-140 + Math.random() * 100) + jitter * 6,
      radius, floorY: pileFloorY(depth), depth,
      restTime: 0, age: 0, asleep: false, el: node,
    };
    bodies.push(body);
    renderBody(body);
    // the heap holds 9 boxes — the oldest tumbles away, and anything perched
    // on it loses its support and re-settles
    if (bodies.length > 9) {
      const gone = bodies.shift();
      gone.el.style.transition = 'opacity 0.5s';
      gone.el.style.opacity = '0';
      setTimeout(() => gone.el.remove(), 520);
      let lost = [gone], changed = true;
      while (changed) {
        changed = false;
        for (const b of bodies) {
          if (!b.asleep) continue;
          for (const g of lost) {
            const dx = b.x - g.x, dy = b.y - g.y;
            const reach = (b.radius + g.radius) * 1.05;
            if (dx * dx + dy * dy < reach * reach && b.y < g.y + 6) {
              b.asleep = false; b.restTime = 0;
              lost.push(b); changed = true;
              break;
            }
          }
        }
      }
    }
  }

  function renderBody(b) {
    const s = 0.92 + b.depth * 0.14;
    b.el.style.transform =
      `translate(${b.x - PILE_BOX_W / 2}px, ${b.y - PILE_BOX_W / 2}px) rotate(${b.angle}deg) scale(${s})`;
  }

  function pileStep() {
    if (bodies.every(b => b.asleep)) return;
    const gravity = H * 3.0;
    const support = bodies.map(() => 0);

    for (const b of bodies) {
      if (b.asleep) continue;
      b.vy += gravity * DT;
      b.x += b.vx * DT;
      b.y += b.vy * DT;
      b.angle += b.spin * DT;
    }

    // box-vs-box: a frozen heap is immovable geometry — steep contacts are
    // slippery (tumble down the pile), flat contacts grip (settle on top)
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const A = bodies[i], B = bodies[j];
        const dx = B.x - A.x, dy = B.y - A.y;
        const minDist = (A.radius + B.radius) * 0.90;
        const d2 = dx * dx + dy * dy;
        if (d2 >= minDist * minDist || d2 <= 0.001) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d, ny = dy / d;
        const overlap = minDist - d;
        if (A.asleep && B.asleep) continue;

        if (A.asleep || B.asleep) {
          const m = A.asleep ? B : A;
          const mi = A.asleep ? j : i;
          const ax = A.asleep ? nx : -nx;   // normal pointing away from the frozen box
          const ay = A.asleep ? ny : -ny;
          m.x += ax * overlap; m.y += ay * overlap;
          const vn = m.vx * ax + m.vy * ay;
          if (vn < 0) { m.vx -= 1.05 * vn * ax; m.vy -= 1.05 * vn * ay; }
          const squareness = -ay;
          if (squareness > 0.2) support[mi] += squareness * squareness;
          const vt = m.vx * -ay + m.vy * ax;
          if (squareness > 0.75) {
            m.vx -= vt * 0.35 * -ay; m.vy -= vt * 0.35 * ax;
            m.spin += ((vt / m.radius) * 57.3 - m.spin) * 0.20;
          } else {
            m.spin += ((vt / m.radius) * 57.3 - m.spin) * 0.08;
          }
        } else {
          A.x -= nx * overlap / 2; A.y -= ny * overlap / 2;
          B.x += nx * overlap / 2; B.y += ny * overlap / 2;
          const rvx = B.vx - A.vx, rvy = B.vy - A.vy;
          const vn = rvx * nx + rvy * ny;
          if (vn < 0) {
            const impulse = -1.02 * vn / 2;
            A.vx -= impulse * nx; A.vy -= impulse * ny;
            B.vx += impulse * nx; B.vy += impulse * ny;
          }
          const vt = rvx * -ny + rvy * nx;
          const grip = vt * 0.35 / 2;
          A.vx += grip * -ny; A.vy += grip * nx;
          B.vx -= grip * -ny; B.vy -= grip * nx;
        }
      }
    }

    // floor, soft frame wall, damping — then FREEZE once settled
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (b.asleep) continue;
      if (b.y + b.radius >= b.floorY) {
        b.y = b.floorY - b.radius;
        support[i] = 1;
        if (b.vy > 0) b.vy = Math.abs(b.vy) < 90 ? 0 : -b.vy * 0.16;
        b.vx *= Math.max(0, 1 - 6.5 * DT);
        const roll = (b.vx / b.radius) * 57.3;
        b.spin += (roll - b.spin) * 0.5;
      }
      const leftWall = -W * 0.04;   // right side stays open — overflow rolls off frame
      if (b.x - b.radius < leftWall) {
        b.x = leftWall + b.radius;
        b.vx = Math.abs(b.vx) * 0.2;
      }
      b.vx *= 1 - 0.25 * DT;
      b.spin *= 1 - 3.0 * DT;
      const still = Math.abs(b.vx) < 20 && Math.abs(b.vy) < 40;
      if (still) b.spin *= 1 - 8.0 * DT;   // a still box must not sit there twirling
      b.age += DT;
      const quiet = still && Math.abs(b.spin) < 25;
      b.restTime = quiet ? b.restTime + DT : 0;
      if ((quiet && ((b.restTime > 0.35 && support[i] > 0.75) || b.restTime > 1.0)) || b.age > 4.0) {
        b.asleep = true;
        b.vx = 0; b.vy = 0; b.spin = 0;
      }
      renderBody(b);
    }
  }

  // ---- the swipeable item ----------------------------------------------
  function spawnItem() {
    if (engine.phase !== 'playing' || engine.runEnding || engine.banner) return;
    // a missed parcel comes back ONCE for a second chance
    let eq;
    if (retryEq) {
      eq = retryEq; retryEq = null; isRetry = true;
      engine.lastFact = { a: eq.a, b: eq.b };   // the retry deal attributes too
    } else {
      eq = engine.makeEquation(); isRetry = false;   // factory sets lastFact
    }
    const kind = KINDS[Math.floor(Math.random() * KINDS.length)];

    const mover = el('div', {
      position: 'absolute', width: '318px', height: '318px',
      left: `${REST.x - 159}px`, top: `${REST.y - 159}px`,
      transform: `translateY(${-DROP_DISTANCE}px)`,
    }, itemLayer);
    const squash = el('div', {
      position: 'absolute', inset: '0', transformOrigin: 'center bottom',
    }, mover);
    img(kind.name, {
      position: 'absolute', width: `${kind.sprite}px`, height: `${kind.sprite}px`,
      left: `${(318 - kind.sprite) / 2}px`, top: `${(318 - kind.sprite) / 2}px`,
      objectFit: 'contain', filter: 'drop-shadow(0 10px 12px rgba(0,0,0,0.3))',
    }, squash);

    // the equation card, with its depleting countdown ring
    const label = el('div', {
      position: 'absolute', left: '50%', top: '50%',
      transform: `translate(-50%, -50%) translateY(${kind.labelOffset}px) rotate(-1.5deg)`,
      padding: '8px 16px', borderRadius: '10px',
      background: '#faf5e6', border: '2px solid rgba(115,89,64,0.35)',
      fontSize: '34px', fontWeight: '900', color: '#33291f',
      fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap',
      boxShadow: '0 4px 5px rgba(0,0,0,0.2)',
    }, squash);
    label.textContent = `${eq.a}×${eq.b}=${eq.shown}`;
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    Object.assign(svg.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', overflow: 'visible' });
    const ring = document.createElementNS(svgNS, 'rect');
    ring.setAttribute('rx', '10');
    ring.setAttribute('fill', 'none');
    ring.setAttribute('stroke-width', '5');
    ring.setAttribute('stroke-linecap', 'round');
    ring.setAttribute('pathLength', '1');
    ring.setAttribute('stroke-dasharray', '1');
    svg.appendChild(ring);
    label.appendChild(svg);
    requestAnimationFrame(() => {
      ring.setAttribute('x', '0'); ring.setAttribute('y', '0');
      ring.setAttribute('width', String(label.offsetWidth));
      ring.setAttribute('height', String(label.offsetHeight));
    });

    item = {
      kind, eq, isTrue: eq.a * eq.b === eq.shown,
      mover, squash, ring,
      jitterX: -0.05 + Math.random() * 0.10,   // nextDiscardJitterX
      dx: 0, dy: 0,
    };
    locked = false;
    timedOut = false;
    spawnedAt = performance.now();
    remaining = itemTimeLimit + 0.4;   // grace for the drop-in animation

    // anime landing: the fall stops dead at the bench, squashes, overexpands
    mover.style.transition = 'transform 0.45s ease-in';
    requestAnimationFrame(() => { mover.style.transform = 'translateY(0)'; });
    after(0.45, () => {
      if (item?.mover !== mover || locked) return;
      Haptics.light();
      impactBurst();
      squash.style.transition = 'transform 0.07s ease-out';
      squash.style.transform = 'scale(1.15, 0.76)';
      after(0.08, () => {
        squash.style.transition = 'transform 0.25s cubic-bezier(0.34,1.56,0.64,1)';
        squash.style.transform = 'scale(1, 1)';
      });
    });
  }

  // dust puffs and impact lines at the box's contact edge
  function impactBurst() {
    const cx = REST.x, cy = REST.y + 139;
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2 + 0.5;
      const p = img('FxPuff', {
        position: 'absolute', width: '52px', left: `${cx - 26}px`, top: `${cy - 26}px`,
        pointerEvents: 'none',
      }, fxLayer);
      p.animate([
        { transform: `translate(${Math.cos(angle) * 18}px, ${Math.sin(angle) * 3.5}px) rotate(${i * 67}deg) scale(1)`, opacity: 0.95 },
        { transform: `translate(${Math.cos(angle) * 98}px, ${Math.sin(angle) * 12 - 8}px) rotate(${i * 67 + 25}deg) scale(1.85)`, opacity: 0 },
      ], { duration: 450, easing: 'ease-out', fill: 'forwards' });
      setTimeout(() => p.remove(), 500);
    }
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + 0.2;
      const line = el('div', {
        position: 'absolute', width: '3.5px', height: '22px', borderRadius: '999px',
        background: 'rgba(255,255,255,0.85)', left: `${cx}px`, top: `${cy}px`,
        transformOrigin: 'center', pointerEvents: 'none',
      }, fxLayer);
      const rot = angle + Math.PI / 2;
      line.animate([
        { transform: `translate(${Math.cos(angle) * 46}px, ${Math.sin(angle) * 9}px) rotate(${rot}rad)`, opacity: 0.85 },
        { transform: `translate(${Math.cos(angle) * 106}px, ${Math.sin(angle) * 21}px) rotate(${rot}rad)`, opacity: 0 },
      ], { duration: 450, easing: 'ease-out', fill: 'forwards' });
      setTimeout(() => line.remove(), 500);
    }
  }

  // ---- resolution -------------------------------------------------------
  function resolve(goRight, touchX) {
    if (locked || !item || engine.phase !== 'playing' || engine.banner) return;
    locked = true;
    swiping = false;
    const it = item;
    const rt = (performance.now() - spawnedAt) / 1000;

    // fly-off: right → the belt handoff point, left → the discard drop point
    const off = goRight
      ? { x: BELT_START.x - REST.x, y: BELT_START.y - REST.y, rot: 0, scale: LANDED_SCALE * 1.05 }
      : { x: discardDropPoint(it.jitterX).x - REST.x, y: discardDropPoint(it.jitterX).y - REST.y, rot: -9, scale: LANDED_SCALE };
    it.mover.style.transition = 'transform 0.16s ease-in';
    it.mover.style.transform =
      `translate(${off.x}px, ${off.y}px) rotate(${off.rot}deg) scale(${off.scale})`;
    Sound.play(goRight ? 'whoosh' : 'toss', 0.3);

    after(0.17, () => {
      it.mover.remove();
      if (engine.phase !== 'playing') return;
      if (goRight) {
        // sent — lands on the outbound conveyor, which carries it off frame
        const box = img(it.kind.name, {
          position: 'absolute', width: `${PILE_BOX_W * 1.05}px`,
          left: `${BELT_START.x - PILE_BOX_W * 0.525}px`,
          top: `${BELT_START.y - PILE_BOX_W * 0.525}px`,
          filter: 'drop-shadow(0 6px 8px rgba(0,0,0,0.25))',
        }, beltLayer);
        box.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${W * 0.45}px)` }],
          { duration: 1000, easing: 'linear', fill: 'forwards' });
        setTimeout(() => box.remove(), 1300);
      } else {
        // binned — the physics heap takes over
        addPileBody(it.kind.name, it.jitterX, -6 + Math.random() * 12);
      }
    });

    // the judgment: send TRUE / bin FALSE = correct, anything else costs a heart
    const correct = goRight === it.isTrue;
    engine.answered(correct, rt);
    showVerdict(correct, goRight);
    if (!correct && !isRetry) retryEq = it.eq;   // second chance, never a third
    item = null;

    resolvedCount += 1;
    // answered() may have ended the run — runEnding leads the phase change
    if (engine.phase !== 'playing' || engine.runEnding) return;
    if (resolvedCount >= engine.targetCorrect) {
      // ended on a miss → no OLDU! pill, straight to the next intro
      afterPlay(0.6, () => engine.finishGame({ won: true, bannerText: correct ? 'OLDU!' : null }));
    } else {
      afterPlay(VERDICT_DWELL, spawnItem);
    }
  }

  // verdict follows the SWIPE direction: right → right side, left → left side
  function showVerdict(correct, goRight) {
    const mark = el('div', {
      position: 'absolute', left: `${W * (goRight ? 0.75 : 0.25)}px`, top: `${REST.y}px`,
      transform: 'translate(-50%,-50%) scale(0.3)', opacity: '0', pointerEvents: 'none',
      transition: 'transform 0.24s cubic-bezier(0.34,1.56,0.64,1), opacity 0.15s',
      filter: 'drop-shadow(0 0 8px rgba(255,255,255,0.8))',
    }, fxLayer);
    if (correct) {
      mark.style.fontSize = '84px';
      mark.style.fontWeight = '900';
      mark.style.color = '#26b84d';
      mark.textContent = '✓';
    } else {
      Object.assign(mark.style, {
        width: '96px', height: '96px', borderRadius: '50%',
        border: '14px solid #e13329',
      });
    }
    requestAnimationFrame(() => {
      mark.style.transform = 'translate(-50%,-50%) scale(1)';
      mark.style.opacity = '1';
    });
    setTimeout(() => { mark.style.opacity = '0'; }, 600);
    setTimeout(() => mark.remove(), 800);
  }

  // ---- input: the WHOLE scene is the swipe surface ----------------------
  const inputLayer = el('div', {
    position: 'absolute', inset: '0', zIndex: 30, touchAction: 'none',
  });
  let dragging = false, startX = 0, startY = 0, lastX = 0, lastT = 0, vx = 0;

  const onDown = e => {
    if (locked || !item || engine.paused || engine.banner) return;
    e.preventDefault();
    dragging = true;
    startX = e.clientX; startY = e.clientY;
    lastX = e.clientX; lastT = performance.now(); vx = 0;
    inputLayer.setPointerCapture?.(e.pointerId);
  };
  const onMove = e => {
    if (!dragging || locked || !item) return;
    if (engine.paused) { onUp(); return; }   // the pause sheet cancels the drag
    const now = performance.now();
    const dt = Math.max(1, now - lastT) / 1000;
    vx = 0.6 * vx + 0.4 * ((e.clientX - lastX) / dt);   // smoothed px/s
    lastX = e.clientX; lastT = now;
    // the stage is scaled to fit — undo that so the parcel tracks the finger
    const scale = Math.min(innerWidth / W, innerHeight / H);
    item.dx = (e.clientX - startX) / scale;
    item.dy = (e.clientY - startY) / scale;
    if (Math.abs(item.dx) > 8) swiping = true;
    item.mover.style.transition = 'none';
    item.mover.style.transform =
      `translate(${item.dx}px, ${item.dy * 0.2}px) rotate(${item.dx / 16}deg)`;
  };
  const onUp = () => {
    if (!dragging) return;
    dragging = false;
    swiping = false;
    if (locked || !item) return;
    const travelled = item.dx;
    const predicted = travelled + vx * 0.167 / Math.min(innerWidth / W, innerHeight / H);
    if (!engine.paused && (Math.abs(travelled) > 80 || Math.abs(predicted) > 220)) {
      const goRight = (Math.abs(predicted) > Math.abs(travelled) ? predicted : travelled) > 0;
      resolve(goRight);
    } else {
      // not committed — spring back to the bench
      item.mover.style.transition = 'transform 0.3s cubic-bezier(0.34,1.56,0.64,1)';
      item.mover.style.transform = 'translate(0, 0) rotate(0deg)';
      item.dx = 0; item.dy = 0;
    }
  };
  inputLayer.addEventListener('pointerdown', onDown);
  inputLayer.addEventListener('pointermove', onMove);
  inputLayer.addEventListener('pointerup', onUp);
  inputLayer.addEventListener('pointercancel', onUp);

  // ---- HUD refresh (hearts track lives) + banner (BannerView) -----------
  let shownLives = engine.lives;
  let bannerNode = null;
  const unsub = engine.onChange(() => {
    if (engine.lives !== shownLives) {
      shownLives = engine.lives;
      hearts.remove();
      hearts = heartsRow(engine.lives, engine.startingLives);
    }
    if (engine.banner && !bannerNode) {
      bannerNode = bannerPill(engine.banner);
    } else if (!engine.banner && bannerNode) {
      bannerNode.remove();
      bannerNode = null;
    }
  });

  // ---- the loop: countdown + pile physics; pause freezes the world ------
  let raf = 0, last = performance.now(), acc = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const elapsed = Math.min(0.25, (now - last) / 1000);
    last = now;
    if (engine.paused) { acc = 0; return; }
    acc += elapsed;
    while (acc >= DT) {
      acc -= DT;
      pileStep();
      // per-package countdown — a timed-out package acts out the left swipe
      if (item && !locked && !timedOut) {
        remaining -= DT;
        if (remaining <= 0) {
          remaining = 0;
          timedOut = true;
          resolve(false);
        }
      }
    }
    // depleting ring: yellow at full time → red as it runs out
    if (item && !locked) {
      const fraction = Math.max(0, Math.min(1, remaining / itemTimeLimit));
      const t = 1 - fraction;
      item.ring.setAttribute('stroke-dashoffset', String(1 - Math.max(0.001, fraction)));
      item.ring.setAttribute('stroke',
        `rgb(${Math.round((0.98 - 0.10 * t) * 255)}, ${Math.round((0.72 - 0.52 * t) * 255)}, 38)`);
    }
    // guides + caption only while the player can actually swipe
    const inputLive = !!item && !locked && !timedOut && !engine.banner;
    guideL.style.opacity = inputLive ? '1' : '0';
    guideR.style.opacity = inputLive ? '1' : '0';
    caption.style.opacity = inputLive && !swiping ? '1' : '0';
  }
  raf = requestAnimationFrame(frame);

  // first package straight away, like beginPlaying → spawnItem()
  spawnItem();

  // ---- teardown ---------------------------------------------------------
  return () => {
    cancelAnimationFrame(raf);
    inputLayer.removeEventListener('pointerdown', onDown);
    inputLayer.removeEventListener('pointermove', onMove);
    inputLayer.removeEventListener('pointerup', onUp);
    inputLayer.removeEventListener('pointercancel', onUp);
    unsub();
    for (const id of timeouts) clearTimeout(id);
  };
}
