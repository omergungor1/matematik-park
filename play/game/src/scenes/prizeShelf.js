//
// scenes/prizeShelf.js — port of GameScreens.swift's PrizeShelf, PrizeFullScreen
// and NewBadge, plus the lifetime prize-win store (iOS keeps it in UserDefaults
// under "prizeWins.<sprite>"; here it lives in localStorage under the same key).
//
// INTEGRATION (one line for the orchestrator — this file does NOT edit engine.js):
//
//   // engine.js
//   import { recordPrizeWin } from './scenes/prizeShelf.js';
//   wonPrize(spriteName) {
//     this.wonPrizes.push({ spriteName, ...recordPrizeWin(spriteName), round: this.round });
//     Sound.play('prize');
//   }
//
// recordPrizeWin returns { isNew, winCount } exactly like iOS recordPrize:
// isNew is true only the very FIRST time a prize is ever won (across sessions),
// winCount is the lifetime total including this win.
//
// Tally mount (scenes/index.js → roundTally):
//   if (engine.wonPrizes.length) someContainer.appendChild(prizeShelf(engine));
//

import { el, img } from '../main.js';
import { Sound, Haptics } from '../audio.js';

// ---- lifetime win-count store (UserDefaults "prizeWins.<sprite>" port) ----

const winKey = sprite => `prizeWins.${sprite}`;

export function prizeWinCount(sprite) {
  return Number(localStorage.getItem(winKey(sprite)) ?? 0);
}

/// Record a reward prize: bump its lifetime win count (persisted across
/// sessions). Returns { isNew, winCount } — NEW only on the first-ever win.
export function recordPrizeWin(sprite) {
  const previous = prizeWinCount(sprite);
  const winCount = previous + 1;
  localStorage.setItem(winKey(sprite), String(winCount));
  return { isNew: previous === 0, winCount };
}

// ---- palette (matches the iOS PrizeShelf colors) --------------------------

const CREAM = '#fcf2db';   // (0.99, 0.95, 0.86)
const GOLD  = '#d9b359';   // (0.85, 0.70, 0.35)
const HOT   = '#d94d26';   // CLOSE capsule (0.85, 0.30, 0.15)
const BADGE = '#f24059';   // NEW! flash (0.95, 0.25, 0.35)

// spring-ish curve standing in for SwiftUI's bouncy springs
const SPRING = 'cubic-bezier(0.34, 1.56, 0.64, 1)';

// ---- NEW! badge -----------------------------------------------------------

// The little "YENİ!" flash for a first-ever prize win.
export function newBadge(parent, style = {}) {
  const b = el('span', {
    padding: '4px 8px', borderRadius: '999px',
    background: BADGE, border: '1.5px solid #fff',
    color: '#fff', fontSize: '12px', fontWeight: '900',
    boxShadow: '0 2px 3px rgba(0,0,0,0.3)',
    transform: 'rotate(-12deg)', display: 'inline-block',
    pointerEvents: 'none',
    ...style,
  }, parent);
  b.textContent = 'YENİ!';
  return b;
}

// ---- PrizeShelf -----------------------------------------------------------

// The run's trophy shelf: a horizontal scroll of every prize won. The
// NEWEST sits first (leftmost) and punches in; older ones pop in after.
// Returns a detached DOM element — mount it on the round tally screen.
export function prizeShelf(engine) {
  const root = document.createElement('div');
  Object.assign(root.style, {
    display: 'flex', gap: '14px', alignItems: 'center',
    // extra padding so a corner NEW! badge is never clipped by the scroller
    padding: '16px 24px 4px 28px',
    overflowX: 'auto', overflowY: 'hidden', scrollbarWidth: 'none',
    height: '116px', boxSizing: 'border-box',
  });

  const ordered = [...engine.wonPrizes].reverse();   // newest first
  const cards = ordered.map((prize, idx) => {
    const card = el('button', {
      position: 'relative', flex: '0 0 auto',
      width: '84px', height: '84px', padding: '12px', boxSizing: 'border-box',
      borderRadius: '18px', background: CREAM, border: `2px solid ${GOLD}`,
      boxShadow: '0 4px 6px rgba(0,0,0,0.25)', cursor: 'pointer',
      // the newest (idx 0) punches HARD; the rest pop in gently
      transform: `scale(${idx === 0 ? 1.6 : 0.2})`, opacity: '0',
      transition: `transform 0.34s ${SPRING}, opacity 0.2s`,
    }, root);
    img(prize.spriteName, {
      width: '100%', height: '100%', objectFit: 'contain', pointerEvents: 'none',
    }, card);
    // a first-ever win wears a NEW flash — but only on the round it was won
    if (prize.isNew && (prize.round === undefined || prize.round === engine.round)) {
      newBadge(card, { position: 'absolute', top: '-10px', right: '-10px' });
    }
    card.onclick = () => { Haptics.light(); prizeFullScreen(prize); };
    return card;
  });

  // the shelf fills in one prize after another, newest punching in first
  cards.forEach((card, idx) => {
    setTimeout(() => {
      card.style.transform = 'scale(1)';
      card.style.opacity = '1';
      Haptics.light();
    }, 350 + idx * 220);
  });

  return root;
}

// ---- PrizeFullScreen ------------------------------------------------------

// A won prize filling the screen: draggable a little, springs back to
// centre, punches on every touch, with a CLOSE button at the bottom.
// `prize` = { spriteName, isNew?, winCount? }. Appends to `parent`
// (defaults to the #stage via el()) and removes itself on close.
export function prizeFullScreen(prize, parent) {
  const scrim = el('div', {
    position: 'absolute', inset: '0', zIndex: '60',
    background: 'rgba(0,0,0,0.78)',
    display: 'flex', flexDirection: 'column',
    alignItems: 'center', justifyContent: 'center',
  }, parent);

  const close = () => { scrim.remove(); };
  scrim.onclick = e => { if (e.target === scrim) close(); };

  let badge = null;
  if (prize.isNew) {
    badge = newBadge(scrim, {
      fontSize: '17px', padding: '6px 11px', marginBottom: '14px',
      transform: 'rotate(-12deg) scale(0.2)',
      transition: `transform 0.4s ${SPRING}`,
    });
  }

  const toy = img(prize.spriteName, {
    width: '300px', height: '300px', objectFit: 'contain',
    filter: 'drop-shadow(0 10px 20px rgba(0,0,0,0.4))',
    transform: 'scale(0.4)', cursor: 'grab', touchAction: 'none',
    transition: `transform 0.4s ${SPRING}`,
  }, scrim);

  const winCount = prize.winCount ?? prizeWinCount(prize.spriteName);
  const won = el('div', {
    marginTop: '20px', fontSize: '20px', fontWeight: '900', color: '#fff',
    textShadow: '0 2px 4px rgba(0,0,0,0.5)', opacity: '0',
    transition: 'opacity 0.3s', pointerEvents: 'none',
  }, scrim);
  won.textContent = winCount === 1 ? '1 KEZ' : `${winCount} KEZ`;

  const btn = el('button', {
    marginTop: '46px', padding: '14px 44px', borderRadius: '999px',
    border: 'none', background: HOT, color: '#fff',
    fontSize: '20px', fontWeight: '900', fontFamily: 'inherit', cursor: 'pointer',
    boxShadow: '0 5px 8px rgba(0,0,0,0.3)',
  }, scrim);
  btn.textContent = 'KAPAT';
  btn.onclick = () => { Sound.play('tap'); Haptics.light(); close(); };

  // appear spring
  requestAnimationFrame(() => {
    toy.style.transform = 'scale(1)';
    won.style.opacity = '1';
    if (badge) badge.style.transform = 'rotate(-12deg) scale(1.4)';
  });

  // every touch — a quick TAP or a long HOLD — kicks a full bouncy punch:
  // it snaps up fast and springs back with overshoot on release; a small
  // drag rides along and springs back to centre
  let drag = { x: 0, y: 0 }, start = null, punchToken = 0;
  const apply = punch => {
    toy.style.transform =
      `translate(${drag.x}px, ${drag.y}px) rotate(${drag.x * 0.05}deg) scale(${punch})`;
  };
  toy.onpointerdown = e => {
    e.preventDefault();
    toy.setPointerCapture(e.pointerId);
    start = { x: e.clientX, y: e.clientY };
    punchToken += 1;
    Haptics.light();
    toy.style.transition = `transform 0.15s ${SPRING}`;
    apply(1.2);
  };
  toy.onpointermove = e => {
    if (!start) return;
    drag = { x: e.clientX - start.x, y: e.clientY - start.y };
    toy.style.transition = 'none';
    apply(1.2);
  };
  toy.onpointerup = toy.onpointercancel = () => {
    start = null;
    drag = { x: 0, y: 0 };
    // HOLD the swell a beat before springing back — a fast tap releases
    // before the punch is even visible (a fresh press cancels via the token)
    const token = punchToken;
    setTimeout(() => {
      if (punchToken !== token || start) return;
      toy.style.transition = `transform 0.42s ${SPRING}`;
      apply(1);
    }, 120);
  };

  return scrim;
}
