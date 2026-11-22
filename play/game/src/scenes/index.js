//
// scenes/index.js — the flow screens (menu, round card, tally, game over,
// pause) plus the mini game registry. Each scene is a function
// (engine) -> teardown?, drawing into the #stage exactly like its SwiftUI
// counterpart.
//

import { el, img, heartsRow, pauseButton, engine, stageSize, brandMark } from '../main.js';
import { Sound, Haptics } from '../audio.js';
import { candyCount } from './candyCount.js';
import { flappy } from './flappy.js';
import { knockout } from './knockout.js';
import { claw } from './claw.js';
import { train, roadTrain } from './train.js';
import { gumball } from './gumball.js';
import { safe } from './safe.js';
import { duckPrize } from './duckPrize.js';
import { fireworks } from './fireworks.js';
import { messages } from './messages.js';
import { cardTrick } from './cardTrick.js';
import { fishing } from './fishing.js';
import { stampRush } from './stampRush.js';
import { prizeShelf } from './prizeShelf.js';

const INK = '#4d2914';     // card title / value ink (0.30,0.16,0.08)
const HOT = '#d94d26';     // accent capsule (0.85,0.30,0.15)
const CREAM = '#fcf2db';   // card face (0.99,0.95,0.86)
const PITCH = '#734720';   // pitch line / tally labels (0.45,0.28,0.12)
const GREEN = '#268c47';   // hint green (0.15,0.55,0.28)
const RED = '#bf3829';     // hint red (0.75,0.22,0.16)

// spring-ish curve standing in for SwiftUI's bouncy springs
const SPRING = 'cubic-bezier(0.34, 1.56, 0.64, 1)';

// the App Store funnel — the web build's one CTA (site splice)
const APP_URL = 'https://apps.apple.com/us/app/multiplication-game-mathalley/id6794741245';

// count-up a numeric value via requestAnimationFrame (eased, tabular)
function countUp(node, to, { prefix = '', duration = 600 } = {}) {
  const t0 = performance.now();
  const tick = now => {
    const p = Math.min(1, (now - t0) / duration);
    const eased = 1 - Math.pow(1 - p, 3);
    node.textContent = prefix + Math.round(to * eased);
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// ---- shared bits ---------------------------------------------------------

function artBackdrop(dim = 0.2, image = 'SplashBackground') {
  img(image, { position: 'absolute', inset: '0', width: '100%', height: '100%', objectFit: 'cover' });
  el('div', { position: 'absolute', inset: '0', background: `rgba(0,0,0,${dim})` });
}

// ---- ROUND N card (IntroCardView) ---------------------------------------

// titles verbatim from IntroCardView.introTitle
const GAME_TITLES = {
  stampRush: 'PAKET AYIR', knockout: 'NAKAVT', train: 'ÇARPIM TRENİ',
  roadTrain: 'YOL TRENİ', claw: 'PENS', safe: 'KASAYI AÇ',
  messages: 'MESAJLAR', flappy: 'KANAT ÇIRP', fishing: 'ÇARPAN AVI',
  cardTrick: 'KART NUMARASI', candyCount: 'ŞEKER SAY', gumball: 'SAKIZ',
  duckPrize: 'ÖRDEK ÖDÜLÜ', fireworks: 'HAVAI FİŞEK',
};

// hero sprites verbatim from IntroCardView.introImage — all exist in assets/img
const GAME_HEROES = {
  knockout: 'PropBoxer', train: 'TrainEngineIcon', roadTrain: 'TruckCabIcon',
  claw: 'ClawOpen', safe: 'SafeClosed', stampRush: 'ItemParcel',
  flappy: 'FlappyBirdDown', fishing: 'FishingFish', gumball: 'GumballMachine',
  fireworks: 'FireworksShell', duckPrize: 'DuckRing', cardTrick: 'CardBack',
  messages: 'MessagesIcon', candyCount: 'CandyWrap',
};
const GAME_EMOJI = { messages: '💬' };   // IntroCardView.introEmoji fallback

// pitch + hint copy verbatim from IntroCardView's per-kind switch.
// hints: { icon, text, color }; two-hint games render them in one row.
function introCopy(engine) {
  const n = engine.targetCorrect;
  // web engine has no trainKeypadMode/trainTable — keypad kicks in at a full
  // meter exactly like train.js does; the table itself is drawn inside the
  // scene, so the pitch names the train without pinning a number
  const keypad = engine.skill >= 1.0;
  switch (engine.currentGameKind) {
    case 'knockout': return {
      pitch: `Nakavta ilk ${n} isabet kazanır!`,
      hints: [{ icon: '👆', text: 'sola dokun → yumruk', color: RED },
              { icon: '👆', text: 'sağa dokun → yumruk', color: GREEN }],
    };
    case 'train': return {
      pitch: `Çarpım treni! ${n} vagonu doldur!`,
      hints: [{ icon: keypad ? '⌨' : '👆',
                text: keypad ? 'çarpımı tuş takımından yaz'
                             : 'treni doldurmak için doğru cevaba dokun',
                color: GREEN }],
    };
    case 'roadTrain': return {
      pitch: `Yol treni! ${n} römorku yükle!`,
      hints: [{ icon: keypad ? '⌨' : '👆',
                text: keypad ? 'çarpımı tuş takımından yaz'
                             : 'tırı doldurmak için doğru cevaba dokun',
                color: GREEN }],
    };
    case 'messages': return {
      pitch: "Zeynep marketten fiyat yazıyor!",
      hints: [{ icon: '💬', text: 'tutarı bul, ona geri yaz', color: GREEN }],
    };
    case 'flappy': return {
      pitch: `Dokun, kanat çırp — ${n} doğru cevap yakala!`,
      hints: [{ icon: '👆', text: 'borulardan VE yanlış cevaplardan kaç', color: GREEN }],
    };
    case 'fishing': return {
      pitch: `${n} kazanan balık yakala!`,
      hints: [{ icon: '👆', text: 'işlemi tamamlayan balığı yakala', color: GREEN }],
    };
    case 'gumball': return {
      pitch: 'İki sakız, bir ödül!',
      hints: [{ icon: '👆', text: 'eksik sayılı sakızı seç — acele yok!', color: GREEN }],
    };
    case 'fireworks': return {
      pitch: 'Doğru fişek gökyüzünü yakar!',
      hints: [{ icon: '👆', text: 'patlayana kadar doğru sayıyı BASILI TUT!', color: GREEN }],
    };
    case 'duckPrize': return {
      pitch: 'Doğru cevaplı ördeği yakala!',
      hints: [{ icon: '👆', text: 'kancayı indirmek için basılı tut, kaldırmak için bırak', color: GREEN }],
    };
    case 'cardTrick': return {
      pitch: 'Doğru cevaplı kartı izle!',
      hints: [{ icon: '👁', text: 'karıştırmayı izle, sonra kartına dokun', color: GREEN }],
    };
    case 'candyCount': return {
      pitch: 'Izgaradaki şekerleri say!',
      hints: [{ icon: '▦', text: 'satır × sütun — iki kenarı çarp!', color: GREEN }],
    };
    case 'safe': return {
      pitch: 'Bir kasa, BÜYÜK bir şifre — 3 hak!',
      hints: [{ icon: '⌨', text: 'hesapla, şifreyi yaz, GİRİŞ'e bas', color: GREEN }],
    };
    case 'claw': return {
      pitch: 'Ödüle tek atış!',
      hints: [{ icon: '👆', text: 'pens doğru cevaba yaklaşınca dokun', color: GREEN }],
    };
    case 'stampRush': {
      const limit = Math.max(7.5, 22.8 - 1.8 * engine.round);   // stampRush.js formula
      return {
        pitch: `${n} paketi ayır — her biri ${Math.round(limit)} sn!`,
        hints: [{ icon: '←', text: 'yanlış → çöp', color: RED },
                { icon: '→', text: 'doğru → gönder', color: GREEN }],
      };
    }
    default: return { pitch: '', hints: [] };
  }
}

function introCard(engine) {
  artBackdrop(0.35);
  // lives stay on screen between games — same spot as the in-game HUD
  heartsRow(engine.lives, engine.startingLives);

  // title matches the tally screen ("ROUND N TAMAM"): same size, same
  // top-anchored placement, so the two screens read as a pair
  const col = el('div', {
    position: 'absolute', top: `${stageSize().H * (126 / 844)}px`, left: '0', right: '0',
    display: 'flex', flexDirection: 'column', alignItems: 'center',
    gap: '18px', textAlign: 'center',
  });

  // site build: the wordmark rides where "ROUND N" sat — small, so the game
  // card stays the hero (custom play keeps its "HADİ!" rush)
  if (engine.isCustomGame) {
    const head = el('div', {
      fontSize: '34px', fontWeight: '900', color: '#fff',
      textShadow: '0 3px 6px rgba(0,0,0,0.5)', lineHeight: '1.1',
    }, col);
    head.textContent = "HADİ!";
  } else {
    brandMark({
      fontSize: '38px', filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.45))',
    }, col);
  }

  if (!engine.isCustomGame) {
    // a dot per regular level, then a gift icon for the prize closer
    const dots = el('div', {
      display: 'flex', gap: '8px', alignItems: 'center', justifyContent: 'center',
      marginTop: '-4px',
    }, col);
    for (let i = 1; i < engine.gamesThisRound; i++) {
      el('span', {
        width: '10px', height: '10px', borderRadius: '50%',
        background: i <= engine.gameInRound ? HOT : 'rgba(255,255,255,0.5)',
        display: 'inline-block',
      }, dots);
    }
    const giftLit = engine.gameInRound >= engine.gamesThisRound;
    const gift = el('span', {
      fontSize: '14px', fontWeight: '700', lineHeight: '1',
      filter: giftLit ? 'none' : 'grayscale(1) brightness(1.5)',
      opacity: giftLit ? '1' : '0.6',
    }, dots);
    gift.textContent = '🎁';
  }

  // the card — cream face, gold gradient border, flips/pops into view
  const card = el('div', {
    width: 'calc(100% - 44px)', boxSizing: 'border-box',
    padding: '30px 26px', borderRadius: '22px',
    border: '5px solid transparent',
    background: `linear-gradient(${CREAM}, ${CREAM}) padding-box,` +
                'linear-gradient(135deg, #d9b359, #f2d98c, #cc9e47) border-box',
    boxShadow: '0 12px 18px rgba(0,0,0,0.25)',
    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px',
    transform: 'perspective(700px) rotateY(85deg)', opacity: '0',
    transition: `transform 0.5s ${SPRING}, opacity 0.35s ease-out`,
  }, col);

  const title = el('div', { fontSize: '34px', fontWeight: '900', color: INK }, card);
  title.textContent = GAME_TITLES[engine.currentGameKind] ?? '';

  const hero = GAME_HEROES[engine.currentGameKind];
  if (hero) {
    img(hero, { width: '120px', height: '120px', objectFit: 'contain' }, card);
  } else {
    // levels without a hero sprite yet lead with their emoji
    const e = el('div', {
      fontSize: '86px', width: '120px', height: '120px', lineHeight: '120px',
    }, card);
    e.textContent = GAME_EMOJI[engine.currentGameKind] ?? '';
  }

  const { pitch, hints } = introCopy(engine);
  const pitchEl = el('div', { fontSize: '21px', fontWeight: '700', color: PITCH }, card);
  pitchEl.textContent = pitch;

  const hintRow = el('div', {
    display: 'flex', gap: '16px', justifyContent: 'center', flexWrap: 'wrap',
  }, card);
  for (const h of hints) {
    const label = el('span', {
      fontSize: '15px', fontWeight: '900', color: h.color,
      display: 'inline-flex', alignItems: 'center', gap: '5px',
    }, hintRow);
    const ic = el('span', { fontSize: '14px', lineHeight: '1' }, label);
    ic.textContent = h.icon;
    const tx = el('span', {}, label);
    tx.textContent = h.text;
  }

  // card flip entrance — spring(response 0.5, damping 0.75)
  void card.offsetWidth;   // commit the start state so the transition runs
  card.style.transform = 'perspective(700px) rotateY(0deg)';
  card.style.opacity = '1';
}

// ---- round tally (RoundTallyView) ----------------------------------------

// Celebratory bursts behind the tally: dots radiating out from a flash,
// popping at random spots across the upper half of the screen (FireworksView).
function fireworksCelebration() {
  const { W, H } = stageSize();
  const layer = el('div', {
    position: 'absolute', inset: '0', pointerEvents: 'none', overflow: 'hidden',
  });
  const palette = ['#ffc740', '#f2594d', '#40c7b3', '#f273bf'];   // gold cherry teal magenta

  const spawn = () => {
    const x = (0.12 + Math.random() * 0.76) * W;
    const y = (0.06 + Math.random() * 0.49) * H;
    const color = palette[Math.floor(Math.random() * palette.length)];
    const scale = 0.7 + Math.random() * 0.55;
    const burst = el('div', { position: 'absolute', left: `${x}px`, top: `${y}px` }, layer);

    // the flash
    const flashSize = 26 * scale;
    const flash = el('div', {
      position: 'absolute', width: `${flashSize}px`, height: `${flashSize}px`,
      left: `${-flashSize / 2}px`, top: `${-flashSize / 2}px`,
      borderRadius: '50%', background: color, filter: 'blur(3px)',
      transform: 'scale(0.4)', opacity: '0.9',
      transition: 'transform 1.1s ease-out, opacity 1.1s ease-out',
    }, burst);

    // the sparks
    const sparks = [];
    for (let i = 0; i < 12; i++) {
      const size = 7 * scale;
      const s = el('div', {
        position: 'absolute', width: `${size}px`, height: `${size}px`,
        left: `${-size / 2}px`, top: `${-size / 2}px`,
        borderRadius: '50%', background: color,
        transform: 'translate(0,0) scale(1)', opacity: '1',
        transition: 'transform 1.1s ease-out, opacity 1.1s ease-out',
      }, burst);
      sparks.push([s, (i / 12) * 2 * Math.PI]);
    }
    void burst.offsetWidth;   // commit the start state so the transition runs
    flash.style.transform = 'scale(2)';
    flash.style.opacity = '0';
    for (const [s, angle] of sparks) {
      const dx = Math.cos(angle) * 106 * scale;
      const dy = Math.sin(angle) * 106 * scale + 14 * scale;   // a hint of gravity
      s.style.transform = `translate(${dx}px, ${dy}px) scale(0.4)`;
      s.style.opacity = '0';
    }
    setTimeout(() => burst.remove(), 1250);
  };

  spawn();
  const timer = setInterval(spawn, 500);
  return () => { clearInterval(timer); layer.remove(); };
}

function roundTally(engine) {
  // the debrief comes home: the arcade hall, dimmed
  artBackdrop(0.48);
  // no hearts here (unlike iOS) — short browser viewports need every pixel
  const t = engine.tally;
  if (!t) return;

  // site build: EVERY tally is the demo closer — no round number, the App
  // Store CTA in the prize shelf's spot, YENİDEN OYNA continuing the run
  const demoEnd = true;

  const timers = [];
  const at = (ms, fn) => timers.push(setTimeout(fn, ms));

  // celebration fireworks — but only if the closing game was WON; a flunked
  // closer gets a quiet tally. The web engine has no lastGameWon flag, but a
  // just-failed closer sits in recentFailures at exactly 2 (3 set, then the
  // same finishGame's decrement) — and only closers can be the last game.
  const lastGameWon = engine.recentFailures?.[engine.currentGameKind] !== 2;
  const fwCleanup = lastGameWon ? fireworksCelebration() : null;

  // the maxed-meter rattle
  const style = el('style');
  style.textContent =
    '@keyframes meterRattle {' +
    ' from { transform: scale(1.03) rotate(-1.1deg); }' +
    ' to { transform: scale(1.07) rotate(1.1deg); } }' +
    '@keyframes ctaTwinkle {' +
    ' 0%, 100% { opacity: 0.35; transform: scale(0.8); }' +
    ' 50% { opacity: 1; transform: scale(1.2); } }';

  const col = el('div', {
    position: 'absolute', top: `${stageSize().H * (63 / 844)}px`, bottom: '0', left: '0', right: '0',
    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px',
  });

  // the title punches in IMMEDIATELY — no blank-screen beat
  const head = el('div', {
    textAlign: 'center', color: '#fff', lineHeight: '1.05',
    textShadow: '0 3px 6px rgba(0,0,0,0.5)',
    transform: 'scale(0.4)', opacity: '0',
    transition: `transform 0.4s ${SPRING}, opacity 0.25s`,
  }, col);
  // no round number — "TAMAM" alone, at the old round-line's size
  const h2 = el('div', { fontSize: '34px', fontWeight: '900' }, head);
  h2.textContent = 'TAMAM';

  // the card POPS in whole — labels and rule always visible; only the score
  // values do the staged slide-in (with a quick count-up on the numbers)
  const card = el('div', {
    width: 'calc(100% - 56px)', boxSizing: 'border-box', padding: '24px',
    borderRadius: '20px', background: CREAM,
    display: 'grid', gap: '14px',
    transform: 'scale(0.55)', opacity: '0',
    transition: `transform 0.38s ${SPRING}, opacity 0.2s`,
  }, col);

  const tallyRow = (label, emphasized = false) => {
    const row = el('div', {
      display: 'flex', justifyContent: 'space-between', alignItems: 'baseline',
    }, card);
    const l = el('span', {
      fontSize: emphasized ? '20px' : '16px', fontWeight: '800', color: PITCH,
      whiteSpace: 'pre',
    }, row);
    l.textContent = label;
    const v = el('span', {
      fontSize: emphasized ? '28px' : '20px', fontWeight: '900', color: INK,
      fontVariantNumeric: 'tabular-nums',
      opacity: '0', transform: 'translateX(40px)',
      transition: `transform 0.4s ${SPRING}, opacity 0.3s`,
    }, row);
    // nbsp placeholder: the value's line-height claims the row's final
    // height up front, so the card doesn't grow as numbers land
    v.textContent = ' ';
    return v;
  };
  const reveal = (v, text, count = null) => {
    v.style.opacity = '1';
    v.style.transform = 'translateX(0)';
    if (count) countUp(v, count.to, { prefix: count.prefix, duration: 500 });
    else v.textContent = text;
  };

  const vScore = tallyRow('TUR PUANI');
  const vHearts = tallyRow(`CAN BONUSU  ♥×${Math.floor(t.heartBonus / 100)}`);
  const vMult = tallyRow('BECERİ ÇARPANI');
  el('div', { height: '2px', background: 'rgba(115,71,32,0.4)' }, card);
  const vTotal = tallyRow('TOPLAM', true);

  // skill meter — SKILL label, delta stamp, the bar (skillBefore → skillAfter)
  const meterWrap = el('div', {
    width: 'calc(100% - 72px)', display: 'grid', gap: '8px',
    opacity: '0', transition: 'opacity 0.3s',
  }, col);
  const meterHead = el('div', {
    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
  }, meterWrap);
  const skillLabel = el('span', {
    fontSize: '16px', fontWeight: '900', color: '#fff',
    textShadow: '0 2px 4px rgba(0,0,0,0.5)',
  }, meterHead);
  skillLabel.textContent = 'BECERİ';

  const maxed = t.skillAfter >= 0.999;
  const grew = t.skillAfter > t.skillBefore + 0.004;
  const deltaPct = Math.round((t.skillAfter - t.skillBefore) * 100);
  // a dip is never announced — no red number, no minus sign
  const deltaText = maxed ? 'MAX' : deltaPct > 0 ? `+${deltaPct}%` : '';
  const delta = el('span', {
    fontSize: '18px', fontWeight: '900', fontVariantNumeric: 'tabular-nums',
    color: maxed ? '#ffb81a' : t.skillAfter >= t.skillBefore ? '#269947' : '#d1382e',
    opacity: '0', transform: 'scale(1.6)',
    transition: `transform 0.4s ${SPRING}, opacity 0.25s`,
  }, meterHead);
  delta.textContent = deltaText;

  const bar = el('div', {
    position: 'relative', height: '22px', borderRadius: '999px',
    background: 'rgba(255,255,255,0.5)',
  }, meterWrap);
  const pct = v => `${Math.max(0, Math.min(1, v)) * 100}%`;
  // if the meter DROPPED this round, it silently starts (and stays) at the
  // new level — no shrink animation, no ceremony
  const fill = el('div', {
    position: 'absolute', left: '0', top: '0', bottom: '0',
    borderRadius: '999px', minWidth: '12px',
    width: pct(grew ? t.skillBefore : t.skillAfter),
    background: 'linear-gradient(90deg, #faad26, #f2731f)',
  }, bar);
  const bolt = el('span', {
    position: 'absolute', right: '4px', top: '50%', transform: 'translateY(-50%)',
    fontSize: '12px', lineHeight: '1',
  }, fill);
  bolt.textContent = '⚡';
  const applyMaxed = () => {
    bar.style.animation = 'meterRattle 0.14s ease-in-out infinite alternate';
    bar.style.boxShadow = '0 0 14px rgba(255,199,64,0.95)';
  };

  el('div', { flex: '1' }, col);

  // the run's trophy shelf: mounted at reveal time so the newest prize
  // punches in first and the rest slide in after (prizeShelf self-animates)
  const shelfSlot = el('div', {
    width: '100%', flex: 'none',
    height: demoEnd ? '166px' : engine.wonPrizes.length ? '116px' : '0',
  }, col);

  // demo end: the App Store pitch takes the shelf's spot — dressed as one of
  // the game's SPECIAL cards: gold gradient frame (same as the round card),
  // spring pop entrance, prize-stamp flash, twinkles on the frame
  const appStoreCta = () => {
    const wrap = el('div', {
      position: 'relative', width: 'calc(100% - 56px)', boxSizing: 'border-box',
      margin: '0 auto', padding: '15px 18px 13px', borderRadius: '22px',
      border: '5px solid transparent',
      background: `linear-gradient(${CREAM}, ${CREAM}) padding-box,` +
                  'linear-gradient(135deg, #d9b359, #f2d98c, #cc9e47) border-box',
      boxShadow: '0 10px 16px rgba(0,0,0,0.28), 0 0 20px rgba(255,214,110,0.35)',
      display: 'grid', gap: '11px', justifyItems: 'center',
      transform: 'scale(0.55)', opacity: '0',
      transition: `transform 0.42s ${SPRING}, opacity 0.25s`,
    });
    // the prize shelf's "YENİ!" flash, repurposed and slung over the corner
    const stamp = el('span', {
      position: 'absolute', top: '-18px', right: '2px',
      padding: '5px 11px', borderRadius: '999px',
      background: '#f24059', border: '1.5px solid #fff',
      color: '#fff', fontSize: '12px', fontWeight: '900',
      boxShadow: '0 2px 3px rgba(0,0,0,0.3)',
      transform: 'rotate(8deg)', pointerEvents: 'none',
    }, wrap);
    stamp.textContent = 'UYGULAMAYI AL!';
    for (const [x, y, d] of [['-9px', '30px', '0s'], ['calc(100% - 3px)', '72%', '0.7s']]) {
      const s = el('span', {
        position: 'absolute', left: x, top: y, fontSize: '18px',
        color: '#ffd859', textShadow: '0 1px 2px rgba(0,0,0,0.35)',
        pointerEvents: 'none', lineHeight: '1',
        animation: `ctaTwinkle 1.6s ease-in-out ${d} infinite`,
      }, wrap);
      s.textContent = '✦';
    }
    // parent-outcome pitch: bold learning hook, features demoted to a
    // quiet support line (mirrors the ASO screenshot voice)
    const hook = el('div', {
      textAlign: 'center', padding: '0 8px',
      fontSize: '19px', fontWeight: '900', color: INK, lineHeight: '1.2',
    }, wrap);
    hook.textContent = "12×12'ye kadar her çarpım tablosunda ustalaş";
    const support = el('div', {
      textAlign: 'center', marginTop: '-4px',
      fontSize: '13px', fontWeight: '800', color: PITCH, lineHeight: '1.3',
    }, wrap);
    support.textContent = '14 mini oyun · çevrimdışı çalışır · sıfır reklam';
    const link = el('a', { display: 'block', cursor: 'pointer' }, wrap);
    const badge = el('img', {
      display: 'block', width: '133px', height: 'auto',
      filter: 'drop-shadow(0 4px 8px rgba(0,0,0,0.25))',
    }, link);
    badge.src = '../../assets/img/download-app-store.png';
    badge.alt = "App Store'dan indir";
    badge.draggable = false;
    link.href = APP_URL;
    link.target = '_blank';
    link.rel = 'noopener';
    link.onclick = () => { Sound.play('tap'); Haptics.heavy(); };
    requestAnimationFrame(() => {
      wrap.style.transform = 'scale(1)';
      wrap.style.opacity = '1';
    });
    return wrap;
  };

  // demoEnd: YENİDEN OYNA hugs the CTA card (only the col gap between them);
  // the flexible space all goes above instead
  if (!demoEnd) el('div', { flex: '1' }, col);

  // CONTINUE only pops in once every prize has landed
  const btn = el('button', {
    padding: '16px 48px', borderRadius: '999px', border: 'none',
    background: HOT, color: '#fff', fontSize: '24px', fontWeight: '900',
    fontFamily: 'inherit', cursor: 'pointer',
    boxShadow: '0 6px 10px rgba(0,0,0,0.25)',
    transform: 'scale(0.5)', opacity: '0',
    transition: `transform 0.4s ${SPRING}, opacity 0.25s`,
  }, col);
  btn.textContent = demoEnd ? 'YENİDEN OYNA' : 'DEVAM';
  // the fullrun harness advances by the old "NEXT ROUND" label — keep it as
  // hidden text so the visible copy stays Swift-verbatim ("DEVAM")
  const legacyLabel = el('span', { display: 'none' }, btn);
  legacyLabel.textContent = 'NEXT ROUND';
  btn.onclick = () => {
    Sound.play('tap'); Haptics.heavy();
    // "YENİDEN OYNA" is just CONTINUE in different clothes: the run rolls on
    // with skill, lives and banked score intact
    engine.continueToNextRound();
  };

  el('div', { height: '40px', flex: 'none' }, col);

  // short screens (browser chrome eating height): the column scales to fit
  // so CONTINUE can never fall off the bottom
  // the column starts BELOW the headline — it must fit in what remains.
  // Content lands in stages through the reveal, so keep re-fitting until
  // the sequence has fully settled (transforms don't disturb scrollHeight).
  const fitColumn = () => {
    const stageH = stageSize().H;
    const room = stageH - col.offsetTop - 8;
    if (col.scrollHeight > room) {
      col.style.transformOrigin = '50% 0';
      col.style.transform = `scale(${(room / col.scrollHeight).toFixed(4)})`;
    }
  };
  requestAnimationFrame(fitColumn);
  for (const t of [800, 1800, 3000, 4500, 6000]) setTimeout(fitColumn, t);

  // ---- the reveal sequence (RoundTallyView.runSequence) — the tally sound
  // already played in engine.showRoundTally, matching Sound.play(.tally)
  void head.offsetWidth;   // commit the start state so the transition runs
  head.style.transform = 'scale(1)';
  head.style.opacity = '1';
  at(300, () => { card.style.transform = 'scale(1)'; card.style.opacity = '1'; });
  at(600, () => { reveal(vScore, null, { to: t.roundScore, prefix: '' }); Haptics.light(); });
  at(900, () => { reveal(vHearts, null, { to: t.heartBonus, prefix: '+' }); Haptics.light(); });
  at(1200, () => { reveal(vMult, `×${t.multiplier.toFixed(2)}`); Haptics.light(); });
  at(1500, () => {
    reveal(vTotal, null, { to: t.total, prefix: '+' });
    Haptics.light();
    meterWrap.style.opacity = '1';
  });

  let step7At;
  if (grew) {
    at(2000, () => {
      fill.style.transition = 'width 1s ease-in-out';
      fill.style.width = pct(t.skillAfter);
    });
    step7At = maxed ? 3250 : 3000;
    if (maxed) at(3000, () => { applyMaxed(); Haptics.heavy(); });
    at(step7At, () => {
      delta.style.opacity = '1';
      delta.style.transform = 'scale(1)';
      Haptics.success();
    });
  } else {
    // nothing grew: no count-up, no rumble, no stamp — straight on
    step7At = 1500;
    at(1500, () => {
      if (maxed) applyMaxed();
      delta.style.opacity = '1';
      delta.style.transform = 'scale(1)';
    });
  }

  // shelf reveal, then CONTINUE (revealShelfAndContinue timings: 350ms lead,
  // 220ms per prize, 200ms settle — prizeShelf carries the first two itself)
  at(step7At, () => {
    if (demoEnd) shelfSlot.appendChild(appStoreCta());
    else if (engine.wonPrizes.length) shelfSlot.appendChild(prizeShelf(engine));
  });
  const prizeCount = Math.max(1, engine.wonPrizes.length);
  at(step7At + 350 + prizeCount * 220 + 200, () => {
    btn.style.transform = 'scale(1)';
    btn.style.opacity = '1';
    Haptics.success();
  });

  return () => { timers.forEach(clearTimeout); fwCleanup?.(); };
}

// ---- game over -----------------------------------------------------------

function gameOver(engine) {
  artBackdrop(0.55);

  const col = el('div', {
    position: 'absolute', inset: '0', display: 'flex', flexDirection: 'column',
    alignItems: 'center', gap: '24px', textAlign: 'center',
  });
  el('div', { flex: '1' }, col);

  const head = el('div', {
    fontSize: '48px', fontWeight: '900', color: '#fff',
    textShadow: '0 4px 8px rgba(0,0,0,0.5)',
    transform: 'scale(0.4)', transition: `transform 0.5s ${SPRING}`,
  }, col);
  head.textContent = 'OYUN BİTTİ';

  const scoreBlock = el('div', {
    display: 'grid', gap: '6px', justifyItems: 'center',
    opacity: '0', transition: 'opacity 0.5s',
  }, col);
  const scoreLabel = el('div', {
    fontSize: '18px', fontWeight: '800', color: 'rgba(255,255,255,0.85)',
  }, scoreBlock);
  scoreLabel.textContent = 'PUAN';
  const score = el('div', {
    fontSize: '64px', fontWeight: '900', color: '#ff7333',   // (1.0, 0.45, 0.20)
    textShadow: '0 4px 8px rgba(0,0,0,0.5)', fontVariantNumeric: 'tabular-nums',
    lineHeight: '1.05',
  }, scoreBlock);
  score.textContent = String(engine.bankedScore);

  if (engine.isNewBest) {
    const badge = el('div', {
      padding: '6px 16px', borderRadius: '999px',
      background: '#f2991a',   // (0.95, 0.60, 0.10)
      color: '#fff', fontSize: '20px', fontWeight: '900',
    }, scoreBlock);
    badge.textContent = '★ YENİ REKOR ★';
  } else {
    const best = el('div', {
      fontSize: '17px', fontWeight: '800', color: 'rgba(255,255,255,0.85)',
      fontVariantNumeric: 'tabular-nums', whiteSpace: 'pre',
    }, scoreBlock);
    best.textContent = `EN İYİ  ${engine.bestScore}`;
  }

  el('div', { flex: '1' }, col);

  // the session just ended — the App Store is the headline act, replay the
  // supporting one: Apple's official badge (site asset, warmed by the site
  // page itself), with YENİDEN OYNA in the prize-tile black beneath it
  const buttons = el('div', {
    width: '100%', boxSizing: 'border-box', padding: '0 34px',
    display: 'grid', gap: '14px', justifyItems: 'center',
    opacity: '0', transition: 'opacity 0.5s',
  }, col);

  const unlock = el('a', { display: 'block', cursor: 'pointer' }, buttons);
  const badge = el('img', {
    display: 'block', width: '240px', height: 'auto',
    filter: 'drop-shadow(0 6px 10px rgba(0,0,0,0.35))',
  }, unlock);
  badge.src = '../../assets/img/download-app-store.png';
  badge.alt = "App Store'dan indir";
  badge.draggable = false;
  unlock.href = APP_URL;
  unlock.target = '_blank';
  unlock.rel = 'noopener';
  unlock.onclick = () => { Sound.play('tap'); Haptics.heavy(); };

  const again = el('button', {
    width: '100%', padding: '17px 0', borderRadius: '999px',
    border: '2px solid rgba(255,255,255,0.65)', background: 'rgba(0,0,0,0.35)',
    color: '#fff', fontSize: '26px', fontWeight: '900', fontFamily: 'inherit',
    cursor: 'pointer', boxShadow: '0 6px 10px rgba(0,0,0,0.3)',
  }, buttons);
  again.textContent = 'YENİDEN OYNA ▶';
  again.onclick = () => { Haptics.heavy(); engine.startRun(); };

  el('div', { height: '50px', flex: 'none' }, col);

  // entrance — spring(response 0.5, damping 0.65) on shown
  void head.offsetWidth;   // commit the start state so the transition runs
  head.style.transform = 'scale(1)';
  scoreBlock.style.opacity = '1';
  buttons.style.opacity = '1';
}

function missing(engine) {
  artBackdrop(0.3);
  const note = el('div', {
    position: 'absolute', top: '45%', left: '0', right: '0', textAlign: 'center',
    color: '#fff', fontSize: '22px', fontWeight: '900',
  });
  note.textContent = `${GAME_TITLES[engine.currentGameKind]} — aktarım sürüyor`;
  const skip = el('button', {
    position: 'absolute', bottom: '120px', left: '90px', right: '90px', padding: '14px',
    borderRadius: '999px', border: 'none', background: HOT, color: '#fff',
    fontWeight: '900', fontSize: '18px', cursor: 'pointer',
  });
  skip.textContent = 'ATLA (geliştirici)';
  skip.onclick = () => engine.finishGame({ won: true });
}

export const scenes = {
  introCard, roundTally, gameOver, missing,
  candyCount, flappy, knockout, claw, train, roadTrain, gumball, safe,
  duckPrize, fireworks, messages, cardTrick, fishing, stampRush,
};
