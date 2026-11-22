//
// cardTrick.js — port of CardTrickView.swift
//
// The magician's shell game. Shape cards (duck, star, heart) are dealt
// face-up with the candidate answers on chips beneath them: find the right
// product, remember WHICH card it sits under. The chips vanish, the cards
// flip, and they shuffle slowly — slow enough for a child to track. When
// they rest, the "?" chips fade back in one by one and the child taps the
// card they followed. It flips: tick or O — and the chip under the true
// card reveals the answer while the rest disappear. 2 cards at ≤50% skill,
// 3 above. No clock. Fixed length: every pick uses a round (3 rounds).
//

import { el, img, heartsRow, pauseButton, stageSize } from '../main.js';
import { Sound, Haptics } from '../audio.js';

const W = 390;

// CardTrickLayout, verbatim (H-derived rows live inside cardTrick)
const cardW = W * 0.26;
const cardH = cardW * 1.55;          // faces are ~600×840–930, contain-fit
const slotX = (slot, count) =>
  W * (count === 2 ? [0.30, 0.70] : [0.20, 0.50, 0.80])[Math.min(slot, count - 1)];

// shape faces by ORIGINAL option index — fixed per round
const FACES = ['CardFaceDuck', 'CardFaceStar', 'CardFaceHeart'];

const SPRING = 'cubic-bezier(0.34,1.56,0.64,1)';
const CHIP_W = 88, CHIP_H = 56;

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
    pill.style.transform = 'translate(-50%,-50%) scale(1)';
    pill.style.opacity = '1';
  });
  return pill;
}

export function cardTrick(engine) {
  const { H } = stageSize();
  const promptY = H * 0.27;
  const cardY = H * 0.56;
  const chipY = H * 0.74;
  img('CardTrickBackground', {
    position: 'absolute', inset: '0', width: '100%', height: '100%', objectFit: 'cover',
  });

  const layer = el('div', { position: 'absolute', inset: '0' });
  const bannerLayer = el('div', { position: 'absolute', inset: '0', zIndex: 35, pointerEvents: 'none' });

  let hearts = heartsRow(engine.lives, engine.startingLives);
  pauseButton();
  const unsub = engine.onChange(() => {
    hearts.remove();
    hearts = heartsRow(engine.lives, engine.startingLives);
  });

  // ---- timers that die with the scene and freeze under the pause sheet ---

  let torn = false;
  const timers = new Set();
  const later = (ms, fn) => {
    const id = setTimeout(() => { timers.delete(id); if (!torn) fn(); }, ms);
    timers.add(id);
  };
  // pause-aware sleep: the choreography's clock only runs while unpaused
  function wait(ms) {
    return new Promise(res => {
      let remaining = ms, last = performance.now();
      let id;
      const tick = () => {
        timers.delete(id);
        if (torn) return;                        // never resolves after teardown
        const now = performance.now();
        if (!engine.paused) remaining -= now - last;
        last = now;
        if (remaining <= 0) { res(); return; }
        id = setTimeout(tick, Math.min(remaining + 5, 100));
        timers.add(id);
      };
      id = setTimeout(tick, 0);
      timers.add(id);
    });
  }

  // ---- round state -------------------------------------------------------

  let played = 0;             // fixed-length: 3 picks, right or wrong
  let lastCorrect = false;
  let question = null;
  let count = 3;
  let slots = [0, 1, 2];      // slots[originalIndex] = current slot
  let choreo = 'showing';     // showing | hiding | shuffling | ready | revealed
  let dealtAll = false;       // the whole table is out — a tap starts the shuffle
  let locked = false;
  let token = 0;              // cancels stale choreography (early-shuffle tap)
  let spawnedAt = 0;
  let cards = [], chips = [], prompt = null;

  // ---- builders ----------------------------------------------------------

  function makePrompt() {
    const p = el('div', {
      position: 'absolute', left: '50%', top: `${promptY}px`,
      transform: 'translate(-50%,-50%) scale(0.5)', opacity: '0',
      padding: '16px 30px', background: '#fdf3dc', border: '3px solid #f0a830',
      borderRadius: '18px', fontSize: '32px', fontWeight: '900', color: '#3d2413',
      whiteSpace: 'nowrap', boxShadow: '0 4px 8px rgba(0,0,0,0.25)',
      transition: `transform 0.35s ${SPRING}, opacity 0.25s`,
    }, layer);
    p.textContent = `${question.promptText} = ?`;
    p.dataset.baseTransform = 'translate(-50%,-50%)';
    return p;
  }

  // A double-sided playing card that flips on its vertical axis — the
  // wrapper turns rotateY while the faces swap opacity at the 90° edge,
  // exactly the TrickCard construction.
  function makeCard(original) {
    const pos = el('div', {
      position: 'absolute',
      left: `${slotX(slots[original], count) - cardW / 2}px`,
      top: `${cardY - cardH / 2}px`,
      width: `${cardW}px`, height: `${cardH}px`,
      transition: 'left 0.6s ease-in-out', cursor: 'pointer',
    }, layer);
    const pop = el('div', {
      width: '100%', height: '100%', perspective: '700px',
      transform: 'scale(0.3)', opacity: '0',
      transition: `transform 0.3s ${SPRING}, opacity 0.25s`,
    }, pos);
    const flip = el('div', {
      width: '100%', height: '100%', position: 'relative',
      transition: 'transform 0.45s ease-in-out',
    }, pop);
    const face = img(FACES[original], {
      position: 'absolute', inset: '0', width: '100%', height: '100%',
      objectFit: 'contain', opacity: '1',
      filter: 'drop-shadow(0 6px 8px rgba(0,0,0,0.30))',
    }, flip);
    const back = img('CardBack', {
      position: 'absolute', inset: '0', width: '100%', height: '100%',
      objectFit: 'contain', opacity: '0',
      transform: 'rotateY(180deg)',              // reads unmirrored once turned
      filter: 'drop-shadow(0 6px 8px rgba(0,0,0,0.30))',
    }, flip);
    pos.onclick = () => tapped(original);
    return { pos, pop, flip, face, back, up: true };
  }

  function makeChip(original) {
    const pos = el('div', {
      position: 'absolute',
      left: `${slotX(slots[original], count) - CHIP_W / 2}px`,
      top: `${chipY - CHIP_H / 2}px`,
      width: `${CHIP_W}px`, height: `${CHIP_H}px`,
      transition: 'left 0.6s ease-in-out', cursor: 'pointer',
    }, layer);
    const pop = el('div', {
      width: '100%', height: '100%', boxSizing: 'border-box',
      borderRadius: '14px', background: '#fdf3dc', border: '3px solid #d9b26a',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: '26px', fontWeight: '900', color: '#3d2413',
      boxShadow: '0 4px 6px rgba(0,0,0,0.25)',
      transform: 'scale(0.3)', opacity: '0',
      transition: `transform 0.3s ${SPRING}, opacity 0.25s`,
    }, pos);
    // the "?" chip is a pick target too — same as tapping its card
    pos.onclick = () => tapped(original);
    return { pos, pop };
  }

  const showPop = (node, on) => {
    // compose with the node's base transform (the prompt is centered via
    // translate(-50%,-50%) — overwriting it threw the card top-right)
    const base = node.dataset.baseTransform ?? '';
    node.style.transform = `${base} scale(${on ? 1 : 0.3})`.trim();
    node.style.opacity = on ? '1' : '0';
  };

  function setFaceUp(card, up) {
    if (card.up === up) return;
    card.up = up;
    card.flip.style.transform = `rotateY(${up ? 0 : 180}deg)`;
    later(225, () => {                    // swap faces edge-on, mid-turn
      card.face.style.opacity = up ? '1' : '0';
      card.back.style.opacity = up ? '0' : '1';
    });
  }

  function applyPositions() {
    for (let o = 0; o < count; o++) {
      cards[o].pos.style.left = `${slotX(slots[o], count) - cardW / 2}px`;
      chips[o].pos.style.left = `${slotX(slots[o], count) - CHIP_W / 2}px`;
    }
  }

  // ---- deal + choreography ----------------------------------------------

  function deal() {
    layer.innerHTML = '';
    // 2 cards at ≤50% skill, 3 above — spawnCardTrickQuestion, verbatim
    count = engine.skill > 0.5 ? 3 : 2;
    question = engine.makeChoiceQuestion(count);
    slots = Array.from({ length: count }, (_, i) => i);
    locked = false;
    dealtAll = false;
    choreo = 'showing';
    spawnedAt = performance.now();

    prompt = makePrompt();
    cards = []; chips = [];
    for (let o = 0; o < count; o++) {
      cards.push(makeCard(o));
      chips.push(makeChip(o));
      chips[o].pop.textContent = String(question.options[o]);
    }
    runChoreo();
  }

  async function runChoreo() {
    const tok = ++token;
    // beat… QUESTION…
    await wait(400); if (tok !== token) return;
    showPop(prompt, true);
    Haptics.light();
    await wait(800); if (tok !== token) return;
    // …beat… CARD 1 + its chip… beat… CARD 2 + its chip — the train's
    // reveal rhythm, one slot at a time, left to right
    for (let s = 0; s < count; s++) {
      if (tok !== token) return;
      showPop(cards[s].pop, true);
      showPop(chips[s].pop, true);
      Haptics.light();
      if (s === count - 1) dealtAll = true;   // a tap may start the shuffle now
      await wait(450);
    }
    if (tok !== token) return;
    // MEMORIZE time — or tap any card to start the shuffle early
    await wait(2300); if (tok !== token) return;
    beginShuffle();
  }

  // Reached on its own clock, or EARLY by a tap on the face-up table.
  async function beginShuffle() {
    if (choreo !== 'showing') return;
    const tok = ++token;                 // cancels the pending memorize wait

    // the chips vanish AS the cards turn their backs — one moment
    choreo = 'hiding';
    chips.forEach(c => showPop(c.pop, false));
    cards.forEach(c => setFaceUp(c, false));
    await wait(700); if (tok !== token) return;

    // …and shuffle: slow, trackable swaps. The ANSWER card gets moved
    // around plenty — but only ever ONE slot per move (1→2→3 or 1→2→1,
    // never 1→3), so a child's eye can ride it the whole way.
    choreo = 'shuffling';
    const swaps = count === 2 ? 3 : 5;
    for (let k = 0; k < swaps; k++) {
      if (tok !== token) return;
      const correctSlot = slots[question.correctIndex];
      let pair;
      if (count === 2) {
        pair = [0, 1];
      } else if (Math.random() < 0.75) {
        // the star of the trick takes one step left or right
        const dest = correctSlot === 1 ? (Math.random() < 0.5 ? 0 : 2) : 1;
        pair = [correctSlot, dest];
      } else {
        // a decoy beat: the OTHER two cards trade around it
        const others = [0, 1, 2].filter(s => s !== correctSlot);
        pair = [others[0], others[1]];
      }
      const i = slots.indexOf(pair[0]), j = slots.indexOf(pair[1]);
      [slots[i], slots[j]] = [slots[j], slots[i]];
      applyPositions();
      Haptics.light();
      await wait(780);
    }
    if (tok !== token) return;

    // rest — then the "?" chips fade in one by one, train-style
    await wait(350); if (tok !== token) return;
    choreo = 'ready';
    for (let s = 0; s < count; s++) {
      if (tok !== token) return;
      for (let o = 0; o < count; o++) {
        if (slots[o] === s) { chips[o].pop.textContent = '?'; showPop(chips[o].pop, true); }
      }
      await wait(180);
    }
  }

  // ---- input -------------------------------------------------------------

  // Any tap on the face-up table = "got it, shuffle!" — otherwise a pick.
  function tapped(original) {
    if (engine.paused || torn) return;
    if (choreo === 'showing' && dealtAll) {
      Sound.play('tap');
      Haptics.light();
      beginShuffle();
      return;
    }
    if (choreo === 'ready' && !locked) pick(original);
  }

  function pick(original) {
    locked = true;
    choreo = 'revealed';
    Sound.play('tap');
    Haptics.light();
    const rt = Math.min((performance.now() - spawnedAt) / 1000, 6);
    const correct = original === question.correctIndex;
    lastCorrect = correct;

    // the chosen card turns over…
    setFaceUp(cards[original], true);

    // …the flip gets a beat before the verdict stamps ON the turned card,
    // and the chip under the true card lands WITH the tick/O — same instant
    later(450, () => {
      engine.answered(correct, rt);       // score/streak/lives + ✓/O sfx
      setFaceUp(cards[question.correctIndex], true);
      for (let o = 0; o < count; o++) {
        chips[o].pop.textContent = String(question.options[question.correctIndex]);
        showPop(chips[o].pop, o === question.correctIndex);
      }
      verdictMark(correct, slots[original]);
    });

    // after a beat to take it in, the whole table leaves exactly the way
    // the chips leave at shuffle time: the same shrink-and-fade, all at once
    later(1550, () => {
      if (engine.phase !== 'playing' || engine.runEnding) return;
      cards.forEach(c => showPop(c.pop, false));
      chips.forEach(c => showPop(c.pop, false));
      prompt.style.transition = 'transform 0.2s ease-out, opacity 0.2s ease-out';
      showPop(prompt, false);
    });

    // Fixed-length: every pick uses a round.
    later(2200, () => {
      if (engine.phase !== 'playing' || engine.runEnding) return;
      played += 1;
      if (played >= engine.targetCorrect) {
        if (lastCorrect) {
          showBanner('İŞTE!');
          engine.finishGame({ won: true, bannerText: 'İŞTE!' });
        } else {
          engine.finishGame({ won: false, bannerText: null });  // quiet exit
        }
      } else {
        deal();
      }
    });
  }

  // ---- verdict + banner --------------------------------------------------

  function verdictMark(right, slot) {
    const m = el('div', {
      position: 'absolute', left: `${slotX(slot, count)}px`, top: `${cardY}px`,
      transform: 'translate(-50%,-50%) scale(0.3)',
      fontSize: '72px', fontWeight: '900',
      color: right ? '#2ca24c' : '#d9302c',
      textShadow: '0 3px 6px rgba(0,0,0,0.4)',
      transition: `transform 0.25s ${SPRING}`,
      pointerEvents: 'none', zIndex: 30,
    }, layer);
    m.textContent = right ? '✓' : 'O';
    requestAnimationFrame(() => m.style.transform = 'translate(-50%,-50%) scale(1)');
  }

  function showBanner(text) {
    bannerPill(text, bannerLayer);
  }

  deal();

  return () => {
    torn = true;
    timers.forEach(clearTimeout);
    unsub();
  };
}
