//
// statsStore.js — port of Stats.swift's StatsStore, the long memory.
//
// The engine's per-round numbers are wiped every round, so progress keeps its
// own ledger that survives sessions — here in localStorage instead of
// UserDefaults + a file. Every answer funnels through one call: record().
//
// Response times are only banked from games whose clock actually measures
// knowing (MiniGameKind.measuresReactionTime on iOS — TIMED_KINDS below):
// a claw sweep or a fuse hold would otherwise read as slow recall.
//

const FACTS_KEY = 'stats.facts.v1';
const GAMES_KEY = 'stats.games.v2';
const PLAY_KEY = 'stats.play.v1';

/// keep roughly a season of days; older ones are no use to anyone
const DAY_CAP = 120;

/// Games whose clock measures recall — mirror of measuresReactionTime:
/// everything EXCEPT choreography clocks (claw sweep, fuse hold, shuffle
/// memorising, staying airborne).
const UNTIMED = new Set(['flappy', 'cardTrick', 'fireworks',
                         'claw', 'safe', 'gumball', 'duckPrize']);
export function kindIsTimed(kind) { return !UNTIMED.has(kind); }

// localStorage isn't there under node (the syntax check) — fall back to a
// throwaway in-memory map so the module always imports cleanly
const storage = (() => {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch { /* storage disabled */ }
  const mem = new Map();
  return {
    getItem: k => mem.get(k) ?? null,
    setItem: (k, v) => mem.set(k, v),
    removeItem: k => mem.delete(k),
  };
})();

function loadJSON(key, fallback) {
  try {
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch { return fallback; }
}

// ---- FactRecord ----------------------------------------------------------
// One times-table fact's lifetime record: plain objects
// { attempts, correct, totalTime, timedAnswers } with the maths as free
// functions (they must also run on decoded JSON).

function blankFact() { return { attempts: 0, correct: 0, totalTime: 0, timedAnswers: 0 }; }

export function factAccuracy(f) { return f.attempts > 0 ? f.correct / f.attempts : 0; }
export function factAvgTime(f) { return f.timedAnswers > 0 ? f.totalTime / f.timedAnswers : null; }

/// 0 (weak) … 1 (strong). Accuracy is most of it, with a speed bonus for
/// facts that come back fast. Accuracy is Laplace-smoothed: a single right
/// answer isn't proof of mastery, so a fresh cell starts mid-scale and firms
/// up as it's seen again — one slip on a well-practised fact barely dents it.
export function factMastery(f) {
  if (f.attempts <= 0) return 0;
  const confident = (f.correct + 1) / (f.attempts + 2);
  const avgTime = factAvgTime(f);
  if (avgTime == null) return confident;
  // 3s+ = no speed credit, ≤1s = full
  const speed = Math.max(0, Math.min(1, (3.0 - avgTime) / 2.0));
  return Math.min(1, confident * 0.75 + speed * 0.25);
}

function dayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function factKey(a, b) { return `${Math.min(a, b)}x${Math.max(a, b)}`; }

// ---- the store -----------------------------------------------------------

class StatsStore {
  constructor() {
    /// key "AxB" (small factor first) -> FactRecord
    this.facts = loadJSON(FACTS_KEY, {});
    /// newest last; unlimited — { id, date, kind, avgTime, correct, attempts, factDeltas }
    this.games = loadJSON(GAMES_KEY, []);
    /// seconds of live play per calendar day, keyed yyyy-MM-dd
    this.playSeconds = loadJSON(PLAY_KEY, {});

    // buffered so a per-frame tick doesn't hammer localStorage
    this.pendingPlay = 0;
    // wall-clock session, so menus/cards/tally between games still count
    this.sessionStart = null;
    this.sessionTickCredit = 0;
    this.saveTimer = null;

    // the game in progress, flushed when it finishes
    this.liveKind = null;
    this.liveTimeTotal = 0;
    this.liveTimedAnswers = 0;
    this.liveCorrect = 0;
    this.liveAttempts = 0;
    this.liveFacts = {};

    // the paths where losing data would matter: the tab leaving
    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', () => { this.endSession(); this.flushGame(); });
    }
  }

  // ---- recording ---------------------------------------------------------

  /// Every answer in a real run passes through here.
  /// a/b may be null (a scene that doesn't know its factors yet): the answer
  /// still counts toward the game record and recall graph, it just can't
  /// land on a fact cell.
  /// - timed: whether this game's clock measures recall (kindIsTimed(kind))
  record(a, b, correct, responseTime, timed, kind) {
    const key = a != null && b != null ? factKey(a, b) : null;
    if (key) {
      const fact = this.facts[key] ?? blankFact();
      fact.attempts += 1;
      if (correct) fact.correct += 1;
      if (timed) { fact.totalTime += responseTime; fact.timedAnswers += 1; }
      this.facts[key] = fact;
    }

    if (this.liveKind !== kind) { this.flushGame(); this.liveKind = kind; }
    this.liveAttempts += 1;
    if (correct) this.liveCorrect += 1;
    if (timed) { this.liveTimeTotal += responseTime; this.liveTimedAnswers += 1; }
    if (key) {
      // the same answer, recorded again as this game's own delta
      const delta = this.liveFacts[key] ?? blankFact();
      delta.attempts += 1;
      if (correct) delta.correct += 1;
      if (timed) { delta.totalTime += responseTime; delta.timedAnswers += 1; }
      this.liveFacts[key] = delta;
    }
    // coalesced — the ledger reaches storage a beat later
    this.scheduleSave();
  }

  /// Live play, in seconds — call from a tick to keep the number honest even
  /// if a session is never cleanly closed.
  addPlaytime(seconds) {
    this.pendingPlay += seconds;
    if (this.sessionStart != null) this.sessionTickCredit += seconds;
    if (this.pendingPlay >= 5) this.flushPlaytime();
  }

  /// A run is underway — start the wall clock. Idempotent.
  beginSession() {
    if (this.sessionStart != null) return;
    this.sessionStart = Date.now();
    this.sessionTickCredit = 0;
  }

  /// The run ended, or the page is leaving. Banks the wall-clock time, minus
  /// whatever the live tick already counted for the same stretch.
  endSession() {
    if (this.sessionStart == null) return;
    const wall = (Date.now() - this.sessionStart) / 1000;
    this.sessionStart = null;
    const extra = Math.max(0, wall - this.sessionTickCredit);
    this.sessionTickCredit = 0;
    this.pendingPlay += extra;
    this.flushPlaytime();
  }

  /// Force the buffered seconds into the ledger.
  flushPlaytime() {
    if (this.pendingPlay <= 0) return;
    const key = dayKey();
    this.playSeconds[key] = (this.playSeconds[key] ?? 0) + this.pendingPlay;
    this.pendingPlay = 0;
    const keys = Object.keys(this.playSeconds);
    if (keys.length > DAY_CAP) {
      for (const old of keys.sort().slice(0, keys.length - DAY_CAP)) {
        delete this.playSeconds[old];
      }
    }
    this.persist();
  }

  /// Close the books on the mini game in progress. EVERY finished game is
  /// logged — only the ones that measured recall carry an avgTime.
  flushGame() {
    this.flushPlaytime();
    const kind = this.liveKind;
    const attempts = this.liveAttempts;
    if (kind != null && attempts > 0) {
      this.games.push({
        id: (typeof crypto !== 'undefined' && crypto.randomUUID)
          ? crypto.randomUUID() : String(Date.now() + Math.random()),
        date: Date.now(),
        kind,
        avgTime: this.liveTimedAnswers > 0
          ? this.liveTimeTotal / this.liveTimedAnswers : null,
        correct: this.liveCorrect,
        attempts,
        factDeltas: this.liveFacts,
      });
      this.persist();
    }
    this.liveKind = null;
    this.liveTimeTotal = 0;
    this.liveTimedAnswers = 0;
    this.liveCorrect = 0;
    this.liveAttempts = 0;
    this.liveFacts = {};
  }

  resetAll() {
    this.facts = {};
    this.games = [];
    this.playSeconds = {};
    this.pendingPlay = 0;
    this.liveKind = null;
    storage.removeItem(FACTS_KEY);
    storage.removeItem(GAMES_KEY);
    storage.removeItem(PLAY_KEY);
  }

  // ---- reading -----------------------------------------------------------

  fact(a, b) { return this.facts[factKey(a, b)] ?? null; }

  /// Per-table mastery, averaged over every fact tried in that table.
  /// null when the table is untouched.
  tableMastery(table) {
    let total = 0, seen = 0;
    for (let other = 1; other <= 12; other++) {
      const f = this.facts[factKey(table, other)];
      if (!f || f.attempts <= 0) continue;
      total += factMastery(f);
      seen += 1;
    }
    return seen > 0 ? total / seen : null;
  }

  /// Every table (2…12) that's been touched, with its mastery.
  get recentTables() {
    const out = [];
    for (let t = 2; t <= 12; t++) {
      const m = this.tableMastery(t);
      if (m != null) out.push({ table: t, mastery: m });
    }
    return out;
  }

  get strongestTables() {
    return [...this.recentTables].sort((x, y) => y.mastery - x.mastery)
      .slice(0, 3).map(t => t.table);
  }

  /// the weakest tables — the "Needs practice" row
  get needsPractice() {
    return [...this.recentTables].sort((x, y) => x.mastery - y.mastery)
      .slice(0, 3).map(t => t.table);
  }

  /// The single fact giving the most trouble: at least 2 attempts, with a miss
  /// or a slow average (>2.5s); most misses first, then slowest.
  /// -> { a, b, record } or null
  get hardestQuestion() {
    let worst = null;
    for (const [key, record] of Object.entries(this.facts)) {
      const parts = key.split('x').map(Number);
      if (parts.length !== 2 || parts.some(Number.isNaN) || record.attempts < 2) continue;
      const misses = record.attempts - record.correct;
      if (!(misses > 0 || (factAvgTime(record) ?? 0) > 2.5)) continue;
      if (worst) {
        const worstMisses = worst.record.attempts - worst.record.correct;
        const better = misses > worstMisses
          || (misses === worstMisses
              && (factAvgTime(record) ?? 0) > (factAvgTime(worst.record) ?? 0));
        if (better) worst = { a: parts[0], b: parts[1], record };
      } else {
        worst = { a: parts[0], b: parts[1], record };
      }
    }
    return worst;
  }

  /// Games that actually measured recall — what the speed graph plots.
  get timedGames() { return this.games.filter(g => g.avgTime != null); }

  /// Average recall time across the last `count` graphed games.
  averageRecall(count) {
    const window = this.timedGames.slice(-count).map(g => g.avgTime);
    if (!window.length) return null;
    return window.reduce((s, t) => s + t, 0) / window.length;
  }

  get totalAnswers() {
    return Object.values(this.facts).reduce((s, f) => s + f.attempts, 0);
  }

  /// Minutes played today.
  get minutesToday() { return Math.floor((this.playSeconds[dayKey()] ?? 0) / 60); }

  /// True when there's been play today but under a minute of it — the tiles
  /// show "<1" rather than a bare zero.
  get playedTodayButUnderAMinute() {
    const seconds = this.playSeconds[dayKey()] ?? 0;
    return seconds > 0 && seconds < 60;
  }

  /// Minutes played across today and the previous six days.
  get minutesThisWeek() {
    let total = 0;
    for (let back = 0; back < 7; back++) {
      const day = new Date();
      day.setDate(day.getDate() - back);
      total += this.playSeconds[dayKey(day)] ?? 0;
    }
    return Math.floor(total / 60);
  }

  /// The last seven days, oldest first, for the dots: { label, minutes }.
  get weekPlayPattern() {
    const names = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    const out = [];
    for (let back = 6; back >= 0; back--) {
      const day = new Date();
      day.setDate(day.getDate() - back);
      out.push({
        label: names[day.getDay()],
        minutes: Math.floor((this.playSeconds[dayKey(day)] ?? 0) / 60),
      });
    }
    return out;
  }

  // ---- persistence -------------------------------------------------------

  /// Coalesce writes: many answers arrive in a burst, and one write a couple
  /// of seconds later is plenty.
  scheduleSave() {
    if (this.saveTimer != null) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.persist();
    }, 2000);
  }

  /// Write everything now — used on the paths where losing data would matter
  /// (a game ending, a run ending, the tab leaving).
  persist() {
    try {
      storage.setItem(FACTS_KEY, JSON.stringify(this.facts));
      storage.setItem(GAMES_KEY, JSON.stringify(this.games));
      storage.setItem(PLAY_KEY, JSON.stringify(this.playSeconds));
    } catch { /* quota — the ledger survives in memory for this session */ }
  }
}

export const statsStore = new StatsStore();
