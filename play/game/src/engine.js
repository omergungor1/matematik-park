//
// engine.js — port of GameEngine.swift's run core
//
// Rounds, lives, the Attack Meter, question generation, verdicts, tally and
// game over. Mini games register themselves as scenes; the engine decides
// the lineup and difficulty exactly the way the iOS build does.
//

import { Sound, Haptics } from './audio.js';
import { recordPrizeWin } from './scenes/prizeShelf.js';
import { statsStore, kindIsTimed } from './statsStore.js';

export const GAMES = {
  fireworks: 'fireworks', knockout: 'knockout', train: 'train', claw: 'claw',
  roadTrain: 'roadTrain', safe: 'safe', messages: 'messages', flappy: 'flappy',
  fishing: 'fishing', cardTrick: 'cardTrick', stampRush: 'stampRush',
  candyCount: 'candyCount', gumball: 'gumball', duckPrize: 'duckPrize',
};
const CLOSERS = ['claw', 'safe', 'gumball', 'duckPrize'];
const GAMES_PER_ROUND = 4;   // round 1 runs 3 (two regulars + closer)

// crypto.randomUUID only exists in secure contexts (https/localhost) — a
// phone hitting the LAN IP over plain http needs the fallback
const uid = () => (typeof crypto !== 'undefined' && crypto.randomUUID)
  ? crypto.randomUUID()
  : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

const store = {
  get bestScore() { return Number(localStorage.getItem('bestScore') ?? 0); },
  set bestScore(v) { localStorage.setItem('bestScore', String(v)); },
  get playedModes() { return new Set(JSON.parse(localStorage.getItem('playedModes') ?? '[]')); },
  addPlayedMode(kind) {
    const s = store.playedModes; s.add(kind);
    localStorage.setItem('playedModes', JSON.stringify([...s]));
  },
};

export class Engine {
  constructor() {
    this.phase = 'title';        // title | intro | playing | roundTally | gameOver
    this.listeners = new Set();
    this.round = 1;
    this.lives = 3;
    this.startingLives = 3;
    this.skill = 0.10;
    this.bankedScore = 0;
    this.roundScore = 0;
    this.streak = 0;
    this.totalAnswers = 0;
    this.paused = false;
    this.runEnding = false;
    this.currentGameKind = null;
    this.gameInRound = 1;
    this.roundGameOrder = [];
    this.recentFailures = {};    // kind -> games left in cooldown
    this.wonPrizes = [];
    this.banner = null;
    this.verdictEvent = null;
    this.tally = null;
    this.isNewBest = false;
    this.targetCorrect = 5;
    this.correctCount = 0;
    this.skillAtRoundStart = 0.10;
    this.bestScore = store.bestScore;
  }

  // ---- pub/sub so scenes re-render like SwiftUI would
  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit() { this.listeners.forEach(fn => fn(this)); }

  get displayScore() { return this.bankedScore + this.roundScore; }
  get skillMultiplier() { return 1.0 + this.skill; }
  get gamesThisRound() { return this.round === 1 ? 3 : GAMES_PER_ROUND; }
  get tableCap() { return Math.max(3, Math.min(12, 3 + Math.floor(this.skill * 9))); }

  get skillFloor() {
    const r = this.round;
    if (r < 1) return 0;
    if (r === 1) return 0.05;
    if (r === 2) return 0.10;
    if (r >= 10) return 1.0;
    const t = (r - 2) / 8;
    return 0.10 + 0.90 * Math.pow(t, 1.9);
  }

  // ---- run flow --------------------------------------------------------

  startRun() {
    statsStore.beginSession();
    this.isCustomGame = false;
    Sound.play('tap');
    this.round = 1;
    this.lives = this.startingLives;
    this.bankedScore = 0;
    this.roundScore = 0;
    this.skill = 0.10;
    this.streak = 0;
    this.totalAnswers = 0;
    this.isNewBest = false;
    this.runEnding = false;
    this.wonPrizes = [];
    this.recentFailures = {};
    this.startRound();
  }

  continueToNextRound() { this.round += 1; this.startRound(); }

  backToTitle() {
    statsStore.endSession(); statsStore.flushGame();
    this.paused = false;
    this.isCustomGame = false;
    this.phase = 'title';
    this.emit();
  }

  // ---- custom game (practice sandbox): endless shuffle of chosen kinds,
  // one factor always from the chosen tables, meter never moves
  startCustomRun(tables, kinds) {
    this.isCustomGame = true;
    this.customTables = tables.length ? [...tables].sort((x, y) => x - y) : [1, 2, 3, 4, 5];
    this.customKinds = kinds.length ? kinds : ['stampRush'];
    this.round = 1; this.gameInRound = 1;
    this.lives = this.startingLives;
    this.roundScore = 0; this.streak = 0; this.totalAnswers = 0;
    this.customGamesPlayed = 0; this.runEnding = false; this.wonPrizes = [];
    this.beginMiniGameIntro();
  }

  endCustomRun() {          // the in-game ✕ — selections kept
    if (!this.isCustomGame) return;
    this.isCustomGame = false;
    this.phase = 'title';
    this.emit();
  }

  setPaused(on) {
    if (on === this.paused) return;
    this.paused = on;
    this.emit();
  }

  startRound() {
    // the round's floor lifts the meter — the challenge always progresses
    this.skill = Math.max(this.skill, this.skillFloor);
    this.skillAtRoundStart = this.skill;
    this.gameInRound = 1;
    this.roundScore = 0;
    // boot pre-plans round 1 (so the loading bar banks exactly those assets);
    // the plan is consumed here and every later round plans live
    this.roundGameOrder = this.plannedLineup ?? this.planRoundLineup();
    this.plannedLineup = null;
    this.beginMiniGameIntro();
  }

  /// pick a round's lineup (regulars + closer) without touching run state —
  /// the boot loader calls this before the run starts to know what to fetch
  planRoundLineup() {
    const rewards = ['claw', 'gumball', 'duckPrize', 'safe'];
    const regulars = ['knockout', 'train', 'fireworks', 'candyCount'];
    if (this.skill >= 0.15) regulars.push('cardTrick');
    if (this.skill >= 0.20) regulars.push('messages');
    if (this.skill >= 0.40) regulars.push('flappy');
    if (this.skill >= 0.55) regulars.push('stampRush');
    if (this.skill >= 0.50) { regulars.push('roadTrain'); regulars.push('fishing'); }

    const played = store.playedModes;
    const unlocked = regulars.filter(k => played.has(k) || this.dayOne(k));
    const fresh = shuffle(unlocked.filter(k => !(k in this.recentFailures)));
    const cooling = shuffle(unlocked.filter(k => k in this.recentFailures));
    const regularSlots = this.gamesThisRound - 1;
    let lineup = [...fresh, ...cooling].slice(0, regularSlots);
    // one newcomer per round, max — no flood of unlock ceremonies
    const newcomers = regulars.filter(k => !played.has(k) && !this.dayOne(k));
    if (newcomers.length) {
      const pick = newcomers[Math.floor(Math.random() * newcomers.length)];
      if (lineup.length >= regularSlots) {
        lineup[Math.floor(Math.random() * lineup.length)] = pick;
      } else {
        lineup.push(pick); shuffle(lineup);
      }
    }
    return [...lineup, rewards[Math.floor(Math.random() * rewards.length)]];
  }

  dayOne(kind) { return ['knockout', 'train', 'fireworks', 'candyCount'].includes(kind); }

  beginMiniGameIntro() {
    const forced = new URLSearchParams(location.search).get('game');
    this.currentGameKind = forced
      ?? (this.isCustomGame
            ? this.customKinds[Math.floor(Math.random() * this.customKinds.length)]
            : this.roundGameOrder[Math.min(this.gameInRound - 1, this.roundGameOrder.length - 1)]);
    this.configureDifficulty();
    this.banner = null;
    this.correctCount = 0;
    this.phase = 'intro';
    this.emit();
    // the round card holds for its 2s beat AND until the game's assets are
    // banked (main.js wires beforePlay to the prefetcher) — capped so a
    // dead connection can't hang the run. The cap is generous: a game
    // starting with half its sprites is worse than a long card.
    const minCard = new Promise(r => setTimeout(r, 2000));
    const ready = Promise.race([
      Promise.resolve(this.beforePlay?.(this.currentGameKind)).catch(() => {}),
      new Promise(r => setTimeout(r, 12000)),
    ]);
    Promise.all([minCard, ready]).then(() => {
      if (this.phase === 'intro') this.beginPlaying();
    });
  }

  beginPlaying() {
    store.addPlayedMode(this.currentGameKind);
    this.verdictEvent = null;
    this.phase = 'playing';
    this.emit();
  }

  configureDifficulty() {
    // targets CAPPED at 3 — short, punchy levels. Trains run 6 cars (the
    // beginner rail train: 3), the claw/safe/gumball/fireworks/duck/card
    // trick are single-shot, everything else asks for 3. Verbatim iOS.
    const k = this.currentGameKind;
    this.targetCorrect =
      k === 'train' ? (this.skill < 0.25 ? 3 : 6)
      : k === 'roadTrain' ? 6
      : ['claw', 'safe', 'gumball', 'fireworks', 'duckPrize', 'cardTrick'].includes(k) ? 1
      // locked-table embeds: one factor never varies, so three candy grids
      // in a row feel like the same question — one grid and move on
      : k === 'candyCount' && this.lockedTables?.length ? 1
      : 3;
  }

  // ---- questions -------------------------------------------------------

  /// one factor of every question; custom practice always draws it from
  /// the chosen tables
  factor() {
    // site embed mode: ?tables=N pins one factor to the page's table(s)
    if (this.lockedTables?.length) {
      return this.lockedTables[Math.floor(Math.random() * this.lockedTables.length)];
    }
    if (this.isCustomGame && this.customTables?.length) {
      return this.customTables[Math.floor(Math.random() * this.customTables.length)];
    }
    return 2 + Math.floor(Math.random() * (this.tableCap - 1));
  }

  makeEquation() {
    const a = this.factor();
    const b = 2 + Math.floor(Math.random() * (this.tableCap - 1));
    this.lastFact = { a, b };   // stats attribution for the next answer
    if (Math.random() < 0.5) return { a, b, shown: a * b };
    return { a, b, shown: this.distractor(a, b) };
  }

  // near-miss wrong answers only — off-by-one-table, off-by-a-little, digit swaps
  distractor(a, b) {
    const c = a * b;
    const pool = [a * (b + 1), (a + 1) * b, c + 1, c - 1, c + 2, c - 2];
    if (b > 2) pool.push(a * (b - 1));
    if (a > 2) pool.push((a - 1) * b);
    if (c >= 12) {
      const swapped = (c % 10) * 10 + Math.floor(c / 10);
      if (swapped !== c) pool.push(swapped);
    }
    const valid = pool.filter(v => v > 0 && v !== c);
    return valid[Math.floor(Math.random() * valid.length)] ?? c + 1;
  }

  /// a multiple-choice question: correct product + near-miss distractors
  makeChoiceQuestion(optionCount = 3) {
    const cap = this.tableCap;
    const a = this.factor();
    const b = 2 + Math.floor(Math.random() * (cap - 1));
    this.lastFact = { a, b };   // stats attribution for the next answer
    const correct = a * b;
    const options = new Set([correct]);
    while (options.size < optionCount) options.add(this.distractor(a, b));
    const list = shuffle([...options]);
    return { id: uid(), a, b,
             promptText: `${a} × ${b}`, options: list,
             correctIndex: list.indexOf(correct) };
  }

  // ---- answers ---------------------------------------------------------

  /// scoring identical to the app, per game: base + speed bonus (where that
  /// game has one) + min(50, (streak-1)*10). The meter multiplier applies at
  /// the round tally, never per answer.
  static BASE_POINTS = {
    train: 100, roadTrain: 100, knockout: 100, stampRush: 100, messages: 100,
    fishing: 100, flappy: 100, candyCount: 150, cardTrick: 150,
    claw: 200, gumball: 200, fireworks: 250, duckPrize: 250, safe: 300,
  };
  static FAST_WINDOW = {   // rt under this earns +50; absent = no speed bonus
    train: 2.5, roadTrain: 2.5, knockout: 1.6, stampRush: 2.5,
    messages: 6.0, fishing: 6.0,
  };

  answered(correct, responseTime = 2.0, { basePoints = null, a = null, b = null } = {}) {
    // the long ledger: survives rounds and sessions, drives the stats
    // screen. Scenes may pass the fact; otherwise the last question the
    // engine dealt claims the answer.
    const fa = a ?? this.lastFact?.a ?? null;
    const fb = b ?? this.lastFact?.b ?? null;
    this.lastFact = null;
    statsStore.record(fa, fb, correct, responseTime,
                      kindIsTimed(this.currentGameKind), this.currentGameKind);
    this.totalAnswers += 1;
    if (this.isCustomGame) {           // practice never moves the meter or score
      if (correct) { this.streak += 1; this.showVerdict('tick', 0); Sound.play('correct'); Haptics.success(); }
      else { this.streak = 0; this.showVerdict('circle', 0); Sound.play('wrong'); Haptics.error(); this.loseLife(); }
      return 0;
    }
    if (correct) {
      this.streak += 1;
      const base = basePoints ?? Engine.BASE_POINTS[this.currentGameKind] ?? 100;
      const fastWindow = Engine.FAST_WINDOW[this.currentGameKind];
      const speedBonus = fastWindow != null && responseTime < fastWindow ? 50 : 0;
      const points = base + speedBonus + Math.min(50, (this.streak - 1) * 10);
      this.roundScore += points;
      this.correctCount += 1;
      this.adjustSkill(true, responseTime, fa, fb);
      this.showVerdict('tick', points);
      Sound.play('correct');
      Haptics.success();
      return points;
    }
    this.streak = 0;
    this.adjustSkill(false, responseTime, fa, fb);
    this.showVerdict('circle', 0);
    Sound.play('wrong');
    Haptics.error();
    this.loseLife();
    return 0;
  }

  adjustSkill(correct, responseTime, a = null, b = null) {
    // iOS-exact: only STRETCH facts (at or beyond the frontier table) move
    // the meter up — easy facts earn nothing, which is what keeps the climb
    // honest. A missed easy fact is "a notch": the frontier drops by one.
    const level = Math.max(a ?? this.tableCap, b ?? 0);
    const stretch = level >= this.tableCap;
    const calibration = this.totalAnswers <= 20 ? 2.0 : 1.0;
    let delta;
    if (correct) {
      if (!stretch) return;
      // full credit ≤1.5s, none ≥9s
      const speed = Math.max(0, 1 - Math.max(0, responseTime - 1.5) / 7.5);
      delta = 0.055 * speed * calibration;
    } else {
      delta = stretch ? -0.04 * calibration : -1.0 / 9.0;
    }
    // one round can never take the meter all the way: entered under 95%
    // caps at 95% — only a round entered at 95%+ may reach 100%
    const cap = this.skillAtRoundStart < 0.95 ? 0.95 : 1.0;
    this.skill = Math.min(cap, Math.max(this.skillFloor, this.skill + delta));
  }

  loseLife() {
    this.lives -= 1;
    this.emit();
    if (this.lives <= 0) this.runOver();
  }

  showVerdict(verdict, points) {
    this.verdictEvent = { id: uid(), verdict, points };
    this.emit();
  }

  showBanner(text, duration = 1.2) {
    this.banner = text;
    this.emit();
    return new Promise(res => setTimeout(() => {
      this.banner = null; this.emit(); res();
    }, duration * 1000));
  }

  /// a mini game reports it finished cleanly (all targets hit)
  async finishGame({ won = true, bannerText = 'OLDU!' } = {}) {
    if (this.phase !== 'playing') return;
    if (!won) this.recentFailures[this.currentGameKind] = 3;
    if (bannerText !== null) {          // null = move on silently (claw miss)
      Sound.play('banner');
      await this.showBanner(bannerText, 1.3);
    }
    // cooldowns tick down per completed game
    for (const k of Object.keys(this.recentFailures)) {
      if (--this.recentFailures[k] <= 0) delete this.recentFailures[k];
    }
    statsStore.flushGame();   // each mini game becomes its own stats record
    if (this.isCustomGame) {
      // the sandbox never tallies — endless, each game a touch faster
      this.customGamesPlayed = (this.customGamesPlayed ?? 0) + 1;
      this.beginMiniGameIntro();
    } else if (this.gameInRound >= this.gamesThisRound) {
      this.showRoundTally();
    } else {
      this.gameInRound += 1;
      this.beginMiniGameIntro();
    }
  }

  wonPrize(spriteName) {
    // lifetime win counts persist; NEW only on the first-ever win
    this.wonPrizes.push({ spriteName, ...recordPrizeWin(spriteName), round: this.round });
    Sound.play('prize');
  }

  showRoundTally() {
    const heartBonus = this.lives * 100;
    const multiplier = this.skillMultiplier;
    const total = Math.floor((this.roundScore + heartBonus) * multiplier);
    this.tally = {
      round: this.round, roundScore: this.roundScore, heartBonus,
      multiplier, total,
      skillBefore: this.skillAtRoundStart, skillAfter: this.skill,
    };
    this.bankedScore += total;
    this.roundScore = 0;
    Sound.play('tally');
    this.phase = 'roundTally';
    this.emit();
  }

  runOver() {
    statsStore.endSession(); statsStore.flushGame();
    if (this.isCustomGame) {
      // a lost custom run bounces back to the title with the setup re-opened
      this.isCustomGame = false;
      this.customSetupReturning = true;
      this.phase = 'title';
      this.emit();
      return;
    }
    this.runEnding = true;
    Sound.cutMusic();
    Sound.play('gameover');
    this.bankedScore += this.roundScore;
    this.roundScore = 0;
    if (this.bankedScore > this.bestScore) {
      this.bestScore = this.bankedScore;
      store.bestScore = this.bestScore;
      this.isNewBest = true;
    }
    setTimeout(() => {
      this.runEnding = false;
      this.phase = 'gameOver';
      this.emit();
    }, 900);
  }
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
