//
// safe.js — port of SafeView.swift
//
// Crack the Safe — the vault heist. ONE big code (the product of one a×b)
// and NO clock: the pressure is the 3 attempts, tracked by the key pips
// under the keypad. The code is typed on the vault's own chunky metal keys
// into a digital LED display; a wrong code runs the boom-boom-BOOM punch
// and everything lands together on the third-punch peak (0.74s, the reveal
// beat): the display clears, one digit of the combination burns in as a
// translucent hint, and the buzz + O hit. Crack it and the door swings open
// on the loot with the full ray-burst celebration. Locked out: ONE life for
// the whole heist, the full code burns onto the display, then the game
// moves on silently — no prize.
//

import { el, img, heartsRow, pauseButton, stageSize } from '../main.js';
import { Sound, Haptics } from '../audio.js';

const W = 390;

// SafePrizeKind, verbatim — what's locked inside a cracked safe
const PRIZES = ['PrizeJewels', 'PrizeGold', 'ItemDucky', 'PrizeDiamond',
                'PrizeCash', 'PrizeRuby', 'PrizePearls', 'PrizeWatch'];

const MAX_ATTEMPTS = 3;   // GameEngine.safeMaxAttempts

// SafeView layout, verbatim fractions (H-derived rows live inside safe)
const safeW = W * 0.46;

const spring = 'cubic-bezier(0.34,1.56,0.64,1)';
const GOLD = 'rgb(255,199,51)';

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
    transition: `transform 0.3s ${spring}, opacity 0.25s`,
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

export function safe(engine) {
  const { H } = stageSize();
  const safeY = H * 0.345;
  const promptY = H * 0.165;
  const verdictY = H * 0.22;
  const displayY = H * 0.555;
  const keypadTopY = H * 0.60;
  const pipsY = H * 0.925;

  let challenge = null;      // { a, b, answer, answerText } — the ONE code
  let entry = '';
  let locked = false;        // answerLocked — no input while a verdict resolves
  let attempt = 0;           // safeAttempt — wrong tries burned so far
  let revealAll = false;     // safeRevealAll — locked out: the full code burns in
  let dealtAt = performance.now();
  let crackedLatched = false;
  let torn = false;

  const timers = new Set();
  const after = (s, fn) => {
    const t = setTimeout(() => { timers.delete(t); if (!torn) fn(); }, s * 1000);
    timers.add(t);
    return t;
  };

  // ---- backdrop ----------------------------------------------------------
  img('VaultBackground', {
    position: 'absolute', inset: '0', width: '100%', height: '100%', objectFit: 'cover',
  });

  const layer = el('div', { position: 'absolute', inset: '0' });
  const fxLayer = el('div', { position: 'absolute', inset: '0', pointerEvents: 'none', zIndex: 10 });

  // ---- the hero safe — closed while cracking, swinging OPEN on the loot --
  const safeWrap = el('div', {
    position: 'absolute', left: `${W / 2}px`, top: `${safeY}px`,
    width: `${safeW}px`, transform: 'translate(-50%,-50%) scale(1)',
  }, layer);
  const safeClosed = img('SafeClosed', {
    width: '100%', display: 'block', transition: 'opacity 0.12s ease-in',
  }, safeWrap);
  const safeOpen = img('SafeOpen', {
    position: 'absolute', inset: '0', width: '100%', opacity: '0',
    transition: 'opacity 0.12s ease-in',
  }, safeWrap);

  function setScale(s, transition) {
    safeWrap.style.transition = `transform ${transition}`;
    safeWrap.style.transform = `translate(-50%,-50%) scale(${s})`;
  }

  // boom, boom, BOOM — two building punches that spring back, then a third
  // that swells to its BIGGEST. Right code holds big; wrong springs back.
  function runPunch(hold) {
    setScale(1.14, '0.08s ease-out'); Haptics.light();
    after(0.09, () => setScale(1, `0.20s ${spring}`));
    after(0.32, () => { setScale(1.20, '0.08s ease-out'); Haptics.light(); });
    after(0.41, () => setScale(1, `0.20s ${spring}`));
    after(0.64, () => { setScale(1.5, '0.12s ease-out'); Haptics.light(); });
    if (!hold) after(0.88, () => setScale(1, `0.30s ${spring}`));
  }

  // ---- prompt card — no countdown ring: the safe has no clock ------------
  let promptCard = null;

  // ---- the combination display — one LED cell per digit ------------------
  // Typed digits glow solid green; hint digits (earned by wrong attempts,
  // or the full code on a lockout) sit translucent in positions not typed.
  const displayWrap = el('div', {
    position: 'absolute', left: `${W / 2}px`, top: `${displayY}px`,
    transform: 'translate(-50%,-50%)', display: 'flex', gap: '8px',
    padding: '9px 12px', borderRadius: '12px',
    background: 'linear-gradient(#292e36, #171a1f)',
    border: '2px solid rgba(255,255,255,0.14)',
    boxShadow: '0 5px 8px rgba(0,0,0,0.45)',
  }, layer);

  const LED = 'rgb(89,255,140)';
  function renderDisplay() {
    displayWrap.innerHTML = '';
    const answer = challenge ? challenge.answerText : '';
    const slots = Math.max(answer.length, entry.length, 1);
    const hintCount = revealAll ? answer.length : Math.min(attempt, answer.length);
    for (let i = 0; i < slots; i++) {
      const typed = i < entry.length ? entry[i] : null;
      const hint = (typed == null && i < hintCount && i < answer.length) ? answer[i] : null;
      const cell = el('div', {
        width: '44px', height: '54px', borderRadius: '8px',
        background: '#0a120f', border: '1px solid rgba(255,255,255,0.10)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: '34px', fontWeight: '900', fontVariantNumeric: 'tabular-nums',
        color: typed != null ? LED
             : hint != null ? 'rgba(89,255,140,0.32)'
             : 'rgba(255,255,255,0.12)',
        textShadow: typed != null ? `0 0 6px ${LED}` : 'none',
      }, displayWrap);
      cell.textContent = typed ?? hint ?? '–';
    }
  }

  // ---- vault keypad — chunky dark metal keys that visibly PRESS ----------
  const keyW = W * 0.26, keyH = H * 0.062;
  const gapX = W * 0.045, gapY = H * 0.014;
  const rows = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['⌫', '0', '↵']];

  const pad = el('div', {
    position: 'absolute', left: `${W / 2}px`, top: `${keypadTopY}px`,
    transform: 'translateX(-50%)', display: 'flex', flexDirection: 'column',
    gap: `${gapY}px`, zIndex: 6,
  }, layer);

  rows.forEach(row => {
    const r = el('div', { display: 'flex', gap: `${gapX}px` }, pad);
    row.forEach(k => {
      const enter = k === '↵', back = k === '⌫';
      const b = el('button', {
        width: `${keyW}px`, height: `${keyH}px`, borderRadius: '12px',
        border: 'none', padding: '0', cursor: 'pointer', fontFamily: 'inherit',
        fontSize: back || enter ? '24px' : '28px', fontWeight: '900',
        color: back ? 'rgb(250,140,102)' : '#fff',
        background: enter
          ? 'linear-gradient(rgb(56,168,92), rgb(26,115,56))'
          : 'linear-gradient(rgb(87,94,107), rgb(43,48,59))',
        boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.30), inset 0 -2px 0 rgba(0,0,0,0.45), 0 4px 4px rgba(0,0,0,0.45)',
        transition: 'transform 0.08s ease-out, filter 0.08s ease-out, box-shadow 0.08s ease-out',
      }, r);
      b.textContent = k;
      // the press: the key sinks, its drop shadow collapses — a real button
      const press = down => {
        b.style.transform = down ? 'translateY(2px) scale(0.93)' : 'none';
        b.style.filter = down ? 'brightness(0.90)' : 'none';
        b.style.boxShadow = down
          ? 'inset 0 2px 0 rgba(255,255,255,0.30), inset 0 -2px 0 rgba(0,0,0,0.45), 0 1px 1px rgba(0,0,0,0.15)'
          : 'inset 0 2px 0 rgba(255,255,255,0.30), inset 0 -2px 0 rgba(0,0,0,0.45), 0 4px 4px rgba(0,0,0,0.45)';
      };
      b.addEventListener('pointerdown', () => press(true));
      b.addEventListener('pointerup', () => press(false));
      b.addEventListener('pointerleave', () => press(false));
      b.onclick = () => {
        if (engine.paused || engine.banner) return;
        if (enter) { submit(); return; }
        if (back) {
          Sound.play('key');   // backspace clacks even when it can't land
          if (locked || !entry.length) return;
          entry = entry.slice(0, -1);
        } else {
          if (locked || !challenge) return;
          Sound.play('key');   // the digit clacks even when the entry is full
          if (entry.length >= challenge.answerText.length) return;
          entry += k;
        }
        Haptics.light();
        renderDisplay();
      };
    });
  });

  // ---- attempt pips — three keys under the pad ---------------------------
  // Bright gold key = still in hand, the current one pulses gold, a burned
  // attempt dims under a red cross. (AttemptPips, verbatim.)
  const pipsRow = el('div', {
    position: 'absolute', left: `${W / 2}px`, top: `${pipsY}px`,
    transform: 'translate(-50%,-50%)', display: 'flex', gap: '18px', zIndex: 5,
  }, layer);

  let pipPulse = null;
  function renderPips() {
    clearInterval(pipPulse);
    pipPulse = null;
    pipsRow.innerHTML = '';
    for (let i = 0; i < MAX_ATTEMPTS; i++) {
      const used = i < attempt;
      const current = i === attempt && !crackedLatched;
      const pip = el('div', {
        width: '40px', height: '40px', borderRadius: '50%',
        background: 'rgba(0,0,0,0.35)', position: 'relative',
        border: `2px solid ${current ? GOLD : 'rgba(255,255,255,0.25)'}`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }, pipsRow);
      // a tiny key built from CSS — ring + stem with a tooth, rotated 45°
      // like the SF Symbol; a burned attempt dims it under a red ✕
      const keyColor = used ? 'rgba(255,255,255,0.18)' : GOLD;
      const key = el('div', {
        position: 'relative', width: '10px', height: '19px',
        transform: 'rotate(45deg)',
      }, pip);
      el('div', {   // the bow
        width: '10px', height: '10px', borderRadius: '50%',
        border: `3px solid ${keyColor}`, boxSizing: 'border-box',
      }, key);
      el('div', {   // the shaft
        position: 'absolute', left: '3.5px', top: '9px',
        width: '3px', height: '10px', background: keyColor,
      }, key);
      el('div', {   // the tooth
        position: 'absolute', left: '6.5px', top: '15px',
        width: '4px', height: '3px', background: keyColor,
      }, key);
      if (used) {
        const x = el('div', {
          position: 'absolute', inset: '0',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: '22px', fontWeight: '900', color: 'rgb(242,77,56)',
          textShadow: '0 1px 2px rgba(0,0,0,0.4)',
        }, pip);
        x.textContent = '✕';
      }
      if (current) {
        // the current key pulses, like the iOS attempt pip
        pip.style.transition = 'transform 0.8s ease-in-out';
        let grown = false;
        pipPulse = setInterval(() => {
          if (engine.paused || torn) return;
          grown = !grown;
          pip.style.transform = grown ? 'scale(1.12)' : 'scale(1)';
        }, 800);
      }
    }
  }

  // ---- HUD ---------------------------------------------------------------
  let hearts = heartsRow(engine.lives, engine.startingLives);
  const pauseBtn = pauseButton();
  const unsub = engine.onChange(() => {
    if (torn) return;
    hearts.remove();
    hearts = heartsRow(engine.lives, engine.startingLives);
    if (crackedLatched) hearts.style.display = 'none';
  });

  // ---- spawn the ONE challenge -------------------------------------------
  function spawn() {
    const cap = engine.tableCap;
    const a = 2 + Math.floor(Math.random() * (cap - 1));
    const b = 2 + Math.floor(Math.random() * (cap - 1));
    challenge = { a, b, answer: a * b, answerText: String(a * b) };
    engine.lastFact = { a, b };   // stats attribution for the heist's one answer
    entry = '';
    attempt = 0;
    revealAll = false;
    locked = false;
    dealtAt = performance.now();

    promptCard = el('div', {
      position: 'absolute', left: `${W / 2}px`, top: `${promptY}px`,
      transform: 'translate(-50%,-50%) scale(0.6)', opacity: '0',
      padding: '10px 20px', borderRadius: '12px',
      background: 'rgb(250,245,230)', border: '2px solid rgba(115,89,64,0.35)',
      boxShadow: '0 5px 6px rgba(0,0,0,0.3)',
      fontSize: '30px', fontWeight: '900', color: 'rgb(51,41,31)',
      fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', zIndex: 5,
      transition: `transform 0.28s ${spring}, opacity 0.2s`,
    }, layer);
    promptCard.textContent = `${a} × ${b} = ?`;
    requestAnimationFrame(() => {
      promptCard.style.transform = 'translate(-50%,-50%) scale(1)';
      promptCard.style.opacity = '1';
    });

    renderDisplay();
    renderPips();
  }

  // ---- the O verdict, front and centre (VerdictOverlay position) ---------
  function showMark(right) {
    const mark = el('div', {
      position: 'absolute', left: `${W / 2}px`, top: `${verdictY}px`,
      transform: 'translate(-50%,-50%) scale(0.3)',
      fontSize: '64px', fontWeight: '900',
      color: right ? '#2ca24c' : '#d9302c',
      textShadow: '0 3px 6px rgba(0,0,0,0.4)',
      transition: `transform 0.25s ${spring}`, zIndex: 12,
    }, fxLayer);
    mark.textContent = right ? '✓' : 'O';
    requestAnimationFrame(() => mark.style.transform = 'translate(-50%,-50%) scale(1)');
    after(0.9, () => { mark.style.opacity = '0'; mark.style.transition += ', opacity 0.3s'; });
    after(1.3, () => mark.remove());
  }

  // ---- submit ------------------------------------------------------------
  function submit() {
    if (locked || engine.paused || !challenge || !entry.length) return;
    Sound.play('tap');
    const rt = (performance.now() - dealtAt) / 1000;

    if (Number(entry) === challenge.answer) {
      // CRACKED — the safe TESTS the code first, boom, boom, BOOM, and the
      // door swings open on the loot as the third punch tops out (0.74s)
      locked = true;
      Sound.play('safe-open');
      Haptics.light();
      runPunch(true);
      after(0.74, () => {
        crackedLatched = true;
        safeClosed.style.opacity = '0';
        safeOpen.style.opacity = '1';
        renderPips();
        // fewer attempts burned → the iOS skill bump treats it as faster
        // iOS: 300/200/100 by attempts burned
        engine.answered(true, attempt === 0 ? Math.min(rt, 4.0) : 8.0,
                        { basePoints: [300, 200, 100][Math.min(attempt, 2)] });
        const prize = PRIZES[Math.floor(Math.random() * PRIZES.length)];
        engine.wonPrize(prize);
        showCelebration(prize);
        engine.finishGame({ won: true, bannerText: 'AÇILDI!' });
      });
      return;
    }

    // wrong — the punch starts NOW, with no input until it resolves; the
    // wrong code STAYS on the display through the punch, then the reset,
    // the new hint digit, the buzz and the O all land TOGETHER on the
    // third-punch peak (0.74s), never up front
    locked = true;
    engine.streak = 0;
    runPunch(false);
    after(0.74, () => {
      entry = '';          // the display clears WITH the O
      attempt += 1;        // the hint digit reveals here
      showMark(false);
      renderPips();
      if (attempt >= MAX_ATTEMPTS) {
        // locked out — ONE life for the whole heist, and the code burns
        // onto the display so the answer still lands
        engine.answered(false, rt);   // the life goes here, O + buzz together
        if (engine.runEnding || engine.phase !== 'playing') { renderDisplay(); return; }
        revealAll = true;
        renderDisplay();
        after(2.2, () => {
          if (engine.phase === 'playing' && !engine.runEnding) {
            engine.finishGame({ won: false, bannerText: null });   // move on silently
          }
        });
      } else {
        Sound.play('wrong');
        Haptics.error();
        renderDisplay();
        locked = false;    // take another swing at the SAME code
      }
    });
  }

  // ---- AÇILDI! — PrizeCelebration: rotating ray burst + the prize HUGE --
  let celebrationRays = null;
  function showCelebration(kind) {
    hearts.style.display = 'none';
    pauseBtn.style.display = 'none';
    promptCard?.remove();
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
      transition: `transform 0.45s cubic-bezier(0.34,1.7,0.64,1), opacity 0.2s`,
    }, overlay);
    requestAnimationFrame(() => {
      prize.style.transform = 'translate(-50%,-50%) scale(1)';
      prize.style.opacity = '1';
    });
    // AÇILDI! sits at the popped prize's feet
    bannerPill('AÇILDI!', overlay, H * 0.82);
  }

  // ---- ray spin only — the safe has NO clock -----------------------------
  let raf = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (celebrationRays) {
      const angle = (now / 1000 * 26) % 360;
      celebrationRays.style.transform = `translate(-50%,-50%) rotate(${angle}deg)`;
    }
  }

  spawn();
  raf = requestAnimationFrame(frame);

  return () => {
    torn = true;
    cancelAnimationFrame(raf);
    timers.forEach(clearTimeout);
    timers.clear();
    clearInterval(pipPulse);
    unsub();
  };
}
