//
// messages.js — port of MessagesView.swift
//
// Messages — Zoe is markette and keeps texting you price problems
// ("bananas are $3 each — how much for 6?"), each with a photo from the
// aisle. Reply with the price on a mock iOS number pad: digits, delete,
// and a send arrow. No clock — it's a chat, not a chase; wrong answers
// still cost a heart and she'll text you the right price back.
//

import { el, img, heartsRow, pauseButton, stageSize } from '../main.js';
import { Sound, Haptics } from '../audio.js';

const W = 390;
const spring = 'cubic-bezier(0.34,1.56,0.64,1)';

// palette, straight from the SwiftUI colours
const INK = 'rgb(51,41,31)';           // body text (0.20,0.16,0.12)
const INK_DARK = 'rgb(77,41,20)';      // headings (0.30,0.16,0.08)
const INK_SOFT = 'rgb(115,71,31)';     // secondary (0.45,0.28,0.12)
const CREAM = 'rgb(250,245,230)';      // her bubbles + keys (0.98,0.96,0.90)
const ORANGE = 'rgb(230,107,46)';      // your bubbles + send (0.90,0.42,0.18)
const BORDER = 'rgba(115,89,64,0.30)'; // capsule strokes (0.45,0.35,0.25)

// chatFoods, verbatim
const FOODS = [
  ['muz', '🍌'], ['elma', '🍎'], ['çilek', '🍓'],
  ['karpuz', '🍉'], ['donut', '🍩'], ['kurabiye', '🍪'],
  ['pizza', '🍕'], ['dondurma', '🍦'], ['mango', '🥭'],
  ['cupcake', '🧁'],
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

export function messages(engine) {
  const { H } = stageSize();
  let problem = null;        // { text, photoEmoji, photoCaption, answer }
  let entry = '';
  let locked = true;         // answerLocked — input opens once her texts land
  let typing = false;        // her "…" bubble
  let sent = 0;              // texts resolved — right OR wrong uses one up
  let firstText = true;
  let dealtAt = performance.now();
  let torn = false;

  // ---- pause-aware scheduler: a game-time clock the pause sheet freezes ---
  let gt = 0;
  const tasks = [];
  const schedule = (delay, fn) => tasks.push({ at: gt + delay, fn });

  // ---- WarmBackdrop -------------------------------------------------------
  el('div', {
    position: 'absolute', inset: '0',
    background: 'linear-gradient(rgb(255,227,168), rgb(242,179,117))',
  });
  el('div', {
    position: 'absolute', inset: '0',
    background: 'radial-gradient(380px circle at 50% 25%, rgba(255,255,255,0.30), transparent)',
  });

  const layer = el('div', { position: 'absolute', inset: '0' });

  // the typing-dots bounce lives in a scene-local stylesheet
  const styleTag = el('style', {}, layer);
  styleTag.textContent = `@keyframes msgsDotBounce {
    from { transform: translateY(2px); } to { transform: translateY(-3px); }
  }`;

  // ---- contact bar — Zoe, clear below the hearts --------------------------
  const bar = el('div', {
    // web has no notch — the bar rides just under the raised hearts (iOS
    // used 0.175 to clear the safe area)
    position: 'absolute', left: `${W / 2}px`, top: `${H * 0.115}px`,
    transform: 'translate(-50%,-50%)', width: '340px', boxSizing: 'border-box',
    display: 'flex', alignItems: 'center', gap: '10px',
    padding: '8px 14px', borderRadius: '999px',
    background: 'rgb(252,242,219)', border: `2px solid ${BORDER}`,
    boxShadow: '0 4px 6px rgba(0,0,0,0.18)',
  }, layer);
  const avatar = el('div', {
    width: '42px', height: '42px', borderRadius: '50%', flex: 'none',
    background: 'linear-gradient(rgb(250,166,89), rgb(230,107,64))',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontSize: '24px',
  }, bar);
  avatar.textContent = '👧';
  const nameCol = el('div', { display: 'flex', flexDirection: 'column', gap: '1px' }, bar);
  const name = el('div', { fontSize: '18px', fontWeight: '900', color: INK_DARK }, nameCol);
  name.textContent = 'Zeynep 🛍️';
  const statusRow = el('div', { display: 'flex', alignItems: 'center', gap: '4px' }, nameCol);
  el('div', {
    width: '7px', height: '7px', borderRadius: '50%', background: 'rgb(64,191,89)',
  }, statusRow);
  const status = el('div', {
    fontSize: '12px', fontWeight: '700', color: INK_SOFT, opacity: '0.8',
  }, statusRow);
  status.textContent = 'markette';

  // ---- transcript — bottom-pinned like a real chat ------------------------
  // new bubbles (and the typing dots) push the history up as they land;
  // overflow disappears off the top, the base never moves
  const transcriptW = W * 0.94, transcriptH = H * 0.38;
  const transcript = el('div', {
    position: 'absolute',
    left: `${W / 2 - transcriptW / 2}px`, top: `${H * 0.41 - transcriptH / 2}px`,
    width: `${transcriptW}px`, height: `${transcriptH}px`,
    overflow: 'hidden', boxSizing: 'border-box',
  }, layer);
  const thread = el('div', {
    position: 'absolute', left: '0', right: '0', bottom: '0',
    display: 'flex', flexDirection: 'column', gap: '10px',
    padding: '8px 6px', boxSizing: 'border-box',
  }, transcript);

  // a bubble lands with the SwiftUI spring: scale 0.6 from its bottom corner
  function landBubble(node, fromMe) {
    node.style.transformOrigin = fromMe ? '100% 100%' : '0% 100%';
    node.style.transform = 'scale(0.6)';
    node.style.opacity = '0';
    node.style.transition = `transform 0.32s ${spring}, opacity 0.22s`;
    requestAnimationFrame(() => {
      node.style.transform = 'scale(1)';
      node.style.opacity = '1';
    });
  }

  function friendBubble(text) {
    const row = el('div', { display: 'flex', justifyContent: 'flex-start' }, thread);
    const b = el('div', {
      maxWidth: `${W * 0.72}px`, padding: '10px 14px', boxSizing: 'border-box',
      borderRadius: '17px 17px 17px 4px', background: CREAM,
      fontSize: '17px', fontWeight: '600', color: INK, lineHeight: '1.25',
      boxShadow: '0 2px 3px rgba(0,0,0,0.12)',
    }, row);
    b.textContent = text;
    landBubble(b, false);
    Haptics.light();
  }

  function playerBubble(text) {
    const row = el('div', { display: 'flex', justifyContent: 'flex-end' }, thread);
    const b = el('div', {
      maxWidth: `${W * 0.72}px`, padding: '10px 16px', boxSizing: 'border-box',
      borderRadius: '17px 17px 4px 17px', background: ORANGE,
      fontSize: '18px', fontWeight: '900', color: '#fff',
      fontVariantNumeric: 'tabular-nums',
      boxShadow: '0 2px 3px rgba(0,0,0,0.12)',
    }, row);
    b.textContent = text;
    landBubble(b, true);
  }

  // the "picture from the shops": shelf-coloured snapshot card, EVERY item
  // she's buying front and centre, the deal on a price sticker
  function photoBubble(emoji, caption) {
    const count = [...emoji].length;
    const emojiSize = count <= 4 ? 32 : count <= 8 ? 25 : 19;
    const row = el('div', { display: 'flex', justifyContent: 'flex-start' }, thread);
    const card = el('div', {
      width: '170px', borderRadius: '14px', overflow: 'hidden',
      border: '3px solid #fff', boxSizing: 'content-box',
      boxShadow: '0 3px 5px rgba(0,0,0,0.18)', transform: 'rotate(-1.5deg)',
    }, row);
    const photo = el('div', {
      width: '170px', height: '104px',
      background: 'linear-gradient(rgb(242,224,184), rgb(217,184,140))',
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center', gap: '2px',
    }, card);
    const items = el('div', {
      width: '152px', textAlign: 'center', fontSize: `${emojiSize}px`,
      lineHeight: '1.05', wordBreak: 'break-all',
    }, photo);
    items.textContent = emoji;
    el('div', {
      width: '130px', height: '5px', borderRadius: '2px',
      background: 'rgb(140,102,66)', flex: 'none',
    }, photo);
    const sticker = el('div', {
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '7px 10px', background: 'rgb(255,219,89)',
    }, card);
    const cap = el('div', {
      fontSize: '15px', fontWeight: '900', color: INK_DARK,
      fontVariantNumeric: 'tabular-nums',
    }, sticker);
    cap.textContent = caption;
    const cam = el('div', { fontSize: '12px', opacity: '0.5' }, sticker);
    cam.textContent = '📷';
    landBubble(card, false);
    Haptics.light();
  }

  // her "…" bubble — three dots bouncing on a stagger
  let typingRow = null;
  let typingDots = [];
  function setTyping(on) {
    typing = on;
    if (on && !typingRow) {
      typingRow = el('div', { display: 'flex', justifyContent: 'flex-start' }, thread);
      const b = el('div', {
        display: 'flex', gap: '5px', padding: '13px 16px',
        borderRadius: '17px 17px 17px 4px', background: CREAM,
        boxShadow: '0 2px 3px rgba(0,0,0,0.12)',
      }, typingRow);
      typingDots = [];
      for (let i = 0; i < 3; i++) {
        typingDots.push(el('div', {
          width: '8px', height: '8px', borderRadius: '50%',
          background: 'rgb(140,128,115)',
          animation: `msgsDotBounce 0.4s ease-in-out ${i * 0.14}s infinite alternate`,
        }, b));
      }
      landBubble(b, false);
    } else if (!on && typingRow) {
      typingRow.remove();
      typingRow = null;
      typingDots = [];
    }
  }

  // ---- reply bar — the entry capsule + send arrow -------------------------
  const replyBar = el('div', {
    position: 'absolute', left: `${W / 2}px`, top: `${H * 0.632}px`,
    transform: 'translate(-50%,-50%)', width: `${W * 0.90}px`,
    display: 'flex', alignItems: 'center', gap: '10px', boxSizing: 'border-box',
  }, layer);
  const entryField = el('div', {
    flex: '1', padding: '9px 16px', borderRadius: '999px', boxSizing: 'border-box',
    background: '#fff', border: `1.5px solid rgba(115,89,64,0.25)`,
    fontSize: '22px', fontWeight: '900', fontVariantNumeric: 'tabular-nums',
  }, replyBar);
  const sendBtn = el('button', {
    width: '38px', height: '38px', borderRadius: '50%', flex: 'none',
    border: 'none', padding: '0', cursor: 'pointer', fontFamily: 'inherit',
    background: 'rgb(191,179,158)', color: '#fff',
    fontSize: '22px', fontWeight: '900', lineHeight: '38px',
    transition: 'background 0.15s, transform 0.1s',
  }, replyBar);
  sendBtn.textContent = '↑';
  sendBtn.onclick = () => submit();

  function renderEntry() {
    const empty = !entry.length;
    entryField.textContent = empty ? '₺…' : `₺${entry}`;
    entryField.style.color = INK;
    entryField.style.opacity = empty ? '0.35' : '1';
    sendBtn.style.background = empty ? 'rgb(191,179,158)' : ORANGE;
  }

  // ---- the mock iOS number pad: white keys on the classic grey tray -------
  const keyW = W * 0.295, keyH = H * 0.052, gap = W * 0.018;
  const keypadTopY = H * 0.665;
  const pad = el('div', {
    position: 'absolute', left: '0', top: `${keypadTopY}px`, width: `${W}px`,
    padding: '12px 0', boxSizing: 'border-box',
    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: `${gap}px`,
    background: 'rgba(115,84,56,0.28)',
  }, layer);

  const rows = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['', '0', '⌫']];
  rows.forEach(row => {
    const r = el('div', { display: 'flex', gap: `${gap}px` }, pad);
    row.forEach(k => {
      if (!k) { el('div', { width: `${keyW}px`, height: `${keyH}px` }, r); return; }
      const back = k === '⌫';
      const b = el('button', {
        width: `${keyW}px`, height: `${keyH}px`, borderRadius: '10px',
        border: `2px solid rgba(115,89,64,0.35)`, boxSizing: 'border-box',
        background: CREAM, cursor: 'pointer', fontFamily: 'inherit', padding: '0',
        fontSize: back ? '22px' : '26px', fontWeight: '900',
        color: back ? 'rgb(191,56,41)' : INK,
        boxShadow: '0 3px 3px rgba(0,0,0,0.25)',
        transition: 'transform 0.08s ease-out, filter 0.08s ease-out',
      }, r);
      b.textContent = k;
      const press = down => {
        b.style.transform = down ? 'translateY(2px) scale(0.95)' : 'none';
        b.style.filter = down ? 'brightness(0.93)' : 'none';
      };
      b.addEventListener('pointerdown', () => press(true));
      b.addEventListener('pointerup', () => press(false));
      b.addEventListener('pointerleave', () => press(false));
      b.onclick = () => (back ? tapBackspace() : tapDigit(k));
    });
  });

  // codeTapDigit / codeBackspace, verbatim guards
  function tapDigit(d) {
    if (engine.paused || engine.banner || locked) return;
    Sound.play('key');
    if (!problem || typing || entry.length >= 4) return;
    entry += d;
    Haptics.light();
    renderEntry();
  }
  function tapBackspace() {
    if (engine.paused || engine.banner) return;
    Sound.play('key');
    if (locked || !entry.length) return;
    entry = entry.slice(0, -1);
    Haptics.light();
    renderEntry();
  }

  // physical keyboard, a web nicety: digits, backspace, enter
  const onKey = e => {
    if (e.key >= '0' && e.key <= '9') tapDigit(e.key);
    else if (e.key === 'Backspace') tapBackspace();
    else if (e.key === 'Enter') submit();
  };
  window.addEventListener('keydown', onKey);

  // ---- the house vignette pulls the chat into the game's light ------------
  el('div', {
    position: 'absolute', inset: '0', pointerEvents: 'none', zIndex: 5,
    background: `radial-gradient(${W * 1.05}px circle at 50% 42%, transparent 62%, rgba(0,0,0,0.15) 100%)`,
  }, layer);

  // ---- HUD + banner -------------------------------------------------------
  let hearts = heartsRow(engine.lives, engine.startingLives);
  pauseButton();
  let bannerNode = null;
  const unsub = engine.onChange(() => {
    if (torn) return;
    hearts.remove();
    hearts = heartsRow(engine.lives, engine.startingLives);
    // the pause sheet freezes the typing dots with everything else
    typingDots.forEach(d => d.style.animationPlayState = engine.paused ? 'paused' : 'running');
    if (engine.banner && !bannerNode) {
      bannerNode = bannerPill(engine.banner);
    } else if (!engine.banner && bannerNode) {
      bannerNode.remove();
      bannerNode = null;
    }
  });

  // ---- the ✓/O verdict, front and centre (VerdictOverlay position) --------
  function showMark(right) {
    const mark = el('div', {
      position: 'absolute', left: `${W / 2}px`, top: `${H * 0.40}px`,
      transform: 'translate(-50%,-50%) scale(0.3)',
      fontSize: '64px', fontWeight: '900',
      color: right ? '#2ca24c' : '#d9302c',
      textShadow: '0 3px 6px rgba(0,0,0,0.4)',
      transition: `transform 0.25s ${spring}`, pointerEvents: 'none', zIndex: 12,
    }, layer);
    mark.textContent = right ? '✓' : 'O';
    requestAnimationFrame(() => mark.style.transform = 'translate(-50%,-50%) scale(1)');
    schedule(0.9, () => { mark.style.transition += ', opacity 0.3s'; mark.style.opacity = '0'; });
    schedule(1.3, () => mark.remove());
  }

  // ---- makeChatProblem, verbatim ------------------------------------------
  // ONE straight multiplication, sized to the player's tables; only the
  // FIRST text opens with "i'm markette" — after that Zoe just chats
  function makeChatProblem() {
    const cap = engine.tableCap;
    const food = FOODS[Math.floor(Math.random() * FOODS.length)];
    const unitMax = Math.max(2, Math.min(cap, 9));
    const countMax = Math.max(2, Math.min(cap, 12));
    const unit = 2 + Math.floor(Math.random() * (unitMax - 1));
    const count = 2 + Math.floor(Math.random() * (countMax - 1));
    const text = firstText
      ? `selam! marketeyim 🛒 ${food[0]} tanesi ${unit} lira. ${count} tane kaç lira?`
      : [
          `şimdi ${food[0]} alıyorum! tanesi ${unit} lira. ${count} tane kaç?`,
          `${food[0]} de istiyorum 😋 tanesi ${unit} lira. ${count} tane kaç?`,
          `oo, ${food[0]}! tanesi ${unit} lira. ${count} tane kaç?`,
          `${food[0]} almaya karar verdim. tanesi ${unit} lira. ${count} tane kaç?`,
        ][Math.floor(Math.random() * 4)];
    firstText = false;
    engine.lastFact = { a: unit, b: count };   // stats attribution for the reply
    return {
      text,
      photoEmoji: food[1].repeat(count),   // ALL of them — countable off the photo
      photoCaption: `tanesi ${unit} ₺`,
      answer: unit * count,
    };
  }

  // ---- spawnChatProblem: dots → her text → the photo, then input opens ----
  function spawnChatProblem() {
    entry = '';
    renderEntry();
    locked = true;
    const p = makeChatProblem();
    problem = p;
    setTyping(true);
    schedule(0.9, () => {
      if (problem !== p || engine.phase !== 'playing') return;
      friendBubble(p.text);
    });
    schedule(1.7, () => {
      if (problem !== p || engine.phase !== 'playing') return;
      setTyping(false);
      photoBubble(p.photoEmoji, p.photoCaption);
      dealtAt = performance.now();
      locked = false;
    });
  }

  // ---- submitChatReply ----------------------------------------------------
  function submit() {
    if (engine.paused || engine.banner || locked || !entry.length) return;
    if (!problem || typing) return;
    Sound.play('tap');
    locked = true;
    const rt = (performance.now() - dealtAt) / 1000;
    const correct = Number(entry) === problem.answer;
    const answer = problem.answer;
    playerBubble(`₺${entry}`);
    entry = '';
    renderEntry();
    problem = null;

    schedule(0.7, () => {
      if (engine.phase !== 'playing') return;
      if (correct) {
        friendBubble([
          'aynen o!! 🎉', 'çok hızlısın 😍', 'harika, teşekkürler!! 💜',
        ][Math.floor(Math.random() * 3)]);
        engine.answered(true, rt);
        showMark(true);
        sent += 1;
        if (sent >= engine.targetCorrect) {
          schedule(1.0, () => {
            if (engine.phase === 'playing' && !engine.runEnding) {
              engine.finishGame({ won: true, bannerText: 'SOHBET!' });
            }
          });
          return;
        }
      } else {
        engine.answered(false, rt);      // the heart goes here, O + buzz together
        showMark(false);
        if (engine.phase !== 'playing' || engine.runEnding) return;
        // a miss gets the answer gently, no retry — the chat moves on
        friendBubble(`₺${answer} olur! sorun değil 💜`);
        // a wrong reply still uses up one of the texts — Zoe always sends
        // them all, right or wrong
        sent += 1;
        if (sent >= engine.targetCorrect) {
          // ended on a miss → no SOHBET! pill, straight on
          schedule(1.6, () => {
            if (engine.phase === 'playing' && !engine.runEnding) {
              engine.finishGame({ won: true, bannerText: null });
            }
          });
          return;
        }
      }
      schedule(1.1, () => {
        if (engine.phase === 'playing' && !engine.runEnding && !engine.banner) {
          spawnChatProblem();
        }
      });
    });
  }

  // ---- game-time clock: the pause sheet freezes every scheduled beat ------
  let raf = 0, last = performance.now();
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    if (engine.paused) return;
    gt += dt;
    for (let i = tasks.length - 1; i >= 0; i--) {
      if (gt >= tasks[i].at) {
        const t = tasks.splice(i, 1)[0];
        t.fn();
      }
    }
  }

  renderEntry();
  spawnChatProblem();
  raf = requestAnimationFrame(frame);

  return () => {
    torn = true;
    cancelAnimationFrame(raf);
    tasks.length = 0;
    window.removeEventListener('keydown', onKey);
    unsub();
  };
}
