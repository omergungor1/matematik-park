//
// flappy.js — port of FlappyView.swift
//
// Flap Attack — flappy-ducky maths through the Times Train's painted meadow.
// TAP to flap; pipes grow from the top OR the bottom (never both), each
// dangling an answer card past its tip — fly INTO the right answer to
// collect it. The grass bounces. Pipes don't kill on touch — they BLOCK:
// a hit pins the bird against the pipe face and the scrolling world drags
// it leftward while gravity and flaps still work. Only being pushed right
// off the left edge is the red O and on to the next mini game.
//

import { el, img, heartsRow, pauseButton, stageSize } from '../main.js';
import { Sound, Haptics } from '../audio.js';

const W = 390;

// FlappySim constants, verbatim (fractions: x of width, y of height)
const HOME_X = 0.30;         // cruising x — the bird eases back here when free
const BIRD_HALF_W = 0.03;    // horizontal collision half-width, fraction of width
const BIRD_R = 0.030;        // collision radius, fraction of height
const PIPE_W = 0.24;         // fraction of width — chunky, impactful
const CHIP_GAP = 0.165;      // card centre's distance past the pipe tip
const CHIP_HALF_H = 0.050;   // answer card half-height, fraction of height
const GROUND_Y = 0.885;      // grass line
const HORIZON_YF = 0.72;     // hills meet the meadow here

const DT = 1 / 60;
const SCROLL_SPEED = 0.32;   // widths per second
const GRAVITY = 1.6;         // heights per second²
const FLAP_KICK = -0.54;     // instant vy on tap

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

export function flappy(engine) {
  const { H } = stageSize();
  // ---- scene root ---------------------------------------------------------
  const layer = el('div', { position: 'absolute', inset: '0', overflow: 'hidden' });

  // ---- backdrop: anime summer sky, sun, clouds, hills, meadow, scenery ----
  el('div', {
    position: 'absolute', inset: '0',
    background: 'linear-gradient(to bottom,' +
      ' rgb(77,148,237) 0%, rgb(153,209,247) 55%, rgb(247,240,209) 100%)',
  }, layer);

  // the sun, with its soft bloom
  el('div', {
    position: 'absolute',
    left: `${W * 0.87 - W * 0.15}px`, top: `${H * 0.16 - W * 0.15}px`,
    width: `${W * 0.30}px`, height: `${W * 0.30}px`, borderRadius: '50%',
    background: 'rgba(255,235,153,0.45)', filter: 'blur(16px)',
  }, layer);
  el('div', {
    position: 'absolute',
    left: `${W * 0.87 - W * 0.085}px`, top: `${H * 0.16 - W * 0.085}px`,
    width: `${W * 0.17}px`, height: `${W * 0.17}px`, borderRadius: '50%',
    background: 'rgb(255,237,158)',
  }, layer);

  // drifting clouds, far parallax
  const CLOUD_W = [0.30, 0.22, 0.26], CLOUD_Y = [0.13, 0.23, 0.18];
  const clouds = CLOUD_W.map((wf, i) => img('FlappyCloud', {
    position: 'absolute', width: `${W * wf}px`, opacity: '0.9',
    top: `${H * CLOUD_Y[i] - W * wf * 0.3}px`,   // rough vertical centring
  }, layer));

  // painted hills strip, mirror-tiled, slow drift — 3 cycles × (tile + mirror)
  const hillH = W * 0.44, hillBottom = H * HORIZON_YF + 2;
  const hillTiles = [];
  for (let k = 0; k <= 2; k++) {
    for (const mirrored of [false, true]) {
      hillTiles.push({
        k, mirrored,
        node: img('FlappyHills', {
          position: 'absolute', width: `${W}px`, height: `${hillH}px`,
          top: `${hillBottom - hillH}px`,
          transform: mirrored ? 'scaleX(-1)' : 'none',
        }, layer),
      });
    }
  }

  // the meadow below the horizon
  el('div', {
    position: 'absolute', left: '0', right: '0', bottom: '0',
    height: `${H * (1 - HORIZON_YF)}px`,
    background: 'linear-gradient(to bottom,' +
      ' rgb(168,173,87), rgb(133,168,77), rgb(107,158,71))',
  }, layer);

  // mid-scene dressing: the rail line's sunflowers and windmills
  const SCENERY = ['FlappySunflowers', 'FlappyWindmill', 'FlappySunflowers',
                   'FlappySunflowers', 'FlappyWindmill', 'FlappySunflowers'];
  const sceneryLayer = el('div', { position: 'absolute', inset: '0' }, layer);
  const sceneryNodes = new Map();   // k -> img

  // the grass lip the pipes grow out of
  const grass = el('div', {
    position: 'absolute', left: '0', right: '0', bottom: '0',
    height: `${H * (1 - GROUND_Y)}px`, background: 'rgb(92,148,66)',
  }, layer);
  el('div', {
    position: 'absolute', left: '0', right: '0', top: '0',
    height: `${H * 0.012}px`, background: 'rgb(184,219,112)',
  }, grass);

  // ---- pipes + cards live between grass and bird --------------------------
  const pipeLayer = el('div', { position: 'absolute', inset: '0' }, layer);

  // ---- the hero bird: two hand-painted frames, cross-faded ----------------
  const birdW = H * 0.115;
  const birdNode = el('div', {
    position: 'absolute', width: `${birdW}px`, height: `${birdW}px`,
    marginLeft: `${-birdW / 2}px`, marginTop: `${-birdW / 2}px`,
    transition: 'transform 0.10s ease-out',
    filter: 'drop-shadow(0 3px 4px rgba(0,0,0,0.18))',
    pointerEvents: 'none', zIndex: 5,
  }, layer);
  const birdDown = img('FlappyBirdDown', {
    position: 'absolute', inset: '0', width: '100%', height: '100%', objectFit: 'contain',
  }, birdNode);
  const birdUp = img('FlappyBirdUp', {
    position: 'absolute', inset: '0', width: '100%', height: '100%', objectFit: 'contain',
    opacity: '0',
  }, birdNode);

  // the house light grade: warm wash from the sun's corner + vignette
  el('div', {
    position: 'absolute', inset: '0', pointerEvents: 'none', zIndex: 6,
    background: `radial-gradient(circle ${W * 0.95}px at ${W * 0.87}px ${H * 0.14}px,` +
      ' rgba(255,217,115,0.18), transparent 70%)',
  }, layer);
  el('div', {
    position: 'absolute', inset: '0', pointerEvents: 'none', zIndex: 6,
    background: `radial-gradient(circle ${W * 1.05}px at 50% 50%,` +
      ' transparent 62%, rgba(0,0,0,0.16) 100%)',
  }, layer);

  // ---- prompt card, TAP hint, banner, verdicts ----------------------------
  let promptNode = null;
  const tapHint = el('div', {
    position: 'absolute', left: '0', right: '0', top: `${H * 0.62 - 16}px`,
    textAlign: 'center', fontSize: '26px', fontWeight: '900', color: '#fff',
    textShadow: '0 2px 4px rgba(0,0,0,0.5)', pointerEvents: 'none', zIndex: 8,
  }, layer);
  tapHint.textContent = 'DOKUN, KANAT ÇIRP!';

  let bannerNode = null;
  function renderBanner() {
    if (engine.banner && !bannerNode) {
      bannerNode = bannerPill(engine.banner, layer);
    } else if (!engine.banner && bannerNode) {
      bannerNode.remove();
      bannerNode = null;
    }
  }

  // the ✓/O lands at the crush spot when there is one, else screen centre
  function verdict(kind, xf = 0.5, yf = 0.32) {
    const mark = el('div', {
      position: 'absolute', left: `${W * xf}px`, top: `${H * yf}px`,
      transform: 'translate(-50%,-50%) scale(0.3)', textAlign: 'center',
      fontSize: '72px', fontWeight: '900', lineHeight: '1',
      color: kind === 'tick' ? '#2ca24c' : '#d9302c',
      textShadow: '0 3px 6px rgba(0,0,0,0.4)',
      transition: 'transform 0.25s cubic-bezier(0.34,1.56,0.64,1), opacity 0.25s',
      pointerEvents: 'none', zIndex: 25,
    }, layer);
    mark.textContent = kind === 'tick' ? '✓' : 'O';
    requestAnimationFrame(() => mark.style.transform = 'translate(-50%,-50%) scale(1)');
    setTimeout(() => { mark.style.opacity = '0'; }, 550);
    setTimeout(() => mark.remove(), 850);
  }

  // ---- HUD ----------------------------------------------------------------
  let hearts = heartsRow(engine.lives, engine.startingLives);
  pauseButton();

  // ---- sim state ----------------------------------------------------------
  let birdX = HOME_X;
  let birdY = 0.45;
  let birdVY = 0.0;
  let started = false;
  let dead = false;
  let celebrating = false;
  let pinnedLastStep = false;
  let time = 0;
  let distance = 0;
  let sinceSpawn = 10.0;       // first pipe arrives promptly
  let pipes = [];              // {x, fromTop, length, optionIndex, chipCollected, node, cardNode}
  let wingTimer = null;

  // question state
  let question = null;
  let questionAt = 0;
  let wrongCardStreak = 0;     // three wrong cards in a row → the next is right
  const timeouts = new Set();
  function after(sec, fn) {
    const id = setTimeout(() => { timeouts.delete(id); fn(); }, sec * 1000);
    timeouts.add(id);
  }

  function chipCenterY(pipe) {
    return pipe.fromTop
      ? pipe.length + CHIP_GAP
      : (GROUND_Y - pipe.length) - CHIP_GAP;
  }

  // EVERY pipe carries a card while a question is live: straight 50/50
  // right-vs-wrong, never more than three wrong cards in a row.
  function dealCard() {
    if (!question) return null;
    if (wrongCardStreak >= 3 || Math.random() < 0.5) {
      wrongCardStreak = 0;
      return question.correctIndex;
    }
    wrongCardStreak += 1;
    const wrongs = question.options.map((_, i) => i).filter(i => i !== question.correctIndex);
    return wrongs[Math.floor(Math.random() * wrongs.length)];
  }

  // a new (or resolved) question re-deals on the spot: every pipe the bird
  // hasn't reached yet carries the NEW answers; pipes behind drop theirs.
  function redealPipes() {
    wrongCardStreak = 0;
    for (const pipe of pipes) {
      if (pipe.x - PIPE_W / 2 > birdX + BIRD_R) {
        pipe.optionIndex = dealCard();
      } else {
        pipe.optionIndex = null;
      }
      syncCardNode(pipe);
    }
  }

  function spawnQuestion() {
    question = engine.makeChoiceQuestion(3);
    questionAt = performance.now();
    redealPipes();
    // prompt card, canonical face, spring pop
    promptNode?.remove();
    promptNode = el('div', {
      position: 'absolute', left: '50%', top: `${H * 0.185}px`,
      transform: 'translate(-50%,-50%) scale(0.6)', opacity: '0',
      padding: '10px 20px', borderRadius: '12px',
      background: 'rgb(250,245,230)', border: '2px solid rgba(115,89,64,0.35)',
      boxShadow: '0 5px 6px rgba(0,0,0,0.3)',
      fontSize: '34px', fontWeight: '900', color: 'rgb(51,41,31)',
      fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap',
      transition: 'transform 0.28s cubic-bezier(0.34,1.56,0.64,1), opacity 0.2s',
      pointerEvents: 'none', zIndex: 10,
    }, layer);
    promptNode.textContent = `${question.promptText} = ?`;
    requestAnimationFrame(() => {
      if (!promptNode) return;
      promptNode.style.transform = 'translate(-50%,-50%) scale(1)';
      promptNode.style.opacity = '1';
    });
  }

  function clearQuestion() {
    question = null;
    redealPipes();               // no live question → pipes go bare
    promptNode?.remove();
    promptNode = null;
  }

  // ---- pipe DOM -----------------------------------------------------------
  const pipeWpx = W * PIPE_W;
  const capH = pipeWpx * 160 / 416;    // cap slice is 416×160, body 348 wide

  function makePipeNode(pipe) {
    const h = H * pipe.length;
    const node = el('div', {
      position: 'absolute', width: `${pipeWpx}px`, height: `${h}px`,
      top: pipe.fromTop ? '0' : `${H * GROUND_Y - h}px`,
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      transform: pipe.fromTop ? 'none' : 'scaleY(-1)',
      filter: 'drop-shadow(4px 0 6px rgba(0,0,0,0.20))',
      pointerEvents: 'none',
    }, pipeLayer);
    img('FlappyPipeBody', {
      width: `${pipeWpx * 348 / 416}px`, height: `${Math.max(1, h - capH + 1)}px`,
      marginBottom: '-1px',
    }, node);
    img('FlappyPipeCap', { width: `${pipeWpx}px`, height: `${capH}px` }, node);
    return node;
  }

  function syncCardNode(pipe) {
    const show = pipe.optionIndex != null && !pipe.chipCollected && question;
    if (show && !pipe.cardNode) {
      pipe.cardNode = el('div', {
        position: 'absolute', transform: 'translate(-50%,-50%)',
        padding: '11px 24px', borderRadius: '14px',
        background: 'rgb(250,245,230)', border: '3px solid rgb(217,179,89)',
        boxShadow: '0 5px 7px rgba(0,0,0,0.3)',
        fontSize: '38px', fontWeight: '900', color: 'rgb(51,41,31)',
        fontVariantNumeric: 'tabular-nums',
        pointerEvents: 'none', zIndex: 4,
      }, pipeLayer);
    } else if (!show && pipe.cardNode) {
      pipe.cardNode.remove();
      pipe.cardNode = null;
    }
    if (pipe.cardNode) pipe.cardNode.textContent = question.options[pipe.optionIndex];
  }

  function spawnPipe() {
    // pipe from ONE side only, kept SHORT so the card floats clear of the tip
    const pipe = {
      x: 1.0 + PIPE_W,
      fromTop: Math.random() < 0.5,
      length: 0.18 + Math.random() * (0.32 - 0.18),
      optionIndex: dealCard(),
      chipCollected: false,
      node: null, cardNode: null,
    };
    pipe.node = makePipeNode(pipe);
    syncCardNode(pipe);
    pipes.push(pipe);
  }

  function cullPipe(pipe) {
    pipe.node?.remove();
    pipe.cardNode?.remove();
  }

  // ---- collect / crash outcomes ------------------------------------------
  function onCollect(pipe) {
    if (!question || engine.phase !== 'playing') return;
    const optionIndex = pipe.optionIndex;
    const rt = Math.min(8, (performance.now() - questionAt) / 1000);
    if (optionIndex === question.correctIndex) {
      engine.answered(true, rt);
      verdict('tick');
      clearQuestion();
      if (engine.correctCount >= engine.targetCorrect) {
        // cleared — victory lap: still flyable, but the world is safe
        celebrating = true;
        after(0.6, () => engine.finishGame({ won: true, bannerText: 'UÇTUN!' }));
      } else {
        after(0.65, () => {   // verdictDwell
          if (engine.phase === 'playing' && !engine.banner && !dead) spawnQuestion();
        });
      }
    } else {
      // red O and a life, but the bird flies on and the question stays up
      engine.answered(false, rt);
      verdict('circle');
    }
  }

  function crash() {
    if (dead) return;
    dead = true;
    birdVY = Math.min(birdVY, 0.2);
    // the O belongs at the spot nearest the screen where it got crushed
    const cx = Math.max(0.08, Math.min(0.92, birdX));
    if (engine.phase === 'playing' && !engine.banner) {
      engine.answered(false, 8);
      verdict('circle', cx, birdY);
      Haptics.heavy();
      clearQuestion();
      // one red O, one life, and the run skips on to the next mini game
      after(1.5, () => {
        if (engine.phase === 'playing') engine.finishGame({ won: false, bannerText: 'CRASHED!' });
      });
    }
  }

  // ---- the physics step, verbatim from FlappySim.step() -------------------
  function step() {
    time += DT;

    if (!started) {
      // pre-flight: the world is ALREADY flying past — gentle bob
      birdY = 0.45 + 0.012 * Math.sin(time * 3.2);
      distance += SCROLL_SPEED * DT;
      return;
    }

    // the bird — same physics whether racing or celebrating
    birdVY = Math.min(1.05, birdVY + GRAVITY * DT);
    birdY += birdVY * DT;
    if (birdY < 0.045) {                 // soft ceiling — no crash, just a bonk
      birdY = 0.045;
      birdVY = Math.max(0, birdVY);
    }

    if (celebrating) {
      // victory lap: existing pipes scroll off, none spawn, nothing crashes
      birdX += (HOME_X - birdX) * Math.min(1, DT * 3.0);
      if (birdY + BIRD_R >= GROUND_Y) {
        birdY = GROUND_Y - BIRD_R;
        birdVY = -0.22;
      }
      distance += SCROLL_SPEED * DT;
      for (const pipe of pipes) pipe.x -= SCROLL_SPEED * DT;
      pipes = pipes.filter(p => (p.x >= -PIPE_W) || (cullPipe(p), false));
      return;
    }

    if (dead) {
      // crushed behind a pole: the bird STAYS where it was pushed
      birdVY = 0;
      distance += SCROLL_SPEED * DT;
      return;
    }

    // the world
    distance += SCROLL_SPEED * DT;
    for (const pipe of pipes) pipe.x -= SCROLL_SPEED * DT;
    pipes = pipes.filter(p => (p.x >= -PIPE_W) || (cullPipe(p), false));

    sinceSpawn += SCROLL_SPEED * DT;
    if (sinceSpawn >= 0.85) {   // roomy spacing — each pipe its own moment
      sinceSpawn = 0;
      spawnPipe();
    }

    // ---- collisions
    const by = birdY, r = BIRD_R;

    // the grass is friendly — bounce and keep flying
    if (by + r >= GROUND_Y) {
      birdY = GROUND_Y - r;
      birdVY = -0.22;
    }

    // pipes block instead of kill: pinned against the face, dragged left
    let pinned = false;
    for (const pipe of pipes) {
      const blockedV = pipe.fromTop
        ? by - r < pipe.length
        : by + r > GROUND_Y - pipe.length;
      const front = pipe.x - PIPE_W / 2;
      if (blockedV && birdX + BIRD_HALF_W > front && birdX < pipe.x + PIPE_W / 2) {
        birdX = front - BIRD_HALF_W;
        pinned = true;
      }

      // the answer card's OWN 2D box — asymmetric: the RIGHT answer is a
      // big soft target, wrong answers need a real hit
      if (pipe.optionIndex != null && !pipe.chipCollected && question) {
        const isCorrect = pipe.optionIndex === question.correctIndex;
        const halfX = PIPE_W * (isCorrect ? 1.05 : 0.35);
        const halfY = isCorrect ? CHIP_HALF_H * 1.2 + r : CHIP_HALF_H * 0.70;
        if (Math.abs(pipe.x - birdX) < halfX &&
            Math.abs(by - chipCenterY(pipe)) < halfY) {
          pipe.chipCollected = true;
          syncCardNode(pipe);
          onCollect(pipe);
        }
      }
    }

    if (pinned && !pinnedLastStep) Haptics.heavy();   // the thud, once per hit
    pinnedLastStep = pinned;

    if (!pinned && birdX < HOME_X) {
      // free again — glide forward to the cruising spot
      birdX = Math.min(HOME_X, birdX + (HOME_X - birdX) * DT * 2.4 + 0.02 * DT);
    }

    // pushed clean off the screen — the one way pipes end it
    if (birdX < -0.13) crash();
  }

  // ---- render -------------------------------------------------------------
  function render() {
    // clouds, far parallax
    const cloudCycle = 1.9;
    clouds.forEach((c, i) => {
      const x = cloudCycle
        - ((distance * 0.18 + i * cloudCycle / 3) % cloudCycle)
        - 0.15;
      c.style.left = `${W * x - W * CLOUD_W[i] / 2}px`;
    });

    // hills strip
    const cycle = W * 2;
    const shift = -((W * distance * 0.10) % cycle);
    for (const t of hillTiles) {
      const base = t.k * cycle + shift;
      const cx = t.mirrored ? base + W * 1.5 - W : base + W / 2 - W;
      t.node.style.left = `${cx - W / 2}px`;
    }

    // scenery sprites, windowed by index
    const scroll = W * distance * 0.32;
    const spacing = W * 0.55;
    const sceneGroundY = H * (HORIZON_YF + 0.04);
    const first = Math.floor((scroll - W * 0.4) / spacing);
    const count = Math.ceil((W * 1.8) / spacing);
    for (const [k, node] of sceneryNodes) {
      if (k < first || k > first + count) { node.remove(); sceneryNodes.delete(k); }
    }
    for (let k = first; k <= first + count; k++) {
      let node = sceneryNodes.get(k);
      if (!node) {
        const idx = ((k % SCENERY.length) + SCENERY.length) % SCENERY.length;
        const isWindmill = SCENERY[idx] === 'FlappyWindmill';
        const h = H * (isWindmill ? 0.155 : 0.085);
        node = img(SCENERY[idx], {
          position: 'absolute', height: `${h}px`,
          top: `${sceneGroundY - h}px`, transform: 'translateX(-50%)',
        }, sceneryLayer);
        sceneryNodes.set(k, node);
      }
      node.style.left = `${k * spacing - scroll}px`;
    }

    // pipes + cards
    for (const pipe of pipes) {
      pipe.node.style.left = `${W * pipe.x - pipeWpx / 2}px`;
      if (pipe.cardNode) {
        pipe.cardNode.style.left = `${W * pipe.x}px`;
        pipe.cardNode.style.top = `${H * chipCenterY(pipe)}px`;
      }
    }

    // the bird: position + flappy lean (noses up on the kick, dives falling)
    const lean = dead ? 0 : Math.max(-26, Math.min(72, birdVY * 95));
    birdNode.style.left = `${W * birdX}px`;
    birdNode.style.top = `${H * birdY}px`;
    birdNode.style.transform = `rotate(${lean}deg)`;

    // TAP TO FLAP pulse
    if (!started) {
      tapHint.style.opacity = String(0.4 + 0.6 * (0.5 + 0.5 * Math.sin(time * 4)));
    } else if (tapHint.style.display !== 'none') {
      tapHint.style.display = 'none';
    }

    renderBanner();
  }

  // ---- input --------------------------------------------------------------
  function flap() {
    // taps keep flapping through the UÇTUN! victory lap — only a
    // game-over locks the bird out
    if (engine.paused) return;
    if (engine.banner && !celebrating) return;
    if (dead) return;
    if (!started) started = true;
    birdVY = FLAP_KICK;
    Sound.play('tap', 0.6);
    Haptics.light();
    // wing beat: up-frame for the kick, back to glide
    birdUp.style.opacity = '1';
    birdDown.style.opacity = '0';
    clearTimeout(wingTimer);
    wingTimer = setTimeout(() => {
      birdUp.style.opacity = '0';
      birdDown.style.opacity = '1';
    }, 160);
  }
  const onPointerDown = e => { e.preventDefault(); flap(); };
  layer.addEventListener('pointerdown', onPointerDown);

  // ---- HUD refresh (hearts track lives) -----------------------------------
  let shownLives = engine.lives;
  const unsub = engine.onChange(() => {
    if (engine.lives !== shownLives) {
      shownLives = engine.lives;
      hearts.remove();
      hearts = heartsRow(engine.lives, engine.startingLives);
    }
    renderBanner();
  });

  // ---- the loop: fixed 60fps steps inside rAF; pause freezes the sim ------
  let raf = 0;
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const elapsed = Math.min(0.25, (now - last) / 1000);
    last = now;
    if (engine.paused) { acc = 0; return; }   // the pause sheet freezes the world
    acc += elapsed;
    while (acc >= DT) {
      acc -= DT;
      step();
    }
    render();
  }
  raf = requestAnimationFrame(frame);

  // first question straight away, like beginPlaying → spawnFlappyQuestion()
  spawnQuestion();

  // ---- teardown -----------------------------------------------------------
  return () => {
    cancelAnimationFrame(raf);
    layer.removeEventListener('pointerdown', onPointerDown);
    unsub();
    clearTimeout(wingTimer);
    for (const id of timeouts) clearTimeout(id);
  };
}
