//
// candyCount.js — port of CandyCountView.swift
//
// A candy-shop grid of sweets, always square (2×2 … 6×6): count the columns
// along the top, the rows down the left, pick rows × columns from three
// answer chips. Three questions per level. The playfield sits nudged right
// of the midline so grid + left row guide read as one centred block.
//

import { el, img, heartsRow, pauseButton, engine, stageSize } from '../main.js';
import { Sound, Haptics } from '../audio.js';

const W = 390;
const CANDY = ['CandyWrap', 'CandyMint', 'CandyGumdrop', 'CandyStar', 'CandyBean'];

// CandyLayout, verbatim (H-derived rows live inside candyCount — mount-time H)
const gridCenterX = W * 0.54;          // nudged right of the midline
const chipX = i => W * [0.22, 0.50, 0.78][i];
const gridW = n => W * (0.64 + 0.08 * Math.max(0, Math.min(1, (n - 6) / 6)));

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

export function candyCount(engine) {
  const { H } = stageSize();
  const promptY = H * 0.165;
  const gridCenterY = H * 0.48;
  const chipY = H * 0.835;
  img('CandyBackground', { position: 'absolute', inset: '0', width: '100%', height: '100%', objectFit: 'cover' });
  heartsRow(engine.lives, engine.startingLives);
  pauseButton();

  let question = 0;
  let locked = false;
  const layer = el('div', { position: 'absolute', inset: '0' });

  function gridSize() {
    // iOS-exact: squares only, the n drawn like any question factor —
    // clamped by the meter all the way up to 12×12 for a maxed-out player
    return Math.max(2, Math.min(12, engine.factor()));
  }

  function deal() {
    layer.innerHTML = '';
    locked = false;
    const n = gridSize();
    const correct = n * n;
    engine.lastFact = { a: n, b: n };   // stats attribution for the next answer

    // prompt pill
    const prompt = el('div', {
      position: 'absolute', left: '50%', top: `${promptY}px`,
      transform: 'translate(-50%,-50%)', padding: '14px 26px',
      background: '#fdf3dc', border: '3px solid #f0a830', borderRadius: '16px',
      fontSize: '26px', fontWeight: '900', color: '#3d2413', whiteSpace: 'nowrap',
      boxShadow: '0 4px 8px rgba(0,0,0,0.25)',
    }, layer);
    prompt.textContent = 'ŞEKERLERİ SAY!';

    // the grid — one sprite kind per cell, dealt with a row-wave pop
    const gw = gridW(n), cell = gw / n;
    const left = gridCenterX - gw / 2 + cell / 2;
    const top = gridCenterY - gw / 2 + cell / 2;
    for (let i = 0; i < n * n; i++) {
      const row = Math.floor(i / n), col = i % n;
      const kind = CANDY[Math.floor(Math.random() * CANDY.length)];
      const c = img(kind, {
        position: 'absolute',
        left: `${left + col * cell - cell * 0.46}px`,
        top: `${top + row * cell - cell * 0.46}px`,
        width: `${cell * 0.92}px`, height: `${cell * 0.92}px`,
        objectFit: 'contain',
        transform: 'scale(0.05)', opacity: '0',
        transition: `transform 0.3s cubic-bezier(0.34,1.56,0.64,1) ${row * 0.09}s, opacity 0.25s ${row * 0.09}s`,
      }, layer);
      requestAnimationFrame(() => { c.style.transform = 'scale(1)'; c.style.opacity = '1'; });
    }

    // ‹ n › across the top, n with ↑↓ down the left
    guide('h', n, gw, layer);
    guide('v', n, gw, layer);

    // three answer chips: correct + near-miss distractors
    const opts = new Set([correct]);
    while (opts.size < 3) {
      const d = [n * (n - 1), n * (n + 1), correct + n, correct - n, correct + 1, correct - 1]
        .filter(v => v > 0 && v !== correct);
      opts.add(d[Math.floor(Math.random() * d.length)]);
    }
    const list = [...opts].sort(() => Math.random() - 0.5);
    const dealtAt = performance.now();
    const chipEls = [];
    list.forEach((value, i) => {
      // the train's exact answer card: same size, border, face
      const chip = el('button', {
        position: 'absolute',
        left: `${chipX(i) - W * 0.12}px`, top: `${chipY - H * 0.0375}px`,
        width: `${W * 0.24}px`, height: `${H * 0.075}px`, borderRadius: '18px',
        border: '4px solid #d9b359', background: '#fcf2db',
        fontSize: '30px', fontWeight: '900', color: '#4d2914',
        fontFamily: 'inherit', cursor: 'pointer',
        boxShadow: '0 5px 8px rgba(0,0,0,0.3)',
        transition: 'transform 0.2s ease-out, opacity 0.2s ease-out',
      }, layer);
      chip.textContent = value;
      chipEls.push(chip);
      chip.onclick = () => {
        if (locked || engine.paused) return;
        locked = true;
        Sound.play('tap');
        const rt = (performance.now() - dealtAt) / 1000;
        const right = value === correct;
        engine.answered(right, rt);
        // train-style resolution: the cards disappear, then the mark lands
        // where they were
        chipEls.forEach(c => { c.style.transform = 'scale(0.6)'; c.style.opacity = '0'; });
        verdict(right, i, correct, list);
        setTimeout(() => {
          if (engine.phase !== 'playing') return;
          question += 1;
          if (question >= engine.targetCorrect) {
            engine.finishGame({ won: true, bannerText: 'OLDU!' });
          } else {
            deal();
          }
        }, 1100);
      };
    });
  }

  // the ✓/O verdict lands where the cards sat — tick on the tapped chip,
  // the O revealing the correct one (train's read)
  function verdict(right, tappedIndex, correct, list) {
    const showIndex = right ? tappedIndex : list.indexOf(correct);
    const mark = el('div', {
      position: 'absolute', left: `${chipX(showIndex)}px`, top: `${chipY}px`,
      transform: 'translate(-50%,-50%) scale(0.3)', fontSize: '72px', fontWeight: '900',
      color: right ? '#2ca24c' : '#d9302c',
      textShadow: '0 3px 6px rgba(0,0,0,0.4)',
      transition: 'transform 0.25s cubic-bezier(0.34,1.56,0.64,1)',
      pointerEvents: 'none', zIndex: 30,
    }, layer);
    mark.textContent = right ? '✓' : 'O';
    requestAnimationFrame(() => mark.style.transform = 'translate(-50%,-50%) scale(1)');
  }

  function guide(axis, n, gw, parent) {
    const isH = axis === 'h';
    const wrap = el('div', {
      position: 'absolute',
      left: isH ? `${gridCenterX - gw / 2}px` : `${W / 2 - gridW(n) / 2 - W * 0.085 + (gridCenterX - W / 2) - 14}px`,
      top: isH ? `${gridCenterY - gw / 2 - H * 0.033 - 14}px` : `${gridCenterY - gw / 2}px`,
      width: isH ? `${gw}px` : '28px',
      height: isH ? '28px' : `${gw}px`,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }, parent);
    const arrow = el('div', {
      position: 'absolute', inset: '0', display: 'flex', alignItems: 'center', justifyContent: 'center',
      color: '#f26389', fontSize: '22px', fontWeight: '900',
    }, wrap);
    arrow.textContent = isH ? '⟵——————⟶' : '';
    if (!isH) {
      arrow.style.writingMode = 'vertical-rl';
      arrow.textContent = '⟵——————⟶';
    }
    const label = el('div', {
      position: 'relative', padding: '4px 10px', borderRadius: '10px',
      background: '#fdf3dc', border: '2px solid #d9b26a',
      fontSize: '20px', fontWeight: '900', color: '#3d2413', zIndex: 2,
    }, wrap);
    label.textContent = n;
  }

  // banner (BannerView): OLDU! rides engine.banner
  let bannerNode = null;
  const unsub = engine.onChange(() => {
    if (engine.banner && !bannerNode) {
      bannerNode = bannerPill(engine.banner);
    } else if (!engine.banner && bannerNode) {
      bannerNode.remove();
      bannerNode = null;
    }
  });

  deal();
  return unsub;
}
