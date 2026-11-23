(() => {
  function brandMark(extra, parent) {
    const opts = Object.assign({}, extra || {});
    const size = parseFloat(opts.fontSize) || 42;
    const node = el("img", Object.assign({
      display: "block",
      width: `${Math.round(size * 5.2)}px`,
      height: "auto",
      objectFit: "contain"
    }, opts), parent);
    node.src = "assets/img/logo.png";
    node.alt = "MatematikPark";
    node.draggable = false;
    return node;
  }
  function mpTrack(event, params) {
    var msg = { type: "mp-analytics", event: event, params: params || {} };
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(msg, "*");
        return;
      }
    } catch (err) {}
    if (typeof window.mpEvent === "function") window.mpEvent(event, params || {});
  }
  function mpTables(engine2) {
    return engine2.lockedTables && engine2.lockedTables.length ? engine2.lockedTables.join(",") : "karisik";
  }
  // src/audio.js
  var SFX_GAIN = { gameover: 0.5, "claw-grab": 0.5 };
  var TAP_VARIANTS = 3;
  var ctx = null;
  var buffers = /* @__PURE__ */ new Map();
  function audioCtx() {
    if (!ctx) {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {
    });
    return ctx;
  }
  async function bufferFor(file) {
    const hit = buffers.get(file);
    if (hit && hit !== "loading") return hit === "missing" ? null : hit;
    if (hit === "loading") return null;
    buffers.set(file, "loading");
    try {
      const res = await fetch(`assets/sfx/sfx-${file}.mp3`);
      if (!res.ok) throw new Error("missing");
      const data = await res.arrayBuffer();
      const buf = await audioCtx().decodeAudioData(data);
      buffers.set(file, buf);
      return buf;
    } catch {
      buffers.set(file, "missing");
      return null;
    }
  }
  var Sound = {
    sfxEnabled: true,
    /// true when the browser will actually let audio through right now
    probeUnlocked() {
      const ac = audioCtx();
      return !!ac && ac.state === "running";
    },
    /// call from inside a user gesture to unlock the pipeline
    unlock() {
      audioCtx();
    },
    play(name, volume = 1) {
      if (!this.sfxEnabled) return;
      const file = name === "tap" ? `tap-${1 + Math.floor(Math.random() * TAP_VARIANTS)}` : name;
      const ac = audioCtx();
      if (!ac) {
        const a = new Audio(`assets/sfx/sfx-${file}.mp3`);
        a.volume = Math.min(1, volume * (SFX_GAIN[name] ?? 1));
        a.play().catch(() => {
        });
        return;
      }
      bufferFor(file).then((buf) => {
        if (!buf) {
          const a = new Audio(`assets/sfx/sfx-${file}.mp3`);
          a.volume = Math.min(1, volume * (SFX_GAIN[name] ?? 1));
          a.play().catch(() => {
          });
          return;
        }
        if (ac.state !== "running") return;
        const src = ac.createBufferSource();
        src.buffer = buf;
        const gain = ac.createGain();
        gain.gain.value = Math.min(1, volume * (SFX_GAIN[name] ?? 1));
        src.connect(gain).connect(ac.destination);
        src.start();
      });
    },
    music(on) {
      Music.setEnabled(on);
    },
    menuMusic() {
      Music.stop();
    },
    cutMusic() {
      Music.cut();
    },
    gameplayMusic() {
      Music.playPlaylist();
    }
  };
  var TRACKS = [
    "Carrousel de Minuit",
    "Carrousel de Minuit-2",
    "Flea Market Waltz",
    "Flea Market Waltz-2"
  ];
  var OPENER = "Carrousel de Minuit";
  var MUSIC_VOLUME = 0.45;
  var Music = {
    enabled: true,
    mode: "none",
    // 'none' | 'playlist'
    resumeMode: "none",
    // what the OFF toggle silenced
    player: null,
    playlist: [],
    trackIndex: 0,
    playedOpener: false,
    setEnabled(on) {
      this.enabled = on;
      if (window.parent !== window) {
        this.mode = on ? "playlist" : "none";
        parent.postMessage({ type: "mp-music", action: on ? "play" : "stop" }, "*");
        return;
      }
      if (on) {
        if (this.resumeMode === "playlist" && this.mode === "none") {
          this.resumeMode = "none";
          this.mode = "playlist";
          this.loadPlaylist();
          this.trackIndex = 0;
          this.startTrack();
        }
      } else {
        this.resumeMode = this.mode;
        this.stopCurrent();
        this.mode = "none";
      }
    },
    stop() {
      if (window.parent !== window) {
        this.mode = "none";
        parent.postMessage({ type: "mp-music", action: "stop" }, "*");
        return;
      }
      if (this.mode !== "none") {
        this.mode = "none";
        this.stopCurrent();
      }
    },
    cut() {
      if (window.parent !== window) {
        this.mode = "none";
        parent.postMessage({ type: "mp-music", action: "stop" }, "*");
        return;
      }
      this.mode = "none";
      this.stopCurrent();
    },
    playPlaylist() {
      if (!this.enabled || this.mode === "playlist") return;
      if (window.parent !== window) {
        this.mode = "playlist";
        parent.postMessage({ type: "mp-music", action: "play" }, "*");
        return;
      }
      this.mode = "playlist";
      this.stopCurrent();
      this.loadPlaylist();
      this.trackIndex = 0;
      this.startTrack();
    },
    loadPlaylist() {
      const tracks = [...TRACKS].sort(() => Math.random() - 0.5);
      if (!this.playedOpener) {
        const i = tracks.indexOf(OPENER);
        if (i >= 0) {
          [tracks[0], tracks[i]] = [tracks[i], tracks[0]];
          this.playedOpener = true;
        }
      }
      this.playlist = tracks;
    },
    startTrack() {
      if (!this.playlist.length) return;
      const name = this.playlist[this.trackIndex % this.playlist.length];
      const audio = new Audio(`assets/music/${name}.mp3`);
      audio.volume = MUSIC_VOLUME;
      audio.addEventListener("ended", () => {
        if (this.mode !== "playlist" || this.player !== audio) return;
        this.trackIndex += 1;
        if (this.trackIndex >= this.playlist.length) {
          this.playlist.sort(() => Math.random() - 0.5);
          this.trackIndex = 0;
        }
        this.startTrack();
      });
      audio.play().catch(() => {
      });
      this.player = audio;
    },
    stopCurrent() {
      if (this.player) {
        this.player.pause();
        this.player = null;
      }
    }
  };
  var audioLive = false;
  function unlockOnGesture() {
    if (audioLive) return;
    audioCtx();
    ["tap-1", "tap-2", "tap-3", "correct", "wrong"].forEach((f) => bufferFor(f));
    if (window.parent !== window) {
      audioLive = true;
      for (const ev of ["pointerdown", "touchstart", "keydown"]) {
        document.removeEventListener(ev, unlockOnGesture);
      }
      return;
    }
    if (Music.mode === "playlist" && (!Music.player || Music.player.paused)) {
      Music.startTrack();
    }
    if (Music.player && !Music.player.paused) {
      audioLive = true;
      for (const ev of ["pointerdown", "touchstart", "keydown"]) {
        document.removeEventListener(ev, unlockOnGesture);
      }
    }
  }
  for (const ev of ["pointerdown", "touchstart", "keydown"]) {
    document.addEventListener(ev, unlockOnGesture);
  }
  window.__musicMode = () => Music.mode;
  var Haptics = {
    // vibration is best-effort on web; mirrors the Haptics API names
    light() {
      navigator.vibrate?.(10);
    },
    heavy() {
      navigator.vibrate?.(30);
    },
    success() {
      navigator.vibrate?.([15, 40, 15]);
    },
    error() {
      navigator.vibrate?.([40, 60, 40]);
    }
  };

  // src/scenes/prizeShelf.js
  var winKey = (sprite) => `prizeWins.${sprite}`;
  function prizeWinCount(sprite) {
    return Number(localStorage.getItem(winKey(sprite)) ?? 0);
  }
  function recordPrizeWin(sprite) {
    const previous = prizeWinCount(sprite);
    const winCount = previous + 1;
    localStorage.setItem(winKey(sprite), String(winCount));
    return { isNew: previous === 0, winCount };
  }
  var CREAM = "#fcf2db";
  var GOLD = "#d9b359";
  var HOT = "#d94d26";
  var BADGE = "#f24059";
  var SPRING = "cubic-bezier(0.34, 1.56, 0.64, 1)";
  function newBadge(parent, style = {}) {
    const b = el("span", {
      padding: "4px 8px",
      borderRadius: "999px",
      background: BADGE,
      border: "1.5px solid #fff",
      color: "#fff",
      fontSize: "12px",
      fontWeight: "900",
      boxShadow: "0 2px 3px rgba(0,0,0,0.3)",
      transform: "rotate(-12deg)",
      display: "inline-block",
      pointerEvents: "none",
      ...style
    }, parent);
    b.textContent = "YENİ!";
    return b;
  }
  function prizeShelf(engine2) {
    const root = document.createElement("div");
    Object.assign(root.style, {
      display: "flex",
      gap: "14px",
      alignItems: "center",
      // extra padding so a corner NEW! badge is never clipped by the scroller
      padding: "16px 24px 4px 28px",
      overflowX: "auto",
      overflowY: "hidden",
      scrollbarWidth: "none",
      height: "116px",
      boxSizing: "border-box"
    });
    const ordered = [...engine2.wonPrizes].reverse();
    const cards = ordered.map((prize, idx) => {
      const card = el("button", {
        position: "relative",
        flex: "0 0 auto",
        width: "84px",
        height: "84px",
        padding: "12px",
        boxSizing: "border-box",
        borderRadius: "18px",
        background: CREAM,
        border: `2px solid ${GOLD}`,
        boxShadow: "0 4px 6px rgba(0,0,0,0.25)",
        cursor: "pointer",
        // the newest (idx 0) punches HARD; the rest pop in gently
        transform: `scale(${idx === 0 ? 1.6 : 0.2})`,
        opacity: "0",
        transition: `transform 0.34s ${SPRING}, opacity 0.2s`
      }, root);
      img(prize.spriteName, {
        width: "100%",
        height: "100%",
        objectFit: "contain",
        pointerEvents: "none"
      }, card);
      if (prize.isNew && (prize.round === void 0 || prize.round === engine2.round)) {
        newBadge(card, { position: "absolute", top: "-10px", right: "-10px" });
      }
      card.onclick = () => {
        Haptics.light();
        prizeFullScreen(prize);
      };
      return card;
    });
    cards.forEach((card, idx) => {
      setTimeout(() => {
        card.style.transform = "scale(1)";
        card.style.opacity = "1";
        Haptics.light();
      }, 350 + idx * 220);
    });
    return root;
  }
  function prizeFullScreen(prize, parent) {
    const scrim = el("div", {
      position: "absolute",
      inset: "0",
      zIndex: "60",
      background: "rgba(0,0,0,0.78)",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center"
    }, parent);
    const close = () => {
      scrim.remove();
    };
    scrim.onclick = (e) => {
      if (e.target === scrim) close();
    };
    let badge = null;
    if (prize.isNew) {
      badge = newBadge(scrim, {
        fontSize: "17px",
        padding: "6px 11px",
        marginBottom: "14px",
        transform: "rotate(-12deg) scale(0.2)",
        transition: `transform 0.4s ${SPRING}`
      });
    }
    const toy = img(prize.spriteName, {
      width: "300px",
      height: "300px",
      objectFit: "contain",
      filter: "drop-shadow(0 10px 20px rgba(0,0,0,0.4))",
      transform: "scale(0.4)",
      cursor: "grab",
      touchAction: "none",
      transition: `transform 0.4s ${SPRING}`
    }, scrim);
    const winCount = prize.winCount ?? prizeWinCount(prize.spriteName);
    const won = el("div", {
      marginTop: "20px",
      fontSize: "20px",
      fontWeight: "900",
      color: "#fff",
      textShadow: "0 2px 4px rgba(0,0,0,0.5)",
      opacity: "0",
      transition: "opacity 0.3s",
      pointerEvents: "none"
    }, scrim);
    won.textContent = winCount === 1 ? "1 KEZ" : `${winCount} KEZ`;
    const btn = el("button", {
      marginTop: "46px",
      padding: "14px 44px",
      borderRadius: "999px",
      border: "none",
      background: HOT,
      color: "#fff",
      fontSize: "20px",
      fontWeight: "900",
      fontFamily: "inherit",
      cursor: "pointer",
      boxShadow: "0 5px 8px rgba(0,0,0,0.3)"
    }, scrim);
    btn.textContent = "KAPAT";
    btn.onclick = () => {
      Sound.play("tap");
      Haptics.light();
      close();
    };
    requestAnimationFrame(() => {
      toy.style.transform = "scale(1)";
      won.style.opacity = "1";
      if (badge) badge.style.transform = "rotate(-12deg) scale(1.4)";
    });
    let drag = { x: 0, y: 0 }, start = null, punchToken = 0;
    const apply = (punch) => {
      toy.style.transform = `translate(${drag.x}px, ${drag.y}px) rotate(${drag.x * 0.05}deg) scale(${punch})`;
    };
    toy.onpointerdown = (e) => {
      e.preventDefault();
      toy.setPointerCapture(e.pointerId);
      start = { x: e.clientX, y: e.clientY };
      punchToken += 1;
      Haptics.light();
      toy.style.transition = `transform 0.15s ${SPRING}`;
      apply(1.2);
    };
    toy.onpointermove = (e) => {
      if (!start) return;
      drag = { x: e.clientX - start.x, y: e.clientY - start.y };
      toy.style.transition = "none";
      apply(1.2);
    };
    toy.onpointerup = toy.onpointercancel = () => {
      start = null;
      drag = { x: 0, y: 0 };
      const token = punchToken;
      setTimeout(() => {
        if (punchToken !== token || start) return;
        toy.style.transition = `transform 0.42s ${SPRING}`;
        apply(1);
      }, 120);
    };
    return scrim;
  }

  // src/statsStore.js
  var FACTS_KEY = "stats.facts.v1";
  var GAMES_KEY = "stats.games.v2";
  var PLAY_KEY = "stats.play.v1";
  var DAY_CAP = 120;
  var UNTIMED = /* @__PURE__ */ new Set([
    "flappy",
    "cardTrick",
    "fireworks",
    "claw",
    "safe",
    "gumball",
    "duckPrize"
  ]);
  function kindIsTimed(kind) {
    return !UNTIMED.has(kind);
  }
  var storage = (() => {
    try {
      if (typeof localStorage !== "undefined") return localStorage;
    } catch {
    }
    const mem = /* @__PURE__ */ new Map();
    return {
      getItem: (k) => mem.get(k) ?? null,
      setItem: (k, v) => mem.set(k, v),
      removeItem: (k) => mem.delete(k)
    };
  })();
  function loadJSON(key, fallback) {
    try {
      const raw = storage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }
  function blankFact() {
    return { attempts: 0, correct: 0, totalTime: 0, timedAnswers: 0 };
  }
  function factAvgTime(f) {
    return f.timedAnswers > 0 ? f.totalTime / f.timedAnswers : null;
  }
  function factMastery(f) {
    if (f.attempts <= 0) return 0;
    const confident = (f.correct + 1) / (f.attempts + 2);
    const avgTime = factAvgTime(f);
    if (avgTime == null) return confident;
    const speed = Math.max(0, Math.min(1, (3 - avgTime) / 2));
    return Math.min(1, confident * 0.75 + speed * 0.25);
  }
  function dayKey(date = /* @__PURE__ */ new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  function factKey(a, b) {
    return `${Math.min(a, b)}x${Math.max(a, b)}`;
  }
  var StatsStore = class {
    constructor() {
      this.facts = loadJSON(FACTS_KEY, {});
      this.games = loadJSON(GAMES_KEY, []);
      this.playSeconds = loadJSON(PLAY_KEY, {});
      this.pendingPlay = 0;
      this.sessionStart = null;
      this.sessionTickCredit = 0;
      this.saveTimer = null;
      this.liveKind = null;
      this.liveTimeTotal = 0;
      this.liveTimedAnswers = 0;
      this.liveCorrect = 0;
      this.liveAttempts = 0;
      this.liveFacts = {};
      if (typeof window !== "undefined") {
        window.addEventListener("pagehide", () => {
          this.endSession();
          this.flushGame();
        });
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
        if (timed) {
          fact.totalTime += responseTime;
          fact.timedAnswers += 1;
        }
        this.facts[key] = fact;
      }
      if (this.liveKind !== kind) {
        this.flushGame();
        this.liveKind = kind;
      }
      this.liveAttempts += 1;
      if (correct) this.liveCorrect += 1;
      if (timed) {
        this.liveTimeTotal += responseTime;
        this.liveTimedAnswers += 1;
      }
      if (key) {
        const delta = this.liveFacts[key] ?? blankFact();
        delta.attempts += 1;
        if (correct) delta.correct += 1;
        if (timed) {
          delta.totalTime += responseTime;
          delta.timedAnswers += 1;
        }
        this.liveFacts[key] = delta;
      }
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
      const wall = (Date.now() - this.sessionStart) / 1e3;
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
          id: typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()),
          date: Date.now(),
          kind,
          avgTime: this.liveTimedAnswers > 0 ? this.liveTimeTotal / this.liveTimedAnswers : null,
          correct: this.liveCorrect,
          attempts,
          factDeltas: this.liveFacts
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
    fact(a, b) {
      return this.facts[factKey(a, b)] ?? null;
    }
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
      return [...this.recentTables].sort((x, y) => y.mastery - x.mastery).slice(0, 3).map((t) => t.table);
    }
    /// the weakest tables — the "Needs practice" row
    get needsPractice() {
      return [...this.recentTables].sort((x, y) => x.mastery - y.mastery).slice(0, 3).map((t) => t.table);
    }
    /// The single fact giving the most trouble: at least 2 attempts, with a miss
    /// or a slow average (>2.5s); most misses first, then slowest.
    /// -> { a, b, record } or null
    get hardestQuestion() {
      let worst = null;
      for (const [key, record] of Object.entries(this.facts)) {
        const parts = key.split("x").map(Number);
        if (parts.length !== 2 || parts.some(Number.isNaN) || record.attempts < 2) continue;
        const misses = record.attempts - record.correct;
        if (!(misses > 0 || (factAvgTime(record) ?? 0) > 2.5)) continue;
        if (worst) {
          const worstMisses = worst.record.attempts - worst.record.correct;
          const better = misses > worstMisses || misses === worstMisses && (factAvgTime(record) ?? 0) > (factAvgTime(worst.record) ?? 0);
          if (better) worst = { a: parts[0], b: parts[1], record };
        } else {
          worst = { a: parts[0], b: parts[1], record };
        }
      }
      return worst;
    }
    /// Games that actually measured recall — what the speed graph plots.
    get timedGames() {
      return this.games.filter((g) => g.avgTime != null);
    }
    /// Average recall time across the last `count` graphed games.
    averageRecall(count) {
      const window2 = this.timedGames.slice(-count).map((g) => g.avgTime);
      if (!window2.length) return null;
      return window2.reduce((s, t) => s + t, 0) / window2.length;
    }
    get totalAnswers() {
      return Object.values(this.facts).reduce((s, f) => s + f.attempts, 0);
    }
    /// Minutes played today.
    get minutesToday() {
      return Math.floor((this.playSeconds[dayKey()] ?? 0) / 60);
    }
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
        const day = /* @__PURE__ */ new Date();
        day.setDate(day.getDate() - back);
        total += this.playSeconds[dayKey(day)] ?? 0;
      }
      return Math.floor(total / 60);
    }
    /// The last seven days, oldest first, for the dots: { label, minutes }.
    get weekPlayPattern() {
      const names = ["S", "M", "T", "W", "T", "F", "S"];
      const out = [];
      for (let back = 6; back >= 0; back--) {
        const day = /* @__PURE__ */ new Date();
        day.setDate(day.getDate() - back);
        out.push({
          label: names[day.getDay()],
          minutes: Math.floor((this.playSeconds[dayKey(day)] ?? 0) / 60)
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
      }, 2e3);
    }
    /// Write everything now — used on the paths where losing data would matter
    /// (a game ending, a run ending, the tab leaving).
    persist() {
      try {
        storage.setItem(FACTS_KEY, JSON.stringify(this.facts));
        storage.setItem(GAMES_KEY, JSON.stringify(this.games));
        storage.setItem(PLAY_KEY, JSON.stringify(this.playSeconds));
      } catch {
      }
    }
  };
  var statsStore = new StatsStore();

  // src/engine.js
  var GAMES_PER_ROUND = 4;
  var uid = () => typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  var store = {
    get bestScore() {
      return Number(localStorage.getItem("bestScore") ?? 0);
    },
    set bestScore(v) {
      localStorage.setItem("bestScore", String(v));
    },
    get playedModes() {
      return new Set(JSON.parse(localStorage.getItem("playedModes") ?? "[]"));
    },
    addPlayedMode(kind) {
      const s = store.playedModes;
      s.add(kind);
      localStorage.setItem("playedModes", JSON.stringify([...s]));
    }
  };
  var Engine = class _Engine {
    constructor() {
      this.phase = "title";
      this.listeners = /* @__PURE__ */ new Set();
      this.round = 1;
      this.lives = 3;
      this.startingLives = 3;
      this.skill = 0.1;
      this.bankedScore = 0;
      this.roundScore = 0;
      this.streak = 0;
      this.totalAnswers = 0;
      this.paused = false;
      this.runEnding = false;
      this.currentGameKind = null;
      this.gameInRound = 1;
      this.roundGameOrder = [];
      this.recentFailures = {};
      this.wonPrizes = [];
      this.banner = null;
      this.verdictEvent = null;
      this.tally = null;
      this.isNewBest = false;
      this.targetCorrect = 5;
      this.correctCount = 0;
      this.skillAtRoundStart = 0.1;
      this.bestScore = store.bestScore;
    }
    // ---- pub/sub so scenes re-render like SwiftUI would
    onChange(fn) {
      this.listeners.add(fn);
      return () => this.listeners.delete(fn);
    }
    emit() {
      this.listeners.forEach((fn) => fn(this));
    }
    get displayScore() {
      return this.bankedScore + this.roundScore;
    }
    get skillMultiplier() {
      return 1 + this.skill;
    }
    get gamesThisRound() {
      return this.round === 1 ? 3 : GAMES_PER_ROUND;
    }
    get tableCap() {
      return Math.max(3, Math.min(12, 3 + Math.floor(this.skill * 9)));
    }
    get skillFloor() {
      const r = this.round;
      if (r < 1) return 0;
      if (r === 1) return 0.05;
      if (r === 2) return 0.1;
      if (r >= 10) return 1;
      const t = (r - 2) / 8;
      return 0.1 + 0.9 * Math.pow(t, 1.9);
    }
    // ---- run flow --------------------------------------------------------
    startRun() {
      if (!this._mpRuns) mpTrack("game_start", { game_type: "lunapark", multiplication_table: mpTables(this) });
      this._mpRuns = (this._mpRuns || 0) + 1;
      statsStore.beginSession();
      this.isCustomGame = false;
      Sound.play("tap");
      this.round = 1;
      this.lives = this.startingLives;
      this.bankedScore = 0;
      this.roundScore = 0;
      this.skill = 0.1;
      this.streak = 0;
      this.totalAnswers = 0;
      this.isNewBest = false;
      this.runEnding = false;
      this.wonPrizes = [];
      this.recentFailures = {};
      this.startRound();
    }
    continueToNextRound() {
      this.round += 1;
      this.startRound();
    }
    backToTitle() {
      statsStore.endSession();
      statsStore.flushGame();
      this.paused = false;
      this.isCustomGame = false;
      this.phase = "title";
      this.emit();
    }
    // ---- custom game (practice sandbox): endless shuffle of chosen kinds,
    // one factor always from the chosen tables, meter never moves
    startCustomRun(tables, kinds) {
      this.isCustomGame = true;
      this.customTables = tables.length ? [...tables].sort((x, y) => x - y) : [1, 2, 3, 4, 5];
      this.customKinds = kinds.length ? kinds : ["stampRush"];
      this.round = 1;
      this.gameInRound = 1;
      this.lives = this.startingLives;
      this.roundScore = 0;
      this.streak = 0;
      this.totalAnswers = 0;
      this.customGamesPlayed = 0;
      this.runEnding = false;
      this.wonPrizes = [];
      this.beginMiniGameIntro();
    }
    endCustomRun() {
      if (!this.isCustomGame) return;
      this.isCustomGame = false;
      this.phase = "title";
      this.emit();
    }
    setPaused(on) {
      if (on === this.paused) return;
      this.paused = on;
      this.emit();
    }
    startRound() {
      this.skill = Math.max(this.skill, this.skillFloor);
      this.skillAtRoundStart = this.skill;
      this.gameInRound = 1;
      this.roundScore = 0;
      this.roundGameOrder = this.plannedLineup ?? this.planRoundLineup();
      this.plannedLineup = null;
      mpTrack("game_round", {
        game_type: "lunapark",
        round_number: this.round,
        multiplication_table: mpTables(this)
      });
      this.beginMiniGameIntro();
    }
    /// pick a round's lineup (regulars + closer) without touching run state —
    /// the boot loader calls this before the run starts to know what to fetch
    planRoundLineup() {
      const rewards = ["claw", "gumball", "duckPrize", "safe"];
      const regulars = ["knockout", "train", "fireworks", "candyCount"];
      if (this.skill >= 0.15) regulars.push("cardTrick");
      if (this.skill >= 0.2) regulars.push("messages");
      if (this.skill >= 0.4) regulars.push("flappy");
      if (this.skill >= 0.55) regulars.push("stampRush");
      if (this.skill >= 0.5) {
        regulars.push("roadTrain");
        regulars.push("fishing");
      }
      const played = store.playedModes;
      const unlocked = regulars.filter((k) => played.has(k) || this.dayOne(k));
      const fresh = shuffle(unlocked.filter((k) => !(k in this.recentFailures)));
      const cooling = shuffle(unlocked.filter((k) => k in this.recentFailures));
      const regularSlots = this.gamesThisRound - 1;
      let lineup = [...fresh, ...cooling].slice(0, regularSlots);
      const newcomers = regulars.filter((k) => !played.has(k) && !this.dayOne(k));
      if (newcomers.length) {
        const pick = newcomers[Math.floor(Math.random() * newcomers.length)];
        if (lineup.length >= regularSlots) {
          lineup[Math.floor(Math.random() * lineup.length)] = pick;
        } else {
          lineup.push(pick);
          shuffle(lineup);
        }
      }
      return [...lineup, rewards[Math.floor(Math.random() * rewards.length)]];
    }
    dayOne(kind) {
      return ["knockout", "train", "fireworks", "candyCount"].includes(kind);
    }
    beginMiniGameIntro() {
      const forced = new URLSearchParams(location.search).get("game");
      this.currentGameKind = forced ?? (this.isCustomGame ? this.customKinds[Math.floor(Math.random() * this.customKinds.length)] : this.roundGameOrder[Math.min(this.gameInRound - 1, this.roundGameOrder.length - 1)]);
      this.configureDifficulty();
      this.banner = null;
      this.correctCount = 0;
      this.phase = "intro";
      this.emit();
      const minCard = new Promise((r) => setTimeout(r, 2e3));
      const ready = Promise.race([
        Promise.resolve(this.beforePlay?.(this.currentGameKind)).catch(() => {
        }),
        new Promise((r) => setTimeout(r, 12e3))
      ]);
      Promise.all([minCard, ready]).then(() => {
        if (this.phase === "intro") this.beginPlaying();
      });
    }
    beginPlaying() {
      store.addPlayedMode(this.currentGameKind);
      this.verdictEvent = null;
      this.phase = "playing";
      this.emit();
    }
    configureDifficulty() {
      const k = this.currentGameKind;
      this.targetCorrect = k === "train" ? this.skill < 0.25 ? 3 : 6 : k === "roadTrain" ? 6 : ["claw", "safe", "gumball", "fireworks", "duckPrize", "cardTrick"].includes(k) ? 1 : k === "candyCount" && this.lockedTables?.length ? 1 : 3;
    }
    // ---- questions -------------------------------------------------------
    /// one factor of every question; custom practice always draws it from
    /// the chosen tables
    factor() {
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
      this.lastFact = { a, b };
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
        const swapped = c % 10 * 10 + Math.floor(c / 10);
        if (swapped !== c) pool.push(swapped);
      }
      const valid = pool.filter((v) => v > 0 && v !== c);
      return valid[Math.floor(Math.random() * valid.length)] ?? c + 1;
    }
    /// a multiple-choice question: correct product + near-miss distractors
    makeChoiceQuestion(optionCount = 3) {
      const cap = this.tableCap;
      const a = this.factor();
      const b = 2 + Math.floor(Math.random() * (cap - 1));
      this.lastFact = { a, b };
      const correct = a * b;
      const options = /* @__PURE__ */ new Set([correct]);
      while (options.size < optionCount) options.add(this.distractor(a, b));
      const list = shuffle([...options]);
      return {
        id: uid(),
        a,
        b,
        promptText: `${a} \xD7 ${b}`,
        options: list,
        correctIndex: list.indexOf(correct)
      };
    }
    // ---- answers ---------------------------------------------------------
    /// scoring identical to the app, per game: base + speed bonus (where that
    /// game has one) + min(50, (streak-1)*10). The meter multiplier applies at
    /// the round tally, never per answer.
    static BASE_POINTS = {
      train: 100,
      roadTrain: 100,
      knockout: 100,
      stampRush: 100,
      messages: 100,
      fishing: 100,
      flappy: 100,
      candyCount: 150,
      cardTrick: 150,
      claw: 200,
      gumball: 200,
      fireworks: 250,
      duckPrize: 250,
      safe: 300
    };
    static FAST_WINDOW = {
      // rt under this earns +50; absent = no speed bonus
      train: 2.5,
      roadTrain: 2.5,
      knockout: 1.6,
      stampRush: 2.5,
      messages: 6,
      fishing: 6
    };
    answered(correct, responseTime = 2, { basePoints = null, a = null, b = null } = {}) {
      const fa = a ?? this.lastFact?.a ?? null;
      const fb = b ?? this.lastFact?.b ?? null;
      this.lastFact = null;
      statsStore.record(
        fa,
        fb,
        correct,
        responseTime,
        kindIsTimed(this.currentGameKind),
        this.currentGameKind
      );
      this.totalAnswers += 1;
      if (this.isCustomGame) {
        if (correct) {
          this.streak += 1;
          this.showVerdict("tick", 0);
          Sound.play("correct");
          Haptics.success();
        } else {
          this.streak = 0;
          this.showVerdict("circle", 0);
          Sound.play("wrong");
          Haptics.error();
          this.loseLife();
        }
        return 0;
      }
      if (correct) {
        this.streak += 1;
        const base = basePoints ?? _Engine.BASE_POINTS[this.currentGameKind] ?? 100;
        const fastWindow = _Engine.FAST_WINDOW[this.currentGameKind];
        const speedBonus = fastWindow != null && responseTime < fastWindow ? 50 : 0;
        const points = base + speedBonus + Math.min(50, (this.streak - 1) * 10);
        this.roundScore += points;
        this.correctCount += 1;
        this.adjustSkill(true, responseTime, fa, fb);
        this.showVerdict("tick", points);
        Sound.play("correct");
        Haptics.success();
        return points;
      }
      this.streak = 0;
      this.adjustSkill(false, responseTime, fa, fb);
      this.showVerdict("circle", 0);
      Sound.play("wrong");
      Haptics.error();
      this.loseLife();
      return 0;
    }
    adjustSkill(correct, responseTime, a = null, b = null) {
      const level = Math.max(a ?? this.tableCap, b ?? 0);
      const stretch = level >= this.tableCap;
      const calibration = this.totalAnswers <= 20 ? 2 : 1;
      let delta;
      if (correct) {
        if (!stretch) return;
        const speed = Math.max(0, 1 - Math.max(0, responseTime - 1.5) / 7.5);
        delta = 0.055 * speed * calibration;
      } else {
        delta = stretch ? -0.04 * calibration : -1 / 9;
      }
      const cap = this.skillAtRoundStart < 0.95 ? 0.95 : 1;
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
      return new Promise((res) => setTimeout(() => {
        this.banner = null;
        this.emit();
        res();
      }, duration * 1e3));
    }
    /// a mini game reports it finished cleanly (all targets hit)
    async finishGame({ won = true, bannerText = "OLDU!" } = {}) {
      if (this.phase !== "playing") return;
      if (!won) this.recentFailures[this.currentGameKind] = 3;
      if (bannerText !== null) {
        Sound.play("banner");
        await this.showBanner(bannerText, 1.3);
      }
      for (const k of Object.keys(this.recentFailures)) {
        if (--this.recentFailures[k] <= 0) delete this.recentFailures[k];
      }
      statsStore.flushGame();
      if (this.isCustomGame) {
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
      this.wonPrizes.push({ spriteName, ...recordPrizeWin(spriteName), round: this.round });
      Sound.play("prize");
    }
    showRoundTally() {
      const heartBonus = this.lives * 100;
      const multiplier = this.skillMultiplier;
      const total = Math.floor((this.roundScore + heartBonus) * multiplier);
      this.tally = {
        round: this.round,
        roundScore: this.roundScore,
        heartBonus,
        multiplier,
        total,
        skillBefore: this.skillAtRoundStart,
        skillAfter: this.skill
      };
      this.bankedScore += total;
      this.roundScore = 0;
      Sound.play("tally");
      this.phase = "roundTally";
      this.emit();
    }
    runOver() {
      statsStore.endSession();
      statsStore.flushGame();
      if (this.isCustomGame) {
        this.isCustomGame = false;
        this.customSetupReturning = true;
        this.phase = "title";
        this.emit();
        return;
      }
      this.runEnding = true;
      Sound.cutMusic();
      Sound.play("gameover");
      this.bankedScore += this.roundScore;
      this.roundScore = 0;
      if (this.bankedScore > this.bestScore) {
        this.bestScore = this.bankedScore;
        store.bestScore = this.bestScore;
        this.isNewBest = true;
      }
      setTimeout(() => {
        this.runEnding = false;
        this.phase = "gameOver";
        this.emit();
      }, 900);
    }
  };
  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  // src/scenes/candyCount.js
  var W = 390;
  var CANDY = ["CandyWrap", "CandyMint", "CandyGumdrop", "CandyStar", "CandyBean"];
  var gridCenterX = W * 0.54;
  var chipX = (i) => W * [0.22, 0.5, 0.78][i];
  var gridW = (n) => W * (0.64 + 0.08 * Math.max(0, Math.min(1, (n - 6) / 6)));
  var BANNER_GREEN = [
    "OLDU!",
    "NAKAVT!",
    "BİNİN!",
    "KAZANDIN!",
    "YOLA!",
    "KALK!",
    "PATLADI!",
    "AÇILDI!",
    "SOHBET!",
    "UÇTUN!",
    "YAKALADIN!",
    "TAKILDI!",
    "İŞTE!",
    "MUHTEŞEM!",
    "TATLI!",
    "AFERİN!"
  ];
  function bannerPill(text, parent, topY = stageSize().H * 0.42) {
    const bg = BANNER_GREEN.includes(text) ? "rgb(38,166,77)" : text === "SÜRE!" ? "rgb(230,153,31)" : "rgb(209,56,46)";
    const pill = el("div", {
      position: "absolute",
      left: `${W / 2}px`,
      top: `${topY}px`,
      transform: "translate(-50%,-50%) scale(0.5)",
      opacity: "0",
      padding: "14px 42px",
      borderRadius: "999px",
      background: bg,
      color: "#fff",
      fontSize: "46px",
      fontWeight: "900",
      whiteSpace: "nowrap",
      boxShadow: "0 8px 12px rgba(0,0,0,0.3)",
      transition: "transform 0.3s cubic-bezier(0.34,1.56,0.64,1), opacity 0.25s",
      pointerEvents: "none",
      zIndex: 45
    }, parent);
    pill.textContent = text;
    const maxW = W - 24;
    if (pill.offsetWidth > maxW) {
      pill.style.fontSize = `${Math.max(
        46 * 0.55,
        46 * (maxW - 84) / (pill.offsetWidth - 84)
      )}px`;
    }
    requestAnimationFrame(() => {
      pill.style.transform = "translate(-50%,-50%) scale(1)";
      pill.style.opacity = "1";
    });
    return pill;
  }
  function candyCount(engine2) {
    const { H } = stageSize();
    const promptY = H * 0.165;
    const gridCenterY = H * 0.48;
    const chipY = H * 0.835;
    img("CandyBackground", { position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover" });
    heartsRow(engine2.lives, engine2.startingLives);
    pauseButton();
    let question = 0;
    let locked = false;
    const layer = el("div", { position: "absolute", inset: "0" });
    function gridSize() {
      return Math.max(2, Math.min(12, engine2.factor()));
    }
    function deal() {
      layer.innerHTML = "";
      locked = false;
      const n = gridSize();
      const correct = n * n;
      engine2.lastFact = { a: n, b: n };
      const prompt = el("div", {
        position: "absolute",
        left: "50%",
        top: `${promptY}px`,
        transform: "translate(-50%,-50%)",
        padding: "14px 26px",
        background: "#fdf3dc",
        border: "3px solid #f0a830",
        borderRadius: "16px",
        fontSize: "26px",
        fontWeight: "900",
        color: "#3d2413",
        whiteSpace: "nowrap",
        boxShadow: "0 4px 8px rgba(0,0,0,0.25)"
      }, layer);
      prompt.textContent = "ŞEKERLERİ SAY!";
      const gw = gridW(n), cell = gw / n;
      const left = gridCenterX - gw / 2 + cell / 2;
      const top = gridCenterY - gw / 2 + cell / 2;
      for (let i = 0; i < n * n; i++) {
        const row = Math.floor(i / n), col = i % n;
        const kind = CANDY[Math.floor(Math.random() * CANDY.length)];
        const c = img(kind, {
          position: "absolute",
          left: `${left + col * cell - cell * 0.46}px`,
          top: `${top + row * cell - cell * 0.46}px`,
          width: `${cell * 0.92}px`,
          height: `${cell * 0.92}px`,
          objectFit: "contain",
          transform: "scale(0.05)",
          opacity: "0",
          transition: `transform 0.3s cubic-bezier(0.34,1.56,0.64,1) ${row * 0.09}s, opacity 0.25s ${row * 0.09}s`
        }, layer);
        requestAnimationFrame(() => {
          c.style.transform = "scale(1)";
          c.style.opacity = "1";
        });
      }
      guide("h", n, gw, layer);
      guide("v", n, gw, layer);
      const opts = /* @__PURE__ */ new Set([correct]);
      while (opts.size < 3) {
        const d = [n * (n - 1), n * (n + 1), correct + n, correct - n, correct + 1, correct - 1].filter((v) => v > 0 && v !== correct);
        opts.add(d[Math.floor(Math.random() * d.length)]);
      }
      const list = [...opts].sort(() => Math.random() - 0.5);
      const dealtAt = performance.now();
      const chipEls = [];
      list.forEach((value, i) => {
        const chip = el("button", {
          position: "absolute",
          left: `${chipX(i) - W * 0.12}px`,
          top: `${chipY - H * 0.0375}px`,
          width: `${W * 0.24}px`,
          height: `${H * 0.075}px`,
          borderRadius: "18px",
          border: "4px solid #d9b359",
          background: "#fcf2db",
          fontSize: "30px",
          fontWeight: "900",
          color: "#4d2914",
          fontFamily: "inherit",
          cursor: "pointer",
          boxShadow: "0 5px 8px rgba(0,0,0,0.3)",
          transition: "transform 0.2s ease-out, opacity 0.2s ease-out"
        }, layer);
        chip.textContent = value;
        chipEls.push(chip);
        chip.onclick = () => {
          if (locked || engine2.paused) return;
          locked = true;
          Sound.play("tap");
          const rt = (performance.now() - dealtAt) / 1e3;
          const right = value === correct;
          engine2.answered(right, rt);
          chipEls.forEach((c) => {
            c.style.transform = "scale(0.6)";
            c.style.opacity = "0";
          });
          verdict(right, i, correct, list);
          setTimeout(() => {
            if (engine2.phase !== "playing") return;
            question += 1;
            if (question >= engine2.targetCorrect) {
              engine2.finishGame({ won: true, bannerText: "OLDU!" });
            } else {
              deal();
            }
          }, 1100);
        };
      });
    }
    function verdict(right, tappedIndex, correct, list) {
      const showIndex = right ? tappedIndex : list.indexOf(correct);
      const mark = el("div", {
        position: "absolute",
        left: `${chipX(showIndex)}px`,
        top: `${chipY}px`,
        transform: "translate(-50%,-50%) scale(0.3)",
        fontSize: "72px",
        fontWeight: "900",
        color: right ? "#2ca24c" : "#d9302c",
        textShadow: "0 3px 6px rgba(0,0,0,0.4)",
        transition: "transform 0.25s cubic-bezier(0.34,1.56,0.64,1)",
        pointerEvents: "none",
        zIndex: 30
      }, layer);
      mark.textContent = right ? "\u2713" : "O";
      requestAnimationFrame(() => mark.style.transform = "translate(-50%,-50%) scale(1)");
    }
    function guide(axis, n, gw, parent) {
      const isH = axis === "h";
      const wrap = el("div", {
        position: "absolute",
        left: isH ? `${gridCenterX - gw / 2}px` : `${W / 2 - gridW(n) / 2 - W * 0.085 + (gridCenterX - W / 2) - 14}px`,
        top: isH ? `${gridCenterY - gw / 2 - H * 0.033 - 14}px` : `${gridCenterY - gw / 2}px`,
        width: isH ? `${gw}px` : "28px",
        height: isH ? "28px" : `${gw}px`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center"
      }, parent);
      const arrow = el("div", {
        position: "absolute",
        inset: "0",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: "#f26389",
        fontSize: "22px",
        fontWeight: "900"
      }, wrap);
      arrow.textContent = isH ? "\u27F5\u2014\u2014\u2014\u2014\u2014\u2014\u27F6" : "";
      if (!isH) {
        arrow.style.writingMode = "vertical-rl";
        arrow.textContent = "\u27F5\u2014\u2014\u2014\u2014\u2014\u2014\u27F6";
      }
      const label = el("div", {
        position: "relative",
        padding: "4px 10px",
        borderRadius: "10px",
        background: "#fdf3dc",
        border: "2px solid #d9b26a",
        fontSize: "20px",
        fontWeight: "900",
        color: "#3d2413",
        zIndex: 2
      }, wrap);
      label.textContent = n;
    }
    let bannerNode = null;
    const unsub = engine2.onChange(() => {
      if (engine2.banner && !bannerNode) {
        bannerNode = bannerPill(engine2.banner);
      } else if (!engine2.banner && bannerNode) {
        bannerNode.remove();
        bannerNode = null;
      }
    });
    deal();
    return unsub;
  }

  // src/scenes/flappy.js
  var W2 = 390;
  var HOME_X = 0.3;
  var BIRD_HALF_W = 0.03;
  var BIRD_R = 0.03;
  var PIPE_W = 0.24;
  var CHIP_GAP = 0.165;
  var CHIP_HALF_H = 0.05;
  var GROUND_Y = 0.885;
  var HORIZON_YF = 0.72;
  var DT = 1 / 60;
  var SCROLL_SPEED = 0.32;
  var GRAVITY = 1.6;
  var FLAP_KICK = -0.54;
  var BANNER_GREEN2 = [
    "OLDU!",
    "NAKAVT!",
    "BİNİN!",
    "KAZANDIN!",
    "YOLA!",
    "KALK!",
    "PATLADI!",
    "AÇILDI!",
    "SOHBET!",
    "UÇTUN!",
    "YAKALADIN!",
    "TAKILDI!",
    "İŞTE!",
    "MUHTEŞEM!",
    "TATLI!",
    "AFERİN!"
  ];
  function bannerPill2(text, parent, topY = stageSize().H * 0.42) {
    const bg = BANNER_GREEN2.includes(text) ? "rgb(38,166,77)" : text === "SÜRE!" ? "rgb(230,153,31)" : "rgb(209,56,46)";
    const pill = el("div", {
      position: "absolute",
      left: `${W2 / 2}px`,
      top: `${topY}px`,
      transform: "translate(-50%,-50%) scale(0.5)",
      opacity: "0",
      padding: "14px 42px",
      borderRadius: "999px",
      background: bg,
      color: "#fff",
      fontSize: "46px",
      fontWeight: "900",
      whiteSpace: "nowrap",
      boxShadow: "0 8px 12px rgba(0,0,0,0.3)",
      transition: "transform 0.3s cubic-bezier(0.34,1.56,0.64,1), opacity 0.25s",
      pointerEvents: "none",
      zIndex: 45
    }, parent);
    pill.textContent = text;
    const maxW = W2 - 24;
    if (pill.offsetWidth > maxW) {
      pill.style.fontSize = `${Math.max(
        46 * 0.55,
        46 * (maxW - 84) / (pill.offsetWidth - 84)
      )}px`;
    }
    requestAnimationFrame(() => {
      pill.style.transform = "translate(-50%,-50%) scale(1)";
      pill.style.opacity = "1";
    });
    return pill;
  }
  function flappy(engine2) {
    const { H } = stageSize();
    const layer = el("div", { position: "absolute", inset: "0", overflow: "hidden" });
    el("div", {
      position: "absolute",
      inset: "0",
      background: "linear-gradient(to bottom, rgb(77,148,237) 0%, rgb(153,209,247) 55%, rgb(247,240,209) 100%)"
    }, layer);
    el("div", {
      position: "absolute",
      left: `${W2 * 0.87 - W2 * 0.15}px`,
      top: `${H * 0.16 - W2 * 0.15}px`,
      width: `${W2 * 0.3}px`,
      height: `${W2 * 0.3}px`,
      borderRadius: "50%",
      background: "rgba(255,235,153,0.45)",
      filter: "blur(16px)"
    }, layer);
    el("div", {
      position: "absolute",
      left: `${W2 * 0.87 - W2 * 0.085}px`,
      top: `${H * 0.16 - W2 * 0.085}px`,
      width: `${W2 * 0.17}px`,
      height: `${W2 * 0.17}px`,
      borderRadius: "50%",
      background: "rgb(255,237,158)"
    }, layer);
    const CLOUD_W = [0.3, 0.22, 0.26], CLOUD_Y = [0.13, 0.23, 0.18];
    const clouds = CLOUD_W.map((wf, i) => img("FlappyCloud", {
      position: "absolute",
      width: `${W2 * wf}px`,
      opacity: "0.9",
      top: `${H * CLOUD_Y[i] - W2 * wf * 0.3}px`
      // rough vertical centring
    }, layer));
    const hillH = W2 * 0.44, hillBottom = H * HORIZON_YF + 2;
    const hillTiles = [];
    for (let k = 0; k <= 2; k++) {
      for (const mirrored of [false, true]) {
        hillTiles.push({
          k,
          mirrored,
          node: img("FlappyHills", {
            position: "absolute",
            width: `${W2}px`,
            height: `${hillH}px`,
            top: `${hillBottom - hillH}px`,
            transform: mirrored ? "scaleX(-1)" : "none"
          }, layer)
        });
      }
    }
    el("div", {
      position: "absolute",
      left: "0",
      right: "0",
      bottom: "0",
      height: `${H * (1 - HORIZON_YF)}px`,
      background: "linear-gradient(to bottom, rgb(168,173,87), rgb(133,168,77), rgb(107,158,71))"
    }, layer);
    const SCENERY = [
      "FlappySunflowers",
      "FlappyWindmill",
      "FlappySunflowers",
      "FlappySunflowers",
      "FlappyWindmill",
      "FlappySunflowers"
    ];
    const sceneryLayer = el("div", { position: "absolute", inset: "0" }, layer);
    const sceneryNodes = /* @__PURE__ */ new Map();
    const grass = el("div", {
      position: "absolute",
      left: "0",
      right: "0",
      bottom: "0",
      height: `${H * (1 - GROUND_Y)}px`,
      background: "rgb(92,148,66)"
    }, layer);
    el("div", {
      position: "absolute",
      left: "0",
      right: "0",
      top: "0",
      height: `${H * 0.012}px`,
      background: "rgb(184,219,112)"
    }, grass);
    const pipeLayer = el("div", { position: "absolute", inset: "0" }, layer);
    const birdW = H * 0.115;
    const birdNode = el("div", {
      position: "absolute",
      width: `${birdW}px`,
      height: `${birdW}px`,
      marginLeft: `${-birdW / 2}px`,
      marginTop: `${-birdW / 2}px`,
      transition: "transform 0.10s ease-out",
      filter: "drop-shadow(0 3px 4px rgba(0,0,0,0.18))",
      pointerEvents: "none",
      zIndex: 5
    }, layer);
    const birdDown = img("FlappyBirdDown", {
      position: "absolute",
      inset: "0",
      width: "100%",
      height: "100%",
      objectFit: "contain"
    }, birdNode);
    const birdUp = img("FlappyBirdUp", {
      position: "absolute",
      inset: "0",
      width: "100%",
      height: "100%",
      objectFit: "contain",
      opacity: "0"
    }, birdNode);
    el("div", {
      position: "absolute",
      inset: "0",
      pointerEvents: "none",
      zIndex: 6,
      background: `radial-gradient(circle ${W2 * 0.95}px at ${W2 * 0.87}px ${H * 0.14}px, rgba(255,217,115,0.18), transparent 70%)`
    }, layer);
    el("div", {
      position: "absolute",
      inset: "0",
      pointerEvents: "none",
      zIndex: 6,
      background: `radial-gradient(circle ${W2 * 1.05}px at 50% 50%, transparent 62%, rgba(0,0,0,0.16) 100%)`
    }, layer);
    let promptNode = null;
    const tapHint = el("div", {
      position: "absolute",
      left: "0",
      right: "0",
      top: `${H * 0.62 - 16}px`,
      textAlign: "center",
      fontSize: "26px",
      fontWeight: "900",
      color: "#fff",
      textShadow: "0 2px 4px rgba(0,0,0,0.5)",
      pointerEvents: "none",
      zIndex: 8
    }, layer);
    tapHint.textContent = "DOKUN, KANAT ÇIRP!";
    let bannerNode = null;
    function renderBanner() {
      if (engine2.banner && !bannerNode) {
        bannerNode = bannerPill2(engine2.banner, layer);
      } else if (!engine2.banner && bannerNode) {
        bannerNode.remove();
        bannerNode = null;
      }
    }
    function verdict(kind, xf = 0.5, yf = 0.32) {
      const mark = el("div", {
        position: "absolute",
        left: `${W2 * xf}px`,
        top: `${H * yf}px`,
        transform: "translate(-50%,-50%) scale(0.3)",
        textAlign: "center",
        fontSize: "72px",
        fontWeight: "900",
        lineHeight: "1",
        color: kind === "tick" ? "#2ca24c" : "#d9302c",
        textShadow: "0 3px 6px rgba(0,0,0,0.4)",
        transition: "transform 0.25s cubic-bezier(0.34,1.56,0.64,1), opacity 0.25s",
        pointerEvents: "none",
        zIndex: 25
      }, layer);
      mark.textContent = kind === "tick" ? "\u2713" : "O";
      requestAnimationFrame(() => mark.style.transform = "translate(-50%,-50%) scale(1)");
      setTimeout(() => {
        mark.style.opacity = "0";
      }, 550);
      setTimeout(() => mark.remove(), 850);
    }
    let hearts = heartsRow(engine2.lives, engine2.startingLives);
    pauseButton();
    let birdX = HOME_X;
    let birdY = 0.45;
    let birdVY = 0;
    let started = false;
    let dead = false;
    let celebrating = false;
    let pinnedLastStep = false;
    let time = 0;
    let distance = 0;
    let sinceSpawn = 10;
    let pipes = [];
    let wingTimer = null;
    let question = null;
    let questionAt = 0;
    let wrongCardStreak = 0;
    const timeouts = /* @__PURE__ */ new Set();
    function after(sec, fn) {
      const id = setTimeout(() => {
        timeouts.delete(id);
        fn();
      }, sec * 1e3);
      timeouts.add(id);
    }
    function chipCenterY(pipe) {
      return pipe.fromTop ? pipe.length + CHIP_GAP : GROUND_Y - pipe.length - CHIP_GAP;
    }
    function dealCard() {
      if (!question) return null;
      if (wrongCardStreak >= 3 || Math.random() < 0.5) {
        wrongCardStreak = 0;
        return question.correctIndex;
      }
      wrongCardStreak += 1;
      const wrongs = question.options.map((_, i) => i).filter((i) => i !== question.correctIndex);
      return wrongs[Math.floor(Math.random() * wrongs.length)];
    }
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
      question = engine2.makeChoiceQuestion(3);
      questionAt = performance.now();
      redealPipes();
      promptNode?.remove();
      promptNode = el("div", {
        position: "absolute",
        left: "50%",
        top: `${H * 0.185}px`,
        transform: "translate(-50%,-50%) scale(0.6)",
        opacity: "0",
        padding: "10px 20px",
        borderRadius: "12px",
        background: "rgb(250,245,230)",
        border: "2px solid rgba(115,89,64,0.35)",
        boxShadow: "0 5px 6px rgba(0,0,0,0.3)",
        fontSize: "34px",
        fontWeight: "900",
        color: "rgb(51,41,31)",
        fontVariantNumeric: "tabular-nums",
        whiteSpace: "nowrap",
        transition: "transform 0.28s cubic-bezier(0.34,1.56,0.64,1), opacity 0.2s",
        pointerEvents: "none",
        zIndex: 10
      }, layer);
      promptNode.textContent = `${question.promptText} = ?`;
      requestAnimationFrame(() => {
        if (!promptNode) return;
        promptNode.style.transform = "translate(-50%,-50%) scale(1)";
        promptNode.style.opacity = "1";
      });
    }
    function clearQuestion() {
      question = null;
      redealPipes();
      promptNode?.remove();
      promptNode = null;
    }
    const pipeWpx = W2 * PIPE_W;
    const capH = pipeWpx * 160 / 416;
    function makePipeNode(pipe) {
      const h = H * pipe.length;
      const node = el("div", {
        position: "absolute",
        width: `${pipeWpx}px`,
        height: `${h}px`,
        top: pipe.fromTop ? "0" : `${H * GROUND_Y - h}px`,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        transform: pipe.fromTop ? "none" : "scaleY(-1)",
        filter: "drop-shadow(4px 0 6px rgba(0,0,0,0.20))",
        pointerEvents: "none"
      }, pipeLayer);
      img("FlappyPipeBody", {
        width: `${pipeWpx * 348 / 416}px`,
        height: `${Math.max(1, h - capH + 1)}px`,
        marginBottom: "-1px"
      }, node);
      img("FlappyPipeCap", { width: `${pipeWpx}px`, height: `${capH}px` }, node);
      return node;
    }
    function syncCardNode(pipe) {
      const show2 = pipe.optionIndex != null && !pipe.chipCollected && question;
      if (show2 && !pipe.cardNode) {
        pipe.cardNode = el("div", {
          position: "absolute",
          transform: "translate(-50%,-50%)",
          padding: "11px 24px",
          borderRadius: "14px",
          background: "rgb(250,245,230)",
          border: "3px solid rgb(217,179,89)",
          boxShadow: "0 5px 7px rgba(0,0,0,0.3)",
          fontSize: "38px",
          fontWeight: "900",
          color: "rgb(51,41,31)",
          fontVariantNumeric: "tabular-nums",
          pointerEvents: "none",
          zIndex: 4
        }, pipeLayer);
      } else if (!show2 && pipe.cardNode) {
        pipe.cardNode.remove();
        pipe.cardNode = null;
      }
      if (pipe.cardNode) pipe.cardNode.textContent = question.options[pipe.optionIndex];
    }
    function spawnPipe() {
      const pipe = {
        x: 1 + PIPE_W,
        fromTop: Math.random() < 0.5,
        length: 0.18 + Math.random() * (0.32 - 0.18),
        optionIndex: dealCard(),
        chipCollected: false,
        node: null,
        cardNode: null
      };
      pipe.node = makePipeNode(pipe);
      syncCardNode(pipe);
      pipes.push(pipe);
    }
    function cullPipe(pipe) {
      pipe.node?.remove();
      pipe.cardNode?.remove();
    }
    function onCollect(pipe) {
      if (!question || engine2.phase !== "playing") return;
      const optionIndex = pipe.optionIndex;
      const rt = Math.min(8, (performance.now() - questionAt) / 1e3);
      if (optionIndex === question.correctIndex) {
        engine2.answered(true, rt);
        verdict("tick");
        clearQuestion();
        if (engine2.correctCount >= engine2.targetCorrect) {
          celebrating = true;
          after(0.6, () => engine2.finishGame({ won: true, bannerText: "UÇTUN!" }));
        } else {
          after(0.65, () => {
            if (engine2.phase === "playing" && !engine2.banner && !dead) spawnQuestion();
          });
        }
      } else {
        engine2.answered(false, rt);
        verdict("circle");
      }
    }
    function crash() {
      if (dead) return;
      dead = true;
      birdVY = Math.min(birdVY, 0.2);
      const cx = Math.max(0.08, Math.min(0.92, birdX));
      if (engine2.phase === "playing" && !engine2.banner) {
        engine2.answered(false, 8);
        verdict("circle", cx, birdY);
        Haptics.heavy();
        clearQuestion();
        after(1.5, () => {
          if (engine2.phase === "playing") engine2.finishGame({ won: false, bannerText: "CRASHED!" });
        });
      }
    }
    function step() {
      time += DT;
      if (!started) {
        birdY = 0.45 + 0.012 * Math.sin(time * 3.2);
        distance += SCROLL_SPEED * DT;
        return;
      }
      birdVY = Math.min(1.05, birdVY + GRAVITY * DT);
      birdY += birdVY * DT;
      if (birdY < 0.045) {
        birdY = 0.045;
        birdVY = Math.max(0, birdVY);
      }
      if (celebrating) {
        birdX += (HOME_X - birdX) * Math.min(1, DT * 3);
        if (birdY + BIRD_R >= GROUND_Y) {
          birdY = GROUND_Y - BIRD_R;
          birdVY = -0.22;
        }
        distance += SCROLL_SPEED * DT;
        for (const pipe of pipes) pipe.x -= SCROLL_SPEED * DT;
        pipes = pipes.filter((p) => p.x >= -PIPE_W || (cullPipe(p), false));
        return;
      }
      if (dead) {
        birdVY = 0;
        distance += SCROLL_SPEED * DT;
        return;
      }
      distance += SCROLL_SPEED * DT;
      for (const pipe of pipes) pipe.x -= SCROLL_SPEED * DT;
      pipes = pipes.filter((p) => p.x >= -PIPE_W || (cullPipe(p), false));
      sinceSpawn += SCROLL_SPEED * DT;
      if (sinceSpawn >= 0.85) {
        sinceSpawn = 0;
        spawnPipe();
      }
      const by = birdY, r = BIRD_R;
      if (by + r >= GROUND_Y) {
        birdY = GROUND_Y - r;
        birdVY = -0.22;
      }
      let pinned = false;
      for (const pipe of pipes) {
        const blockedV = pipe.fromTop ? by - r < pipe.length : by + r > GROUND_Y - pipe.length;
        const front = pipe.x - PIPE_W / 2;
        if (blockedV && birdX + BIRD_HALF_W > front && birdX < pipe.x + PIPE_W / 2) {
          birdX = front - BIRD_HALF_W;
          pinned = true;
        }
        if (pipe.optionIndex != null && !pipe.chipCollected && question) {
          const isCorrect = pipe.optionIndex === question.correctIndex;
          const halfX = PIPE_W * (isCorrect ? 1.05 : 0.35);
          const halfY = isCorrect ? CHIP_HALF_H * 1.2 + r : CHIP_HALF_H * 0.7;
          if (Math.abs(pipe.x - birdX) < halfX && Math.abs(by - chipCenterY(pipe)) < halfY) {
            pipe.chipCollected = true;
            syncCardNode(pipe);
            onCollect(pipe);
          }
        }
      }
      if (pinned && !pinnedLastStep) Haptics.heavy();
      pinnedLastStep = pinned;
      if (!pinned && birdX < HOME_X) {
        birdX = Math.min(HOME_X, birdX + (HOME_X - birdX) * DT * 2.4 + 0.02 * DT);
      }
      if (birdX < -0.13) crash();
    }
    function render() {
      const cloudCycle = 1.9;
      clouds.forEach((c, i) => {
        const x = cloudCycle - (distance * 0.18 + i * cloudCycle / 3) % cloudCycle - 0.15;
        c.style.left = `${W2 * x - W2 * CLOUD_W[i] / 2}px`;
      });
      const cycle = W2 * 2;
      const shift = -(W2 * distance * 0.1 % cycle);
      for (const t of hillTiles) {
        const base = t.k * cycle + shift;
        const cx = t.mirrored ? base + W2 * 1.5 - W2 : base + W2 / 2 - W2;
        t.node.style.left = `${cx - W2 / 2}px`;
      }
      const scroll = W2 * distance * 0.32;
      const spacing2 = W2 * 0.55;
      const sceneGroundY = H * (HORIZON_YF + 0.04);
      const first = Math.floor((scroll - W2 * 0.4) / spacing2);
      const count = Math.ceil(W2 * 1.8 / spacing2);
      for (const [k, node] of sceneryNodes) {
        if (k < first || k > first + count) {
          node.remove();
          sceneryNodes.delete(k);
        }
      }
      for (let k = first; k <= first + count; k++) {
        let node = sceneryNodes.get(k);
        if (!node) {
          const idx = (k % SCENERY.length + SCENERY.length) % SCENERY.length;
          const isWindmill = SCENERY[idx] === "FlappyWindmill";
          const h = H * (isWindmill ? 0.155 : 0.085);
          node = img(SCENERY[idx], {
            position: "absolute",
            height: `${h}px`,
            top: `${sceneGroundY - h}px`,
            transform: "translateX(-50%)"
          }, sceneryLayer);
          sceneryNodes.set(k, node);
        }
        node.style.left = `${k * spacing2 - scroll}px`;
      }
      for (const pipe of pipes) {
        pipe.node.style.left = `${W2 * pipe.x - pipeWpx / 2}px`;
        if (pipe.cardNode) {
          pipe.cardNode.style.left = `${W2 * pipe.x}px`;
          pipe.cardNode.style.top = `${H * chipCenterY(pipe)}px`;
        }
      }
      const lean = dead ? 0 : Math.max(-26, Math.min(72, birdVY * 95));
      birdNode.style.left = `${W2 * birdX}px`;
      birdNode.style.top = `${H * birdY}px`;
      birdNode.style.transform = `rotate(${lean}deg)`;
      if (!started) {
        tapHint.style.opacity = String(0.4 + 0.6 * (0.5 + 0.5 * Math.sin(time * 4)));
      } else if (tapHint.style.display !== "none") {
        tapHint.style.display = "none";
      }
      renderBanner();
    }
    function flap() {
      if (engine2.paused) return;
      if (engine2.banner && !celebrating) return;
      if (dead) return;
      if (!started) started = true;
      birdVY = FLAP_KICK;
      Sound.play("tap", 0.6);
      Haptics.light();
      birdUp.style.opacity = "1";
      birdDown.style.opacity = "0";
      clearTimeout(wingTimer);
      wingTimer = setTimeout(() => {
        birdUp.style.opacity = "0";
        birdDown.style.opacity = "1";
      }, 160);
    }
    const onPointerDown = (e) => {
      e.preventDefault();
      flap();
    };
    layer.addEventListener("pointerdown", onPointerDown);
    let shownLives = engine2.lives;
    const unsub = engine2.onChange(() => {
      if (engine2.lives !== shownLives) {
        shownLives = engine2.lives;
        hearts.remove();
        hearts = heartsRow(engine2.lives, engine2.startingLives);
      }
      renderBanner();
    });
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    function frame(now) {
      raf = requestAnimationFrame(frame);
      const elapsed = Math.min(0.25, (now - last) / 1e3);
      last = now;
      if (engine2.paused) {
        acc = 0;
        return;
      }
      acc += elapsed;
      while (acc >= DT) {
        acc -= DT;
        step();
      }
      render();
    }
    raf = requestAnimationFrame(frame);
    spawnQuestion();
    return () => {
      cancelAnimationFrame(raf);
      layer.removeEventListener("pointerdown", onPointerDown);
      unsub();
      clearTimeout(wingTimer);
      for (const id of timeouts) clearTimeout(id);
    };
  }

  // src/scenes/knockout.js
  var W3 = 390;
  var boxerAspect = 1.49;
  var boxerW = W3 * 1.12;
  var gloveW = W3 * 0.6;
  var CREAM2 = "#faf5e6";
  var INK = "#332920";
  var GOLD2 = "#cc9e47";
  var BANNER_GREEN3 = [
    "OLDU!",
    "NAKAVT!",
    "BİNİN!",
    "KAZANDIN!",
    "YOLA!",
    "KALK!",
    "PATLADI!",
    "AÇILDI!",
    "SOHBET!",
    "UÇTUN!",
    "YAKALADIN!",
    "TAKILDI!",
    "İŞTE!",
    "MUHTEŞEM!",
    "TATLI!",
    "AFERİN!"
  ];
  function bannerPill3(text, parent, topY = stageSize().H * 0.42) {
    const bg = BANNER_GREEN3.includes(text) ? "rgb(38,166,77)" : text === "SÜRE!" ? "rgb(230,153,31)" : "rgb(209,56,46)";
    const pill = el("div", {
      position: "absolute",
      left: `${W3 / 2}px`,
      top: `${topY}px`,
      transform: "translate(-50%,-50%) scale(0.5)",
      opacity: "0",
      padding: "14px 42px",
      borderRadius: "999px",
      background: bg,
      color: "#fff",
      fontSize: "46px",
      fontWeight: "900",
      whiteSpace: "nowrap",
      boxShadow: "0 8px 12px rgba(0,0,0,0.3)",
      transition: "transform 0.3s cubic-bezier(0.34,1.56,0.64,1), opacity 0.25s",
      pointerEvents: "none",
      zIndex: 45
    }, parent);
    pill.textContent = text;
    const maxW = W3 - 24;
    if (pill.offsetWidth > maxW) {
      pill.style.fontSize = `${Math.max(
        46 * 0.55,
        46 * (maxW - 84) / (pill.offsetWidth - 84)
      )}px`;
    }
    requestAnimationFrame(() => {
      pill.style.transform = "translate(-50%,-50%) scale(1)";
      pill.style.opacity = "1";
    });
    return pill;
  }
  function knockout(engine2) {
    const { H } = stageSize();
    const boxerCenter = { x: W3 * 0.5, y: H * 0.67 };
    const boxerBottom = boxerCenter.y + boxerW * boxerAspect / 2;
    const cardAnchor = (side) => side === 0 ? { x: W3 * 0.21, y: H * 0.565 } : { x: W3 * 0.79, y: H * 0.505 };
    const promptCenter = { x: W3 * 0.5, y: H * 0.2 };
    const gloveRest = (side) => side === 0 ? { x: W3 * 0.22, y: H * 0.955 } : { x: W3 * 0.78, y: H * 0.955 };
    const limit = Math.max(5.4, 13.8 - 1.2 * engine2.round);
    let question = null;
    let questionEls = [];
    let ringEl = null;
    let timeRemaining = limit;
    let locked = true;
    let hisHits = 0;
    let spawnedAt = 0;
    let finished = false;
    let jx = 0, jy = 0;
    const timeouts = /* @__PURE__ */ new Set();
    const later = (fn, ms) => {
      const id = setTimeout(() => {
        timeouts.delete(id);
        fn();
      }, ms);
      timeouts.add(id);
      return id;
    };
    const sceneEl = el("div", { position: "absolute", inset: "0", background: "#000" });
    img("BoxingBackground", {
      position: "absolute",
      inset: "0",
      width: "100%",
      height: "100%",
      objectFit: "cover"
    }, sceneEl);
    el("div", {
      position: "absolute",
      left: "0",
      right: "0",
      top: "0",
      height: `${H * 0.22}px`,
      background: "linear-gradient(rgba(0,0,0,0.40), transparent)",
      pointerEvents: "none"
    }, sceneEl);
    const shadowEl = el("div", {
      position: "absolute",
      left: `${boxerCenter.x}px`,
      top: `${boxerBottom - H * 0.015}px`,
      width: `${boxerW * 0.66}px`,
      height: `${H * 0.04}px`,
      marginLeft: `${-boxerW * 0.33}px`,
      marginTop: `${-H * 0.02}px`,
      background: "rgba(0,0,0,0.30)",
      borderRadius: "50%",
      filter: "blur(14px)"
    }, sceneEl);
    const rivalPos = el("div", {
      position: "absolute",
      left: `${boxerCenter.x}px`,
      top: `${boxerCenter.y}px`,
      width: "0",
      height: "0",
      zIndex: 1
    }, sceneEl);
    const swayEl = el("div", { position: "absolute", left: "0", top: "0" }, rivalPos);
    const fxEl = el("div", {
      // stagger/lunge/finish (CSS transitions)
      position: "absolute",
      left: `${-boxerW / 2}px`,
      top: `${-boxerW * boxerAspect / 2}px`,
      width: `${boxerW}px`,
      height: `${boxerW * boxerAspect}px`,
      transformOrigin: "50% 100%",
      transition: "transform 0.32s cubic-bezier(0.34,1.56,0.64,1), filter 0.2s"
    }, swayEl);
    img("PropBoxer", {
      width: "100%",
      height: "100%",
      objectFit: "contain",
      filter: "drop-shadow(0 12px 16px rgba(0,0,0,0.35))"
    }, fxEl);
    let fx = { scale: 1, rot: 0, dy: 0, bright: false };
    function applyFx() {
      fxEl.style.transform = `translateY(${fx.dy}px) rotate(${fx.rot}deg) scale(${fx.scale})`;
      fxEl.style.filter = fx.bright ? "brightness(1.6)" : "none";
    }
    const qLayer = el("div", { position: "absolute", inset: "0", zIndex: 2, pointerEvents: "none" }, sceneEl);
    const burstLayer = el("div", { position: "absolute", inset: "0", zIndex: 3, pointerEvents: "none" }, sceneEl);
    const gloves = [0, 1].map((side) => {
      const rest = gloveRest(side);
      const wrap = el("div", {
        // punch offset (CSS transition)
        position: "absolute",
        left: `${rest.x}px`,
        top: `${rest.y}px`,
        width: "0",
        height: "0",
        zIndex: 4,
        pointerEvents: "none"
      }, sceneEl);
      const sway = el("div", { position: "absolute", left: "0", top: "0" }, wrap);
      const im = img("PropGlove", {
        position: "absolute",
        left: `${-gloveW / 2}px`,
        top: `${-gloveW / 2}px`,
        width: `${gloveW}px`,
        objectFit: "contain",
        transform: `scaleX(${side === 0 ? -1 : 1}) rotate(${side === 0 ? 6 : 6}deg)`,
        filter: "drop-shadow(0 8px 12px rgba(0,0,0,0.4))"
      }, sway);
      return { wrap, sway, im };
    });
    const flashEl = el("div", {
      position: "absolute",
      inset: "0",
      background: "rgb(232,71,79)",
      opacity: "0",
      transition: "opacity 0.10s ease-out",
      zIndex: 5,
      pointerEvents: "none"
    }, sceneEl);
    const verdictLayer = el("div", { position: "absolute", inset: "0", zIndex: 6, pointerEvents: "none" }, sceneEl);
    const bannerLayer = el("div", { position: "absolute", inset: "0", zIndex: 7, pointerEvents: "none" }, sceneEl);
    let hearts = heartsRow(engine2.lives, engine2.startingLives);
    pauseButton();
    const vsWrap = el("div", {
      position: "absolute",
      top: "56px",
      left: "50%",
      transform: "translateX(-50%)",
      maxWidth: "300px",
      width: "76%",
      display: "flex",
      alignItems: "center",
      gap: "6px",
      padding: "6px 10px",
      borderRadius: "999px",
      background: "rgba(0,0,0,0.38)",
      border: "2px solid rgba(217,179,89,0.8)",
      zIndex: 40,
      pointerEvents: "none"
    });
    const mineRow = el("div", { display: "flex", gap: "3px", flex: "1" }, vsWrap);
    const vsLabel = el("div", {
      fontSize: "13px",
      fontWeight: "900",
      color: "rgba(255,255,255,0.95)",
      textShadow: "0 1px 2px rgba(0,0,0,0.5)"
    }, vsWrap);
    vsLabel.textContent = "VS";
    const hisRow = el("div", { display: "flex", gap: "3px", flex: "1" }, vsWrap);
    const cells = { mine: [], his: [] };
    for (let i = 0; i < engine2.targetCorrect; i++) {
      for (const key of ["mine", "his"]) {
        cells[key].push(el("div", {
          flex: "1",
          height: "12px",
          borderRadius: "3px",
          background: "rgba(255,255,255,0.22)",
          border: "1px solid rgba(0,0,0,0.25)",
          transition: "background 0.25s"
        }, key === "mine" ? mineRow : hisRow));
      }
    }
    function updateHUD() {
      hearts.remove();
      hearts = heartsRow(engine2.lives, engine2.startingLives);
      cells.mine.forEach((c, i) => c.style.background = i < engine2.correctCount ? "#29a08f" : "rgba(255,255,255,0.22)");
      cells.his.forEach((c, i) => c.style.background = i >= engine2.targetCorrect - hisHits ? "#c9453d" : "rgba(255,255,255,0.22)");
    }
    const unsub = engine2.onChange(updateHUD);
    const tapLayer = el("div", { position: "absolute", inset: "0", zIndex: 20 });
    tapLayer.addEventListener("pointerdown", (e) => {
      const rect = tapLayer.getBoundingClientRect();
      throwPunch((e.clientX - rect.left) / rect.width < 0.5 ? 0 : 1);
    });
    function spawnQuestion() {
      if (finished || engine2.phase !== "playing") return;
      question = engine2.makeChoiceQuestion(2);
      timeRemaining = limit + 0.3;
      spawnedAt = performance.now();
      locked = false;
      questionEls = [];
      const prompt = el("div", {
        position: "absolute",
        left: `${promptCenter.x}px`,
        top: `${promptCenter.y}px`,
        transform: "translate(-50%,-50%) rotate(-1.5deg) scale(0.6)",
        opacity: "0",
        padding: "10px 20px",
        borderRadius: "12px",
        background: CREAM2,
        border: "2px solid rgba(115,89,64,0.35)",
        fontSize: "30px",
        fontWeight: "900",
        color: INK,
        whiteSpace: "nowrap",
        fontVariantNumeric: "tabular-nums",
        boxShadow: "0 5px 6px rgba(0,0,0,0.3)",
        transition: "transform 0.28s cubic-bezier(0.34,1.56,0.64,1), opacity 0.22s"
      }, qLayer);
      prompt.textContent = `${question.promptText} = ?`;
      const svgNS = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(svgNS, "svg");
      Object.assign(svg.style, { position: "absolute", inset: "0", overflow: "visible" });
      ringEl = document.createElementNS(svgNS, "rect");
      ringEl.setAttribute("rx", "12");
      ringEl.setAttribute("fill", "none");
      ringEl.setAttribute("stroke-width", "5");
      ringEl.setAttribute("stroke-linecap", "round");
      ringEl.setAttribute("pathLength", "100");
      svg.appendChild(ringEl);
      prompt.appendChild(svg);
      const sizeRing = () => {
        ringEl.setAttribute("x", "0");
        ringEl.setAttribute("y", "0");
        ringEl.setAttribute("width", String(prompt.offsetWidth));
        ringEl.setAttribute("height", String(prompt.offsetHeight));
      };
      sizeRing();
      updateRing();
      const cards = [0, 1].map((side) => {
        const a = cardAnchor(side);
        const card = el("div", {
          position: "absolute",
          left: `${a.x}px`,
          top: `${a.y}px`,
          transform: "translate(-50%,-50%) scale(0.2)",
          opacity: "0",
          padding: "12px 22px",
          borderRadius: "14px",
          background: CREAM2,
          border: `4px solid ${GOLD2}`,
          fontSize: "36px",
          fontWeight: "900",
          color: INK,
          fontVariantNumeric: "tabular-nums",
          boxShadow: "0 6px 8px rgba(0,0,0,0.35)",
          transition: "transform 0.28s cubic-bezier(0.34,1.56,0.64,1), opacity 0.22s"
        }, qLayer);
        card.textContent = question.options[side];
        return card;
      });
      questionEls = [prompt, ...cards];
      requestAnimationFrame(() => {
        sizeRing();
        prompt.style.transform = "translate(-50%,-50%) rotate(-1.5deg) scale(1)";
        prompt.style.opacity = "1";
        cards.forEach((c) => {
          c.style.transform = "translate(-50%,-50%) scale(1)";
          c.style.opacity = "1";
        });
      });
    }
    function updateRing() {
      if (!ringEl) return;
      const f = Math.max(0, Math.min(1, timeRemaining / limit));
      const t2 = 1 - f;
      ringEl.setAttribute(
        "stroke",
        `rgb(${Math.round(250 - 26 * t2)}, ${Math.round(184 - 133 * t2)}, 38)`
      );
      ringEl.setAttribute("stroke-dasharray", `${Math.max(0.1, f * 100)} 100`);
    }
    function retireQuestion() {
      question = null;
      ringEl = null;
      const els = questionEls;
      questionEls = [];
      els.forEach((e) => {
        e.style.transform += " scale(0.2)";
        e.style.opacity = "0";
      });
      later(() => els.forEach((e) => e.remove()), 300);
    }
    function throwPunch(side) {
      if (locked || finished || engine2.paused || engine2.phase !== "playing" || !question) return;
      locked = true;
      const q = question;
      const correct = side === q.correctIndex;
      const responseTime = (performance.now() - spawnedAt) / 1e3;
      const card = cardAnchor(side);
      const rest = gloveRest(side);
      Haptics.light();
      const wrap = gloves[side].wrap;
      wrap.style.transition = "transform 0.09s ease-in";
      wrap.style.transform = `translate(${(card.x - rest.x) * 0.85}px, ${(card.y - rest.y) * 0.85}px)`;
      later(() => {
        impactBurst(card);
        retireQuestion();
        if (correct) {
          Sound.play(engine2.correctCount % 2 === 0 ? "punch-1" : "punch-2", 0.5);
          engine2.answered(true, responseTime);
          fxEl.style.transition = "transform 0.04s linear, filter 0.04s linear";
          fxEl.style.transformOrigin = "50% 50%";
          fx = { scale: 0.93, rot: side === 0 ? 2.5 : -2.5, dy: 0, bright: true };
          applyFx();
          jitterOpponent();
          showVerdict(true, side);
          later(() => {
            fxEl.style.transition = "transform 0.32s cubic-bezier(0.34,1.56,0.64,1), filter 0.2s";
            fxEl.style.transformOrigin = "50% 100%";
            fx = { scale: 1, rot: 0, dy: 0, bright: false };
            applyFx();
          }, 320);
          if (engine2.correctCount >= engine2.targetCorrect) {
            boutWon();
            return;
          }
          later(spawnQuestion, 450);
        } else {
          enemyLandsHit(side);
        }
      }, 85);
      later(() => {
        wrap.style.transition = "transform 0.18s ease-out";
        wrap.style.transform = "translate(0px, 0px)";
      }, 90);
    }
    function jitterOpponent() {
      const rattle = [[5, -3], [-5, 2], [4, 2], [-3, -2], [2, 1], [0, 0]];
      rattle.forEach(([x, y], i) => later(() => {
        jx = x;
        jy = y;
      }, i * 35));
    }
    function enemyLandsHit(verdictSide) {
      hisHits += 1;
      Sound.play("punch-3", 0.5);
      engine2.answered(false, limit);
      showVerdict(false, verdictSide);
      updateHUD();
      fxEl.style.transition = "transform 0.10s ease-out, filter 0.10s ease-out";
      fx = { scale: 1.16, rot: 0, dy: H * 0.03, bright: false };
      applyFx();
      flashEl.style.opacity = "0.45";
      shakeScreen();
      later(() => {
        if (finished) return;
        fxEl.style.transition = "transform 0.32s cubic-bezier(0.34,1.56,0.64,1), filter 0.2s";
        fx = { scale: 1, rot: 0, dy: 0, bright: false };
        applyFx();
        flashEl.style.opacity = "0";
      }, 380);
      if (engine2.lives <= 0) {
        finished = true;
        return;
      }
      if (hisHits >= engine2.targetCorrect) {
        boutLost();
        return;
      }
      later(spawnQuestion, 650);
    }
    function shakeScreen() {
      [11, -9, 6, -3, 0].forEach((m, i) => later(() => {
        sceneEl.style.transform = `translateX(${m}px)`;
      }, i * 50));
    }
    function impactBurst(p) {
      const ring = el("div", {
        position: "absolute",
        left: `${p.x}px`,
        top: `${p.y}px`,
        width: "90px",
        height: "90px",
        margin: "-45px 0 0 -45px",
        borderRadius: "50%",
        background: "radial-gradient(circle, rgba(255,248,226,0.95) 15%, rgba(255,216,89,0.6) 45%, transparent 70%)",
        transform: "scale(0.2)",
        opacity: "1",
        transition: "transform 0.26s ease-out, opacity 0.26s ease-out"
      }, burstLayer);
      const star = el("div", {
        position: "absolute",
        left: `${p.x}px`,
        top: `${p.y}px`,
        transform: "translate(-50%,-50%) scale(0.3) rotate(-20deg)",
        fontSize: "52px",
        color: "#fff8e2",
        opacity: "1",
        textShadow: "0 0 12px rgba(255,216,89,0.9)",
        transition: "transform 0.26s ease-out, opacity 0.26s ease-out"
      }, burstLayer);
      star.textContent = "\u2726";
      requestAnimationFrame(() => {
        ring.style.transform = "scale(1.4)";
        ring.style.opacity = "0";
        star.style.transform = "translate(-50%,-50%) scale(1.5) rotate(25deg)";
        star.style.opacity = "0";
      });
      later(() => {
        ring.remove();
        star.remove();
      }, 320);
    }
    function showVerdict(right, side) {
      verdictLayer.innerHTML = "";
      const p = cardAnchor(side);
      const mark = el("div", {
        position: "absolute",
        left: `${p.x}px`,
        top: `${p.y}px`,
        transform: "translate(-50%,-50%) scale(0.3)",
        fontSize: "72px",
        fontWeight: "900",
        color: right ? "#2ca24c" : "#d9302c",
        textShadow: "0 3px 6px rgba(0,0,0,0.4)",
        transition: "transform 0.25s cubic-bezier(0.34,1.56,0.64,1)"
      }, verdictLayer);
      mark.textContent = right ? "\u2713" : "O";
      requestAnimationFrame(() => mark.style.transform = "translate(-50%,-50%) scale(1)");
      later(() => mark.remove(), right ? 450 : 650);
    }
    function showBanner(text) {
      bannerPill3(text, bannerLayer);
    }
    function boutWon() {
      finished = true;
      later(() => {
        fxEl.style.transition = "transform 0.55s cubic-bezier(0.3,1.5,0.5,1), filter 0.3s";
        fxEl.style.transformOrigin = "50% 100%";
        fx = { scale: 0.84, rot: -11, dy: -H * 0.015, bright: false };
        applyFx();
      }, 380);
      showBanner("NAKAVT!");
      engine2.finishGame({ won: true, bannerText: "NAKAVT!" });
    }
    function boutLost() {
      finished = true;
      later(() => {
        fxEl.style.transition = "transform 0.3s ease-out, filter 0.3s";
        fx = { scale: 1.28, rot: 0, dy: H * 0.12, bright: false };
        applyFx();
        showBanner("TKO!");
        engine2.finishGame({ won: false, bannerText: "TKO!" });
      }, 420);
    }
    const timerId = setInterval(() => {
      if (engine2.paused || locked || finished || !question || engine2.phase !== "playing") return;
      timeRemaining -= 0.05;
      updateRing();
      if (timeRemaining <= 0) {
        timeRemaining = 0;
        locked = true;
        const side = question.correctIndex;
        retireQuestion();
        enemyLandsHit(side);
      }
    }, 50);
    let raf = 0, t = 0, lastNow = performance.now();
    function frame(now) {
      const dt = Math.min(0.1, (now - lastNow) / 1e3);
      lastNow = now;
      if (!engine2.paused) t += dt;
      const bobX = Math.sin(t * 1.4) * W3 * 0.022;
      const bobY = Math.sin(t * 2.6) * H * 8e-3;
      const weave = Math.sin(t * 1.1) * 2.2;
      swayEl.style.transform = `translate(${bobX + jx}px, ${bobY + jy}px) rotate(${weave}deg)`;
      shadowEl.style.transform = `translateX(${bobX * 0.6}px)`;
      gloves.forEach((g, side) => {
        g.sway.style.transform = `translateY(${Math.sin(t * 2 + side * 0.9) * H * 6e-3}px)`;
      });
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    updateHUD();
    spawnQuestion();
    return () => {
      unsub();
      clearInterval(timerId);
      cancelAnimationFrame(raf);
      timeouts.forEach(clearTimeout);
      timeouts.clear();
    };
  }

  // src/scenes/claw.js
  var W4 = 390;
  var toyXf = (side, count) => (count >= 3 ? [0.17, 0.5, 0.83] : [0.25, 0.75])[side];
  var toyW = (count) => W4 * (count >= 3 ? 0.3 : 0.4);
  var clawW = W4 * 0.36;
  var BOTTOM_OFFSET = {
    ItemDucky: 0.339,
    ItemTeddy: 0.493,
    ToyRobot: 0.661,
    ToyDino: 0.574,
    ToyBunny: 0.446,
    ToyUnicorn: 0.652,
    ToyCat: 0.643,
    ToyPenguin: 0.651
  };
  var TOY_KINDS = Object.keys(BOTTOM_OFFSET);
  var BANNER_GREEN4 = [
    "OLDU!",
    "NAKAVT!",
    "BİNİN!",
    "KAZANDIN!",
    "YOLA!",
    "KALK!",
    "PATLADI!",
    "AÇILDI!",
    "SOHBET!",
    "UÇTUN!",
    "YAKALADIN!",
    "TAKILDI!",
    "İŞTE!",
    "MUHTEŞEM!",
    "TATLI!",
    "AFERİN!"
  ];
  function bannerPill4(text, parent, topY = stageSize().H * 0.42) {
    const bg = BANNER_GREEN4.includes(text) ? "rgb(38,166,77)" : text === "SÜRE!" ? "rgb(230,153,31)" : "rgb(209,56,46)";
    const pill = el("div", {
      position: "absolute",
      left: `${W4 / 2}px`,
      top: `${topY}px`,
      transform: "translate(-50%,-50%) scale(0.5)",
      opacity: "0",
      padding: "14px 42px",
      borderRadius: "999px",
      background: bg,
      color: "#fff",
      fontSize: "46px",
      fontWeight: "900",
      whiteSpace: "nowrap",
      boxShadow: "0 8px 12px rgba(0,0,0,0.3)",
      transition: "transform 0.3s cubic-bezier(0.34,1.56,0.64,1), opacity 0.25s",
      pointerEvents: "none",
      zIndex: 45
    }, parent);
    pill.textContent = text;
    const maxW = W4 - 24;
    if (pill.offsetWidth > maxW) {
      pill.style.fontSize = `${Math.max(
        46 * 0.55,
        46 * (maxW - 84) / (pill.offsetWidth - 84)
      )}px`;
    }
    requestAnimationFrame(() => {
      pill.style.transform = "translate(-50%,-50%) scale(1)";
      pill.style.opacity = "1";
    });
    return pill;
  }
  var ClawSim = class {
    constructor() {
      this.x = 0.5;
      this.depth = 0;
      this.theta = 0;
      this.closed = false;
      this.carriedSide = null;
      this.fallingY = null;
      this.time = 0;
      this.grip = 0;
      this.releaseDepth = 0.22;
      this.phase = "sweeping";
      this.targetSide = 0;
      this.vx = 0;
      this.sweepT = Math.random() * 4.2;
      this.prevVx = 0;
      this.omega = 0;
      this.succeed = false;
      this.phaseT = 0;
      this.targetX = 0.5;
      this.onGrab = null;
      this.onWinResolved = null;
      this.onDropResolved = null;
      this.onToyLanded = null;
    }
    // new question: whatever happened last round, the claw is back on patrol
    reset() {
      this.phase = "sweeping";
      this.closed = false;
      this.carriedSide = null;
      this.fallingY = null;
    }
    tap(side, toyX, succeed) {
      if (this.phase !== "sweeping") return;
      this.targetSide = side;
      this.targetX = toyX;
      this.succeed = succeed;
      this.phase = "homing";
      this.phaseT = 0;
    }
    step(dt) {
      switch (this.phase) {
        case "sweeping": {
          this.sweepT += dt;
          const newX = 0.5 + 0.3 * Math.sin(this.sweepT * 2 * Math.PI / 4.2);
          this.vx = (newX - this.x) / dt;
          this.x = newX;
          this.depth = Math.max(0, this.depth - dt / 1.1);
          break;
        }
        case "homing": {
          this.phaseT += dt;
          const ax = (this.targetX - this.x) * 26 - this.vx * 10.5;
          this.vx += ax * dt;
          this.x += this.vx * dt;
          this.depth = Math.min(1, this.depth + dt / 1.15);
          if (this.depth >= 1) {
            this.phase = "grabbing";
            this.phaseT = 0;
            this.closed = true;
            this.vx = 0;
          }
          break;
        }
        case "grabbing": {
          this.phaseT += dt;
          if (this.phaseT >= 0.3) {
            this.carriedSide = this.targetSide;
            this.phase = "lifting";
            this.phaseT = 0;
            this.omega += (11 + Math.random() * 6) * (Math.random() < 0.5 ? 1 : -1);
            this.onGrab?.();
          }
          break;
        }
        case "lifting": {
          this.phaseT += dt;
          this.depth = Math.max(0, this.depth - dt / 1.3);
          if (this.depth <= 0.22) {
            this.phaseT = 0;
            if (this.succeed) {
              this.phase = "won";
              this.onWinResolved?.();
            } else {
              this.carriedSide = null;
              this.releaseDepth = this.depth;
              this.fallingY = 0;
              this.phase = "dropping";
              this.onDropResolved?.();
            }
          }
          break;
        }
        case "won":
          break;
        // hold the pose — KAZANDIN! plays over it
        case "dropping": {
          this.depth = Math.max(0, this.depth - dt / 1.3);
          if (this.fallingY != null) {
            let f = this.fallingY;
            f += dt / 0.55 * (0.35 + 1.9 * f);
            if (f >= 1) {
              this.fallingY = null;
              this.phase = "retracting";
              this.onToyLanded?.();
            } else {
              this.fallingY = f;
            }
          }
          break;
        }
        case "retracting":
          this.depth = Math.max(0, this.depth - dt / 1.3);
          if (this.depth <= 0) this.phase = "parked";
          break;
        case "parked":
          break;
      }
      this.time += dt;
      let accel = (this.vx - this.prevVx) / dt;
      accel = Math.max(-14, Math.min(14, accel));
      this.prevVx = this.vx;
      const damping = this.carriedSide != null ? 6.2 : 3.8;
      this.omega += (-9.5 * this.theta - damping * this.omega + accel * 48) * dt;
      this.theta += this.omega * dt;
      this.theta = Math.max(-12, Math.min(12, this.theta));
      const gripTarget = this.closed ? 1 : 0;
      this.grip += (gripTarget - this.grip) * Math.min(1, dt * 10);
    }
  };
  function claw(engine2) {
    const { H } = stageSize();
    const toyY = H * 0.63;
    const restHeadY = H * 0.28;
    const grabHeadY = H * 0.512;
    const leverPos = { x: W4 * 0.14, y: H * 0.945 };
    const promptCenter = { x: W4 / 2, y: H * 0.175 };
    const verdictY = H * 0.47;
    const count = engine2.skill >= 0.9 ? 3 : 2;
    const toys = [...TOY_KINDS].sort(() => Math.random() - 0.5).slice(0, count);
    const toyXs = toys.map((_, s) => toyXf(s, count));
    const tw = toyW(count);
    const sim = new ClawSim();
    window.__clawSim = sim;
    const slotTilt = toys.map(() => 0);
    let pendingTilt = 0;
    let question = null;
    let locked = false;
    let lockedRT = 2;
    let dealtAt = performance.now();
    let winnerLatched = false;
    let torn = false;
    let nextTimer = 0;
    img("ClawBackground", { position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover" });
    el("div", {
      position: "absolute",
      inset: "0",
      pointerEvents: "none",
      background: "radial-gradient(circle at 50% 50%, transparent 60%, rgba(0,0,0,0.22) 100%)"
    });
    const slotLayer = el("div", { position: "absolute", inset: "0", pointerEvents: "none" });
    const rig = el("div", { position: "absolute", inset: "0", pointerEvents: "none" });
    const fxLayer = el("div", { position: "absolute", inset: "0", pointerEvents: "none" });
    const bodyW = clawW * 0.58;
    const bodyH = bodyW * 298 / 397;
    const armH = clawW * 0.92;
    const armW = armH * 327 / 1041;
    const shoulderDX = bodyW * 0.26;
    const poleW = W4 * 0.022;
    const pole = el("div", {
      position: "absolute",
      top: "-24px",
      width: `${poleW}px`,
      borderRadius: "999px",
      background: "linear-gradient(90deg, #6b7080, #a9adbd, #6b7080)"
    }, rig);
    const carriedImg = img(toys[0], {
      position: "absolute",
      width: `${tw}px`,
      display: "none",
      transform: "translate(-50%,-50%)"
    }, rig);
    const carriedTag = tag("", rig);
    carriedTag.style.display = "none";
    const armL = img("ClawArm", {
      position: "absolute",
      width: `${armW}px`,
      height: `${armH}px`,
      transformOrigin: "78% 5%"
    }, rig);
    const armRWrap = el("div", {
      position: "absolute",
      width: `${armW}px`,
      height: `${armH}px`,
      transformOrigin: "22% 5%"
    }, rig);
    img("ClawArm", { width: "100%", height: "100%", transform: "scaleX(-1)" }, armRWrap);
    const body = img("ClawBody", {
      position: "absolute",
      width: `${bodyW}px`,
      height: `${bodyH}px`
    }, rig);
    const slotImgs = toys.map((kind, side) => img(kind, {
      position: "absolute",
      width: `${tw}px`,
      left: `${W4 * toyXs[side]}px`,
      top: `${toyY}px`,
      transform: "translate(-50%,-50%)"
    }, slotLayer));
    let slotTags = [];
    const leverW = W4 * 0.1;
    const leverH = leverW * 894 / 377;
    const lever = img("ClawLever", {
      position: "absolute",
      width: `${leverW}px`,
      height: `${leverH}px`,
      left: `${leverPos.x - leverW / 2}px`,
      top: `${leverPos.y - leverH}px`,
      transformOrigin: "50% 100%",
      pointerEvents: "none"
    });
    let promptCard = null;
    let fallImg = null, fallTag = null;
    let hearts = heartsRow(engine2.lives, engine2.startingLives);
    const pauseBtn = pauseButton();
    const unsub = engine2.onChange(() => {
      if (torn) return;
      hearts.remove();
      hearts = heartsRow(engine2.lives, engine2.startingLives);
      if (winnerLatched) hearts.style.display = "none";
    });
    function clawPickSide(x, vx, xs) {
      let nearest = 0;
      for (let i = 1; i < xs.length; i++) {
        if (Math.abs(xs[i] - x) < Math.abs(xs[nearest] - x)) nearest = i;
      }
      let directional;
      if (vx > 0.02) {
        directional = xs.findIndex((v) => v > x + 1e-3);
        if (directional === -1) directional = xs.length - 1;
      } else if (vx < -0.02) {
        directional = xs.length - 1;
        while (directional > 0 && xs[directional] >= x - 1e-3) directional--;
      } else {
        directional = nearest;
      }
      if (Math.abs(xs[nearest] - x) < 0.13) return nearest;
      if (Math.abs(xs[directional] - x) > 0.45) return nearest;
      return directional;
    }
    const catcher = el("div", { position: "absolute", inset: "0", zIndex: 20, cursor: "pointer" });
    catcher.addEventListener("pointerdown", () => {
      if (locked || engine2.paused || sim.phase !== "sweeping" || !question) return;
      const side = clawPickSide(sim.x, sim.vx, toyXs);
      locked = true;
      lockedRT = (performance.now() - dealtAt) / 1e3;
      Sound.play("tap");
      Haptics.light();
      sim.tap(side, toyXs[side], side === question.correctIndex);
    });
    function tag(value, parent) {
      const t = el("div", {
        position: "absolute",
        transform: "translate(-50%,-50%)",
        padding: "7px 18px",
        borderRadius: "12px",
        background: "#faf5e6",
        border: "2px solid rgba(115,89,64,0.35)",
        boxShadow: "0 4px 6px rgba(0,0,0,0.3)",
        fontSize: "30px",
        fontWeight: "900",
        color: "#33291f",
        fontVariantNumeric: "tabular-nums",
        whiteSpace: "nowrap"
      }, parent);
      t.textContent = value;
      return t;
    }
    function deal() {
      fxLayer.innerHTML = "";
      fallImg = fallTag = null;
      slotTags.forEach((t) => t.remove());
      question = engine2.makeChoiceQuestion(count);
      locked = false;
      dealtAt = performance.now();
      sim.reset();
      promptCard = el("div", {
        position: "absolute",
        left: `${promptCenter.x}px`,
        top: `${promptCenter.y}px`,
        transform: "translate(-50%,-50%)",
        padding: "10px 20px",
        borderRadius: "12px",
        background: "#faf5e6",
        border: "2px solid rgba(115,89,64,0.35)",
        boxShadow: "0 5px 6px rgba(0,0,0,0.3)",
        fontSize: "34px",
        fontWeight: "900",
        color: "#33291f",
        fontVariantNumeric: "tabular-nums",
        whiteSpace: "nowrap"
      }, fxLayer);
      promptCard.textContent = `${question.promptText} = ?`;
      slotTags = toys.map((kind, side) => tag(question.options[side], slotLayer));
    }
    function showMiss(side) {
      const mark = el("div", {
        position: "absolute",
        left: `${W4 * toyXs[side]}px`,
        top: `${verdictY}px`,
        transform: "translate(-50%,-50%) scale(0.3)",
        fontSize: "64px",
        fontWeight: "900",
        color: "#d9302c",
        textShadow: "0 3px 6px rgba(0,0,0,0.4)",
        transition: "transform 0.25s cubic-bezier(0.34,1.56,0.64,1)"
      }, fxLayer);
      mark.textContent = "O";
      requestAnimationFrame(() => mark.style.transform = "translate(-50%,-50%) scale(1)");
    }
    let celebrationRays = null;
    function showCelebration(kind) {
      winnerLatched = true;
      hearts.style.display = "none";
      pauseBtn.style.display = "none";
      const overlay = el("div", { position: "absolute", inset: "0", pointerEvents: "none", zIndex: 25 });
      el("div", {
        position: "absolute",
        inset: "0",
        backdropFilter: "blur(14px)",
        WebkitBackdropFilter: "blur(14px)",
        background: "rgba(255,219,140,0.78)"
      }, overlay);
      el("div", {
        position: "absolute",
        left: `${W4 / 2}px`,
        top: `${H * 0.42}px`,
        width: "540px",
        height: "540px",
        transform: "translate(-50%,-50%)",
        borderRadius: "50%",
        background: "radial-gradient(circle, rgba(255,236,170,0.9) 0%, rgba(255,236,170,0.4) 45%, transparent 70%)"
      }, overlay);
      celebrationRays = el("div", {
        position: "absolute",
        left: `${W4 / 2}px`,
        top: `${H * 0.42}px`,
        width: "620px",
        height: "620px",
        borderRadius: "50%",
        opacity: "0.65",
        background: "repeating-conic-gradient(rgba(255,224,120,0.75) 0deg 11deg, transparent 11deg 30deg)",
        WebkitMaskImage: "radial-gradient(circle, black 0%, transparent 68%)",
        maskImage: "radial-gradient(circle, black 0%, transparent 68%)"
      }, overlay);
      const prize = img(kind, {
        position: "absolute",
        left: `${W4 / 2}px`,
        top: `${H * 0.42}px`,
        width: `${W4 * 0.62}px`,
        transform: "translate(-50%,-50%) scale(0.1)",
        opacity: "0",
        filter: "drop-shadow(0 12px 18px rgba(0,0,0,0.35))",
        transition: "transform 0.45s cubic-bezier(0.34,1.7,0.64,1), opacity 0.2s"
      }, overlay);
      requestAnimationFrame(() => {
        prize.style.transform = "translate(-50%,-50%) scale(1)";
        prize.style.opacity = "1";
      });
      bannerPill4("KAZANDIN!", overlay, H * 0.82);
    }
    sim.onGrab = () => {
      Sound.play("claw-grab");
      Haptics.light();
    };
    sim.onWinResolved = () => {
      engine2.answered(true, lockedRT);
      engine2.wonPrize(toys[sim.targetSide]);
      showCelebration(toys[sim.targetSide]);
      engine2.finishGame({ won: true, bannerText: "KAZANDIN!" });
    };
    sim.onDropResolved = () => {
      Sound.play("fumble");
      pendingTilt = (10 + Math.random() * 9) * (Math.random() < 0.5 ? 1 : -1);
      engine2.answered(false, lockedRT);
      showMiss(sim.targetSide);
    };
    sim.onToyLanded = () => {
      slotTilt[sim.targetSide] = pendingTilt;
      Sound.play("thud");
      Haptics.light();
      nextTimer = setTimeout(() => {
        if (!torn && engine2.phase === "playing" && !engine2.runEnding) {
          engine2.finishGame({ won: false, bannerText: null });
        }
      }, 900);
    };
    function render() {
      const x = W4 * sim.x;
      const headY = restHeadY + sim.depth * (grabHeadY - restHeadY);
      const shoulderY = headY + bodyH * 0.26;
      const armAngle = 36 - sim.grip * 28;
      rig.style.transformOrigin = `${x}px 0px`;
      rig.style.transform = `rotate(${sim.theta}deg)`;
      const poleH = Math.max(1, headY - bodyH * 0.3 + 24);
      pole.style.left = `${x - poleW / 2}px`;
      pole.style.height = `${poleH}px`;
      armL.style.left = `${x - shoulderDX - armW * 0.78}px`;
      armL.style.top = `${shoulderY - armH * 0.05}px`;
      armL.style.transform = `rotate(${armAngle}deg)`;
      armRWrap.style.left = `${x + shoulderDX - armW * 0.22}px`;
      armRWrap.style.top = `${shoulderY - armH * 0.05}px`;
      armRWrap.style.transform = `rotate(${-armAngle}deg)`;
      body.style.left = `${x - bodyW / 2}px`;
      body.style.top = `${headY - bodyH / 2}px`;
      if (sim.carriedSide != null) {
        const side = sim.carriedSide;
        const cy = shoulderY + armH * 0.52;
        carriedImg.src = `assets/img/${toys[side]}.png`;
        carriedImg.style.display = "block";
        carriedImg.style.left = `${x}px`;
        carriedImg.style.top = `${cy}px`;
        if (question) {
          carriedTag.textContent = question.options[side];
          carriedTag.style.display = "block";
          carriedTag.style.left = `${x}px`;
          carriedTag.style.top = `${cy + tw * BOTTOM_OFFSET[toys[side]]}px`;
        }
      } else {
        carriedImg.style.display = "none";
        carriedTag.style.display = "none";
      }
      for (let side = 0; side < count; side++) {
        const held = sim.carriedSide === side && sim.targetSide === side || sim.fallingY != null && sim.targetSide === side;
        const bob = Math.sin(sim.time * 1.5 + side * 2.3) * 4;
        const im = slotImgs[side];
        im.style.top = `${toyY + bob}px`;
        im.style.transform = `translate(-50%,-50%) rotate(${slotTilt[side]}deg)`;
        im.style.opacity = held ? "0" : "1";
        const t = slotTags[side];
        if (t) {
          t.style.left = `${W4 * toyXs[side]}px`;
          t.style.top = `${toyY + tw * BOTTOM_OFFSET[toys[side]] + bob}px`;
          t.style.opacity = held ? "0" : "1";
        }
      }
      if (sim.fallingY != null) {
        const f = sim.fallingY;
        const side = sim.targetSide;
        const releaseHead = restHeadY + sim.releaseDepth * (grabHeadY - restHeadY);
        const releaseY = releaseHead + clawW * 0.7;
        const fallY = releaseY + (toyY - releaseY) * f;
        if (!fallImg) {
          fallImg = img(toys[side], {
            position: "absolute",
            width: `${tw}px`,
            left: `${W4 * toyXs[side]}px`
          }, fxLayer);
          fallTag = tag(question ? question.options[side] : "", fxLayer);
          fallTag.style.left = `${W4 * toyXs[side]}px`;
        }
        fallImg.style.top = `${fallY}px`;
        fallImg.style.transform = `translate(-50%,-50%) rotate(${pendingTilt * f}deg)`;
        fallTag.style.top = `${fallY + tw * BOTTOM_OFFSET[toys[side]]}px`;
      } else if (fallImg) {
        fallImg.remove();
        fallTag.remove();
        fallImg = fallTag = null;
      }
      const lean = Math.max(-22, Math.min(22, sim.vx * 60));
      lever.style.transform = `rotate(${lean}deg)`;
      if (celebrationRays) celebrationRays.style.transform = `translate(-50%,-50%) rotate(${sim.time * 26}deg)`;
    }
    const DT3 = 1 / 60;
    let raf = 0, last = performance.now(), acc = 0;
    function frame(now) {
      raf = requestAnimationFrame(frame);
      const elapsed = Math.min(0.25, (now - last) / 1e3);
      last = now;
      if (!engine2.paused) {
        acc += elapsed;
        while (acc >= DT3) {
          sim.step(DT3);
          acc -= DT3;
        }
      } else {
        acc = 0;
      }
      render();
    }
    deal();
    render();
    raf = requestAnimationFrame(frame);
    return () => {
      torn = true;
      cancelAnimationFrame(raf);
      clearTimeout(nextTimer);
      unsub();
    };
  }

  // src/scenes/train.js
  var W5 = 390;
  var spacing = W5 * 0.97;
  var flatbedW = W5 * 0.9;
  var engineW = W5 * 0.86;
  var wheelD = W5 * 0.18;
  var cargoW = W5 * 0.84;
  var flatbedX = (n) => -(engineW / 2 + W5 * 0.02 + flatbedW / 2 + (n - 1) * spacing);
  var chipX2 = (i) => W5 * [0.22, 0.5, 0.78][i];
  var CARD_W = 212;
  var CARD_H = 56;
  var CARD_R = 12;
  var CARGO_KINDS = ["passenger", "toys", "parcels"];
  var SKINS = {
    rail: {
      sfx: "train",
      engineImage: "TrainEngine",
      engineAspect: 577 / 874,
      engineFacesLeft: true,
      engineWheelXs: [-0.16, 0.2],
      engineWheelsInFront: false,
      chassisImage: "TrainFlatbed",
      chassisAspect: 102 / 1412,
      bedAspect: 102 / 1412,
      wheelImage: "TrainWheel",
      trackImage: "TrainTrack",
      fgImage: "FgCrossing",
      smokeXFactor: 0.3,
      couplingYFactor: 0.72,
      hillsImage: "ParallaxHills",
      scenerySprites: [
        "FgTree",
        "SceneryBarn",
        "FgTree",
        "SceneryCottage",
        "FgTree",
        "SceneryStation"
      ],
      skyColors: ["#4d94ed", "#99d1f7", "#f7f0d1"],
      groundColors: ["#a1cc61", "#69a64a"],
      cargo: {
        passenger: { image: "TrainCarriagePassenger", aspect: 1264 / 600 },
        toys: { image: "TrainCarriageToys", aspect: 958 / 635 },
        parcels: { image: "TrainCarriageParcels", aspect: 959 / 641 }
      }
    },
    road: {
      sfx: "truck",
      engineImage: "TruckCab",
      engineAspect: 656 / 957,
      engineFacesLeft: false,
      // front wheel in the front arch; dual bogie in the rear arch — drawn
      // OVER the cab so the tyres read inside the arches
      engineWheelXs: [-0.42, -0.22, 0.19],
      engineWheelsInFront: true,
      // full image includes the undercarriage hanging below the 37px bed rail
      chassisImage: "TrailerChassis",
      chassisAspect: 139 / 1293,
      bedAspect: 37 / 1293,
      wheelImage: "TruckWheel",
      trackImage: "RoadStrip",
      fgImage: "FgRoadSign",
      smokeXFactor: -0.3,
      // exhaust stack behind the cab
      couplingYFactor: 0.99,
      // drawbar meets the bed rail
      // the road train runs the Japanese countryside
      hillsImage: "JapanHills",
      scenerySprites: [
        "SakuraTree",
        "SceneryPagoda",
        "SakuraTree",
        "SceneryTorii",
        "SakuraTree",
        "SceneryMinka"
      ],
      skyColors: ["#579af0", "#a3d4f7", "#fcebdb"],
      groundColors: ["#8cc466", "#599c4d"],
      cargo: {
        // the road train shares the rail containers; only the tanker is
        // truck-specific
        passenger: { image: "TrailerTanker", aspect: 1229 / 543 },
        toys: { image: "TrainCarriageToys", aspect: 958 / 635 },
        parcels: { image: "TrainCarriageParcels", aspect: 959 / 641 }
      }
    }
  };
  var isTree = (s) => s === "FgTree" || s === "SakuraTree";
  var BANNER_GREEN5 = [
    "OLDU!",
    "NAKAVT!",
    "BİNİN!",
    "KAZANDIN!",
    "YOLA!",
    "KALK!",
    "PATLADI!",
    "AÇILDI!",
    "SOHBET!",
    "UÇTUN!",
    "YAKALADIN!",
    "TAKILDI!",
    "İŞTE!",
    "MUHTEŞEM!",
    "TATLI!",
    "AFERİN!"
  ];
  function bannerPill5(text, parent, topY = stageSize().H * 0.42) {
    const bg = BANNER_GREEN5.includes(text) ? "rgb(38,166,77)" : text === "SÜRE!" ? "rgb(230,153,31)" : "rgb(209,56,46)";
    const pill = el("div", {
      position: "absolute",
      left: `${W5 / 2}px`,
      top: `${topY}px`,
      transform: "translate(-50%,-50%) scale(0.5)",
      opacity: "0",
      padding: "14px 42px",
      borderRadius: "999px",
      background: bg,
      color: "#fff",
      fontSize: "46px",
      fontWeight: "900",
      whiteSpace: "nowrap",
      boxShadow: "0 8px 12px rgba(0,0,0,0.3)",
      transition: "transform 0.3s cubic-bezier(0.34,1.56,0.64,1), opacity 0.25s",
      pointerEvents: "none",
      zIndex: 45
    }, parent);
    pill.textContent = text;
    const maxW = W5 - 24;
    if (pill.offsetWidth > maxW) {
      pill.style.fontSize = `${Math.max(
        46 * 0.55,
        46 * (maxW - 84) / (pill.offsetWidth - 84)
      )}px`;
    }
    requestAnimationFrame(() => {
      pill.style.transform = "translate(-50%,-50%) scale(1)";
      pill.style.opacity = "1";
    });
    return pill;
  }
  function hash01(k, salt) {
    let x = Math.imul(k, 2654435761) + salt * 40503 >>> 0;
    x ^= x >>> 16;
    x = Math.imul(x, 73244475) >>> 0;
    x ^= x >>> 16;
    return x % 1e4 / 1e4;
  }
  var easeOutCubic = (p) => 1 - Math.pow(1 - p, 3);
  var easeInOutCubic = (p) => p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
  function train(engine2) {
    return playTrain(engine2, SKINS.rail, false);
  }
  function roadTrain(engine2) {
    return playTrain(engine2, SKINS.road, true);
  }
  function playTrain(engine2, skin, isRoad) {
    const { H } = stageSize();
    const horizonY = H * 0.505;
    const trackY = H * 0.715;
    const chipY = H * 0.835;
    const table = pickTrainTable(engine2);
    const startN = isRoad ? 7 : engine2.skill >= 0.5 ? 4 : 1;
    const keypadMode = engine2.skill >= 1;
    const oneChance = engine2.skill >= 0.9;
    const limit = Math.max(5.4, 13.8 - 1.2 * engine2.round);
    const NQ = engine2.targetCorrect;
    const lastN = startN + NQ - 1;
    const wheelR = wheelD / 2;
    const bedH = flatbedW * skin.bedAspect;
    const fullH = flatbedW * skin.chassisAspect;
    const bedTop = Math.min(-wheelR * 1.45 - bedH, -wheelD - W5 * 0.012);
    const engineH = engineW * skin.engineAspect;
    let gt = 0;
    let focusN = -0.6;
    let panAnim = null;
    let panning = true;
    let revealToken = 0;
    let question = null;
    let removed = /* @__PURE__ */ new Set();
    let locked = false;
    let timerArmed = false;
    let timeRemaining = limit;
    let armedAt = 0;
    let codeEntry = "";
    const landed = /* @__PURE__ */ new Set();
    const missed = /* @__PURE__ */ new Set();
    const tasks = [];
    const schedule = (delay, fn) => tasks.push({ at: gt + delay, fn });
    const root = el("div", { position: "absolute", inset: "0", overflow: "hidden" });
    root.dataset.bleed = "paint";
    root.dataset.sky = skin.skyColors.join("|");
    root.dataset.ground = skin.groundColors.join("|");
    root.dataset.hills = `assets/img/${skin.hillsImage}.png`;
    root.dataset.horizon = String(horizonY);
    root.dataset.hillTop = String(horizonY + 2 - W5 * 0.57);
    root.dataset.hillH = String(W5 * 0.57);
    el("div", {
      position: "absolute",
      inset: "0",
      background: `linear-gradient(${skin.skyColors[0]} 0%, ${skin.skyColors[1]} 55%, ${skin.skyColors[2]} 100%)`
    }, root);
    el("div", {
      position: "absolute",
      left: `${W5 * 0.87 - W5 * 0.15}px`,
      top: `${H * 0.185 - W5 * 0.15}px`,
      width: `${W5 * 0.3}px`,
      height: `${W5 * 0.3}px`,
      borderRadius: "50%",
      background: "rgba(255,235,153,0.45)",
      filter: "blur(16px)"
    }, root);
    el("div", {
      position: "absolute",
      left: `${W5 * 0.87 - W5 * 0.085}px`,
      top: `${H * 0.185 - W5 * 0.085}px`,
      width: `${W5 * 0.17}px`,
      height: `${W5 * 0.17}px`,
      borderRadius: "50%",
      background: "#ffed9e"
    }, root);
    const cloudEls = [0, 1, 2].map((i) => img("ParallaxCloud", {
      position: "absolute",
      left: "0",
      top: "0",
      width: `${W5 * [0.32, 0.22, 0.27][i]}px`,
      opacity: "0.92"
    }, root));
    const hills = tilingStrip(root, skin.hillsImage, W5 * 0.57, horizonY + 2);
    const sceneryC = el("div", { position: "absolute", inset: "0" }, root);
    const sceneryPool = /* @__PURE__ */ new Map();
    el("div", {
      position: "absolute",
      left: "0",
      right: "0",
      top: `${horizonY}px`,
      height: `${H - horizonY}px`,
      background: `linear-gradient(${skin.groundColors[0]}, ${skin.groundColors[1]})`
    }, root);
    const track = tilingStrip(root, skin.trackImage, W5 * 0.16, trackY + W5 * 0.058);
    const trainC = el("div", { position: "absolute", left: "0", top: "0" }, root);
    const couplings = [];
    for (let n = 0; n < NQ; n++) {
      const x = n === 0 ? -(engineW / 2 + W5 * 0.01) : flatbedX(n) - spacing / 2;
      const bar = el("div", {
        position: "absolute",
        left: `${x - W5 * 0.06}px`,
        top: `${-W5 * 9e-3}px`,
        width: `${W5 * 0.12}px`,
        height: `${W5 * 0.018}px`,
        borderRadius: "999px",
        background: "#3d332b"
      }, trainC);
      couplings.push(bar);
    }
    const engAsm = el("div", { position: "absolute", left: "0", top: "0" }, trainC);
    const smokeEls = [0, 1, 2].map(() => img("FxPuff", {
      position: "absolute",
      left: "0",
      top: "0",
      opacity: "0"
    }, engAsm));
    const makeWheel = (parent, cx) => img(skin.wheelImage, {
      position: "absolute",
      left: `${cx - wheelR}px`,
      top: `${-wheelD}px`,
      width: `${wheelD}px`,
      height: `${wheelD}px`
    }, parent);
    const engWheels = [];
    if (!skin.engineWheelsInFront) {
      skin.engineWheelXs.forEach((f) => engWheels.push(makeWheel(engAsm, engineW * f)));
    }
    const engBody = img(skin.engineImage, {
      position: "absolute",
      left: `${-engineW / 2}px`,
      top: `${-wheelR * 0.55 - engineH}px`,
      width: `${engineW}px`,
      height: `${engineH}px`
    }, engAsm);
    if (skin.engineWheelsInFront) {
      skin.engineWheelXs.forEach((f) => engWheels.push(makeWheel(engAsm, engineW * f)));
    }
    const beds = [];
    for (let slot = 1; slot <= NQ; slot++) {
      const asm = el("div", { position: "absolute", left: "0", top: "0" }, trainC);
      asm.style.transform = `translateX(${flatbedX(slot)}px)`;
      const wL = makeWheel(asm, -flatbedW * 0.28);
      const wR = makeWheel(asm, flatbedW * 0.28);
      const body = el("div", { position: "absolute", left: "0", top: "0" }, asm);
      img(skin.chassisImage, {
        position: "absolute",
        left: `${-flatbedW / 2}px`,
        top: `${bedTop}px`,
        width: `${flatbedW}px`,
        height: `${fullH}px`
      }, body);
      const cargoHolder = el("div", { position: "absolute", left: "0", top: "0" }, body);
      const card = el("div", {
        position: "absolute",
        left: `${-CARD_W / 2}px`,
        top: `${bedTop - W5 * 0.17 - CARD_H / 2}px`,
        width: `${CARD_W}px`,
        height: `${CARD_H}px`,
        borderRadius: `${CARD_R}px`,
        background: "#faf5e6",
        border: "2px solid rgba(115,89,64,0.35)",
        boxSizing: "border-box",
        boxShadow: "0 5px 6px rgba(0,0,0,0.3)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: "26px",
        fontWeight: "900",
        color: "#33291f",
        fontVariantNumeric: "tabular-nums",
        whiteSpace: "nowrap"
      }, body);
      const label = el("span", {}, card);
      const ring = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      Object.assign(ring.style, {
        position: "absolute",
        left: "-4px",
        top: "-4px",
        width: `${CARD_W + 8}px`,
        height: `${CARD_H + 8}px`,
        overflow: "visible",
        display: "none",
        pointerEvents: "none"
      });
      ring.setAttribute("viewBox", `0 0 ${CARD_W + 8} ${CARD_H + 8}`);
      const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      rect.setAttribute("x", "2");
      rect.setAttribute("y", "2");
      rect.setAttribute("width", String(CARD_W + 4));
      rect.setAttribute("height", String(CARD_H + 4));
      rect.setAttribute("rx", String(CARD_R));
      rect.setAttribute("fill", "none");
      rect.setAttribute("stroke-width", "5");
      rect.setAttribute("stroke-linecap", "round");
      rect.setAttribute("pathLength", "100");
      ring.appendChild(rect);
      card.appendChild(ring);
      beds.push({ asm, wheels: [wL, wR], body, cargoHolder, card, label, ring, rect });
    }
    const fgProp = img(skin.fgImage, {
      position: "absolute",
      left: "0",
      top: "0",
      height: `${H * 0.46}px`,
      filter: "blur(1.2px)",
      pointerEvents: "none"
    }, root);
    el("div", {
      position: "absolute",
      inset: "0",
      pointerEvents: "none",
      background: `radial-gradient(circle ${W5 * 0.95}px at ${W5 * 0.87}px ${H * 0.16}px, rgba(255,217,115,0.20), transparent 70%)`
    }, root);
    el("div", {
      position: "absolute",
      inset: "0",
      pointerEvents: "none",
      background: `radial-gradient(circle ${W5 * 1.05}px at 50% 52%, transparent 62%, rgba(0,0,0,0.16) 100%)`
    }, root);
    const chipsLayer = el("div", { position: "absolute", inset: "0", zIndex: "20", pointerEvents: "none" });
    const markLayer = el("div", { position: "absolute", inset: "0", zIndex: "30", pointerEvents: "none" });
    let chipEls = [];
    const keypad = keypadMode ? buildKeypad() : null;
    const onKey = (e) => {
      if (e.key >= "0" && e.key <= "9") tapDigit(Number(e.key));
      else if (e.key === "Backspace") tapBackspace();
      else if (e.key === "Enter") codeSubmit();
    };
    if (keypadMode) window.addEventListener("keydown", onKey);
    let bannerNode = null;
    let hearts = heartsRow(engine2.lives, engine2.startingLives);
    pauseButton();
    const pauseLayer = el("div", {
      position: "absolute",
      inset: "0",
      background: "rgba(0,0,0,0.55)",
      display: "none",
      zIndex: "60",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      gap: "18px"
    });
    const pTitle = el("div", {
      fontSize: "40px",
      fontWeight: "900",
      color: "#fff",
      textShadow: "0 3px 6px rgba(0,0,0,0.5)",
      marginBottom: "10px"
    }, pauseLayer);
    pTitle.textContent = "DURDU";
    const pauseBtn = (text, bg) => {
      const b = el("button", {
        width: "240px",
        padding: "15px 0",
        borderRadius: "999px",
        border: "none",
        background: bg,
        color: "#fff",
        fontSize: "22px",
        fontWeight: "900",
        fontFamily: "inherit",
        cursor: "pointer",
        boxShadow: "0 5px 8px rgba(0,0,0,0.3)"
      }, pauseLayer);
      b.textContent = text;
      return b;
    };
    pauseBtn("RESUME \u25B6", "#d94d26").onclick = () => {
      Sound.play("tap");
      engine2.setPaused(false);
    };
    pauseBtn("BAŞTAN", "rgba(255,255,255,0.22)").onclick = () => {
      engine2.setPaused(false);
      engine2.backToTitle();
    };
    const unsub = engine2.onChange(() => {
      const fresh = heartsRow(engine2.lives, engine2.startingLives);
      hearts.replaceWith(fresh);
      hearts = fresh;
      if (engine2.banner && !bannerNode) {
        bannerNode = bannerPill5(engine2.banner);
      } else if (!engine2.banner && bannerNode) {
        bannerNode.remove();
        bannerNode = null;
      }
      pauseLayer.style.display = engine2.paused ? "flex" : "none";
    });
    Sound.play(skin.sfx, 0.22);
    spawnQuestion(startN, true);
    pan(1, { delay: 0, dur: 1.9, easeOut: true });
    function spawnQuestion(n, first = false) {
      if (engine2.phase !== "playing" && !first) return;
      removed = /* @__PURE__ */ new Set();
      codeEntry = "";
      locked = false;
      timerArmed = false;
      timeRemaining = limit;
      armedAt = gt;
      engine2.lastFact = { a: table, b: n };
      const correct = n * table;
      const pool = [(n + 1) * table, correct + 1, correct - 1, correct + 2, correct - 2];
      if (n > 1) pool.splice(1, 0, (n - 1) * table);
      const distractors = [];
      for (const c of pool) {
        if (c > 0 && c !== correct && !distractors.includes(c)) {
          distractors.push(c);
          if (distractors.length === 2) break;
        }
      }
      const options = shuffle2([correct, ...distractors]);
      question = { n, options, correctIndex: options.indexOf(correct) };
      buildChips();
      updateCards();
      if (!first) {
        const slot = n - startN + 1;
        if (slot !== focusN) pan(slot, { delay: 0.1 });
        else {
          panning = false;
          runReveal();
        }
      }
    }
    function pan(to, { delay = 0.1, dur = 1.6, easeOut = false } = {}) {
      panning = true;
      revealToken += 1;
      schedule(delay, () => {
        panAnim = { from: focusN, to, start: gt, dur, easeOut };
      });
      schedule(delay + Math.max(0, dur - 0.8), () => {
        panning = false;
        if (question) runReveal();
      });
    }
    function runReveal() {
      const token = ++revealToken;
      if (keypadMode) {
        schedule(0.2, () => {
          if (revealToken !== token || !question) return;
          showKeypad(true);
          armTimer();
        });
        return;
      }
      for (let step = 1; step <= 3; step++) {
        schedule(0.18 * step, () => {
          if (revealToken !== token || !question) return;
          revealChip(step - 1);
          if (step === 3) armTimer();
        });
      }
    }
    function armTimer() {
      if (!question || timerArmed) return;
      timerArmed = true;
      armedAt = gt;
    }
    function submitChip(i) {
      if (locked || engine2.paused || panning || !question) return;
      const c = chipEls[i];
      if (!c || !c.revealed || removed.has(i)) return;
      Sound.play("tap");
      const rt = Math.max(0.05, gt - armedAt);
      if (i === question.correctIndex) {
        landCargo(question, rt, i);
      } else {
        engine2.answered(false, rt, { a: table, b: question.n });
        showMark(false, chipX2(i));
        removed.add(i);
        puffChipAway(i);
        if (engine2.lives <= 0 || engine2.phase !== "playing") return;
        if (oneChance) missCarriage(question);
      }
    }
    function landCargo(q, rt, tappedIndex) {
      locked = true;
      timerArmed = false;
      engine2.answered(true, rt, { a: table, b: q.n });
      showMark(true, keypadMode ? chipX2(1) : chipX2(tappedIndex));
      landed.add(q.n);
      dropCargo(q.n - startN + 1);
      punchCard(q.n - startN + 1);
      question = null;
      hideAnswers();
      updateCards();
      if (q.n >= lastN) {
        schedule(1.2, finishSequence);
        return;
      }
      schedule(0.7, () => {
        if (engine2.phase === "playing" && !engine2.banner) spawnQuestion(q.n + 1);
      });
    }
    function missCarriage(q) {
      locked = true;
      timerArmed = false;
      missed.add(q.n);
      question = null;
      hideAnswers();
      updateCards();
      if (q.n >= lastN) {
        schedule(1.2, finishSequence);
        return;
      }
      schedule(1.2, () => {
        if (engine2.phase === "playing" && !engine2.banner) spawnQuestion(q.n + 1);
      });
    }
    function onTimeout() {
      const q = question;
      if (!q || locked) return;
      locked = true;
      timerArmed = false;
      engine2.answered(false, limit, { a: table, b: q.n });
      showMark(false, keypadMode ? chipX2(1) : chipX2(q.correctIndex));
      if (engine2.lives <= 0 || engine2.phase !== "playing") return;
      locked = false;
      missCarriage(q);
    }
    function finishSequence() {
      if (engine2.phase !== "playing") return;
      pan(NQ + 1.7, { delay: 0.1 });
      engine2.finishGame({ won: true, bannerText: "OLDU!" });
    }
    function pickTrainTable(engine3) {
      const cap = engine3.tableCap;
      if (cap <= 3 || Math.random() < 0.4) return cap;
      return 3 + Math.floor(Math.random() * (cap - 3));
    }
    function buildKeypad() {
      const panel = el("div", {
        position: "absolute",
        left: "50%",
        top: `${H * 0.615}px`,
        transform: "translate(-50%, 60px)",
        opacity: "0",
        display: "grid",
        gridTemplateColumns: "repeat(3, 92px)",
        gap: "10px",
        zIndex: "20",
        transition: "transform 0.35s cubic-bezier(0.3,1.3,0.5,1), opacity 0.25s",
        pointerEvents: "none"
      });
      const keys = [1, 2, 3, 4, 5, 6, 7, 8, 9, "\u232B", 0, "\u21B5"];
      for (const k of keys) {
        const enter = k === "\u21B5";
        const b = el("button", {
          height: "52px",
          borderRadius: "14px",
          border: "3px solid #d9b359",
          background: enter ? "rgb(38,158,77)" : "#fcf2db",
          fontSize: "24px",
          fontWeight: "900",
          color: enter ? "#fff" : "#4d2914",
          fontFamily: "inherit",
          cursor: "pointer",
          boxShadow: "0 3px 5px rgba(0,0,0,0.25)"
        }, panel);
        b.textContent = String(k);
        b.onclick = () => {
          if (k === "\u232B") tapBackspace();
          else if (k === "\u21B5") codeSubmit();
          else tapDigit(k);
        };
      }
      return panel;
    }
    function tapDigit(d) {
      if (locked || engine2.paused || panning || !question) return;
      Sound.play("key");
      if (codeEntry.length >= 3) return;
      codeEntry += String(d);
      Haptics.light();
      updateCards();
    }
    function tapBackspace() {
      if (locked || engine2.paused || panning || !question) return;
      Sound.play("key");
      if (codeEntry === "") return;
      codeEntry = codeEntry.slice(0, -1);
      Haptics.light();
      updateCards();
    }
    function codeSubmit() {
      if (locked || engine2.paused || panning || !question || codeEntry === "") return;
      Sound.play("tap");
      const q = question;
      const rt = Math.max(0.05, gt - armedAt);
      if (parseInt(codeEntry, 10) === q.n * table) {
        codeEntry = "";
        landCargo(q, rt, 1);
      } else {
        codeEntry = "";
        updateCards();
        engine2.answered(false, rt, { a: table, b: q.n });
        showMark(false, chipX2(1));
        if (engine2.lives <= 0 || engine2.phase !== "playing") return;
        missCarriage(q);
      }
    }
    function showKeypad(on) {
      if (!keypad) return;
      keypad.style.pointerEvents = on ? "auto" : "none";
      keypad.style.transform = on ? "translate(-50%, 0)" : "translate(-50%, 60px)";
      keypad.style.opacity = on ? "1" : "0";
    }
    function buildChips() {
      if (keypadMode) return;
      chipsLayer.innerHTML = "";
      chipEls = question.options.map((value, i) => {
        const btn = el("button", {
          position: "absolute",
          left: `${chipX2(i) - W5 * 0.12}px`,
          top: `${chipY - H * 0.0375}px`,
          width: `${W5 * 0.24}px`,
          height: `${H * 0.075}px`,
          borderRadius: "18px",
          border: "4px solid #d9b359",
          background: "#fcf2db",
          fontSize: "30px",
          fontWeight: "900",
          color: "#4d2914",
          fontFamily: "inherit",
          cursor: "pointer",
          pointerEvents: "none",
          boxShadow: "0 5px 8px rgba(0,0,0,0.3)",
          transform: "scale(0.3)",
          opacity: "0",
          transition: "transform 0.3s cubic-bezier(0.34,1.56,0.64,1), opacity 0.2s"
        }, chipsLayer);
        btn.textContent = String(value);
        btn.onclick = () => submitChip(i);
        return { btn, revealed: false };
      });
    }
    function revealChip(i) {
      const c = chipEls[i];
      if (!c) return;
      c.revealed = true;
      c.btn.style.pointerEvents = "auto";
      c.btn.style.transform = "scale(1)";
      c.btn.style.opacity = "1";
    }
    function puffChipAway(i) {
      const c = chipEls[i];
      if (!c) return;
      c.btn.style.pointerEvents = "none";
      c.btn.style.transform = "scale(0.1)";
      c.btn.style.opacity = "0";
    }
    function hideAnswers() {
      chipEls.forEach((c, i) => {
        if (!removed.has(i)) puffChipAway(i);
      });
      chipEls = [];
      showKeypad(false);
    }
    function showMark(right, x) {
      const mark = el("div", {
        position: "absolute",
        left: `${x}px`,
        top: `${chipY - H * 0.065}px`,
        transform: "translate(-50%,-50%) scale(0.3)",
        fontSize: "64px",
        fontWeight: "900",
        textAlign: "center",
        lineHeight: "1",
        color: right ? "#2ca24c" : "#d9302c",
        textShadow: "0 3px 6px rgba(0,0,0,0.4)",
        transition: "transform 0.25s cubic-bezier(0.34,1.56,0.64,1), opacity 0.3s"
      }, markLayer);
      mark.textContent = right ? "\u2713" : "O";
      requestAnimationFrame(() => {
        mark.style.transform = "translate(-50%,-50%) scale(1)";
      });
      schedule(0.9, () => {
        mark.style.opacity = "0";
      });
      schedule(1.3, () => mark.remove());
    }
    function updateCards() {
      for (let slot = 1; slot <= NQ; slot++) {
        const m = startN + slot - 1;
        let text;
        if (landed.has(m) || missed.has(m)) text = `${table}\xD7${m} = ${table * m}`;
        else if (keypadMode && question?.n === m && codeEntry !== "") text = `${table}\xD7${m} = ${codeEntry}`;
        else text = `${table}\xD7${m} = ?`;
        beds[slot - 1].label.textContent = text;
      }
    }
    function dropCargo(slot) {
      const kind = CARGO_KINDS[Math.floor(Math.random() * CARGO_KINDS.length)];
      const { image, aspect } = skin.cargo[kind];
      const h = cargoW / aspect;
      const holder = el("div", {
        position: "absolute",
        left: `${-cargoW / 2}px`,
        top: `${bedTop - h + 2}px`,
        width: `${cargoW}px`,
        height: `${h}px`,
        transformOrigin: "center bottom"
      }, beds[slot - 1].cargoHolder);
      const sprite = img(image, {
        position: "absolute",
        inset: "0",
        width: "100%",
        height: "100%",
        transform: `translateY(${-H * 0.6}px)`,
        transition: "transform 0.3s ease-in"
      }, holder);
      void sprite.offsetWidth;
      sprite.style.transform = "translateY(0)";
      schedule(0.3, () => {
        Haptics.light();
        burst(holder, h);
        holder.style.transition = "transform 0.07s ease-out";
        holder.style.transform = "scale(1.12, 0.78)";
      });
      schedule(0.38, () => {
        holder.style.transition = "none";
        holder.style.transform = "scale(1, 1)";
        holder.animate([
          { transform: "scale(1.12, 0.78)", easing: "ease-in-out" },
          { transform: "scale(0.972, 1.051)", easing: "ease-in-out", offset: 0.27 },
          { transform: "scale(1.007, 0.988)", easing: "ease-in-out", offset: 0.54 },
          { transform: "scale(0.998, 1.003)", easing: "ease-in-out", offset: 0.8 },
          { transform: "scale(1, 1)" }
        ], { duration: 450 });
      });
    }
    function burst(holder, h) {
      for (let i = 0; i < 4; i++) {
        const a = Math.PI * (0.15 + 0.7 * (i / 3));
        const p = img("FxPuff", {
          position: "absolute",
          left: `${cargoW * 0.5 - 20}px`,
          top: `${h - 26}px`,
          width: "40px",
          opacity: "0.8",
          transition: "transform 0.5s ease-out, opacity 0.5s ease-out"
        }, holder);
        requestAnimationFrame(() => {
          p.style.transform = `translate(${Math.cos(a) * 70 - 35}px, ${-Math.sin(a) * 46}px) scale(1.6)`;
          p.style.opacity = "0";
        });
        schedule(0.6, () => p.remove());
      }
    }
    function punchCard(slot) {
      const card = beds[slot - 1].card;
      card.style.transition = "none";
      card.style.transform = "scale(1.32)";
      void card.offsetWidth;
      card.style.transition = "transform 0.32s cubic-bezier(0.34,1.56,0.64,1)";
      card.style.transform = "scale(1)";
    }
    let raf = 0;
    let last = performance.now();
    let torn = false;
    function frame(now) {
      if (torn) return;
      const dt = Math.min(0.1, (now - last) / 1e3);
      last = now;
      if (!engine2.paused) {
        gt += dt;
        if (tasks.length) {
          tasks.sort((a, b) => a.at - b.at);
          while (tasks.length && tasks[0].at <= gt) tasks.shift().fn();
        }
        if (panAnim) {
          const p = Math.min(1, Math.max(0, (gt - panAnim.start) / panAnim.dur));
          const e = panAnim.easeOut ? easeOutCubic(p) : easeInOutCubic(p);
          focusN = panAnim.from + (panAnim.to - panAnim.from) * e;
          if (p >= 1) panAnim = null;
        }
        if (question && timerArmed && !locked) {
          timeRemaining -= dt;
          if (timeRemaining <= 0) {
            timeRemaining = 0;
            onTimeout();
          }
        }
        render();
      }
      raf = requestAnimationFrame(frame);
    }
    function render() {
      const distance = gt * 48;
      const bob = Math.sin(gt * 2.6) * 2.2;
      const wheelDistance = distance + focusN * spacing;
      const wheelAngle = wheelDistance / wheelR * 180 / Math.PI;
      const focusLocalX = flatbedX(1) - (focusN - 1) * spacing;
      const offset = W5 / 2 - focusLocalX;
      trainC.style.transform = `translate(${offset}px, ${trackY}px)`;
      const cycle2 = W5 * 2;
      hills.style.transform = `translateX(${-(distance * 0.22 % cycle2)}px)`;
      track.style.transform = `translateX(${-(distance * 1 % cycle2)}px)`;
      const cloudCycle = W5 * 1.9;
      cloudEls.forEach((c, i) => {
        const w = W5 * [0.32, 0.22, 0.27][i];
        const x = cloudCycle - (distance * 0.1 + i * cloudCycle / 3) % cloudCycle - w * 0.5;
        c.style.transform = `translate(${x - w / 2}px, ${H * [0.09, 0.17, 0.13][i]}px) translateY(-50%)`;
      });
      renderScenery(distance);
      const fgCycle = W5 * 3.4;
      const fx = fgCycle - distance * 1.7 % fgCycle - W5 * 0.4;
      fgProp.style.transform = `translate(${fx}px, ${H * 0.6}px) translate(-50%,-50%)`;
      engWheels.forEach((w) => {
        w.style.transform = `rotate(${wheelAngle}deg)`;
      });
      engBody.style.transform = `translateY(${bob}px)${skin.engineFacesLeft ? " scaleX(-1)" : ""}`;
      couplings.forEach((bar) => {
        bar.style.transform = `translateY(${-wheelD * skin.couplingYFactor + bob}px)`;
      });
      beds.forEach((b) => {
        b.wheels.forEach((w) => {
          w.style.transform = `rotate(${wheelAngle}deg)`;
        });
        b.body.style.transform = `translateY(${bob}px)`;
      });
      smokeEls.forEach((s, i) => {
        const p = (gt + i * 0.57) % 1.7 / 1.7;
        const w = engineW * (0.16 + 0.22 * p);
        s.style.width = `${w}px`;
        s.style.opacity = String((1 - p) * 0.55);
        s.style.transform = `translate(${engineW * skin.smokeXFactor - p * engineW * 0.16 - w / 2}px, ${-engineH - wheelR - p * H * 0.05 + bob - w / 2}px)`;
      });
      for (let slot = 1; slot <= NQ; slot++) {
        const m = startN + slot - 1;
        const b = beds[slot - 1];
        if (question?.n === m) {
          const frac = Math.max(1e-3, Math.min(1, timeRemaining / limit));
          const t = 1 - frac;
          b.rect.setAttribute("stroke", `rgb(${250 - 26 * t | 0}, ${184 - 133 * t | 0}, 38)`);
          b.rect.setAttribute("stroke-dasharray", `${frac * 100} 100`);
          b.ring.style.display = "block";
        } else {
          b.ring.style.display = "none";
        }
      }
    }
    function renderScenery(distance) {
      const scroll = distance * 0.45;
      const gap = W5 * 0.42;
      const groundY = horizonY + H * 0.012;
      const margin = W5 * 0.35;
      const first = Math.floor((scroll - margin) / gap);
      const count = Math.ceil((W5 + 2 * margin) / gap);
      const live = /* @__PURE__ */ new Set();
      for (let k = first; k <= first + count; k++) {
        live.add(k);
        let node = sceneryPool.get(k);
        if (!node) {
          const sprites = skin.scenerySprites;
          const idx = (k % sprites.length + sprites.length) % sprites.length;
          const name = sprites[idx];
          const h = H * (isTree(name) ? 0.128 : 0.158) * (0.85 + 0.35 * hash01(k, 1));
          node = img(name, { position: "absolute", left: "0", top: `${groundY - h}px`, height: `${h}px` }, sceneryC);
          node.dataset.jitter = String((hash01(k, 2) - 0.5) * gap * 0.5);
          sceneryPool.set(k, node);
        }
        const x = k * gap + Number(node.dataset.jitter) - scroll;
        node.style.transform = `translateX(${x}px) translateX(-50%)`;
      }
      for (const [k, node] of sceneryPool) {
        if (!live.has(k)) {
          node.remove();
          sceneryPool.delete(k);
        }
      }
    }
    render();
    raf = requestAnimationFrame(frame);
    return () => {
      torn = true;
      cancelAnimationFrame(raf);
      tasks.length = 0;
      if (keypadMode) window.removeEventListener("keydown", onKey);
      unsub();
    };
  }
  function tilingStrip(parent, image, height, bottomY) {
    const c = el("div", { position: "absolute", left: "0", top: "0" }, parent);
    const cycle = W5 * 2;
    for (let k = 0; k <= 2; k++) {
      img(image, {
        position: "absolute",
        left: `${k * cycle - W5}px`,
        top: `${bottomY - height}px`,
        width: `${W5}px`,
        height: `${height}px`
      }, c);
      img(image, {
        position: "absolute",
        left: `${k * cycle}px`,
        top: `${bottomY - height}px`,
        width: `${W5}px`,
        height: `${height}px`,
        transform: "scaleX(-1)"
      }, c);
    }
    return c;
  }
  function shuffle2(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  // src/scenes/gumball.js
  var W6 = 390;
  var machineX = W6 * 0.5;
  var mW = W6 * 0.64;
  var mH = mW * 1173 / 664;
  var holeX = machineX + (0.47 - 0.5) * mW;
  var ballRestX = (side) => W6 * (side === 0 ? 0.28 : 0.72);
  var ballW = W6 * 0.3;
  var DOME_BALLS = [
    // bottom layer, resting on the curved glass floor
    { x: -0.255, y: -0.075, scale: 0.19, hue: 20 },
    { x: -0.13, y: -0.01, scale: 0.225, hue: 205 },
    { x: 5e-3, y: 8e-3, scale: 0.215, hue: 95 },
    { x: 0.14, y: -0.015, scale: 0.205, hue: 275 },
    { x: 0.26, y: -0.08, scale: 0.185, hue: 150 },
    // middle layer, nestled into the gaps
    { x: -0.185, y: -0.14, scale: 0.205, hue: 315 },
    { x: -0.055, y: -0.12, scale: 0.235, hue: 60 },
    { x: 0.08, y: -0.135, scale: 0.2, hue: 240 },
    { x: 0.2, y: -0.155, scale: 0.185, hue: 340 },
    // top of the heap
    { x: -0.095, y: -0.24, scale: 0.195, hue: 130 },
    { x: 0.045, y: -0.25, scale: 0.2, hue: 0 }
  ];
  var PRIZES = [
    "GumballPrizeKeyring",
    "GumballPrizeSquishy",
    "GumballPrizeBouncyBall",
    "GumballPrizeFigure",
    "GumballPrizePin",
    "GumballPrizeBracelet",
    "GumballPrizeStickers",
    "GumballPrizeRing"
  ];
  var BANNER_GREEN6 = [
    "OLDU!",
    "NAKAVT!",
    "BİNİN!",
    "KAZANDIN!",
    "YOLA!",
    "KALK!",
    "PATLADI!",
    "AÇILDI!",
    "SOHBET!",
    "UÇTUN!",
    "YAKALADIN!",
    "TAKILDI!",
    "İŞTE!",
    "MUHTEŞEM!",
    "TATLI!",
    "AFERİN!"
  ];
  function bannerPill6(text, parent, topY = stageSize().H * 0.42) {
    const bg = BANNER_GREEN6.includes(text) ? "rgb(38,166,77)" : text === "SÜRE!" ? "rgb(230,153,31)" : "rgb(209,56,46)";
    const pill = el("div", {
      position: "absolute",
      left: `${W6 / 2}px`,
      top: `${topY}px`,
      transform: "translate(-50%,-50%) scale(0.5)",
      opacity: "0",
      padding: "14px 42px",
      borderRadius: "999px",
      background: bg,
      color: "#fff",
      fontSize: "46px",
      fontWeight: "900",
      whiteSpace: "nowrap",
      boxShadow: "0 8px 12px rgba(0,0,0,0.3)",
      transition: "transform 0.3s cubic-bezier(0.34,1.56,0.64,1), opacity 0.25s",
      pointerEvents: "none",
      zIndex: 45
    }, parent);
    pill.textContent = text;
    const maxW = W6 - 24;
    if (pill.offsetWidth > maxW) {
      pill.style.fontSize = `${Math.max(
        46 * 0.55,
        46 * (maxW - 84) / (pill.offsetWidth - 84)
      )}px`;
    }
    requestAnimationFrame(() => {
      pill.style.transform = "translate(-50%,-50%) scale(1)";
      pill.style.opacity = "1";
    });
    return pill;
  }
  function gumball(engine2) {
    const { H } = stageSize();
    const promptY = H * 0.185;
    const machineY = H * 0.5;
    const holeY = machineY + 0.636 * mW;
    const ballRestY = H * 0.745;
    const chipY = H * 0.878;
    let torn = false;
    let winnerLatched = false;
    let clock = 0;
    const events = [];
    const schedule = (delay, fn) => events.push({ at: clock + delay, fn });
    let question = null;
    let prize = PRIZES[0];
    let locked = false;
    let ready = false;
    let revealStep = 0;
    let shaking = false;
    let dealtAt = 0;
    img("GumballBackground", {
      position: "absolute",
      inset: "0",
      width: "100%",
      height: "100%",
      objectFit: "cover"
    });
    const machineWrap = el("div", {
      position: "absolute",
      left: `${machineX - mW / 2}px`,
      top: `${machineY - mH / 2}px`,
      width: `${mW}px`,
      height: `${mH}px`,
      transformOrigin: "50% 100%",
      pointerEvents: "none"
    });
    img("GumballMachine", { position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "contain" }, machineWrap);
    const domeImgs = DOME_BALLS.map((b, i) => img("GumballCapsule", {
      position: "absolute",
      left: `${mW / 2 + b.x * mW}px`,
      top: `${mH / 2 + b.y * mW}px`,
      width: `${mW * b.scale}px`,
      transform: `translate(-50%,-50%) rotate(${i * 47}deg)`,
      // each tipped its own way
      filter: `hue-rotate(${b.hue}deg)`
      // one sprite, a jumble of colours
    }, machineWrap));
    el("div", {
      position: "absolute",
      left: `${mW / 2 - 0.12 * mW - mW * 0.19}px`,
      top: `${mH / 2 - 0.42 * mW - mW * 0.14}px`,
      width: `${mW * 0.38}px`,
      height: `${mW * 0.28}px`,
      borderRadius: "50%",
      background: "linear-gradient(135deg, rgba(255,255,255,0.30), rgba(255,255,255,0.02))"
    }, machineWrap);
    const layer = el("div", { position: "absolute", inset: "0" });
    let capsuleWraps = [], capsuleImgs = [], restSpin = [-720, 720];
    let hearts = heartsRow(engine2.lives, engine2.startingLives);
    const pauseBtn = pauseButton();
    const unsub = engine2.onChange(() => {
      if (torn) return;
      hearts.remove();
      hearts = heartsRow(engine2.lives, engine2.startingLives);
      if (winnerLatched) hearts.style.display = "none";
    });
    function makeQuestion() {
      const cap = engine2.tableCap;
      const t = 2 + Math.floor(Math.random() * (cap - 1));
      const m = cap;
      if (engine2.skill >= 0.5) {
        let wrong2 = m + [1, -1, 2][Math.floor(Math.random() * 3)];
        if (wrong2 < 1 || wrong2 === m) wrong2 = m + 1;
        return koQuestion(t, m, m, [wrong2, m - 1, m + 1], `${t} \xD7 ? = ${t * m}`);
      }
      const product = t * m;
      let wrong = product + [1, -1, t, -t][Math.floor(Math.random() * 4)];
      if (wrong < 1 || wrong === product) wrong = product + t;
      return koQuestion(t, m, product, [wrong, product + t, product - t], `${t} \xD7 ${m} = ?`);
    }
    function koQuestion(a, b, correct, distractors, prompt) {
      const options = [correct];
      for (const c of distractors) {
        if (c > 0 && !options.includes(c) && options.length < 2) options.push(c);
      }
      while (options.length < 2) options.push(Math.max(...options) + 1);
      options.sort(() => Math.random() - 0.5);
      return { a, b, options, correctIndex: options.indexOf(correct), prompt };
    }
    function deal() {
      events.length = 0;
      layer.innerHTML = "";
      capsuleWraps = [];
      capsuleImgs = [];
      locked = false;
      ready = false;
      revealStep = 0;
      shaking = false;
      question = makeQuestion();
      engine2.lastFact = { a: question.a, b: question.b };
      prize = PRIZES[Math.floor(Math.random() * PRIZES.length)];
      dealtAt = clock;
      restSpin = [-720 + (Math.random() * 100 - 50), 720 + (Math.random() * 100 - 50)];
      for (let side = 0; side < 2; side++) {
        const wrap = el("div", {
          position: "absolute",
          left: `${holeX}px`,
          top: `${holeY}px`,
          width: "0px",
          height: "0px",
          opacity: "0",
          cursor: "pointer",
          zIndex: 5,
          transition: "left 0.62s cubic-bezier(0.34,1.56,0.64,1), top 0.62s cubic-bezier(0.34,1.56,0.64,1), opacity 0.2s"
        }, layer);
        const ball = img("GumballCapsule", {
          position: "absolute",
          left: "0px",
          top: "0px",
          width: `${ballW}px`,
          transform: "translate(-50%,-50%) rotate(0deg) scale(1)",
          transition: "transform 0.62s cubic-bezier(0.34,1.56,0.64,1)",
          filter: side === 0 ? "none" : "hue-rotate(155deg)"
          // two liveries, one sprite
        }, wrap);
        wrap.onclick = () => pick(side);
        capsuleWraps.push(wrap);
        capsuleImgs.push(ball);
      }
      const prompt = el("div", {
        position: "absolute",
        left: `${W6 / 2}px`,
        top: `${promptY}px`,
        transform: "translate(-50%,-50%) scale(0.6)",
        opacity: "0",
        padding: "10px 20px",
        borderRadius: "12px",
        background: "#faf5e6",
        border: "2px solid rgba(115,89,64,0.35)",
        boxShadow: "0 5px 6px rgba(0,0,0,0.3)",
        fontSize: "34px",
        fontWeight: "900",
        color: "#33291f",
        fontVariantNumeric: "tabular-nums",
        whiteSpace: "nowrap",
        transition: "transform 0.3s cubic-bezier(0.34,1.56,0.64,1), opacity 0.25s",
        zIndex: 6
      }, layer);
      prompt.textContent = question.prompt;
      const chips = [0, 1].map((side) => {
        const chip = el("button", {
          position: "absolute",
          left: `${ballRestX(side) - 55}px`,
          top: `${chipY - 34}px`,
          width: "110px",
          height: "68px",
          borderRadius: "16px",
          border: "3px solid #d9b26a",
          background: "#fdf3dc",
          fontSize: "28px",
          fontWeight: "900",
          color: "#3d2413",
          fontFamily: "inherit",
          cursor: "pointer",
          boxShadow: "0 4px 6px rgba(0,0,0,0.25)",
          transform: "scale(0.3)",
          opacity: "0",
          transition: "transform 0.3s cubic-bezier(0.34,1.56,0.64,1), opacity 0.2s",
          zIndex: 6
        }, layer);
        chip.textContent = question.options[side];
        chip.onclick = () => pick(side);
        return chip;
      });
      schedule(0.6, () => {
        shaking = true;
        Sound.play("shake");
      });
      schedule(2, () => {
        shaking = false;
        Sound.play("pop");
        Haptics.heavy();
        dispense(0);
      });
      schedule(2.65, () => {
        Sound.play("pop");
        Haptics.heavy();
        dispense(1);
      });
      schedule(3.35, () => {
        ready = true;
        dealtAt = clock;
        prompt.style.transform = "translate(-50%,-50%) scale(1)";
        prompt.style.opacity = "1";
        for (let step = 0; step < 2; step++) {
          schedule(step * 0.18, () => {
            revealStep = step + 1;
            chips[step].style.transform = "scale(1)";
            chips[step].style.opacity = "1";
          });
        }
      });
    }
    function dispense(side) {
      const wrap = capsuleWraps[side];
      wrap.style.opacity = "1";
      wrap.style.left = `${ballRestX(side)}px`;
      wrap.style.top = `${ballRestY}px`;
      capsuleImgs[side].style.transform = `translate(-50%,-50%) rotate(${restSpin[side]}deg) scale(1)`;
    }
    function pick(side) {
      if (!ready || revealStep < side + 1 || locked || engine2.paused) return;
      locked = true;
      const rt = clock - dealtAt;
      Sound.play("tap");
      Haptics.light();
      runBallPunch(side, side === question.correctIndex, rt);
    }
    function runBallPunch(side, correct, rt) {
      const ball = capsuleImgs[side];
      const setScale = (s, transition) => {
        ball.style.transition = transition;
        ball.style.transform = `translate(-50%,-50%) rotate(${restSpin[side]}deg) scale(${s})`;
      };
      [1.14, 1.2].forEach((s, i) => {
        schedule(i * 0.32, () => {
          setScale(s, "transform 0.08s ease-out");
          Haptics.light();
        });
        schedule(i * 0.32 + 0.09, () => setScale(1, "transform 0.20s cubic-bezier(0.34,1.56,0.64,1)"));
      });
      schedule(0.64, () => {
        setScale(1.5, "transform 0.12s ease-out");
        Haptics.heavy();
      });
      schedule(0.74, () => reveal(side, correct, rt));
    }
    function reveal(side, correct, rt) {
      if (correct) {
        engine2.answered(true, rt);
        engine2.wonPrize(prize);
        showCelebration(prize);
        engine2.finishGame({ won: true, bannerText: "KAZANDIN!" });
        return;
      }
      engine2.answered(false, rt);
      showMiss(side);
      schedule(0.14, () => {
        capsuleImgs[side].style.transition = "transform 0.30s cubic-bezier(0.34,1.56,0.64,1)";
        capsuleImgs[side].style.transform = `translate(-50%,-50%) rotate(${restSpin[side]}deg) scale(1)`;
      });
      schedule(1.2, () => {
        if (!torn && engine2.phase === "playing" && !engine2.runEnding) {
          engine2.finishGame({ won: false, bannerText: null });
        }
      });
    }
    function showMiss(side) {
      const mark = el("div", {
        position: "absolute",
        left: `${ballRestX(side)}px`,
        top: `${ballRestY - H * 0.03}px`,
        transform: "translate(-50%,-50%) scale(0.3)",
        fontSize: "64px",
        fontWeight: "900",
        color: "#d9302c",
        textShadow: "0 3px 6px rgba(0,0,0,0.4)",
        transition: "transform 0.25s cubic-bezier(0.34,1.56,0.64,1)",
        pointerEvents: "none",
        zIndex: 30
      }, layer);
      mark.textContent = "O";
      requestAnimationFrame(() => mark.style.transform = "translate(-50%,-50%) scale(1)");
    }
    let celebrationRays = null;
    function showCelebration(kind) {
      winnerLatched = true;
      hearts.style.display = "none";
      pauseBtn.style.display = "none";
      const overlay = el("div", { position: "absolute", inset: "0", pointerEvents: "none", zIndex: 25 });
      el("div", {
        position: "absolute",
        inset: "0",
        backdropFilter: "blur(14px)",
        WebkitBackdropFilter: "blur(14px)",
        background: "rgba(255,219,140,0.78)"
      }, overlay);
      el("div", {
        position: "absolute",
        left: `${W6 / 2}px`,
        top: `${H * 0.42}px`,
        width: "540px",
        height: "540px",
        transform: "translate(-50%,-50%)",
        borderRadius: "50%",
        background: "radial-gradient(circle, rgba(255,236,170,0.9) 0%, rgba(255,236,170,0.4) 45%, transparent 70%)"
      }, overlay);
      celebrationRays = el("div", {
        position: "absolute",
        left: `${W6 / 2}px`,
        top: `${H * 0.42}px`,
        width: "620px",
        height: "620px",
        borderRadius: "50%",
        opacity: "0.65",
        background: "repeating-conic-gradient(rgba(255,224,120,0.75) 0deg 11deg, transparent 11deg 30deg)",
        WebkitMaskImage: "radial-gradient(circle, black 0%, transparent 68%)",
        maskImage: "radial-gradient(circle, black 0%, transparent 68%)"
      }, overlay);
      const prizeImg = img(kind, {
        position: "absolute",
        left: `${W6 / 2}px`,
        top: `${H * 0.42}px`,
        width: `${W6 * 0.62}px`,
        transform: "translate(-50%,-50%) scale(0.1)",
        opacity: "0",
        filter: "drop-shadow(0 12px 18px rgba(0,0,0,0.35))",
        transition: "transform 0.45s cubic-bezier(0.34,1.7,0.64,1), opacity 0.2s"
      }, overlay);
      requestAnimationFrame(() => {
        prizeImg.style.transform = "translate(-50%,-50%) scale(1)";
        prizeImg.style.opacity = "1";
      });
      bannerPill6("KAZANDIN!", overlay, H * 0.82);
    }
    let raf = 0, last = performance.now();
    function frame(now) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.25, (now - last) / 1e3);
      last = now;
      if (engine2.paused) return;
      clock += dt;
      for (let i = events.length - 1; i >= 0; i--) {
        if (events[i].at <= clock) {
          const [ev] = events.splice(i, 1);
          ev.fn();
        }
      }
      const judder = shaking ? Math.sin(clock * 42) * 5 : 0;
      const tilt = shaking ? Math.sin(clock * 33) * 1.6 : 0;
      machineWrap.style.transform = `translateX(${judder}px) rotate(${tilt}deg)`;
      for (let i = 0; i < domeImgs.length; i++) {
        const jx = shaking ? Math.sin(clock * (34 + i * 3.1) + i) * 5 : 0;
        const jy = shaking ? Math.cos(clock * (29 + i * 2.3) + i * 1.7) * 4 : 0;
        domeImgs[i].style.transform = `translate(calc(-50% + ${jx}px), calc(-50% + ${jy}px)) rotate(${i * 47}deg)`;
      }
      if (celebrationRays) {
        celebrationRays.style.transform = `translate(-50%,-50%) rotate(${clock * 26}deg)`;
      }
    }
    deal();
    raf = requestAnimationFrame(frame);
    return () => {
      torn = true;
      cancelAnimationFrame(raf);
      events.length = 0;
      unsub();
    };
  }

  // src/scenes/safe.js
  var W7 = 390;
  var PRIZES2 = [
    "PrizeJewels",
    "PrizeGold",
    "ItemDucky",
    "PrizeDiamond",
    "PrizeCash",
    "PrizeRuby",
    "PrizePearls",
    "PrizeWatch"
  ];
  var MAX_ATTEMPTS = 3;
  var safeW = W7 * 0.46;
  var spring = "cubic-bezier(0.34,1.56,0.64,1)";
  var GOLD3 = "rgb(255,199,51)";
  var BANNER_GREEN7 = [
    "OLDU!",
    "NAKAVT!",
    "BİNİN!",
    "KAZANDIN!",
    "YOLA!",
    "KALK!",
    "PATLADI!",
    "AÇILDI!",
    "SOHBET!",
    "UÇTUN!",
    "YAKALADIN!",
    "TAKILDI!",
    "İŞTE!",
    "MUHTEŞEM!",
    "TATLI!",
    "AFERİN!"
  ];
  function bannerPill7(text, parent, topY = stageSize().H * 0.42) {
    const bg = BANNER_GREEN7.includes(text) ? "rgb(38,166,77)" : text === "SÜRE!" ? "rgb(230,153,31)" : "rgb(209,56,46)";
    const pill = el("div", {
      position: "absolute",
      left: `${W7 / 2}px`,
      top: `${topY}px`,
      transform: "translate(-50%,-50%) scale(0.5)",
      opacity: "0",
      padding: "14px 42px",
      borderRadius: "999px",
      background: bg,
      color: "#fff",
      fontSize: "46px",
      fontWeight: "900",
      whiteSpace: "nowrap",
      boxShadow: "0 8px 12px rgba(0,0,0,0.3)",
      transition: `transform 0.3s ${spring}, opacity 0.25s`,
      pointerEvents: "none",
      zIndex: 45
    }, parent);
    pill.textContent = text;
    const maxW = W7 - 24;
    if (pill.offsetWidth > maxW) {
      pill.style.fontSize = `${Math.max(
        46 * 0.55,
        46 * (maxW - 84) / (pill.offsetWidth - 84)
      )}px`;
    }
    requestAnimationFrame(() => {
      pill.style.transform = "translate(-50%,-50%) scale(1)";
      pill.style.opacity = "1";
    });
    return pill;
  }
  function safe(engine2) {
    const { H } = stageSize();
    const safeY = H * 0.345;
    const promptY = H * 0.165;
    const verdictY = H * 0.22;
    const displayY = H * 0.555;
    const keypadTopY = H * 0.6;
    const pipsY = H * 0.925;
    let challenge = null;
    let entry = "";
    let locked = false;
    let attempt = 0;
    let revealAll = false;
    let dealtAt = performance.now();
    let crackedLatched = false;
    let torn = false;
    const timers = /* @__PURE__ */ new Set();
    const after = (s, fn) => {
      const t = setTimeout(() => {
        timers.delete(t);
        if (!torn) fn();
      }, s * 1e3);
      timers.add(t);
      return t;
    };
    img("VaultBackground", {
      position: "absolute",
      inset: "0",
      width: "100%",
      height: "100%",
      objectFit: "cover"
    });
    const layer = el("div", { position: "absolute", inset: "0" });
    const fxLayer = el("div", { position: "absolute", inset: "0", pointerEvents: "none", zIndex: 10 });
    const safeWrap = el("div", {
      position: "absolute",
      left: `${W7 / 2}px`,
      top: `${safeY}px`,
      width: `${safeW}px`,
      transform: "translate(-50%,-50%) scale(1)"
    }, layer);
    const safeClosed = img("SafeClosed", {
      width: "100%",
      display: "block",
      transition: "opacity 0.12s ease-in"
    }, safeWrap);
    const safeOpen = img("SafeOpen", {
      position: "absolute",
      inset: "0",
      width: "100%",
      opacity: "0",
      transition: "opacity 0.12s ease-in"
    }, safeWrap);
    function setScale(s, transition) {
      safeWrap.style.transition = `transform ${transition}`;
      safeWrap.style.transform = `translate(-50%,-50%) scale(${s})`;
    }
    function runPunch(hold) {
      setScale(1.14, "0.08s ease-out");
      Haptics.light();
      after(0.09, () => setScale(1, `0.20s ${spring}`));
      after(0.32, () => {
        setScale(1.2, "0.08s ease-out");
        Haptics.light();
      });
      after(0.41, () => setScale(1, `0.20s ${spring}`));
      after(0.64, () => {
        setScale(1.5, "0.12s ease-out");
        Haptics.light();
      });
      if (!hold) after(0.88, () => setScale(1, `0.30s ${spring}`));
    }
    let promptCard = null;
    const displayWrap = el("div", {
      position: "absolute",
      left: `${W7 / 2}px`,
      top: `${displayY}px`,
      transform: "translate(-50%,-50%)",
      display: "flex",
      gap: "8px",
      padding: "9px 12px",
      borderRadius: "12px",
      background: "linear-gradient(#292e36, #171a1f)",
      border: "2px solid rgba(255,255,255,0.14)",
      boxShadow: "0 5px 8px rgba(0,0,0,0.45)"
    }, layer);
    const LED = "rgb(89,255,140)";
    function renderDisplay() {
      displayWrap.innerHTML = "";
      const answer = challenge ? challenge.answerText : "";
      const slots = Math.max(answer.length, entry.length, 1);
      const hintCount = revealAll ? answer.length : Math.min(attempt, answer.length);
      for (let i = 0; i < slots; i++) {
        const typed = i < entry.length ? entry[i] : null;
        const hint = typed == null && i < hintCount && i < answer.length ? answer[i] : null;
        const cell = el("div", {
          width: "44px",
          height: "54px",
          borderRadius: "8px",
          background: "#0a120f",
          border: "1px solid rgba(255,255,255,0.10)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: "34px",
          fontWeight: "900",
          fontVariantNumeric: "tabular-nums",
          color: typed != null ? LED : hint != null ? "rgba(89,255,140,0.32)" : "rgba(255,255,255,0.12)",
          textShadow: typed != null ? `0 0 6px ${LED}` : "none"
        }, displayWrap);
        cell.textContent = typed ?? hint ?? "\u2013";
      }
    }
    const keyW = W7 * 0.26, keyH = H * 0.062;
    const gapX = W7 * 0.045, gapY = H * 0.014;
    const rows = [["1", "2", "3"], ["4", "5", "6"], ["7", "8", "9"], ["\u232B", "0", "\u21B5"]];
    const pad = el("div", {
      position: "absolute",
      left: `${W7 / 2}px`,
      top: `${keypadTopY}px`,
      transform: "translateX(-50%)",
      display: "flex",
      flexDirection: "column",
      gap: `${gapY}px`,
      zIndex: 6
    }, layer);
    rows.forEach((row) => {
      const r = el("div", { display: "flex", gap: `${gapX}px` }, pad);
      row.forEach((k) => {
        const enter = k === "\u21B5", back = k === "\u232B";
        const b = el("button", {
          width: `${keyW}px`,
          height: `${keyH}px`,
          borderRadius: "12px",
          border: "none",
          padding: "0",
          cursor: "pointer",
          fontFamily: "inherit",
          fontSize: back || enter ? "24px" : "28px",
          fontWeight: "900",
          color: back ? "rgb(250,140,102)" : "#fff",
          background: enter ? "linear-gradient(rgb(56,168,92), rgb(26,115,56))" : "linear-gradient(rgb(87,94,107), rgb(43,48,59))",
          boxShadow: "inset 0 2px 0 rgba(255,255,255,0.30), inset 0 -2px 0 rgba(0,0,0,0.45), 0 4px 4px rgba(0,0,0,0.45)",
          transition: "transform 0.08s ease-out, filter 0.08s ease-out, box-shadow 0.08s ease-out"
        }, r);
        b.textContent = k;
        const press = (down) => {
          b.style.transform = down ? "translateY(2px) scale(0.93)" : "none";
          b.style.filter = down ? "brightness(0.90)" : "none";
          b.style.boxShadow = down ? "inset 0 2px 0 rgba(255,255,255,0.30), inset 0 -2px 0 rgba(0,0,0,0.45), 0 1px 1px rgba(0,0,0,0.15)" : "inset 0 2px 0 rgba(255,255,255,0.30), inset 0 -2px 0 rgba(0,0,0,0.45), 0 4px 4px rgba(0,0,0,0.45)";
        };
        b.addEventListener("pointerdown", () => press(true));
        b.addEventListener("pointerup", () => press(false));
        b.addEventListener("pointerleave", () => press(false));
        b.onclick = () => {
          if (engine2.paused || engine2.banner) return;
          if (enter) {
            submit();
            return;
          }
          if (back) {
            Sound.play("key");
            if (locked || !entry.length) return;
            entry = entry.slice(0, -1);
          } else {
            if (locked || !challenge) return;
            Sound.play("key");
            if (entry.length >= challenge.answerText.length) return;
            entry += k;
          }
          Haptics.light();
          renderDisplay();
        };
      });
    });
    const pipsRow = el("div", {
      position: "absolute",
      left: `${W7 / 2}px`,
      top: `${pipsY}px`,
      transform: "translate(-50%,-50%)",
      display: "flex",
      gap: "18px",
      zIndex: 5
    }, layer);
    let pipPulse = null;
    function renderPips() {
      clearInterval(pipPulse);
      pipPulse = null;
      pipsRow.innerHTML = "";
      for (let i = 0; i < MAX_ATTEMPTS; i++) {
        const used = i < attempt;
        const current = i === attempt && !crackedLatched;
        const pip = el("div", {
          width: "40px",
          height: "40px",
          borderRadius: "50%",
          background: "rgba(0,0,0,0.35)",
          position: "relative",
          border: `2px solid ${current ? GOLD3 : "rgba(255,255,255,0.25)"}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center"
        }, pipsRow);
        const keyColor = used ? "rgba(255,255,255,0.18)" : GOLD3;
        const key = el("div", {
          position: "relative",
          width: "10px",
          height: "19px",
          transform: "rotate(45deg)"
        }, pip);
        el("div", {
          // the bow
          width: "10px",
          height: "10px",
          borderRadius: "50%",
          border: `3px solid ${keyColor}`,
          boxSizing: "border-box"
        }, key);
        el("div", {
          // the shaft
          position: "absolute",
          left: "3.5px",
          top: "9px",
          width: "3px",
          height: "10px",
          background: keyColor
        }, key);
        el("div", {
          // the tooth
          position: "absolute",
          left: "6.5px",
          top: "15px",
          width: "4px",
          height: "3px",
          background: keyColor
        }, key);
        if (used) {
          const x = el("div", {
            position: "absolute",
            inset: "0",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "22px",
            fontWeight: "900",
            color: "rgb(242,77,56)",
            textShadow: "0 1px 2px rgba(0,0,0,0.4)"
          }, pip);
          x.textContent = "\u2715";
        }
        if (current) {
          pip.style.transition = "transform 0.8s ease-in-out";
          let grown = false;
          pipPulse = setInterval(() => {
            if (engine2.paused || torn) return;
            grown = !grown;
            pip.style.transform = grown ? "scale(1.12)" : "scale(1)";
          }, 800);
        }
      }
    }
    let hearts = heartsRow(engine2.lives, engine2.startingLives);
    const pauseBtn = pauseButton();
    const unsub = engine2.onChange(() => {
      if (torn) return;
      hearts.remove();
      hearts = heartsRow(engine2.lives, engine2.startingLives);
      if (crackedLatched) hearts.style.display = "none";
    });
    function spawn() {
      const cap = engine2.tableCap;
      const a = 2 + Math.floor(Math.random() * (cap - 1));
      const b = 2 + Math.floor(Math.random() * (cap - 1));
      challenge = { a, b, answer: a * b, answerText: String(a * b) };
      engine2.lastFact = { a, b };
      entry = "";
      attempt = 0;
      revealAll = false;
      locked = false;
      dealtAt = performance.now();
      promptCard = el("div", {
        position: "absolute",
        left: `${W7 / 2}px`,
        top: `${promptY}px`,
        transform: "translate(-50%,-50%) scale(0.6)",
        opacity: "0",
        padding: "10px 20px",
        borderRadius: "12px",
        background: "rgb(250,245,230)",
        border: "2px solid rgba(115,89,64,0.35)",
        boxShadow: "0 5px 6px rgba(0,0,0,0.3)",
        fontSize: "30px",
        fontWeight: "900",
        color: "rgb(51,41,31)",
        fontVariantNumeric: "tabular-nums",
        whiteSpace: "nowrap",
        zIndex: 5,
        transition: `transform 0.28s ${spring}, opacity 0.2s`
      }, layer);
      promptCard.textContent = `${a} \xD7 ${b} = ?`;
      requestAnimationFrame(() => {
        promptCard.style.transform = "translate(-50%,-50%) scale(1)";
        promptCard.style.opacity = "1";
      });
      renderDisplay();
      renderPips();
    }
    function showMark(right) {
      const mark = el("div", {
        position: "absolute",
        left: `${W7 / 2}px`,
        top: `${verdictY}px`,
        transform: "translate(-50%,-50%) scale(0.3)",
        fontSize: "64px",
        fontWeight: "900",
        color: right ? "#2ca24c" : "#d9302c",
        textShadow: "0 3px 6px rgba(0,0,0,0.4)",
        transition: `transform 0.25s ${spring}`,
        zIndex: 12
      }, fxLayer);
      mark.textContent = right ? "\u2713" : "O";
      requestAnimationFrame(() => mark.style.transform = "translate(-50%,-50%) scale(1)");
      after(0.9, () => {
        mark.style.opacity = "0";
        mark.style.transition += ", opacity 0.3s";
      });
      after(1.3, () => mark.remove());
    }
    function submit() {
      if (locked || engine2.paused || !challenge || !entry.length) return;
      Sound.play("tap");
      const rt = (performance.now() - dealtAt) / 1e3;
      if (Number(entry) === challenge.answer) {
        locked = true;
        Sound.play("safe-open");
        Haptics.light();
        runPunch(true);
        after(0.74, () => {
          crackedLatched = true;
          safeClosed.style.opacity = "0";
          safeOpen.style.opacity = "1";
          renderPips();
          engine2.answered(
            true,
            attempt === 0 ? Math.min(rt, 4) : 8,
            { basePoints: [300, 200, 100][Math.min(attempt, 2)] }
          );
          const prize = PRIZES2[Math.floor(Math.random() * PRIZES2.length)];
          engine2.wonPrize(prize);
          showCelebration(prize);
          engine2.finishGame({ won: true, bannerText: "AÇILDI!" });
        });
        return;
      }
      locked = true;
      engine2.streak = 0;
      runPunch(false);
      after(0.74, () => {
        entry = "";
        attempt += 1;
        showMark(false);
        renderPips();
        if (attempt >= MAX_ATTEMPTS) {
          engine2.answered(false, rt);
          if (engine2.runEnding || engine2.phase !== "playing") {
            renderDisplay();
            return;
          }
          revealAll = true;
          renderDisplay();
          after(2.2, () => {
            if (engine2.phase === "playing" && !engine2.runEnding) {
              engine2.finishGame({ won: false, bannerText: null });
            }
          });
        } else {
          Sound.play("wrong");
          Haptics.error();
          renderDisplay();
          locked = false;
        }
      });
    }
    let celebrationRays = null;
    function showCelebration(kind) {
      hearts.style.display = "none";
      pauseBtn.style.display = "none";
      promptCard?.remove();
      const overlay = el("div", { position: "absolute", inset: "0", pointerEvents: "none", zIndex: 25 });
      el("div", {
        position: "absolute",
        inset: "0",
        backdropFilter: "blur(14px)",
        WebkitBackdropFilter: "blur(14px)",
        background: "rgba(255,219,140,0.78)"
      }, overlay);
      el("div", {
        position: "absolute",
        left: `${W7 / 2}px`,
        top: `${H * 0.42}px`,
        width: "540px",
        height: "540px",
        transform: "translate(-50%,-50%)",
        borderRadius: "50%",
        background: "radial-gradient(circle, rgba(255,236,170,0.9) 0%, rgba(255,236,170,0.4) 45%, transparent 70%)"
      }, overlay);
      celebrationRays = el("div", {
        position: "absolute",
        left: `${W7 / 2}px`,
        top: `${H * 0.42}px`,
        width: "620px",
        height: "620px",
        borderRadius: "50%",
        opacity: "0.65",
        background: "repeating-conic-gradient(rgba(255,224,120,0.75) 0deg 11deg, transparent 11deg 30deg)",
        WebkitMaskImage: "radial-gradient(circle, black 0%, transparent 68%)",
        maskImage: "radial-gradient(circle, black 0%, transparent 68%)"
      }, overlay);
      const prize = img(kind, {
        position: "absolute",
        left: `${W7 / 2}px`,
        top: `${H * 0.42}px`,
        width: `${W7 * 0.62}px`,
        transform: "translate(-50%,-50%) scale(0.1)",
        opacity: "0",
        filter: "drop-shadow(0 12px 18px rgba(0,0,0,0.35))",
        transition: `transform 0.45s cubic-bezier(0.34,1.7,0.64,1), opacity 0.2s`
      }, overlay);
      requestAnimationFrame(() => {
        prize.style.transform = "translate(-50%,-50%) scale(1)";
        prize.style.opacity = "1";
      });
      bannerPill7("AÇILDI!", overlay, H * 0.82);
    }
    let raf = 0;
    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (celebrationRays) {
        const angle = now / 1e3 * 26 % 360;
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

  // src/scenes/duckPrize.js
  var W8 = 390;
  var hookX = 0.5;
  var hookTipRaisedY = 0.345;
  var hookTipLowY = 0.6;
  var duckYf = 0.655;
  var duckW = W8 * 0.27;
  var PRIZES3 = [
    "CarnivalPrizeGoldfish",
    "CarnivalPrizeLollipop",
    "CarnivalPrizeCottonCandy",
    "CarnivalPrizeBalloonDog",
    "CarnivalPrizeCandyApple",
    "CarnivalPrizePopcorn",
    "CarnivalPrizePinwheel",
    "CarnivalPrizePlushBanana"
  ];
  var BANNER_GREEN8 = [
    "OLDU!",
    "NAKAVT!",
    "BİNİN!",
    "KAZANDIN!",
    "YOLA!",
    "KALK!",
    "PATLADI!",
    "AÇILDI!",
    "SOHBET!",
    "UÇTUN!",
    "YAKALADIN!",
    "TAKILDI!",
    "İŞTE!",
    "MUHTEŞEM!",
    "TATLI!",
    "AFERİN!"
  ];
  function bannerPill8(text, parent, topY = stageSize().H * 0.42) {
    const bg = BANNER_GREEN8.includes(text) ? "rgb(38,166,77)" : text === "SÜRE!" ? "rgb(230,153,31)" : "rgb(209,56,46)";
    const pill = el("div", {
      position: "absolute",
      left: `${W8 / 2}px`,
      top: `${topY}px`,
      transform: "translate(-50%,-50%) scale(0.5)",
      opacity: "0",
      padding: "14px 42px",
      borderRadius: "999px",
      background: bg,
      color: "#fff",
      fontSize: "46px",
      fontWeight: "900",
      whiteSpace: "nowrap",
      boxShadow: "0 8px 12px rgba(0,0,0,0.3)",
      transition: "transform 0.3s cubic-bezier(0.34,1.56,0.64,1), opacity 0.25s",
      pointerEvents: "none",
      zIndex: 45
    }, parent);
    pill.textContent = text;
    const maxW = W8 - 24;
    if (pill.offsetWidth > maxW) {
      pill.style.fontSize = `${Math.max(
        46 * 0.55,
        46 * (maxW - 84) / (pill.offsetWidth - 84)
      )}px`;
    }
    requestAnimationFrame(() => {
      pill.style.transform = "translate(-50%,-50%) scale(1)";
      pill.style.opacity = "1";
    });
    return pill;
  }
  var DuckSim = class {
    constructor() {
      this.ducks = [];
      this.hookT = 0;
      this.pressed = false;
      this.caught = null;
      this.catchReported = false;
      this.time = 0;
      this.frozen = false;
      this.nextOption = 0;
      this.optionCount = 3;
      this.nextId = 1;
      this.onCatch = null;
      this.driftSpeed = 0.13;
      this.lowerTime = 0.5;
      this.raiseTime = 0.45;
    }
    start(optionCount) {
      this.optionCount = optionCount;
      this.nextOption = Math.floor(Math.random() * Math.max(1, optionCount));
      this.ducks = [
        { id: this.nextId++, x: 0.3, optionIndex: this.takeOption(), bobPhase: 0.8 },
        { id: this.nextId++, x: 0.85, optionIndex: this.takeOption(), bobPhase: 2.9 }
      ];
    }
    setPressed(down) {
      if (this.caught || this.frozen) return;
      this.pressed = down;
    }
    // after a wrong catch: the caught duck is let go, the booth reopens
    reopen() {
      this.caught = null;
      this.catchReported = false;
      this.frozen = false;
      this.pressed = false;
      this.hookT = 0;
    }
    takeOption() {
      const option = this.nextOption;
      this.nextOption = (this.nextOption + 1) % Math.max(1, this.optionCount);
      return option;
    }
    step(dt) {
      this.time += dt;
      for (const d of this.ducks) d.x -= this.driftSpeed * dt;
      this.ducks = this.ducks.filter((d) => d.x >= -0.25);
      const last = this.ducks[this.ducks.length - 1];
      if (!last || last.x < 0.62) {
        this.ducks.push({
          id: this.nextId++,
          x: 1.22,
          optionIndex: this.takeOption(),
          bobPhase: Math.random() * 6
        });
      }
      if (this.caught) {
        this.hookT = Math.max(0, this.hookT - dt / this.raiseTime);
        if (this.hookT <= 0.02 && !this.catchReported) {
          this.catchReported = true;
          this.frozen = true;
          this.onCatch?.(this.caught.optionIndex);
        }
      } else if (!this.frozen) {
        this.hookT = this.pressed ? Math.min(1, this.hookT + dt / this.lowerTime) : Math.max(0, this.hookT - dt / this.raiseTime);
        if (this.hookT > 0.9) {
          const i = this.ducks.findIndex((d) => Math.abs(d.x - hookX) < 0.09);
          if (i >= 0) {
            this.caught = this.ducks.splice(i, 1)[0];
            this.pressed = false;
            Sound.play("splash");
            Haptics.heavy();
          }
        }
      }
    }
  };
  function duckPrize(engine2) {
    const { H } = stageSize();
    const promptY = H * 0.185;
    const rodY = H * 0.235;
    const troughY = H * 0.745;
    const verdictPos = { x: W8 * 0.5, y: H * 0.43 };
    const prizeKind = PRIZES3[Math.floor(Math.random() * PRIZES3.length)];
    const sim = new DuckSim();
    let question = null;
    let locked = false;
    let dealtAt = performance.now();
    let hookedLatched = false;
    let torn = false;
    const timers = [];
    const later = (ms, fn) => timers.push(setTimeout(() => {
      if (!torn) fn();
    }, ms));
    img("CarnivalBackground", { position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover" });
    el("div", {
      position: "absolute",
      left: `${W8 / 2 - W8 * 0.28}px`,
      top: `${rodY - 6}px`,
      width: `${W8 * 0.56}px`,
      height: "12px",
      borderRadius: "999px",
      background: "linear-gradient(180deg, #9e6b38, #734721)",
      border: "2px solid #4d2e14",
      boxSizing: "border-box"
    });
    const duckLayer = el("div", { position: "absolute", inset: "0", pointerEvents: "none" });
    const hookLayer = el("div", { position: "absolute", inset: "0", pointerEvents: "none" });
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("width", W8);
    svg.setAttribute("height", H);
    Object.assign(svg.style, { position: "absolute", inset: "0", pointerEvents: "none" });
    const string = document.createElementNS(NS, "line");
    string.setAttribute("stroke", "#ebe0c7");
    string.setAttribute("stroke-width", "3");
    string.setAttribute("stroke-linecap", "round");
    svg.appendChild(string);
    hookLayer.appendChild(svg);
    const hookW = W8 * 0.1;
    const hookImg = img("DuckHook", {
      position: "absolute",
      width: `${hookW}px`,
      filter: "drop-shadow(0 2px 2px rgba(0,0,0,0.25))"
    }, hookLayer);
    const caughtImg = img("DuckRing", { position: "absolute", width: `${duckW}px`, display: "none" }, hookLayer);
    const caughtTag = tag("", hookLayer);
    caughtTag.style.display = "none";
    img("DuckTrough", {
      position: "absolute",
      left: `${W8 / 2}px`,
      top: `${troughY}px`,
      width: `${W8 * 1.06}px`,
      transform: "translate(-50%,-50%)",
      pointerEvents: "none"
    });
    const promptCard = el("div", {
      position: "absolute",
      left: `${W8 / 2}px`,
      top: `${promptY}px`,
      transform: "translate(-50%,-50%)",
      padding: "10px 20px",
      borderRadius: "12px",
      background: "#faf5e6",
      border: "2px solid rgba(115,89,64,0.35)",
      boxShadow: "0 5px 6px rgba(0,0,0,0.3)",
      fontSize: "34px",
      fontWeight: "900",
      color: "#33291f",
      fontVariantNumeric: "tabular-nums",
      whiteSpace: "nowrap"
    });
    const caption = el("div", {
      position: "absolute",
      left: "0",
      right: "0",
      top: `${H * 0.5}px`,
      transform: "translateY(-50%)",
      textAlign: "center",
      fontSize: "22px",
      fontWeight: "900",
      color: "#fff",
      textShadow: "0 2px 4px rgba(0,0,0,0.5)",
      pointerEvents: "none"
    });
    caption.textContent = "BASILI TUT, KANCAYI İNDİR";
    const verdictLayer = el("div", { position: "absolute", inset: "0", pointerEvents: "none", zIndex: 22 });
    let hearts = heartsRow(engine2.lives, engine2.startingLives);
    const pauseBtn = pauseButton();
    const unsub = engine2.onChange(() => {
      if (torn) return;
      hearts.remove();
      hearts = heartsRow(engine2.lives, engine2.startingLives);
      if (hookedLatched) hearts.style.display = "none";
    });
    const catcher = el("div", { position: "absolute", inset: "0", zIndex: 20, cursor: "pointer" });
    let pressStart = null;
    let nudgeActive = false;
    let breakingNudge = false;
    let nudgeTimer = 0;
    function holdBegan() {
      if (engine2.paused || engine2.banner || locked) return;
      breakingNudge = nudgeActive;
      nudgeActive = false;
      clearTimeout(nudgeTimer);
      if (pressStart == null) pressStart = performance.now();
      sim.setPressed(true);
    }
    function holdEnded(cancelled) {
      if (pressStart == null && !breakingNudge) return;
      const began = pressStart;
      pressStart = null;
      if (breakingNudge) {
        breakingNudge = false;
        sim.setPressed(false);
        return;
      }
      const held = began != null ? (performance.now() - began) / 1e3 : 1;
      if (cancelled || held < 0.45) {
        nudgeActive = true;
        nudgeTimer = setTimeout(() => {
          if (torn) return;
          nudgeActive = false;
          sim.setPressed(false);
        }, 1400);
      } else {
        sim.setPressed(false);
      }
    }
    const onUp = () => holdEnded(false);
    const onCancel = () => holdEnded(true);
    catcher.addEventListener("pointerdown", holdBegan);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    function tag(value, parent) {
      const t = el("div", {
        position: "absolute",
        transform: "translate(-50%,-50%)",
        padding: "5px 14px",
        borderRadius: "10px",
        background: "#faf5e6",
        border: "2.5px solid #d9b359",
        boxShadow: "0 4px 4px rgba(0,0,0,0.25)",
        fontSize: "26px",
        fontWeight: "900",
        color: "#33291f",
        fontVariantNumeric: "tabular-nums",
        whiteSpace: "nowrap"
      }, parent);
      t.textContent = value;
      return t;
    }
    function deal() {
      verdictLayer.innerHTML = "";
      question = engine2.makeChoiceQuestion(3);
      locked = false;
      dealtAt = performance.now();
      sim.reopen();
      promptCard.textContent = `${question.promptText} = ?`;
      promptCard.style.transition = "none";
      promptCard.style.transform = "translate(-50%,-50%) scale(0.6)";
      promptCard.style.opacity = "0";
      requestAnimationFrame(() => {
        promptCard.style.transition = "transform 0.3s cubic-bezier(0.34,1.56,0.64,1), opacity 0.2s";
        promptCard.style.transform = "translate(-50%,-50%) scale(1)";
        promptCard.style.opacity = "1";
      });
    }
    function showMiss() {
      const mark = el("div", {
        position: "absolute",
        left: `${verdictPos.x}px`,
        top: `${verdictPos.y}px`,
        transform: "translate(-50%,-50%) scale(0.3)",
        fontSize: "64px",
        fontWeight: "900",
        color: "#d9302c",
        textShadow: "0 3px 6px rgba(0,0,0,0.4)",
        transition: "transform 0.25s cubic-bezier(0.34,1.56,0.64,1)"
      }, verdictLayer);
      mark.textContent = "O";
      requestAnimationFrame(() => mark.style.transform = "translate(-50%,-50%) scale(1)");
    }
    let celebrationRays = null;
    function showCelebration() {
      hookedLatched = true;
      hearts.style.display = "none";
      pauseBtn.style.display = "none";
      caption.style.display = "none";
      const overlay = el("div", { position: "absolute", inset: "0", pointerEvents: "none", zIndex: 25 });
      el("div", {
        position: "absolute",
        inset: "0",
        backdropFilter: "blur(14px)",
        WebkitBackdropFilter: "blur(14px)",
        background: "rgba(255,219,140,0.78)"
      }, overlay);
      el("div", {
        position: "absolute",
        left: `${W8 / 2}px`,
        top: `${H * 0.42}px`,
        width: "540px",
        height: "540px",
        transform: "translate(-50%,-50%)",
        borderRadius: "50%",
        background: "radial-gradient(circle, rgba(255,236,170,0.9) 0%, rgba(255,236,170,0.4) 45%, transparent 70%)"
      }, overlay);
      celebrationRays = el("div", {
        position: "absolute",
        left: `${W8 / 2}px`,
        top: `${H * 0.42}px`,
        width: "620px",
        height: "620px",
        borderRadius: "50%",
        opacity: "0.65",
        background: "repeating-conic-gradient(rgba(255,224,120,0.75) 0deg 11deg, transparent 11deg 30deg)",
        WebkitMaskImage: "radial-gradient(circle, black 0%, transparent 68%)",
        maskImage: "radial-gradient(circle, black 0%, transparent 68%)"
      }, overlay);
      const prize = img(prizeKind, {
        position: "absolute",
        left: `${W8 / 2}px`,
        top: `${H * 0.42}px`,
        width: `${W8 * 0.62}px`,
        transform: "translate(-50%,-50%) scale(0.1)",
        opacity: "0",
        filter: "drop-shadow(0 12px 18px rgba(0,0,0,0.35))",
        transition: "transform 0.45s cubic-bezier(0.34,1.7,0.64,1), opacity 0.2s"
      }, overlay);
      requestAnimationFrame(() => {
        prize.style.transform = "translate(-50%,-50%) scale(1)";
        prize.style.opacity = "1";
      });
      bannerPill8("TAKILDI!", overlay, H * 0.82);
    }
    sim.onCatch = (option) => {
      if (locked || !question) return;
      locked = true;
      const rt = (performance.now() - dealtAt) / 1e3;
      if (option === question.correctIndex) {
        engine2.answered(true, Math.min(rt, 5));
        engine2.wonPrize(prizeKind);
        later(900, () => {
          if (engine2.phase !== "playing") return;
          showCelebration();
          engine2.finishGame({ won: true, bannerText: "TAKILDI!" });
        });
      } else {
        later(500, () => {
          engine2.answered(false, rt);
          showMiss();
          later(1400, () => {
            if (engine2.phase === "playing" && !engine2.runEnding && !engine2.banner) {
              engine2.finishGame({ won: false, bannerText: null });
            }
          });
        });
      }
    };
    const duckNodes = /* @__PURE__ */ new Map();
    function render() {
      const alive = /* @__PURE__ */ new Set();
      for (const d of sim.ducks) {
        alive.add(d.id);
        if (!duckNodes.has(d.id)) {
          const im = img("DuckRing", { position: "absolute", width: `${duckW}px` }, duckLayer);
          const tg = tag("", duckLayer);
          duckNodes.set(d.id, { im, tg });
        }
      }
      for (const [id, n] of duckNodes) {
        if (!alive.has(id)) {
          n.im.remove();
          n.tg.remove();
          duckNodes.delete(id);
        }
      }
      for (const d of sim.ducks) {
        const n = duckNodes.get(d.id);
        const bob = Math.sin(sim.time * 2.1 + d.bobPhase) * 4;
        const tilt = Math.sin(sim.time * 1.7 + d.bobPhase) * 3;
        const x = W8 * d.x, y = H * duckYf + bob;
        n.im.style.left = `${x}px`;
        n.im.style.top = `${y}px`;
        n.im.style.transform = `translate(-50%,-50%) rotate(${tilt}deg)`;
        n.tg.style.left = `${x}px`;
        n.tg.style.top = `${y + duckW * 0.14}px`;
        if (question) n.tg.textContent = question.options[d.optionIndex];
      }
      const tipY = (hookTipRaisedY + (hookTipLowY - hookTipRaisedY) * sim.hookT) * H;
      const sway = !sim.caught && !sim.pressed ? Math.sin(sim.time * 1.4) * 2.5 : 0;
      const hx = W8 * hookX + sway;
      string.setAttribute("x1", W8 * hookX);
      string.setAttribute("y1", rodY);
      string.setAttribute("x2", hx);
      string.setAttribute("y2", tipY - hookW * 0.9);
      hookImg.style.left = `${hx}px`;
      hookImg.style.top = `${tipY - hookW * 0.45}px`;
      hookImg.style.transform = "translate(-50%,-50%) scaleX(-1)";
      if (sim.caught) {
        caughtImg.style.display = "block";
        caughtImg.style.left = `${hx}px`;
        caughtImg.style.top = `${tipY + duckW * 0.36}px`;
        caughtImg.style.transform = "translate(-50%,-50%)";
        if (question) {
          caughtTag.style.display = "block";
          caughtTag.textContent = question.options[sim.caught.optionIndex];
          caughtTag.style.left = `${hx}px`;
          caughtTag.style.top = `${tipY + duckW * 0.36 + duckW * 0.14}px`;
        }
      } else {
        caughtImg.style.display = "none";
        caughtTag.style.display = "none";
      }
      const showCaption = !sim.pressed && !sim.caught && !locked && !engine2.banner && !hookedLatched;
      caption.style.display = showCaption ? "block" : "none";
      if (showCaption) {
        caption.style.opacity = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(sim.time * 4));
      }
      if (celebrationRays) {
        celebrationRays.style.transform = `translate(-50%,-50%) rotate(${sim.time * 26}deg)`;
      }
    }
    const DT3 = 1 / 60;
    let raf = 0, last = performance.now(), acc = 0;
    function frame(now) {
      raf = requestAnimationFrame(frame);
      const elapsed = Math.min(0.25, (now - last) / 1e3);
      last = now;
      if (!engine2.paused) {
        acc += elapsed;
        while (acc >= DT3) {
          sim.step(DT3);
          acc -= DT3;
        }
      } else {
        acc = 0;
      }
      render();
    }
    sim.start(3);
    deal();
    render();
    raf = requestAnimationFrame(frame);
    return () => {
      torn = true;
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      clearTimeout(nudgeTimer);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      unsub();
    };
  }

  // src/scenes/fireworks.js
  var W9 = 390;
  var shellXf = [0.2, 0.5, 0.8];
  var shellX = (i) => W9 * shellXf[i];
  var shellW = W9 * 0.16;
  var cardW = W9 * 0.24;
  var HOLD_DURATION = 1.35;
  var SPRING2 = "cubic-bezier(0.34,1.56,0.64,1)";
  var PALETTE = ["rgb(255,199,64)", "rgb(242,89,77)", "rgb(64,199,179)", "rgb(242,115,191)"];
  var BANNER_GREEN9 = [
    "OLDU!",
    "NAKAVT!",
    "BİNİN!",
    "KAZANDIN!",
    "YOLA!",
    "KALK!",
    "PATLADI!",
    "AÇILDI!",
    "SOHBET!",
    "UÇTUN!",
    "YAKALADIN!",
    "TAKILDI!",
    "İŞTE!",
    "MUHTEŞEM!",
    "TATLI!",
    "AFERİN!"
  ];
  function bannerPill9(text, parent, topY = stageSize().H * 0.42) {
    const bg = BANNER_GREEN9.includes(text) ? "rgb(38,166,77)" : text === "SÜRE!" ? "rgb(230,153,31)" : "rgb(209,56,46)";
    const pill = el("div", {
      position: "absolute",
      left: `${W9 / 2}px`,
      top: `${topY}px`,
      transform: "translate(-50%,-50%) translateY(0px) scale(0.5)",
      opacity: "0",
      padding: "14px 42px",
      borderRadius: "999px",
      background: bg,
      color: "#fff",
      fontSize: "46px",
      fontWeight: "900",
      whiteSpace: "nowrap",
      boxShadow: "0 8px 12px rgba(0,0,0,0.3)",
      transition: `transform 0.3s ${SPRING2}, opacity 0.25s`,
      pointerEvents: "none",
      zIndex: 45
    }, parent);
    pill.textContent = text;
    const maxW = W9 - 24;
    if (pill.offsetWidth > maxW) {
      pill.style.fontSize = `${Math.max(
        46 * 0.55,
        46 * (maxW - 84) / (pill.offsetWidth - 84)
      )}px`;
    }
    requestAnimationFrame(() => {
      pill.style.transform = "translate(-50%,-50%) translateY(0px) scale(1)";
      pill.style.opacity = "1";
    });
    return pill;
  }
  function fireworks(engine2) {
    const { H } = stageSize();
    const promptY = H * 0.165;
    const shellY = H * 0.6;
    const cardH2 = H * 0.075;
    img("FireworksBackground", {
      position: "absolute",
      inset: "0",
      width: "100%",
      height: "100%",
      objectFit: "cover"
    });
    const burstLayer = el("div", { position: "absolute", inset: "0", pointerEvents: "none", zIndex: 1 });
    const shellLayer = el("div", { position: "absolute", inset: "0", zIndex: 2 });
    const uiLayer = el("div", { position: "absolute", inset: "0", pointerEvents: "none", zIndex: 3 });
    const verdictLayer = el("div", { position: "absolute", inset: "0", pointerEvents: "none", zIndex: 4 });
    const bannerLayer = el("div", { position: "absolute", inset: "0", pointerEvents: "none", zIndex: 5 });
    let hearts = heartsRow(engine2.lives, engine2.startingLives);
    pauseButton();
    const unsub = engine2.onChange(() => {
      if (torn) return;
      hearts.remove();
      hearts = heartsRow(engine2.lives, engine2.startingLives);
    });
    let question = null;
    let questionNum = 0;
    let spent = /* @__PURE__ */ new Set();
    let holding = null;
    let holdProgress = 1;
    let ringIndex = null;
    let launched = null;
    let locked = false;
    let revealStep = 0;
    let dealtAt = performance.now();
    let holdToken = 0;
    let lastTick = 4;
    let burstID = 0;
    let sceneT = 0;
    let torn = false;
    const bursts = [];
    const shells = [];
    const timeouts = /* @__PURE__ */ new Set();
    const later = (fn, ms) => {
      const id = setTimeout(() => {
        timeouts.delete(id);
        fn();
      }, ms);
      timeouts.add(id);
      return id;
    };
    const ringColor = (p) => {
      const t = 1 - p;
      return `rgb(${Math.round(250 - 26 * t)}, ${Math.round(184 - 133 * t)}, 38)`;
    };
    let promptCard = null;
    const holdLabel = el("div", {
      position: "absolute",
      left: `${W9 / 2}px`,
      top: `${H * 0.35}px`,
      transform: "translate(-50%,-50%)",
      fontSize: "26px",
      fontWeight: "900",
      color: "#fff",
      whiteSpace: "nowrap",
      letterSpacing: "1px",
      textShadow: "0 2px 4px rgba(0,0,0,0.5)",
      display: "none"
    }, uiLayer);
    holdLabel.textContent = "BASILI TUT, FIRLAT";
    function buildShell(i) {
      const wrap = el("div", {
        position: "absolute",
        left: `${shellX(i)}px`,
        top: `${shellY}px`,
        transform: "translate(-50%,-50%) translateY(0px) scale(1)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "8px",
        touchAction: "none",
        cursor: "pointer",
        userSelect: "none",
        WebkitUserSelect: "none",
        transition: `transform 0.25s ${SPRING2}`
      }, shellLayer);
      const shell = img("FireworksShell", {
        width: `${shellW}px`,
        display: "block",
        transformOrigin: "50% 100%",
        filter: `hue-rotate(${i * 95}deg) saturate(1)`
        // three liveries, one sprite
      }, wrap);
      const cardBox = el("div", {
        position: "relative",
        width: `${cardW}px`,
        height: `${cardH2}px`,
        transform: "scale(0.1)",
        opacity: "0",
        transition: `transform 0.32s ${SPRING2}, opacity 0.25s`
      }, wrap);
      const card = el("div", {
        position: "absolute",
        inset: "0",
        borderRadius: "18px",
        background: "rgb(252,242,219)",
        border: "4px solid rgb(217,179,89)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: "30px",
        fontWeight: "900",
        color: "rgb(77,41,20)",
        fontVariantNumeric: "tabular-nums",
        boxShadow: "0 5px 8px rgba(0,0,0,0.3)"
      }, cardBox);
      const svgNS = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(svgNS, "svg");
      Object.assign(svg.style, { position: "absolute", inset: "0", overflow: "visible", pointerEvents: "none" });
      const ring = document.createElementNS(svgNS, "rect");
      ring.setAttribute("x", "2");
      ring.setAttribute("y", "2");
      ring.setAttribute("width", String(cardW - 4));
      ring.setAttribute("height", String(cardH2 - 4));
      ring.setAttribute("rx", "18");
      ring.setAttribute("fill", "none");
      ring.setAttribute("stroke-width", "5");
      ring.setAttribute("stroke-linecap", "round");
      ring.setAttribute("pathLength", "100");
      ring.style.opacity = "0";
      svg.appendChild(ring);
      cardBox.appendChild(svg);
      wrap.addEventListener("pointerdown", () => {
        if (locked || engine2.paused || engine2.phase !== "playing" || engine2.runEnding) return;
        if (spent.has(i) || launched != null || holding === i) return;
        if (revealStep < i + 1) return;
        beginHold(i);
      });
      return { wrap, shell, cardBox, card, ring };
    }
    for (let i = 0; i < 3; i++) shells.push(buildShell(i));
    const onRelease = () => endHold();
    window.addEventListener("pointerup", onRelease);
    window.addEventListener("pointercancel", onRelease);
    function deal() {
      question = engine2.makeChoiceQuestion(3);
      spent = /* @__PURE__ */ new Set();
      holding = null;
      ringIndex = null;
      holdProgress = 1;
      launched = null;
      locked = false;
      holdToken += 1;
      dealtAt = performance.now();
      verdictLayer.innerHTML = "";
      bursts.forEach((b) => b.root.remove());
      bursts.length = 0;
      promptCard?.remove();
      promptCard = el("div", {
        position: "absolute",
        left: `${W9 / 2}px`,
        top: `${promptY}px`,
        transform: "translate(-50%,-50%) scale(0.6)",
        opacity: "0",
        padding: "10px 20px",
        borderRadius: "12px",
        background: "rgb(250,245,230)",
        border: "2px solid rgba(115,89,64,0.35)",
        fontSize: "34px",
        fontWeight: "900",
        color: "rgb(51,41,31)",
        fontVariantNumeric: "tabular-nums",
        whiteSpace: "nowrap",
        boxShadow: "0 5px 6px rgba(0,0,0,0.3)",
        transition: `transform 0.28s ${SPRING2}, opacity 0.22s`
      }, uiLayer);
      promptCard.textContent = `${question.promptText} = ?`;
      requestAnimationFrame(() => {
        promptCard.style.transform = "translate(-50%,-50%) translateY(0px) scale(1)";
        promptCard.style.opacity = "1";
      });
      shells.forEach((s, i) => {
        s.wrap.style.transition = `transform 0.25s ${SPRING2}`;
        s.wrap.style.transform = "translate(-50%,-50%) translateY(0px) scale(1)";
        s.wrap.style.opacity = "1";
        s.shell.style.transition = "none";
        s.shell.style.transform = "none";
        s.shell.style.filter = `hue-rotate(${i * 95}deg) saturate(1)`;
        s.card.textContent = question.options[i];
        s.cardBox.style.transform = "scale(0.1)";
        s.cardBox.style.opacity = "0";
        s.ring.style.opacity = "0";
      });
      revealStep = 0;
      later(() => {
        for (let step = 1; step <= 3; step++) {
          later(() => {
            revealStep = step;
            const s = shells[step - 1];
            s.cardBox.style.transform = "scale(1)";
            s.cardBox.style.opacity = "1";
          }, (step - 1) * 180);
        }
      }, 700);
    }
    function beginHold(i) {
      holdToken += 1;
      holding = i;
      ringIndex = i;
      holdProgress = 1;
      lastTick = 4;
      Sound.play("tap");
      Haptics.light();
      const s = shells[i];
      s.wrap.style.transform = "translate(-50%,-50%) translateY(0px) scale(1.08)";
      s.ring.style.transition = "none";
      s.ring.style.opacity = "1";
      s.ring.style.strokeDasharray = "100 100";
      s.ring.style.stroke = ringColor(1);
    }
    function endHold() {
      if (holding == null) return;
      const i = holding;
      const token = ++holdToken;
      holding = null;
      const s = shells[i];
      s.wrap.style.transform = "translate(-50%,-50%) translateY(0px) scale(1)";
      s.shell.style.transition = `transform 0.25s ${SPRING2}`;
      s.shell.style.transform = "none";
      if (holdProgress > 0.9) {
        s.ring.style.transition = "stroke-dasharray 0.14s ease-out";
        s.ring.style.strokeDasharray = "80 100";
        holdProgress = 0.8;
        later(() => {
          if (holdToken !== token || holding != null) return;
          s.ring.style.transition = `stroke-dasharray 0.4s ${SPRING2}`;
          s.ring.style.strokeDasharray = "100 100";
          holdProgress = 1;
          later(() => {
            if (holdToken !== token || holding != null) return;
            s.ring.style.transition = "opacity 0.25s ease-out";
            s.ring.style.opacity = "0";
            ringIndex = null;
          }, 550);
        }, 170);
      } else {
        s.ring.style.transition = `stroke-dasharray 0.35s ${SPRING2}`;
        s.ring.style.strokeDasharray = "100 100";
        holdProgress = 1;
        later(() => {
          if (holdToken !== token || holding != null) return;
          s.ring.style.transition = "opacity 0.25s ease-out";
          s.ring.style.opacity = "0";
          ringIndex = null;
        }, 450);
      }
    }
    function igniteShell(i) {
      if (!question || locked) return;
      holding = null;
      ringIndex = null;
      holdProgress = 1;
      const s = shells[i];
      s.ring.style.opacity = "0";
      s.wrap.style.transform = "translate(-50%,-50%) translateY(0px) scale(1)";
      s.shell.style.transition = "none";
      s.shell.style.transform = "none";
      const rt = (performance.now() - dealtAt) / 1e3;
      if (i === question.correctIndex) {
        locked = true;
        launched = i;
        Sound.play("rocket");
        Haptics.heavy();
        s.wrap.style.transition = "transform 0.45s ease-in, opacity 0.45s ease-in";
        s.wrap.style.transform = `translate(-50%,-50%) translateY(${-H * 0.9}px) scale(1)`;
        s.wrap.style.opacity = "0";
        later(() => {
          fireApexBurst(i);
          engine2.answered(true, rt);
          runFinale();
          questionNum += 1;
          if (questionNum >= engine2.targetCorrect) {
            showBanner("MUHTEŞEM!");
            engine2.finishGame({ won: true, bannerText: "MUHTEŞEM!" });
          } else {
            later(() => {
              if (engine2.phase === "playing" && !engine2.runEnding) deal();
            }, 2100);
          }
        }, 430);
      } else {
        spent.add(i);
        s.shell.style.transition = `transform 0.4s ${SPRING2}, filter 0.4s`;
        s.shell.style.transform = "rotate(5deg) scale(1.06, 0.80)";
        s.shell.style.filter = `hue-rotate(${i * 95}deg) saturate(0.25)`;
        s.cardBox.style.transform = "scale(0.1)";
        s.cardBox.style.opacity = "0";
        showMiss(i);
        engine2.answered(false, rt);
      }
    }
    function showMiss(i) {
      const mark = el("div", {
        position: "absolute",
        left: `${shellX(i)}px`,
        top: `${shellY}px`,
        transform: "translate(-50%,-50%) translateY(0px) scale(0.3)",
        fontSize: "72px",
        fontWeight: "900",
        color: "#d9302c",
        textShadow: "0 3px 6px rgba(0,0,0,0.4)",
        transition: `transform 0.25s ${SPRING2}, opacity 0.2s`
      }, verdictLayer);
      mark.textContent = "O";
      requestAnimationFrame(() => mark.style.transform = "translate(-50%,-50%) translateY(0px) scale(1)");
      later(() => {
        mark.style.opacity = "0";
        later(() => mark.remove(), 220);
      }, 800);
    }
    function showBanner(text) {
      bannerPill9(text, bannerLayer);
    }
    function spawnBurst(xf, yf, color, scale) {
      const root = el("div", {
        position: "absolute",
        left: `${xf * W9}px`,
        top: `${yf * H}px`,
        width: "0",
        height: "0",
        pointerEvents: "none"
      }, burstLayer);
      const flashSize = 26 * scale;
      const flash = el("div", {
        position: "absolute",
        width: `${flashSize}px`,
        height: `${flashSize}px`,
        marginLeft: `${-flashSize / 2}px`,
        marginTop: `${-flashSize / 2}px`,
        borderRadius: "50%",
        background: color,
        filter: "blur(3px)"
      }, root);
      const sparks = [];
      const sparkSize = 7 * scale;
      for (let i = 0; i < 12; i++) {
        sparks.push(el("div", {
          position: "absolute",
          width: `${sparkSize}px`,
          height: `${sparkSize}px`,
          marginLeft: `${-sparkSize / 2}px`,
          marginTop: `${-sparkSize / 2}px`,
          borderRadius: "50%",
          background: color
        }, root));
      }
      bursts.push({ root, flash, sparks, scale, born: sceneT });
    }
    function fireApexBurst(i) {
      Sound.play("firework");
      burstID += 1;
      spawnBurst(shellXf[i], 0.22, PALETTE[burstID % PALETTE.length], 2.1);
    }
    function runFinale() {
      const cols = [0.2, 0.5, 0.8];
      const rows = [0.3, 0.2, 0.11];
      let i = 0;
      for (const row of rows) {
        for (const col of cols) {
          const idx = i;
          later(() => {
            if (torn) return;
            spawnBurst(col, row, PALETTE[idx % PALETTE.length], 1.3);
            Haptics.light();
          }, idx * 150);
          i += 1;
        }
      }
    }
    let raf = 0, lastNow = performance.now();
    function frame(now) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, (now - lastNow) / 1e3);
      lastNow = now;
      if (!engine2.paused) sceneT += dt;
      if (holding != null && !engine2.paused) {
        holdProgress = Math.max(0, holdProgress - dt / HOLD_DURATION);
        const s = shells[holding];
        s.ring.style.transition = "none";
        s.ring.style.strokeDasharray = `${Math.max(0.1, holdProgress * 100)} 100`;
        s.ring.style.stroke = ringColor(holdProgress);
        const tick = Math.floor(holdProgress * 4);
        if (tick < lastTick) {
          lastTick = tick;
          Haptics.light();
        }
        const intensity = 1 - holdProgress;
        const shakeX = Math.sin(sceneT * 46) * (3 + intensity * 12);
        const tilt = Math.sin(sceneT * 39) * (1 + intensity * 6);
        s.shell.style.transition = "none";
        s.shell.style.transform = `translateX(${shakeX}px) rotate(${tilt}deg)`;
        if (holdProgress <= 0) igniteShell(holding);
      }
      const showLabel = question && !locked && holding == null && launched == null && engine2.phase === "playing" && !engine2.runEnding;
      holdLabel.style.display = showLabel ? "block" : "none";
      if (showLabel) {
        holdLabel.style.opacity = String(0.45 + 0.55 * (0.5 + 0.5 * Math.sin(sceneT * 4)));
      }
      for (let b = bursts.length - 1; b >= 0; b--) {
        const burst = bursts[b];
        const u = Math.min(1, (sceneT - burst.born) / 1.1);
        const e = 1 - Math.pow(1 - u, 2);
        burst.flash.style.transform = `scale(${0.4 + e * 1.6})`;
        burst.flash.style.opacity = String(0.9 * (1 - e));
        const sizeF = (7 - 4 * e) / 7;
        for (let i = 0; i < 12; i++) {
          const a = i / 12 * Math.PI * 2;
          const dist = (14 + 92 * e) * burst.scale;
          const gx = Math.cos(a) * dist;
          const gy = Math.sin(a) * dist + 14 * e * e * burst.scale;
          const sp = burst.sparks[i];
          sp.style.transform = `translate(${gx}px, ${gy}px) scale(${sizeF})`;
          sp.style.opacity = String(1 - e);
        }
        if (u >= 1) {
          burst.root.remove();
          bursts.splice(b, 1);
        }
      }
    }
    deal();
    raf = requestAnimationFrame(frame);
    return () => {
      torn = true;
      cancelAnimationFrame(raf);
      timeouts.forEach(clearTimeout);
      timeouts.clear();
      window.removeEventListener("pointerup", onRelease);
      window.removeEventListener("pointercancel", onRelease);
      unsub();
    };
  }

  // src/scenes/messages.js
  var W10 = 390;
  var spring2 = "cubic-bezier(0.34,1.56,0.64,1)";
  var INK2 = "rgb(51,41,31)";
  var INK_DARK = "rgb(77,41,20)";
  var INK_SOFT = "rgb(115,71,31)";
  var CREAM3 = "rgb(250,245,230)";
  var ORANGE = "rgb(230,107,46)";
  var BORDER = "rgba(115,89,64,0.30)";
  var FOODS = [
    ["muz", "\u{1F34C}"],
    ["elma", "\u{1F34E}"],
    ["çilek", "\u{1F353}"],
    ["karpuz", "\u{1F349}"],
    ["donut", "\u{1F369}"],
    ["kurabiye", "\u{1F36A}"],
    ["pizza", "\u{1F355}"],
    ["dondurma", "\u{1F366}"],
    ["mango", "\u{1F96D}"],
    ["cupcake", "\u{1F9C1}"]
  ];
  var BANNER_GREEN10 = [
    "OLDU!",
    "NAKAVT!",
    "BİNİN!",
    "KAZANDIN!",
    "YOLA!",
    "KALK!",
    "PATLADI!",
    "AÇILDI!",
    "SOHBET!",
    "UÇTUN!",
    "YAKALADIN!",
    "TAKILDI!",
    "İŞTE!",
    "MUHTEŞEM!",
    "TATLI!",
    "AFERİN!"
  ];
  function bannerPill10(text, parent, topY = stageSize().H * 0.42) {
    const bg = BANNER_GREEN10.includes(text) ? "rgb(38,166,77)" : text === "SÜRE!" ? "rgb(230,153,31)" : "rgb(209,56,46)";
    const pill = el("div", {
      position: "absolute",
      left: `${W10 / 2}px`,
      top: `${topY}px`,
      transform: "translate(-50%,-50%) scale(0.5)",
      opacity: "0",
      padding: "14px 42px",
      borderRadius: "999px",
      background: bg,
      color: "#fff",
      fontSize: "46px",
      fontWeight: "900",
      whiteSpace: "nowrap",
      boxShadow: "0 8px 12px rgba(0,0,0,0.3)",
      transition: `transform 0.3s ${spring2}, opacity 0.25s`,
      pointerEvents: "none",
      zIndex: 45
    }, parent);
    pill.textContent = text;
    const maxW = W10 - 24;
    if (pill.offsetWidth > maxW) {
      pill.style.fontSize = `${Math.max(
        46 * 0.55,
        46 * (maxW - 84) / (pill.offsetWidth - 84)
      )}px`;
    }
    requestAnimationFrame(() => {
      pill.style.transform = "translate(-50%,-50%) scale(1)";
      pill.style.opacity = "1";
    });
    return pill;
  }
  function messages(engine2) {
    const { H } = stageSize();
    let problem = null;
    let entry = "";
    let locked = true;
    let typing = false;
    let sent = 0;
    let firstText = true;
    let dealtAt = performance.now();
    let torn = false;
    let gt = 0;
    const tasks = [];
    const schedule = (delay, fn) => tasks.push({ at: gt + delay, fn });
    el("div", {
      position: "absolute",
      inset: "0",
      background: "linear-gradient(rgb(255,227,168), rgb(242,179,117))"
    });
    el("div", {
      position: "absolute",
      inset: "0",
      background: "radial-gradient(380px circle at 50% 25%, rgba(255,255,255,0.30), transparent)"
    });
    const layer = el("div", { position: "absolute", inset: "0" });
    const styleTag = el("style", {}, layer);
    styleTag.textContent = `@keyframes msgsDotBounce {
    from { transform: translateY(2px); } to { transform: translateY(-3px); }
  }`;
    const bar = el("div", {
      // web has no notch — the bar rides just under the raised hearts (iOS
      // used 0.175 to clear the safe area)
      position: "absolute",
      left: `${W10 / 2}px`,
      top: `${H * 0.115}px`,
      transform: "translate(-50%,-50%)",
      width: "340px",
      boxSizing: "border-box",
      display: "flex",
      alignItems: "center",
      gap: "10px",
      padding: "8px 14px",
      borderRadius: "999px",
      background: "rgb(252,242,219)",
      border: `2px solid ${BORDER}`,
      boxShadow: "0 4px 6px rgba(0,0,0,0.18)"
    }, layer);
    const avatar = el("div", {
      width: "42px",
      height: "42px",
      borderRadius: "50%",
      flex: "none",
      background: "linear-gradient(rgb(250,166,89), rgb(230,107,64))",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontSize: "24px"
    }, bar);
    avatar.textContent = "\u{1F467}";
    const nameCol = el("div", { display: "flex", flexDirection: "column", gap: "1px" }, bar);
    const name = el("div", { fontSize: "18px", fontWeight: "900", color: INK_DARK }, nameCol);
    name.textContent = "Zeynep \u{1F6CD}\uFE0F";
    const statusRow = el("div", { display: "flex", alignItems: "center", gap: "4px" }, nameCol);
    el("div", {
      width: "7px",
      height: "7px",
      borderRadius: "50%",
      background: "rgb(64,191,89)"
    }, statusRow);
    const status = el("div", {
      fontSize: "12px",
      fontWeight: "700",
      color: INK_SOFT,
      opacity: "0.8"
    }, statusRow);
    status.textContent = "markette";
    const transcriptW = W10 * 0.94, transcriptH = H * 0.38;
    const transcript = el("div", {
      position: "absolute",
      left: `${W10 / 2 - transcriptW / 2}px`,
      top: `${H * 0.41 - transcriptH / 2}px`,
      width: `${transcriptW}px`,
      height: `${transcriptH}px`,
      overflow: "hidden",
      boxSizing: "border-box"
    }, layer);
    const thread = el("div", {
      position: "absolute",
      left: "0",
      right: "0",
      bottom: "0",
      display: "flex",
      flexDirection: "column",
      gap: "10px",
      padding: "8px 6px",
      boxSizing: "border-box"
    }, transcript);
    function landBubble(node, fromMe) {
      node.style.transformOrigin = fromMe ? "100% 100%" : "0% 100%";
      node.style.transform = "scale(0.6)";
      node.style.opacity = "0";
      node.style.transition = `transform 0.32s ${spring2}, opacity 0.22s`;
      requestAnimationFrame(() => {
        node.style.transform = "scale(1)";
        node.style.opacity = "1";
      });
    }
    function friendBubble(text) {
      const row = el("div", { display: "flex", justifyContent: "flex-start" }, thread);
      const b = el("div", {
        maxWidth: `${W10 * 0.72}px`,
        padding: "10px 14px",
        boxSizing: "border-box",
        borderRadius: "17px 17px 17px 4px",
        background: CREAM3,
        fontSize: "17px",
        fontWeight: "600",
        color: INK2,
        lineHeight: "1.25",
        boxShadow: "0 2px 3px rgba(0,0,0,0.12)"
      }, row);
      b.textContent = text;
      landBubble(b, false);
      Haptics.light();
    }
    function playerBubble(text) {
      const row = el("div", { display: "flex", justifyContent: "flex-end" }, thread);
      const b = el("div", {
        maxWidth: `${W10 * 0.72}px`,
        padding: "10px 16px",
        boxSizing: "border-box",
        borderRadius: "17px 17px 4px 17px",
        background: ORANGE,
        fontSize: "18px",
        fontWeight: "900",
        color: "#fff",
        fontVariantNumeric: "tabular-nums",
        boxShadow: "0 2px 3px rgba(0,0,0,0.12)"
      }, row);
      b.textContent = text;
      landBubble(b, true);
    }
    function photoBubble(emoji, caption) {
      const count = [...emoji].length;
      const emojiSize = count <= 4 ? 32 : count <= 8 ? 25 : 19;
      const row = el("div", { display: "flex", justifyContent: "flex-start" }, thread);
      const card = el("div", {
        width: "170px",
        borderRadius: "14px",
        overflow: "hidden",
        border: "3px solid #fff",
        boxSizing: "content-box",
        boxShadow: "0 3px 5px rgba(0,0,0,0.18)",
        transform: "rotate(-1.5deg)"
      }, row);
      const photo = el("div", {
        width: "170px",
        height: "104px",
        background: "linear-gradient(rgb(242,224,184), rgb(217,184,140))",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: "2px"
      }, card);
      const items = el("div", {
        width: "152px",
        textAlign: "center",
        fontSize: `${emojiSize}px`,
        lineHeight: "1.05",
        wordBreak: "break-all"
      }, photo);
      items.textContent = emoji;
      el("div", {
        width: "130px",
        height: "5px",
        borderRadius: "2px",
        background: "rgb(140,102,66)",
        flex: "none"
      }, photo);
      const sticker = el("div", {
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "7px 10px",
        background: "rgb(255,219,89)"
      }, card);
      const cap = el("div", {
        fontSize: "15px",
        fontWeight: "900",
        color: INK_DARK,
        fontVariantNumeric: "tabular-nums"
      }, sticker);
      cap.textContent = caption;
      const cam = el("div", { fontSize: "12px", opacity: "0.5" }, sticker);
      cam.textContent = "\u{1F4F7}";
      landBubble(card, false);
      Haptics.light();
    }
    let typingRow = null;
    let typingDots = [];
    function setTyping(on) {
      typing = on;
      if (on && !typingRow) {
        typingRow = el("div", { display: "flex", justifyContent: "flex-start" }, thread);
        const b = el("div", {
          display: "flex",
          gap: "5px",
          padding: "13px 16px",
          borderRadius: "17px 17px 17px 4px",
          background: CREAM3,
          boxShadow: "0 2px 3px rgba(0,0,0,0.12)"
        }, typingRow);
        typingDots = [];
        for (let i = 0; i < 3; i++) {
          typingDots.push(el("div", {
            width: "8px",
            height: "8px",
            borderRadius: "50%",
            background: "rgb(140,128,115)",
            animation: `msgsDotBounce 0.4s ease-in-out ${i * 0.14}s infinite alternate`
          }, b));
        }
        landBubble(b, false);
      } else if (!on && typingRow) {
        typingRow.remove();
        typingRow = null;
        typingDots = [];
      }
    }
    const replyBar = el("div", {
      position: "absolute",
      left: `${W10 / 2}px`,
      top: `${H * 0.632}px`,
      transform: "translate(-50%,-50%)",
      width: `${W10 * 0.9}px`,
      display: "flex",
      alignItems: "center",
      gap: "10px",
      boxSizing: "border-box"
    }, layer);
    const entryField = el("div", {
      flex: "1",
      padding: "9px 16px",
      borderRadius: "999px",
      boxSizing: "border-box",
      background: "#fff",
      border: `1.5px solid rgba(115,89,64,0.25)`,
      fontSize: "22px",
      fontWeight: "900",
      fontVariantNumeric: "tabular-nums"
    }, replyBar);
    const sendBtn = el("button", {
      width: "38px",
      height: "38px",
      borderRadius: "50%",
      flex: "none",
      border: "none",
      padding: "0",
      cursor: "pointer",
      fontFamily: "inherit",
      background: "rgb(191,179,158)",
      color: "#fff",
      fontSize: "22px",
      fontWeight: "900",
      lineHeight: "38px",
      transition: "background 0.15s, transform 0.1s"
    }, replyBar);
    sendBtn.textContent = "\u2191";
    sendBtn.onclick = () => submit();
    function renderEntry() {
      const empty = !entry.length;
      entryField.textContent = empty ? "₺…" : `₺${entry}`;
      entryField.style.color = INK2;
      entryField.style.opacity = empty ? "0.35" : "1";
      sendBtn.style.background = empty ? "rgb(191,179,158)" : ORANGE;
    }
    const keyW = W10 * 0.295, keyH = H * 0.052, gap = W10 * 0.018;
    const keypadTopY = H * 0.665;
    const pad = el("div", {
      position: "absolute",
      left: "0",
      top: `${keypadTopY}px`,
      width: `${W10}px`,
      padding: "12px 0",
      boxSizing: "border-box",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap: `${gap}px`,
      background: "rgba(115,84,56,0.28)"
    }, layer);
    const rows = [["1", "2", "3"], ["4", "5", "6"], ["7", "8", "9"], ["", "0", "\u232B"]];
    rows.forEach((row) => {
      const r = el("div", { display: "flex", gap: `${gap}px` }, pad);
      row.forEach((k) => {
        if (!k) {
          el("div", { width: `${keyW}px`, height: `${keyH}px` }, r);
          return;
        }
        const back = k === "\u232B";
        const b = el("button", {
          width: `${keyW}px`,
          height: `${keyH}px`,
          borderRadius: "10px",
          border: `2px solid rgba(115,89,64,0.35)`,
          boxSizing: "border-box",
          background: CREAM3,
          cursor: "pointer",
          fontFamily: "inherit",
          padding: "0",
          fontSize: back ? "22px" : "26px",
          fontWeight: "900",
          color: back ? "rgb(191,56,41)" : INK2,
          boxShadow: "0 3px 3px rgba(0,0,0,0.25)",
          transition: "transform 0.08s ease-out, filter 0.08s ease-out"
        }, r);
        b.textContent = k;
        const press = (down) => {
          b.style.transform = down ? "translateY(2px) scale(0.95)" : "none";
          b.style.filter = down ? "brightness(0.93)" : "none";
        };
        b.addEventListener("pointerdown", () => press(true));
        b.addEventListener("pointerup", () => press(false));
        b.addEventListener("pointerleave", () => press(false));
        b.onclick = () => back ? tapBackspace() : tapDigit(k);
      });
    });
    function tapDigit(d) {
      if (engine2.paused || engine2.banner || locked) return;
      Sound.play("key");
      if (!problem || typing || entry.length >= 4) return;
      entry += d;
      Haptics.light();
      renderEntry();
    }
    function tapBackspace() {
      if (engine2.paused || engine2.banner) return;
      Sound.play("key");
      if (locked || !entry.length) return;
      entry = entry.slice(0, -1);
      Haptics.light();
      renderEntry();
    }
    const onKey = (e) => {
      if (e.key >= "0" && e.key <= "9") tapDigit(e.key);
      else if (e.key === "Backspace") tapBackspace();
      else if (e.key === "Enter") submit();
    };
    window.addEventListener("keydown", onKey);
    el("div", {
      position: "absolute",
      inset: "0",
      pointerEvents: "none",
      zIndex: 5,
      background: `radial-gradient(${W10 * 1.05}px circle at 50% 42%, transparent 62%, rgba(0,0,0,0.15) 100%)`
    }, layer);
    let hearts = heartsRow(engine2.lives, engine2.startingLives);
    pauseButton();
    let bannerNode = null;
    const unsub = engine2.onChange(() => {
      if (torn) return;
      hearts.remove();
      hearts = heartsRow(engine2.lives, engine2.startingLives);
      typingDots.forEach((d) => d.style.animationPlayState = engine2.paused ? "paused" : "running");
      if (engine2.banner && !bannerNode) {
        bannerNode = bannerPill10(engine2.banner);
      } else if (!engine2.banner && bannerNode) {
        bannerNode.remove();
        bannerNode = null;
      }
    });
    function showMark(right) {
      const mark = el("div", {
        position: "absolute",
        left: `${W10 / 2}px`,
        top: `${H * 0.4}px`,
        transform: "translate(-50%,-50%) scale(0.3)",
        fontSize: "64px",
        fontWeight: "900",
        color: right ? "#2ca24c" : "#d9302c",
        textShadow: "0 3px 6px rgba(0,0,0,0.4)",
        transition: `transform 0.25s ${spring2}`,
        pointerEvents: "none",
        zIndex: 12
      }, layer);
      mark.textContent = right ? "\u2713" : "O";
      requestAnimationFrame(() => mark.style.transform = "translate(-50%,-50%) scale(1)");
      schedule(0.9, () => {
        mark.style.transition += ", opacity 0.3s";
        mark.style.opacity = "0";
      });
      schedule(1.3, () => mark.remove());
    }
    function makeChatProblem() {
      const cap = engine2.tableCap;
      const food = FOODS[Math.floor(Math.random() * FOODS.length)];
      const unitMax = Math.max(2, Math.min(cap, 9));
      const countMax = Math.max(2, Math.min(cap, 12));
      const unit = 2 + Math.floor(Math.random() * (unitMax - 1));
      const count = 2 + Math.floor(Math.random() * (countMax - 1));
      const text = firstText ? `selam! marketeyim \u{1F6D2} ${food[0]} tanesi ${unit} lira. ${count} tane kaç lira?` : [
        `şimdi ${food[0]} alıyorum! tanesi ${unit} lira. ${count} tane kaç?`,
        `${food[0]} de istiyorum \u{1F60B} tanesi ${unit} lira. ${count} tane kaç?`,
        `oo, ${food[0]}! tanesi ${unit} lira. ${count} tane kaç?`,
        `${food[0]} almaya karar verdim. tanesi ${unit} lira. ${count} tane kaç?`
      ][Math.floor(Math.random() * 4)];
      firstText = false;
      engine2.lastFact = { a: unit, b: count };
      return {
        text,
        photoEmoji: food[1].repeat(count),
        // ALL of them — countable off the photo
        photoCaption: `tanesi ${unit} ₺`,
        answer: unit * count
      };
    }
    function spawnChatProblem() {
      entry = "";
      renderEntry();
      locked = true;
      const p = makeChatProblem();
      problem = p;
      setTyping(true);
      schedule(0.9, () => {
        if (problem !== p || engine2.phase !== "playing") return;
        friendBubble(p.text);
      });
      schedule(1.7, () => {
        if (problem !== p || engine2.phase !== "playing") return;
        setTyping(false);
        photoBubble(p.photoEmoji, p.photoCaption);
        dealtAt = performance.now();
        locked = false;
      });
    }
    function submit() {
      if (engine2.paused || engine2.banner || locked || !entry.length) return;
      if (!problem || typing) return;
      Sound.play("tap");
      locked = true;
      const rt = (performance.now() - dealtAt) / 1e3;
      const correct = Number(entry) === problem.answer;
      const answer = problem.answer;
      playerBubble(`₺${entry}`);
      entry = "";
      renderEntry();
      problem = null;
      schedule(0.7, () => {
        if (engine2.phase !== "playing") return;
        if (correct) {
          friendBubble([
            "aynen o!! \u{1F389}",
            "çok hızlısın \u{1F60D}",
            "harika, teşekkürler!! \u{1F49C}"
          ][Math.floor(Math.random() * 3)]);
          engine2.answered(true, rt);
          showMark(true);
          sent += 1;
          if (sent >= engine2.targetCorrect) {
            schedule(1, () => {
              if (engine2.phase === "playing" && !engine2.runEnding) {
                engine2.finishGame({ won: true, bannerText: "SOHBET!" });
              }
            });
            return;
          }
        } else {
          engine2.answered(false, rt);
          showMark(false);
          if (engine2.phase !== "playing" || engine2.runEnding) return;
          friendBubble(`₺${answer} olur! sorun değil \u{1F49C}`);
          sent += 1;
          if (sent >= engine2.targetCorrect) {
            schedule(1.6, () => {
              if (engine2.phase === "playing" && !engine2.runEnding) {
                engine2.finishGame({ won: true, bannerText: null });
              }
            });
            return;
          }
        }
        schedule(1.1, () => {
          if (engine2.phase === "playing" && !engine2.runEnding && !engine2.banner) {
            spawnChatProblem();
          }
        });
      });
    }
    let raf = 0, last = performance.now();
    function frame(now) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.25, (now - last) / 1e3);
      last = now;
      if (engine2.paused) return;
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
      window.removeEventListener("keydown", onKey);
      unsub();
    };
  }

  // src/scenes/cardTrick.js
  var W11 = 390;
  var cardW2 = W11 * 0.26;
  var cardH = cardW2 * 1.55;
  var slotX = (slot, count) => W11 * (count === 2 ? [0.3, 0.7] : [0.2, 0.5, 0.8])[Math.min(slot, count - 1)];
  var FACES = ["CardFaceDuck", "CardFaceStar", "CardFaceHeart"];
  var SPRING3 = "cubic-bezier(0.34,1.56,0.64,1)";
  var CHIP_W = 88;
  var CHIP_H = 56;
  var BANNER_GREEN11 = [
    "OLDU!",
    "NAKAVT!",
    "BİNİN!",
    "KAZANDIN!",
    "YOLA!",
    "KALK!",
    "PATLADI!",
    "AÇILDI!",
    "SOHBET!",
    "UÇTUN!",
    "YAKALADIN!",
    "TAKILDI!",
    "İŞTE!",
    "MUHTEŞEM!",
    "TATLI!",
    "AFERİN!"
  ];
  function bannerPill11(text, parent, topY = stageSize().H * 0.42) {
    const bg = BANNER_GREEN11.includes(text) ? "rgb(38,166,77)" : text === "SÜRE!" ? "rgb(230,153,31)" : "rgb(209,56,46)";
    const pill = el("div", {
      position: "absolute",
      left: `${W11 / 2}px`,
      top: `${topY}px`,
      transform: "translate(-50%,-50%) scale(0.5)",
      opacity: "0",
      padding: "14px 42px",
      borderRadius: "999px",
      background: bg,
      color: "#fff",
      fontSize: "46px",
      fontWeight: "900",
      whiteSpace: "nowrap",
      boxShadow: "0 8px 12px rgba(0,0,0,0.3)",
      transition: `transform 0.3s ${SPRING3}, opacity 0.25s`,
      pointerEvents: "none",
      zIndex: 45
    }, parent);
    pill.textContent = text;
    const maxW = W11 - 24;
    if (pill.offsetWidth > maxW) {
      pill.style.fontSize = `${Math.max(
        46 * 0.55,
        46 * (maxW - 84) / (pill.offsetWidth - 84)
      )}px`;
    }
    requestAnimationFrame(() => {
      pill.style.transform = "translate(-50%,-50%) scale(1)";
      pill.style.opacity = "1";
    });
    return pill;
  }
  function cardTrick(engine2) {
    const { H } = stageSize();
    const promptY = H * 0.27;
    const cardY = H * 0.56;
    const chipY = H * 0.74;
    img("CardTrickBackground", {
      position: "absolute",
      inset: "0",
      width: "100%",
      height: "100%",
      objectFit: "cover"
    });
    const layer = el("div", { position: "absolute", inset: "0" });
    const bannerLayer = el("div", { position: "absolute", inset: "0", zIndex: 35, pointerEvents: "none" });
    let hearts = heartsRow(engine2.lives, engine2.startingLives);
    pauseButton();
    const unsub = engine2.onChange(() => {
      hearts.remove();
      hearts = heartsRow(engine2.lives, engine2.startingLives);
    });
    let torn = false;
    const timers = /* @__PURE__ */ new Set();
    const later = (ms, fn) => {
      const id = setTimeout(() => {
        timers.delete(id);
        if (!torn) fn();
      }, ms);
      timers.add(id);
    };
    function wait(ms) {
      return new Promise((res) => {
        let remaining = ms, last = performance.now();
        let id;
        const tick = () => {
          timers.delete(id);
          if (torn) return;
          const now = performance.now();
          if (!engine2.paused) remaining -= now - last;
          last = now;
          if (remaining <= 0) {
            res();
            return;
          }
          id = setTimeout(tick, Math.min(remaining + 5, 100));
          timers.add(id);
        };
        id = setTimeout(tick, 0);
        timers.add(id);
      });
    }
    let played = 0;
    let lastCorrect = false;
    let question = null;
    let count = 3;
    let slots = [0, 1, 2];
    let choreo = "showing";
    let dealtAll = false;
    let locked = false;
    let token = 0;
    let spawnedAt = 0;
    let cards = [], chips = [], prompt = null;
    function makePrompt() {
      const p = el("div", {
        position: "absolute",
        left: "50%",
        top: `${promptY}px`,
        transform: "translate(-50%,-50%) scale(0.5)",
        opacity: "0",
        padding: "16px 30px",
        background: "#fdf3dc",
        border: "3px solid #f0a830",
        borderRadius: "18px",
        fontSize: "32px",
        fontWeight: "900",
        color: "#3d2413",
        whiteSpace: "nowrap",
        boxShadow: "0 4px 8px rgba(0,0,0,0.25)",
        transition: `transform 0.35s ${SPRING3}, opacity 0.25s`
      }, layer);
      p.textContent = `${question.promptText} = ?`;
      p.dataset.baseTransform = "translate(-50%,-50%)";
      return p;
    }
    function makeCard(original) {
      const pos = el("div", {
        position: "absolute",
        left: `${slotX(slots[original], count) - cardW2 / 2}px`,
        top: `${cardY - cardH / 2}px`,
        width: `${cardW2}px`,
        height: `${cardH}px`,
        transition: "left 0.6s ease-in-out",
        cursor: "pointer"
      }, layer);
      const pop = el("div", {
        width: "100%",
        height: "100%",
        perspective: "700px",
        transform: "scale(0.3)",
        opacity: "0",
        transition: `transform 0.3s ${SPRING3}, opacity 0.25s`
      }, pos);
      const flip = el("div", {
        width: "100%",
        height: "100%",
        position: "relative",
        transition: "transform 0.45s ease-in-out"
      }, pop);
      const face = img(FACES[original], {
        position: "absolute",
        inset: "0",
        width: "100%",
        height: "100%",
        objectFit: "contain",
        opacity: "1",
        filter: "drop-shadow(0 6px 8px rgba(0,0,0,0.30))"
      }, flip);
      const back = img("CardBack", {
        position: "absolute",
        inset: "0",
        width: "100%",
        height: "100%",
        objectFit: "contain",
        opacity: "0",
        transform: "rotateY(180deg)",
        // reads unmirrored once turned
        filter: "drop-shadow(0 6px 8px rgba(0,0,0,0.30))"
      }, flip);
      pos.onclick = () => tapped(original);
      return { pos, pop, flip, face, back, up: true };
    }
    function makeChip(original) {
      const pos = el("div", {
        position: "absolute",
        left: `${slotX(slots[original], count) - CHIP_W / 2}px`,
        top: `${chipY - CHIP_H / 2}px`,
        width: `${CHIP_W}px`,
        height: `${CHIP_H}px`,
        transition: "left 0.6s ease-in-out",
        cursor: "pointer"
      }, layer);
      const pop = el("div", {
        width: "100%",
        height: "100%",
        boxSizing: "border-box",
        borderRadius: "14px",
        background: "#fdf3dc",
        border: "3px solid #d9b26a",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: "26px",
        fontWeight: "900",
        color: "#3d2413",
        boxShadow: "0 4px 6px rgba(0,0,0,0.25)",
        transform: "scale(0.3)",
        opacity: "0",
        transition: `transform 0.3s ${SPRING3}, opacity 0.25s`
      }, pos);
      pos.onclick = () => tapped(original);
      return { pos, pop };
    }
    const showPop = (node, on) => {
      const base = node.dataset.baseTransform ?? "";
      node.style.transform = `${base} scale(${on ? 1 : 0.3})`.trim();
      node.style.opacity = on ? "1" : "0";
    };
    function setFaceUp(card, up) {
      if (card.up === up) return;
      card.up = up;
      card.flip.style.transform = `rotateY(${up ? 0 : 180}deg)`;
      later(225, () => {
        card.face.style.opacity = up ? "1" : "0";
        card.back.style.opacity = up ? "0" : "1";
      });
    }
    function applyPositions() {
      for (let o = 0; o < count; o++) {
        cards[o].pos.style.left = `${slotX(slots[o], count) - cardW2 / 2}px`;
        chips[o].pos.style.left = `${slotX(slots[o], count) - CHIP_W / 2}px`;
      }
    }
    function deal() {
      layer.innerHTML = "";
      count = engine2.skill > 0.5 ? 3 : 2;
      question = engine2.makeChoiceQuestion(count);
      slots = Array.from({ length: count }, (_, i) => i);
      locked = false;
      dealtAll = false;
      choreo = "showing";
      spawnedAt = performance.now();
      prompt = makePrompt();
      cards = [];
      chips = [];
      for (let o = 0; o < count; o++) {
        cards.push(makeCard(o));
        chips.push(makeChip(o));
        chips[o].pop.textContent = String(question.options[o]);
      }
      runChoreo();
    }
    async function runChoreo() {
      const tok = ++token;
      await wait(400);
      if (tok !== token) return;
      showPop(prompt, true);
      Haptics.light();
      await wait(800);
      if (tok !== token) return;
      for (let s = 0; s < count; s++) {
        if (tok !== token) return;
        showPop(cards[s].pop, true);
        showPop(chips[s].pop, true);
        Haptics.light();
        if (s === count - 1) dealtAll = true;
        await wait(450);
      }
      if (tok !== token) return;
      await wait(2300);
      if (tok !== token) return;
      beginShuffle();
    }
    async function beginShuffle() {
      if (choreo !== "showing") return;
      const tok = ++token;
      choreo = "hiding";
      chips.forEach((c) => showPop(c.pop, false));
      cards.forEach((c) => setFaceUp(c, false));
      await wait(700);
      if (tok !== token) return;
      choreo = "shuffling";
      const swaps = count === 2 ? 3 : 5;
      for (let k = 0; k < swaps; k++) {
        if (tok !== token) return;
        const correctSlot = slots[question.correctIndex];
        let pair;
        if (count === 2) {
          pair = [0, 1];
        } else if (Math.random() < 0.75) {
          const dest = correctSlot === 1 ? Math.random() < 0.5 ? 0 : 2 : 1;
          pair = [correctSlot, dest];
        } else {
          const others = [0, 1, 2].filter((s) => s !== correctSlot);
          pair = [others[0], others[1]];
        }
        const i = slots.indexOf(pair[0]), j = slots.indexOf(pair[1]);
        [slots[i], slots[j]] = [slots[j], slots[i]];
        applyPositions();
        Haptics.light();
        await wait(780);
      }
      if (tok !== token) return;
      await wait(350);
      if (tok !== token) return;
      choreo = "ready";
      for (let s = 0; s < count; s++) {
        if (tok !== token) return;
        for (let o = 0; o < count; o++) {
          if (slots[o] === s) {
            chips[o].pop.textContent = "?";
            showPop(chips[o].pop, true);
          }
        }
        await wait(180);
      }
    }
    function tapped(original) {
      if (engine2.paused || torn) return;
      if (choreo === "showing" && dealtAll) {
        Sound.play("tap");
        Haptics.light();
        beginShuffle();
        return;
      }
      if (choreo === "ready" && !locked) pick(original);
    }
    function pick(original) {
      locked = true;
      choreo = "revealed";
      Sound.play("tap");
      Haptics.light();
      const rt = Math.min((performance.now() - spawnedAt) / 1e3, 6);
      const correct = original === question.correctIndex;
      lastCorrect = correct;
      setFaceUp(cards[original], true);
      later(450, () => {
        engine2.answered(correct, rt);
        setFaceUp(cards[question.correctIndex], true);
        for (let o = 0; o < count; o++) {
          chips[o].pop.textContent = String(question.options[question.correctIndex]);
          showPop(chips[o].pop, o === question.correctIndex);
        }
        verdictMark(correct, slots[original]);
      });
      later(1550, () => {
        if (engine2.phase !== "playing" || engine2.runEnding) return;
        cards.forEach((c) => showPop(c.pop, false));
        chips.forEach((c) => showPop(c.pop, false));
        prompt.style.transition = "transform 0.2s ease-out, opacity 0.2s ease-out";
        showPop(prompt, false);
      });
      later(2200, () => {
        if (engine2.phase !== "playing" || engine2.runEnding) return;
        played += 1;
        if (played >= engine2.targetCorrect) {
          if (lastCorrect) {
            showBanner("İŞTE!");
            engine2.finishGame({ won: true, bannerText: "İŞTE!" });
          } else {
            engine2.finishGame({ won: false, bannerText: null });
          }
        } else {
          deal();
        }
      });
    }
    function verdictMark(right, slot) {
      const m = el("div", {
        position: "absolute",
        left: `${slotX(slot, count)}px`,
        top: `${cardY}px`,
        transform: "translate(-50%,-50%) scale(0.3)",
        fontSize: "72px",
        fontWeight: "900",
        color: right ? "#2ca24c" : "#d9302c",
        textShadow: "0 3px 6px rgba(0,0,0,0.4)",
        transition: `transform 0.25s ${SPRING3}`,
        pointerEvents: "none",
        zIndex: 30
      }, layer);
      m.textContent = right ? "\u2713" : "O";
      requestAnimationFrame(() => m.style.transform = "translate(-50%,-50%) scale(1)");
    }
    function showBanner(text) {
      bannerPill11(text, bannerLayer);
    }
    deal();
    return () => {
      torn = true;
      timers.forEach(clearTimeout);
      unsub();
    };
  }

  // src/scenes/fishing.js
  var W12 = 390;
  var XS3 = [0.21, 0.53, 0.84];
  var XS6 = [0.2, 0.53, 0.85, 0.22, 0.55, 0.83];
  var YS3 = [0.57, 0.53, 0.58];
  var YS6 = [0.46, 0.43, 0.47, 0.7, 0.73, 0.69];
  var fishX = (i, n) => W12 * (n <= 3 ? XS3 : XS6)[Math.min(i, (n <= 3 ? XS3 : XS6).length - 1)];
  var fishW = W12 * 0.24;
  var CREAM4 = "#fdf3dc";
  var INK3 = "#3d2413";
  var GOLD4 = "#f0a830";
  var BANNER_GREEN12 = [
    "OLDU!",
    "NAKAVT!",
    "BİNİN!",
    "KAZANDIN!",
    "YOLA!",
    "KALK!",
    "PATLADI!",
    "AÇILDI!",
    "SOHBET!",
    "UÇTUN!",
    "YAKALADIN!",
    "TAKILDI!",
    "İŞTE!",
    "MUHTEŞEM!",
    "TATLI!",
    "AFERİN!"
  ];
  function bannerPill12(text, parent, topY = stageSize().H * 0.42) {
    const bg = BANNER_GREEN12.includes(text) ? "rgb(38,166,77)" : text === "SÜRE!" ? "rgb(230,153,31)" : "rgb(209,56,46)";
    const pill = el("div", {
      position: "absolute",
      left: `${W12 / 2}px`,
      top: `${topY}px`,
      transform: "translate(-50%,-50%) scale(0.5)",
      opacity: "0",
      padding: "14px 42px",
      borderRadius: "999px",
      background: bg,
      color: "#fff",
      fontSize: "46px",
      fontWeight: "900",
      whiteSpace: "nowrap",
      boxShadow: "0 8px 12px rgba(0,0,0,0.3)",
      transition: "transform 0.3s cubic-bezier(0.34,1.56,0.64,1), opacity 0.25s",
      pointerEvents: "none",
      zIndex: 45
    }, parent);
    pill.textContent = text;
    const maxW = W12 - 24;
    if (pill.offsetWidth > maxW) {
      pill.style.fontSize = `${Math.max(
        46 * 0.55,
        46 * (maxW - 84) / (pill.offsetWidth - 84)
      )}px`;
    }
    requestAnimationFrame(() => {
      pill.style.transform = "translate(-50%,-50%) scale(1)";
      pill.style.opacity = "1";
    });
    return pill;
  }
  function fishing(engine2) {
    const { H } = stageSize();
    const promptY = H * 0.165;
    const fishY = (i, n) => H * (n <= 3 ? YS3 : YS6)[Math.min(i, (n <= 3 ? YS3 : YS6).length - 1)];
    const cardY = (i, n) => fishY(i, n) + H * 0.085;
    const limit = Math.max(7, 16 - 1.2 * engine2.round);
    let round = null;
    let retry = null;
    let isRetry = false;
    let catches = 0;
    let picked = [];
    let lastHooked = 1;
    let phase = "entering";
    let revealStep = 0;
    let roundToken = 0;
    let locked = false;
    let timerArmed = false;
    let timeRemaining = limit;
    let spawnedAt = 0;
    let finished = false;
    let fishes = [];
    const timeouts = /* @__PURE__ */ new Set();
    const later = (fn, ms) => {
      const id = setTimeout(() => {
        timeouts.delete(id);
        fn();
      }, ms);
      timeouts.add(id);
      return id;
    };
    img("FishingBackground", {
      position: "absolute",
      inset: "0",
      width: "100%",
      height: "100%",
      objectFit: "cover"
    });
    const clouds = [
      { w: W12 * 0.32, x: W12 * 0.24, y: H * 0.075, mirror: false, speed: 0.07, ph: 0, amp: 16 },
      { w: W12 * 0.24, x: W12 * 0.79, y: H * 0.055, mirror: true, speed: 0.055, ph: 2.1, amp: 20 }
    ].map((c) => {
      c.el = img("FishingCloud", {
        position: "absolute",
        left: `${c.x}px`,
        top: `${c.y}px`,
        width: `${c.w}px`,
        transform: "translate(-50%,-50%)",
        pointerEvents: "none"
      });
      return c;
    });
    const fishLayer = el("div", { position: "absolute", inset: "0", zIndex: 1 });
    img("FishingReeds", {
      position: "absolute",
      inset: "0",
      width: "100%",
      height: "100%",
      objectFit: "cover",
      zIndex: 2,
      pointerEvents: "none"
    });
    const cardLayer = el("div", { position: "absolute", inset: "0", zIndex: 3, pointerEvents: "none" });
    const tickLayer = el("div", { position: "absolute", inset: "0", zIndex: 4, pointerEvents: "none" });
    const verdictLayer = el("div", { position: "absolute", inset: "0", zIndex: 5, pointerEvents: "none" });
    const promptEl = el("div", {
      position: "absolute",
      left: "50%",
      top: `${promptY}px`,
      transform: "translate(-50%,-50%) scale(0.6)",
      opacity: "0",
      padding: "12px 24px",
      borderRadius: "16px",
      background: CREAM4,
      border: `3px solid ${GOLD4}`,
      fontSize: "30px",
      fontWeight: "900",
      color: INK3,
      whiteSpace: "nowrap",
      fontVariantNumeric: "tabular-nums",
      textAlign: "center",
      boxShadow: "0 5px 8px rgba(0,0,0,0.3)",
      zIndex: 6,
      pointerEvents: "none",
      transition: "transform 0.3s cubic-bezier(0.34,1.56,0.64,1), opacity 0.22s"
    });
    const promptTextEl = el("div", {}, promptEl);
    const timerTrack = el("div", {
      marginTop: "8px",
      height: "7px",
      borderRadius: "999px",
      background: "rgba(61,36,19,0.15)",
      overflow: "hidden"
    }, promptEl);
    const timerFill = el("div", {
      height: "100%",
      width: "100%",
      borderRadius: "999px",
      background: "rgb(250,184,38)"
    }, timerTrack);
    let bannerNode = null;
    let hearts = heartsRow(engine2.lives, engine2.startingLives);
    pauseButton();
    const unsub = engine2.onChange(() => {
      hearts.remove();
      hearts = heartsRow(engine2.lives, engine2.startingLives);
      if (engine2.banner && !bannerNode) {
        bannerNode = bannerPill12(engine2.banner);
      } else if (!engine2.banner && bannerNode) {
        bannerNode.remove();
        bannerNode = null;
      }
    });
    const rand = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
    function makeRound() {
      const cap = engine2.tableCap;
      const f1 = rand(2, cap), f2 = rand(2, cap);
      const product = f1 * f2;
      const solution = [Math.min(f1, f2), Math.max(f1, f2)];
      const pickCount = engine2.skill > 0.8 ? 2 : 1;
      const schoolSize = engine2.skill > 0.6 ? 6 : 3;
      let given = null, numbers;
      if (pickCount === 2) {
        numbers = [f1, f2];
        while (numbers.length < schoolSize) numbers.push(rand(2, 12));
      } else {
        given = Math.random() < 0.5 ? f1 : f2;
        numbers = [product / given];
        while (numbers.length < schoolSize) {
          const decoy = rand(2, 12);
          if (given * decoy !== product) numbers.push(decoy);
        }
      }
      for (let i = numbers.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [numbers[i], numbers[j]] = [numbers[j], numbers[i]];
      }
      return { product, numbers, solution, given, pickCount };
    }
    function buildSchool() {
      fishLayer.innerHTML = "";
      cardLayer.innerHTML = "";
      fishes = round.numbers.map((value, i) => {
        const n = round.numbers.length;
        const x = fishX(i, n), y = fishY(i, n);
        const facesLeft = i % 2 === 0;
        const dir = facesLeft ? 1 : -1;
        const pos = el("div", {
          position: "absolute",
          left: `${x}px`,
          top: `${y}px`,
          width: "0",
          height: "0"
        }, fishLayer);
        const travelEl = el("div", {
          position: "absolute",
          left: "0",
          top: "0",
          transform: `translateX(${dir * W12 * 1.25}px)`
          // offscreen, no transition: SNAP
        }, pos);
        const bobEl = el("div", { position: "absolute", left: "0", top: "0" }, travelEl);
        const imEl = img("FishingFish", {
          position: "absolute",
          left: `${-fishW / 2}px`,
          top: `${-fishW / 2}px`,
          width: `${fishW}px`,
          height: `${fishW}px`,
          objectFit: "contain",
          transform: `scaleX(${facesLeft ? 1 : -1}) scale(1)`,
          cursor: "pointer",
          transition: "transform 0.3s cubic-bezier(0.34,1.56,0.64,1)"
        }, bobEl);
        imEl.addEventListener("pointerdown", () => hook(i));
        const cardEl = el("div", {
          position: "absolute",
          left: `${x}px`,
          top: `${cardY(i, n)}px`,
          transform: "translate(-50%,-50%) scale(0.3)",
          opacity: "0",
          padding: "5px 15px",
          borderRadius: "12px",
          background: CREAM4,
          border: `3px solid ${GOLD4}`,
          fontSize: "26px",
          fontWeight: "900",
          color: INK3,
          fontVariantNumeric: "tabular-nums",
          cursor: "pointer",
          pointerEvents: "auto",
          boxShadow: "0 4px 6px rgba(0,0,0,0.3)",
          transition: "transform 0.3s cubic-bezier(0.34,1.56,0.64,1), opacity 0.25s"
        }, cardLayer);
        cardEl.textContent = value;
        cardEl.addEventListener("pointerdown", () => hook(i));
        return { travelEl, bobEl, imEl, cardEl, facesLeft, wiggling: false };
      });
    }
    function setPicked(arr) {
      picked = arr;
      fishes.forEach((f, i) => {
        const on = picked.includes(i);
        f.imEl.style.transform = `scaleX(${f.facesLeft ? 1 : -1}) scale(${on ? 1.28 : 1})`;
        if (revealStep >= i + 1 && phase === "idle") {
          f.cardEl.style.transform = `translate(-50%,-50%) scale(${on ? 1.15 : 1})`;
        }
      });
    }
    function wiggle(i) {
      const f = fishes[i];
      if (!f) return;
      f.wiggling = true;
      later(() => {
        f.wiggling = false;
      }, 300);
    }
    function setPromptText(text) {
      promptTextEl.textContent = text;
    }
    function showPrompt() {
      promptEl.style.transform = "translate(-50%,-50%) scale(1)";
      promptEl.style.opacity = "1";
    }
    function hidePrompt() {
      promptEl.style.transform = "translate(-50%,-50%) scale(0.6)";
      promptEl.style.opacity = "0";
    }
    function updateBar() {
      const f = Math.max(0, Math.min(1, timeRemaining / limit));
      timerFill.style.width = `${f * 100}%`;
      const t2 = 1 - f;
      timerFill.style.background = `rgb(${Math.round(250 - 26 * t2)}, ${Math.round(184 - 133 * t2)}, 38)`;
    }
    function revealAnswer(correct) {
      timerTrack.style.display = "none";
      const p = round.product;
      if (round.pickCount === 1) {
        setPromptText(`${round.given} \xD7 ${p / round.given} = ${p}`);
        return;
      }
      let a, b;
      if (correct && picked.length === 2) {
        a = Math.min(round.numbers[picked[0]], round.numbers[picked[1]]);
        b = Math.max(round.numbers[picked[0]], round.numbers[picked[1]]);
      } else {
        [a, b] = round.solution;
      }
      setPromptText(`${a} \xD7 ${b} = ${p}`);
    }
    function showFirstFactorTick(i) {
      const n = round.numbers.length;
      const mark = el("div", {
        position: "absolute",
        left: `${fishX(i, n)}px`,
        top: `${fishY(i, n) - H * 0.02}px`,
        transform: "translate(-50%,-50%) scale(0.3)",
        fontSize: "68px",
        fontWeight: "900",
        color: "#26b84d",
        textShadow: "0 0 8px rgba(255,255,255,0.8), 0 3px 6px rgba(0,0,0,0.3)",
        transition: "transform 0.24s cubic-bezier(0.34,1.56,0.64,1)"
      }, tickLayer);
      mark.textContent = "\u2713";
      requestAnimationFrame(() => mark.style.transform = "translate(-50%,-50%) scale(1)");
    }
    function showVerdictMark(right, i) {
      const n = round.numbers.length;
      const mark = el("div", {
        position: "absolute",
        left: `${fishX(i, n)}px`,
        top: `${fishY(i, n) - H * 0.02}px`,
        transform: "translate(-50%,-50%) scale(0.3)",
        fontSize: "72px",
        fontWeight: "900",
        color: right ? "#2ca24c" : "#d9302c",
        textShadow: "0 3px 6px rgba(0,0,0,0.4)",
        transition: "transform 0.25s cubic-bezier(0.34,1.56,0.64,1)"
      }, verdictLayer);
      mark.textContent = right ? "\u2713" : "O";
      requestAnimationFrame(() => mark.style.transform = "translate(-50%,-50%) scale(1)");
      later(() => mark.remove(), right ? 700 : 900);
    }
    function spawnRound() {
      if (finished || engine2.phase !== "playing") return;
      if (retry) {
        round = retry;
        retry = null;
        isRetry = true;
      } else {
        round = makeRound();
        isRetry = false;
      }
      engine2.lastFact = { a: round.solution[0], b: round.solution[1] };
      picked = [];
      locked = false;
      timerArmed = false;
      timeRemaining = limit;
      timerTrack.style.display = "block";
      updateBar();
      tickLayer.innerHTML = "";
      verdictLayer.innerHTML = "";
      buildSchool();
      swimIn();
    }
    function swimIn() {
      const token = ++roundToken;
      revealStep = 0;
      phase = "entering";
      later(() => {
        if (token !== roundToken) return;
        phase = "idle";
        fishes.forEach((f, i) => {
          f.travelEl.style.transition = `transform 1.9s ease-out ${i * 0.09}s`;
          f.travelEl.style.transform = "translateX(0px)";
        });
        later(() => {
          if (token !== roundToken || phase !== "idle") return;
          setPromptText(round.pickCount === 1 ? `${round.given} \xD7 ? = ${round.product}` : `? \xD7 ? = ${round.product}`);
          showPrompt();
          later(() => {
            dealCard(1, token);
          }, 350);
        }, 1900);
      }, 60);
    }
    function dealCard(step, token) {
      if (token !== roundToken || phase !== "idle") return;
      revealStep = step;
      const c = fishes[step - 1].cardEl;
      c.style.transform = "translate(-50%,-50%) scale(1)";
      c.style.opacity = "1";
      if (step < fishes.length) {
        later(() => dealCard(step + 1, token), 120);
        return;
      }
      later(() => {
        if (token !== roundToken || phase !== "idle" || locked) return;
        spawnedAt = performance.now();
        timeRemaining = limit;
        timerArmed = true;
        updateBar();
      }, 120);
    }
    function scatter() {
      if (phase === "scattering") return;
      roundToken++;
      revealStep = 0;
      phase = "scattering";
      Sound.play("bubble");
      hidePrompt();
      tickLayer.innerHTML = "";
      fishes.forEach((f, i) => {
        f.cardEl.style.transform = "translate(-50%,-50%) scale(0.3)";
        f.cardEl.style.opacity = "0";
        const dir = f.facesLeft ? 1 : -1;
        f.travelEl.style.transition = `transform 1.4s ease-in ${i * 0.05}s`;
        f.travelEl.style.transform = `translateX(${-dir * W12 * 1.45}px)`;
      });
    }
    function hook(index) {
      if (finished || engine2.paused || engine2.phase !== "playing" || locked || phase !== "idle" || revealStep < index + 1 || !round) return;
      Sound.play("tap");
      Haptics.light();
      if (round.pickCount === 1) {
        setPicked([index]);
        lastHooked = index;
        submit(index, null);
        return;
      }
      if (picked.length === 0) {
        lastHooked = index;
        const value = round.numbers[index];
        const works = round.numbers.some((v, j) => j !== index && value * v === round.product);
        setPicked([index]);
        if (works) {
          Sound.play("correct");
          Haptics.success();
          showFirstFactorTick(index);
          setPromptText(`${value} \xD7 ? = ${round.product}`);
        } else {
          engine2.streak = 0;
          Sound.play("wrong");
          Haptics.error();
          showVerdictMark(false, index);
          wiggle(index);
          engine2.loseLife();
          if (engine2.lives <= 0) {
            finished = true;
            return;
          }
          later(() => {
            if (!locked && picked.length === 1 && picked[0] === index) setPicked([]);
          }, 700);
        }
      } else if (picked.length === 1 && index !== picked[0]) {
        const first = picked[0];
        setPicked([first, index]);
        lastHooked = index;
        submit(first, index);
      }
    }
    function submit(first, second) {
      const responseTime = (performance.now() - spawnedAt) / 1e3;
      const a = round.numbers[first];
      const b = second == null ? round.given : round.numbers[second];
      timerArmed = false;
      locked = true;
      const correct = a * b === round.product;
      engine2.answered(correct, responseTime);
      showVerdictMark(correct, lastHooked);
      revealAnswer(correct);
      if (!correct) {
        picked.forEach(wiggle);
        if (engine2.lives <= 0) {
          finished = true;
          return;
        }
        if (!isRetry) retry = { ...round, numbers: [...round.numbers] };
      }
      catches += 1;
      later(() => {
        setPicked([]);
        scatter();
      }, 450);
      if (catches >= engine2.targetCorrect) {
        if (correct) {
          later(() => engine2.finishGame({ won: true, bannerText: "YAKALADIN!" }), 1200);
        } else {
          later(() => engine2.finishGame({ won: true, bannerText: null }), 1600);
        }
        return;
      }
      later(() => {
        if (!finished && engine2.phase === "playing" && !engine2.banner) spawnRound();
      }, correct ? 2300 : 2500);
    }
    const timerId = setInterval(() => {
      if (engine2.paused || finished || locked || !timerArmed || engine2.phase !== "playing") return;
      timeRemaining -= 0.05;
      updateBar();
      if (timeRemaining > 0) return;
      timeRemaining = 0;
      timerArmed = false;
      locked = true;
      engine2.answered(false, limit);
      showVerdictMark(false, lastHooked);
      revealAnswer(false);
      picked.forEach(wiggle);
      if (engine2.lives <= 0) {
        finished = true;
        return;
      }
      if (!isRetry) retry = { ...round, numbers: [...round.numbers] };
      catches += 1;
      later(() => {
        setPicked([]);
        scatter();
      }, 450);
      if (catches >= engine2.targetCorrect) {
        later(() => engine2.finishGame({ won: true, bannerText: null }), 1600);
        return;
      }
      later(() => {
        if (!finished && engine2.phase === "playing" && !engine2.banner) spawnRound();
      }, 2500);
    }, 50);
    let raf = 0, t = 0, lastNow = performance.now();
    function frame(now) {
      const dt = Math.min(0.1, (now - lastNow) / 1e3);
      lastNow = now;
      if (!engine2.paused) t += dt;
      clouds.forEach((c) => {
        const dx = Math.sin(t * c.speed + c.ph) * c.amp;
        c.el.style.transform = `translate(-50%,-50%) translateX(${dx}px)${c.mirror ? " scaleX(-1)" : ""}`;
      });
      fishes.forEach((f, i) => {
        const bob = Math.sin(t * 1.6 + i * 1.9) * 6;
        const sway = Math.sin(t * 0.9 + i * 2.7) * 4;
        const rot = f.wiggling ? 14 : picked.includes(i) ? -8 : sway * 0.8;
        f.bobEl.style.transform = `translateY(${bob}px) rotate(${rot}deg)`;
      });
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    spawnRound();
    return () => {
      unsub();
      clearInterval(timerId);
      cancelAnimationFrame(raf);
      timeouts.forEach(clearTimeout);
      timeouts.clear();
    };
  }

  // src/scenes/stampRush.js
  var W13 = 390;
  var PILE_BOX_W = W13 * 0.32;
  var GUIDE_W = W13 * 0.19;
  var KINDS = [
    { name: "ItemParcel", sprite: 312, labelOffset: 36 },
    { name: "ItemTeddy", sprite: 282, labelOffset: 100 },
    { name: "ItemDucky", sprite: 270, labelOffset: 96 }
  ];
  var LANDED_SCALE = PILE_BOX_W / 318;
  var DT2 = 1 / 60;
  var VERDICT_DWELL = 0.8;
  var BANNER_GREEN13 = [
    "OLDU!",
    "NAKAVT!",
    "BİNİN!",
    "KAZANDIN!",
    "YOLA!",
    "KALK!",
    "PATLADI!",
    "AÇILDI!",
    "SOHBET!",
    "UÇTUN!",
    "YAKALADIN!",
    "TAKILDI!",
    "İŞTE!",
    "MUHTEŞEM!",
    "TATLI!",
    "AFERİN!"
  ];
  function bannerPill13(text, parent, topY = stageSize().H * 0.42) {
    const bg = BANNER_GREEN13.includes(text) ? "rgb(38,166,77)" : text === "SÜRE!" ? "rgb(230,153,31)" : "rgb(209,56,46)";
    const pill = el("div", {
      position: "absolute",
      left: `${W13 / 2}px`,
      top: `${topY}px`,
      transform: "translate(-50%,-50%) scale(0.5)",
      opacity: "0",
      padding: "14px 42px",
      borderRadius: "999px",
      background: bg,
      color: "#fff",
      fontSize: "46px",
      fontWeight: "900",
      whiteSpace: "nowrap",
      boxShadow: "0 8px 12px rgba(0,0,0,0.3)",
      transition: "transform 0.3s cubic-bezier(0.34,1.56,0.64,1), opacity 0.25s",
      pointerEvents: "none",
      zIndex: 45
    }, parent);
    pill.textContent = text;
    const maxW = W13 - 24;
    if (pill.offsetWidth > maxW) {
      pill.style.fontSize = `${Math.max(
        46 * 0.55,
        46 * (maxW - 84) / (pill.offsetWidth - 84)
      )}px`;
    }
    requestAnimationFrame(() => {
      pill.style.transform = "translate(-50%,-50%) scale(1)";
      pill.style.opacity = "1";
    });
    return pill;
  }
  function stampRush(engine2) {
    const { H } = stageSize();
    const REST = { x: W13 * 0.5, y: H * 0.545 };
    const DROP_DISTANCE = REST.y + 300;
    const BENCH = { x: W13 * 0.5, y: H * 0.705, w: W13 * 0.74 };
    const discardDropPoint = (jx) => ({ x: W13 * (0.23 + jx), y: H * 0.6 });
    const pileFloorY = (depth) => H * (0.852 + 0.03 * depth);
    const CONVEYOR = { x: W13 * 1.1, y: H * 0.668, w: W13 * 0.56 };
    const BELT_START = { x: W13 * 0.9, y: H * 0.594 };
    const FG_LEFT = { x: W13 * 0.165, y: H * 0.885, w: W13 * 0.66 };
    const FG_RIGHT = { x: W13 * 0.85, y: H * 0.9, w: W13 * 0.6 };
    img("RoomBackground", {
      position: "absolute",
      inset: "0",
      width: "100%",
      height: "100%",
      objectFit: "cover"
    });
    el("div", {
      // soft vignette keeping the eye on the lit play zone
      position: "absolute",
      inset: "0",
      pointerEvents: "none",
      background: `radial-gradient(circle ${W13 * 1.05}px at 50% 60%, transparent ${W13 * 0.22}px, transparent 55%, rgba(0,0,0,0.30) 100%)`
    });
    el("div", {
      // cinematic top scrim so the HUD reads over the scene
      position: "absolute",
      left: "0",
      right: "0",
      top: "0",
      height: `${H * 0.22}px`,
      background: "linear-gradient(rgba(0,0,0,0.38), transparent)",
      pointerEvents: "none"
    });
    img("PropBench", {
      position: "absolute",
      width: `${BENCH.w}px`,
      left: `${BENCH.x - BENCH.w / 2}px`,
      top: `${BENCH.y - BENCH.w / 2}px`,
      filter: "drop-shadow(0 14px 18px rgba(0,0,0,0.35))"
    });
    const pileLayer = el("div", { position: "absolute", inset: "0", pointerEvents: "none", zIndex: 2 });
    img("PropConveyor", {
      position: "absolute",
      width: `${CONVEYOR.w}px`,
      left: `${CONVEYOR.x - CONVEYOR.w / 2}px`,
      top: `${CONVEYOR.y - CONVEYOR.w / 2}px`,
      filter: "drop-shadow(0 8px 12px rgba(0,0,0,0.3))",
      zIndex: 3
    });
    const beltLayer = el("div", { position: "absolute", inset: "0", pointerEvents: "none", zIndex: 4 });
    const guideLayer = el("div", { position: "absolute", inset: "0", pointerEvents: "none", zIndex: 5 });
    const itemLayer = el("div", { position: "absolute", inset: "0", pointerEvents: "none", zIndex: 6 });
    const fgLayer = el("div", { position: "absolute", inset: "0", pointerEvents: "none", zIndex: 7, filter: "brightness(0.96)" });
    const fxLayer = el("div", { position: "absolute", inset: "0", pointerEvents: "none", zIndex: 8 });
    img("PropBoxes", {
      position: "absolute",
      width: `${FG_LEFT.w}px`,
      left: `${FG_LEFT.x - FG_LEFT.w / 2}px`,
      top: `${FG_LEFT.y - FG_LEFT.w / 2}px`,
      filter: "drop-shadow(0 8px 14px rgba(0,0,0,0.4))"
    }, fgLayer);
    img("PropBoxes", {
      position: "absolute",
      width: `${FG_RIGHT.w}px`,
      left: `${FG_RIGHT.x - FG_RIGHT.w / 2}px`,
      top: `${FG_RIGHT.y - FG_RIGHT.w / 2}px`,
      transform: "scaleX(-1)",
      filter: "drop-shadow(0 8px 14px rgba(0,0,0,0.4))"
    }, fgLayer);
    const guideL = img("GuideDiscard", {
      position: "absolute",
      width: `${GUIDE_W}px`,
      left: `${W13 * 0.115 - GUIDE_W / 2}px`,
      top: `${REST.y - GUIDE_W / 2}px`,
      filter: "drop-shadow(0 4px 6px rgba(0,0,0,0.3))",
      transition: "opacity 0.22s"
    }, guideLayer);
    const guideR = img("GuideSend", {
      position: "absolute",
      width: `${GUIDE_W}px`,
      left: `${W13 * 0.885 - GUIDE_W / 2}px`,
      top: `${REST.y - GUIDE_W / 2}px`,
      filter: "drop-shadow(0 4px 6px rgba(0,0,0,0.3))",
      transition: "opacity 0.22s"
    }, guideLayer);
    guideL.animate(
      [{ transform: "translateX(0)" }, { transform: "translateX(-7px)" }],
      { duration: 900, direction: "alternate", iterations: Infinity, easing: "ease-in-out" }
    );
    guideR.animate(
      [{ transform: "translateX(0)" }, { transform: "translateX(7px)" }],
      { duration: 900, direction: "alternate", iterations: Infinity, easing: "ease-in-out" }
    );
    const caption = el("div", {
      position: "absolute",
      left: "0",
      right: "0",
      top: `${H * 0.335 - 18}px`,
      textAlign: "center",
      fontSize: "26px",
      fontWeight: "900",
      color: "#fff",
      textShadow: "0 2px 4px rgba(0,0,0,0.5)",
      pointerEvents: "none",
      transition: "opacity 0.22s"
    }, guideLayer);
    caption.textContent = "KAYDIR, AYIR";
    caption.animate(
      [{ opacity: 0.45 }, { opacity: 1 }],
      { duration: 780, direction: "alternate", iterations: Infinity, easing: "ease-in-out" }
    );
    let hearts = heartsRow(engine2.lives, engine2.startingLives);
    pauseButton();
    const itemTimeLimit = Math.max(7.5, 22.8 - 1.8 * engine2.round);
    let item = null;
    let locked = true;
    let timedOut = false;
    let spawnedAt = 0;
    let remaining = 0;
    let resolvedCount = 0;
    let retryEq = null;
    let isRetry = false;
    let swiping = false;
    const timeouts = /* @__PURE__ */ new Set();
    function after(s, fn) {
      const id = setTimeout(() => {
        timeouts.delete(id);
        fn();
      }, s * 1e3);
      timeouts.add(id);
    }
    function afterPlay(s, fn) {
      after(s, function fire() {
        if (engine2.paused) {
          after(0.2, fire);
          return;
        }
        fn();
      });
    }
    const bodies = [];
    function addPileBody(kindName, jitterX, jitter) {
      const drop = discardDropPoint(jitterX);
      const radius = PILE_BOX_W * 0.32;
      const depth = Math.random();
      const node = img(kindName, {
        position: "absolute",
        width: `${PILE_BOX_W}px`,
        left: "0",
        top: "0",
        filter: "drop-shadow(0 6px 8px rgba(0,0,0,0.3))",
        zIndex: String(1 + Math.round(depth * 50))
      }, pileLayer);
      const body = {
        x: drop.x,
        y: drop.y,
        vx: (drop.x - REST.x) / 0.16 * 0.3,
        // gentle toss: drop NEAR the heap so it stacks
        vy: Math.max(140, (drop.y - REST.y) / 0.16 * 0.55) + 120,
        angle: -9,
        // matches the toss animation exactly
        spin: -140 + Math.random() * 100 + jitter * 6,
        radius,
        floorY: pileFloorY(depth),
        depth,
        restTime: 0,
        age: 0,
        asleep: false,
        el: node
      };
      bodies.push(body);
      renderBody(body);
      if (bodies.length > 9) {
        const gone = bodies.shift();
        gone.el.style.transition = "opacity 0.5s";
        gone.el.style.opacity = "0";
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
                b.asleep = false;
                b.restTime = 0;
                lost.push(b);
                changed = true;
                break;
              }
            }
          }
        }
      }
    }
    function renderBody(b) {
      const s = 0.92 + b.depth * 0.14;
      b.el.style.transform = `translate(${b.x - PILE_BOX_W / 2}px, ${b.y - PILE_BOX_W / 2}px) rotate(${b.angle}deg) scale(${s})`;
    }
    function pileStep() {
      if (bodies.every((b) => b.asleep)) return;
      const gravity = H * 3;
      const support = bodies.map(() => 0);
      for (const b of bodies) {
        if (b.asleep) continue;
        b.vy += gravity * DT2;
        b.x += b.vx * DT2;
        b.y += b.vy * DT2;
        b.angle += b.spin * DT2;
      }
      for (let i = 0; i < bodies.length; i++) {
        for (let j = i + 1; j < bodies.length; j++) {
          const A = bodies[i], B = bodies[j];
          const dx = B.x - A.x, dy = B.y - A.y;
          const minDist = (A.radius + B.radius) * 0.9;
          const d2 = dx * dx + dy * dy;
          if (d2 >= minDist * minDist || d2 <= 1e-3) continue;
          const d = Math.sqrt(d2);
          const nx = dx / d, ny = dy / d;
          const overlap = minDist - d;
          if (A.asleep && B.asleep) continue;
          if (A.asleep || B.asleep) {
            const m = A.asleep ? B : A;
            const mi = A.asleep ? j : i;
            const ax = A.asleep ? nx : -nx;
            const ay = A.asleep ? ny : -ny;
            m.x += ax * overlap;
            m.y += ay * overlap;
            const vn = m.vx * ax + m.vy * ay;
            if (vn < 0) {
              m.vx -= 1.05 * vn * ax;
              m.vy -= 1.05 * vn * ay;
            }
            const squareness = -ay;
            if (squareness > 0.2) support[mi] += squareness * squareness;
            const vt = m.vx * -ay + m.vy * ax;
            if (squareness > 0.75) {
              m.vx -= vt * 0.35 * -ay;
              m.vy -= vt * 0.35 * ax;
              m.spin += (vt / m.radius * 57.3 - m.spin) * 0.2;
            } else {
              m.spin += (vt / m.radius * 57.3 - m.spin) * 0.08;
            }
          } else {
            A.x -= nx * overlap / 2;
            A.y -= ny * overlap / 2;
            B.x += nx * overlap / 2;
            B.y += ny * overlap / 2;
            const rvx = B.vx - A.vx, rvy = B.vy - A.vy;
            const vn = rvx * nx + rvy * ny;
            if (vn < 0) {
              const impulse = -1.02 * vn / 2;
              A.vx -= impulse * nx;
              A.vy -= impulse * ny;
              B.vx += impulse * nx;
              B.vy += impulse * ny;
            }
            const vt = rvx * -ny + rvy * nx;
            const grip = vt * 0.35 / 2;
            A.vx += grip * -ny;
            A.vy += grip * nx;
            B.vx -= grip * -ny;
            B.vy -= grip * nx;
          }
        }
      }
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        if (b.asleep) continue;
        if (b.y + b.radius >= b.floorY) {
          b.y = b.floorY - b.radius;
          support[i] = 1;
          if (b.vy > 0) b.vy = Math.abs(b.vy) < 90 ? 0 : -b.vy * 0.16;
          b.vx *= Math.max(0, 1 - 6.5 * DT2);
          const roll = b.vx / b.radius * 57.3;
          b.spin += (roll - b.spin) * 0.5;
        }
        const leftWall = -W13 * 0.04;
        if (b.x - b.radius < leftWall) {
          b.x = leftWall + b.radius;
          b.vx = Math.abs(b.vx) * 0.2;
        }
        b.vx *= 1 - 0.25 * DT2;
        b.spin *= 1 - 3 * DT2;
        const still = Math.abs(b.vx) < 20 && Math.abs(b.vy) < 40;
        if (still) b.spin *= 1 - 8 * DT2;
        b.age += DT2;
        const quiet = still && Math.abs(b.spin) < 25;
        b.restTime = quiet ? b.restTime + DT2 : 0;
        if (quiet && (b.restTime > 0.35 && support[i] > 0.75 || b.restTime > 1) || b.age > 4) {
          b.asleep = true;
          b.vx = 0;
          b.vy = 0;
          b.spin = 0;
        }
        renderBody(b);
      }
    }
    function spawnItem() {
      if (engine2.phase !== "playing" || engine2.runEnding || engine2.banner) return;
      let eq;
      if (retryEq) {
        eq = retryEq;
        retryEq = null;
        isRetry = true;
        engine2.lastFact = { a: eq.a, b: eq.b };
      } else {
        eq = engine2.makeEquation();
        isRetry = false;
      }
      const kind = KINDS[Math.floor(Math.random() * KINDS.length)];
      const mover = el("div", {
        position: "absolute",
        width: "318px",
        height: "318px",
        left: `${REST.x - 159}px`,
        top: `${REST.y - 159}px`,
        transform: `translateY(${-DROP_DISTANCE}px)`
      }, itemLayer);
      const squash = el("div", {
        position: "absolute",
        inset: "0",
        transformOrigin: "center bottom"
      }, mover);
      img(kind.name, {
        position: "absolute",
        width: `${kind.sprite}px`,
        height: `${kind.sprite}px`,
        left: `${(318 - kind.sprite) / 2}px`,
        top: `${(318 - kind.sprite) / 2}px`,
        objectFit: "contain",
        filter: "drop-shadow(0 10px 12px rgba(0,0,0,0.3))"
      }, squash);
      const label = el("div", {
        position: "absolute",
        left: "50%",
        top: "50%",
        transform: `translate(-50%, -50%) translateY(${kind.labelOffset}px) rotate(-1.5deg)`,
        padding: "8px 16px",
        borderRadius: "10px",
        background: "#faf5e6",
        border: "2px solid rgba(115,89,64,0.35)",
        fontSize: "34px",
        fontWeight: "900",
        color: "#33291f",
        fontVariantNumeric: "tabular-nums",
        whiteSpace: "nowrap",
        boxShadow: "0 4px 5px rgba(0,0,0,0.2)"
      }, squash);
      label.textContent = `${eq.a}\xD7${eq.b}=${eq.shown}`;
      const svgNS = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(svgNS, "svg");
      Object.assign(svg.style, { position: "absolute", inset: "0", width: "100%", height: "100%", overflow: "visible" });
      const ring = document.createElementNS(svgNS, "rect");
      ring.setAttribute("rx", "10");
      ring.setAttribute("fill", "none");
      ring.setAttribute("stroke-width", "5");
      ring.setAttribute("stroke-linecap", "round");
      ring.setAttribute("pathLength", "1");
      ring.setAttribute("stroke-dasharray", "1");
      svg.appendChild(ring);
      label.appendChild(svg);
      requestAnimationFrame(() => {
        ring.setAttribute("x", "0");
        ring.setAttribute("y", "0");
        ring.setAttribute("width", String(label.offsetWidth));
        ring.setAttribute("height", String(label.offsetHeight));
      });
      item = {
        kind,
        eq,
        isTrue: eq.a * eq.b === eq.shown,
        mover,
        squash,
        ring,
        jitterX: -0.05 + Math.random() * 0.1,
        // nextDiscardJitterX
        dx: 0,
        dy: 0
      };
      locked = false;
      timedOut = false;
      spawnedAt = performance.now();
      remaining = itemTimeLimit + 0.4;
      mover.style.transition = "transform 0.45s ease-in";
      requestAnimationFrame(() => {
        mover.style.transform = "translateY(0)";
      });
      after(0.45, () => {
        if (item?.mover !== mover || locked) return;
        Haptics.light();
        impactBurst();
        squash.style.transition = "transform 0.07s ease-out";
        squash.style.transform = "scale(1.15, 0.76)";
        after(0.08, () => {
          squash.style.transition = "transform 0.25s cubic-bezier(0.34,1.56,0.64,1)";
          squash.style.transform = "scale(1, 1)";
        });
      });
    }
    function impactBurst() {
      const cx = REST.x, cy = REST.y + 139;
      for (let i = 0; i < 5; i++) {
        const angle = i / 5 * Math.PI * 2 + 0.5;
        const p = img("FxPuff", {
          position: "absolute",
          width: "52px",
          left: `${cx - 26}px`,
          top: `${cy - 26}px`,
          pointerEvents: "none"
        }, fxLayer);
        p.animate([
          { transform: `translate(${Math.cos(angle) * 18}px, ${Math.sin(angle) * 3.5}px) rotate(${i * 67}deg) scale(1)`, opacity: 0.95 },
          { transform: `translate(${Math.cos(angle) * 98}px, ${Math.sin(angle) * 12 - 8}px) rotate(${i * 67 + 25}deg) scale(1.85)`, opacity: 0 }
        ], { duration: 450, easing: "ease-out", fill: "forwards" });
        setTimeout(() => p.remove(), 500);
      }
      for (let i = 0; i < 8; i++) {
        const angle = i / 8 * Math.PI * 2 + 0.2;
        const line = el("div", {
          position: "absolute",
          width: "3.5px",
          height: "22px",
          borderRadius: "999px",
          background: "rgba(255,255,255,0.85)",
          left: `${cx}px`,
          top: `${cy}px`,
          transformOrigin: "center",
          pointerEvents: "none"
        }, fxLayer);
        const rot = angle + Math.PI / 2;
        line.animate([
          { transform: `translate(${Math.cos(angle) * 46}px, ${Math.sin(angle) * 9}px) rotate(${rot}rad)`, opacity: 0.85 },
          { transform: `translate(${Math.cos(angle) * 106}px, ${Math.sin(angle) * 21}px) rotate(${rot}rad)`, opacity: 0 }
        ], { duration: 450, easing: "ease-out", fill: "forwards" });
        setTimeout(() => line.remove(), 500);
      }
    }
    function resolve(goRight, touchX) {
      if (locked || !item || engine2.phase !== "playing" || engine2.banner) return;
      locked = true;
      swiping = false;
      const it = item;
      const rt = (performance.now() - spawnedAt) / 1e3;
      const off = goRight ? { x: BELT_START.x - REST.x, y: BELT_START.y - REST.y, rot: 0, scale: LANDED_SCALE * 1.05 } : { x: discardDropPoint(it.jitterX).x - REST.x, y: discardDropPoint(it.jitterX).y - REST.y, rot: -9, scale: LANDED_SCALE };
      it.mover.style.transition = "transform 0.16s ease-in";
      it.mover.style.transform = `translate(${off.x}px, ${off.y}px) rotate(${off.rot}deg) scale(${off.scale})`;
      Sound.play(goRight ? "whoosh" : "toss", 0.3);
      after(0.17, () => {
        it.mover.remove();
        if (engine2.phase !== "playing") return;
        if (goRight) {
          const box = img(it.kind.name, {
            position: "absolute",
            width: `${PILE_BOX_W * 1.05}px`,
            left: `${BELT_START.x - PILE_BOX_W * 0.525}px`,
            top: `${BELT_START.y - PILE_BOX_W * 0.525}px`,
            filter: "drop-shadow(0 6px 8px rgba(0,0,0,0.25))"
          }, beltLayer);
          box.animate(
            [{ transform: "translateX(0)" }, { transform: `translateX(${W13 * 0.45}px)` }],
            { duration: 1e3, easing: "linear", fill: "forwards" }
          );
          setTimeout(() => box.remove(), 1300);
        } else {
          addPileBody(it.kind.name, it.jitterX, -6 + Math.random() * 12);
        }
      });
      const correct = goRight === it.isTrue;
      engine2.answered(correct, rt);
      showVerdict(correct, goRight);
      if (!correct && !isRetry) retryEq = it.eq;
      item = null;
      resolvedCount += 1;
      if (engine2.phase !== "playing" || engine2.runEnding) return;
      if (resolvedCount >= engine2.targetCorrect) {
        afterPlay(0.6, () => engine2.finishGame({ won: true, bannerText: correct ? "OLDU!" : null }));
      } else {
        afterPlay(VERDICT_DWELL, spawnItem);
      }
    }
    function showVerdict(correct, goRight) {
      const mark = el("div", {
        position: "absolute",
        left: `${W13 * (goRight ? 0.75 : 0.25)}px`,
        top: `${REST.y}px`,
        transform: "translate(-50%,-50%) scale(0.3)",
        opacity: "0",
        pointerEvents: "none",
        transition: "transform 0.24s cubic-bezier(0.34,1.56,0.64,1), opacity 0.15s",
        filter: "drop-shadow(0 0 8px rgba(255,255,255,0.8))"
      }, fxLayer);
      if (correct) {
        mark.style.fontSize = "84px";
        mark.style.fontWeight = "900";
        mark.style.color = "#26b84d";
        mark.textContent = "\u2713";
      } else {
        Object.assign(mark.style, {
          width: "96px",
          height: "96px",
          borderRadius: "50%",
          border: "14px solid #e13329"
        });
      }
      requestAnimationFrame(() => {
        mark.style.transform = "translate(-50%,-50%) scale(1)";
        mark.style.opacity = "1";
      });
      setTimeout(() => {
        mark.style.opacity = "0";
      }, 600);
      setTimeout(() => mark.remove(), 800);
    }
    const inputLayer = el("div", {
      position: "absolute",
      inset: "0",
      zIndex: 30,
      touchAction: "none"
    });
    let dragging = false, startX = 0, startY = 0, lastX = 0, lastT = 0, vx = 0;
    const onDown = (e) => {
      if (locked || !item || engine2.paused || engine2.banner) return;
      e.preventDefault();
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      lastX = e.clientX;
      lastT = performance.now();
      vx = 0;
      inputLayer.setPointerCapture?.(e.pointerId);
    };
    const onMove = (e) => {
      if (!dragging || locked || !item) return;
      if (engine2.paused) {
        onUp();
        return;
      }
      const now = performance.now();
      const dt = Math.max(1, now - lastT) / 1e3;
      vx = 0.6 * vx + 0.4 * ((e.clientX - lastX) / dt);
      lastX = e.clientX;
      lastT = now;
      const scale = Math.min(innerWidth / W13, innerHeight / H);
      item.dx = (e.clientX - startX) / scale;
      item.dy = (e.clientY - startY) / scale;
      if (Math.abs(item.dx) > 8) swiping = true;
      item.mover.style.transition = "none";
      item.mover.style.transform = `translate(${item.dx}px, ${item.dy * 0.2}px) rotate(${item.dx / 16}deg)`;
    };
    const onUp = () => {
      if (!dragging) return;
      dragging = false;
      swiping = false;
      if (locked || !item) return;
      const travelled = item.dx;
      const predicted = travelled + vx * 0.167 / Math.min(innerWidth / W13, innerHeight / H);
      if (!engine2.paused && (Math.abs(travelled) > 80 || Math.abs(predicted) > 220)) {
        const goRight = (Math.abs(predicted) > Math.abs(travelled) ? predicted : travelled) > 0;
        resolve(goRight);
      } else {
        item.mover.style.transition = "transform 0.3s cubic-bezier(0.34,1.56,0.64,1)";
        item.mover.style.transform = "translate(0, 0) rotate(0deg)";
        item.dx = 0;
        item.dy = 0;
      }
    };
    inputLayer.addEventListener("pointerdown", onDown);
    inputLayer.addEventListener("pointermove", onMove);
    inputLayer.addEventListener("pointerup", onUp);
    inputLayer.addEventListener("pointercancel", onUp);
    let shownLives = engine2.lives;
    let bannerNode = null;
    const unsub = engine2.onChange(() => {
      if (engine2.lives !== shownLives) {
        shownLives = engine2.lives;
        hearts.remove();
        hearts = heartsRow(engine2.lives, engine2.startingLives);
      }
      if (engine2.banner && !bannerNode) {
        bannerNode = bannerPill13(engine2.banner);
      } else if (!engine2.banner && bannerNode) {
        bannerNode.remove();
        bannerNode = null;
      }
    });
    let raf = 0, last = performance.now(), acc = 0;
    function frame(now) {
      raf = requestAnimationFrame(frame);
      const elapsed = Math.min(0.25, (now - last) / 1e3);
      last = now;
      if (engine2.paused) {
        acc = 0;
        return;
      }
      acc += elapsed;
      while (acc >= DT2) {
        acc -= DT2;
        pileStep();
        if (item && !locked && !timedOut) {
          remaining -= DT2;
          if (remaining <= 0) {
            remaining = 0;
            timedOut = true;
            resolve(false);
          }
        }
      }
      if (item && !locked) {
        const fraction = Math.max(0, Math.min(1, remaining / itemTimeLimit));
        const t = 1 - fraction;
        item.ring.setAttribute("stroke-dashoffset", String(1 - Math.max(1e-3, fraction)));
        item.ring.setAttribute(
          "stroke",
          `rgb(${Math.round((0.98 - 0.1 * t) * 255)}, ${Math.round((0.72 - 0.52 * t) * 255)}, 38)`
        );
      }
      const inputLive = !!item && !locked && !timedOut && !engine2.banner;
      guideL.style.opacity = inputLive ? "1" : "0";
      guideR.style.opacity = inputLive ? "1" : "0";
      caption.style.opacity = inputLive && !swiping ? "1" : "0";
    }
    raf = requestAnimationFrame(frame);
    spawnItem();
    return () => {
      cancelAnimationFrame(raf);
      inputLayer.removeEventListener("pointerdown", onDown);
      inputLayer.removeEventListener("pointermove", onMove);
      inputLayer.removeEventListener("pointerup", onUp);
      inputLayer.removeEventListener("pointercancel", onUp);
      unsub();
      for (const id of timeouts) clearTimeout(id);
    };
  }

  // src/scenes/index.js
  var INK4 = "#4d2914";
  var HOT2 = "#d94d26";
  var CREAM5 = "#fcf2db";
  var PITCH = "#734720";
  var GREEN = "#268c47";
  var RED = "#bf3829";
  var SPRING4 = "cubic-bezier(0.34, 1.56, 0.64, 1)";
  function openWaitlist(source) {
    mpTrack("waitlist_open", { source_page: source });
    var url = "/uygulama/?kaynak=" + encodeURIComponent(source);
    try {
      if (window.top && window.top !== window) {
        window.top.location.href = url;
        return;
      }
    } catch (err) {}
    location.href = url;
  }
  function countUp(node, to, { prefix = "", duration = 600 } = {}) {
    const t0 = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      node.textContent = prefix + Math.round(to * eased);
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  function artBackdrop(dim = 0.2, image = "SplashBackground") {
    img(image, { position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover" });
    el("div", { position: "absolute", inset: "0", background: `rgba(0,0,0,${dim})` });
  }
  var GAME_TITLES = {
    stampRush: "PAKET AYIR",
    knockout: "NAKAVT",
    train: "ÇARPIM TRENİ",
    roadTrain: "YOL TRENİ",
    claw: "PENS",
    safe: "KASAYI AÇ",
    messages: "MESAJLAR",
    flappy: "KANAT ÇIRP",
    fishing: "ÇARPAN AVI",
    cardTrick: "KART NUMARASI",
    candyCount: "ŞEKER SAY",
    gumball: "SAKIZ",
    duckPrize: "ÖRDEK ÖDÜLÜ",
    fireworks: "HAVAI FİŞEK"
  };
  var GAME_HEROES = {
    knockout: "PropBoxer",
    train: "TrainEngineIcon",
    roadTrain: "TruckCabIcon",
    claw: "ClawOpen",
    safe: "SafeClosed",
    stampRush: "ItemParcel",
    flappy: "FlappyBirdDown",
    fishing: "FishingFish",
    gumball: "GumballMachine",
    fireworks: "FireworksShell",
    duckPrize: "DuckRing",
    cardTrick: "CardBack",
    messages: "MessagesIcon",
    candyCount: "CandyWrap"
  };
  var GAME_EMOJI = { messages: "\u{1F4AC}" };
  function introCopy(engine2) {
    const n = engine2.targetCorrect;
    const keypad = engine2.skill >= 1;
    switch (engine2.currentGameKind) {
      case "knockout":
        return {
          pitch: `Nakavta ilk ${n} isabet kazanır!`,
          hints: [
            { icon: "\u{1F446}", text: "sola dokun → yumruk", color: RED },
            { icon: "\u{1F446}", text: "sağa dokun → yumruk", color: GREEN }
          ]
        };
      case "train":
        return {
          pitch: `Çarpım treni! ${n} vagonu doldur!`,
          hints: [{
            icon: keypad ? "\u2328" : "\u{1F446}",
            text: keypad ? "çarpımı tuş takımından yaz" : "treni doldurmak için doğru cevaba dokun",
            color: GREEN
          }]
        };
      case "roadTrain":
        return {
          pitch: `Yol treni! ${n} römorku yükle!`,
          hints: [{
            icon: keypad ? "\u2328" : "\u{1F446}",
            text: keypad ? "çarpımı tuş takımından yaz" : "tırı doldurmak için doğru cevaba dokun",
            color: GREEN
          }]
        };
      case "messages":
        return {
          pitch: "Zeynep marketten fiyat yazıyor!",
          hints: [{ icon: "\u{1F4AC}", text: "tutarı bul, ona geri yaz", color: GREEN }]
        };
      case "flappy":
        return {
          pitch: `Dokun, kanat çırp — ${n} doğru cevap yakala!`,
          hints: [{ icon: "\u{1F446}", text: "borulardan VE yanlış cevaplardan kaç", color: GREEN }]
        };
      case "fishing":
        return {
          pitch: `${n} kazanan balık yakala!`,
          hints: [{ icon: "\u{1F446}", text: "işlemi tamamlayan balığı yakala", color: GREEN }]
        };
      case "gumball":
        return {
          pitch: "İki sakız, bir ödül!",
          hints: [{ icon: "\u{1F446}", text: "eksik sayılı sakızı seç — acele yok!", color: GREEN }]
        };
      case "fireworks":
        return {
          pitch: "Doğru fişek gökyüzünü yakar!",
          hints: [{ icon: "\u{1F446}", text: "patlayana kadar doğru sayıyı BASILI TUT!", color: GREEN }]
        };
      case "duckPrize":
        return {
          pitch: "Doğru cevaplı ördeği yakala!",
          hints: [{ icon: "\u{1F446}", text: "kancayı indirmek için basılı tut, kaldırmak için bırak", color: GREEN }]
        };
      case "cardTrick":
        return {
          pitch: "Doğru cevaplı kartı izle!",
          hints: [{ icon: "\u{1F441}", text: "karıştırmayı izle, sonra kartına dokun", color: GREEN }]
        };
      case "candyCount":
        return {
          pitch: "Izgaradaki şekerleri say!",
          hints: [{ icon: "\u25A6", text: "satır × sütun — iki kenarı çarp!", color: GREEN }]
        };
      case "safe":
        return {
          pitch: "Bir kasa, BÜYÜK bir şifre — 3 hak!",
          hints: [{ icon: "\u2328", text: "hesapla, şifreyi yaz, GİRİŞ'e bas", color: GREEN }]
        };
      case "claw":
        return {
          pitch: "Ödüle tek atış!",
          hints: [{ icon: "\u{1F446}", text: "pens doğru cevaba yaklaşınca dokun", color: GREEN }]
        };
      case "stampRush": {
        const limit = Math.max(7.5, 22.8 - 1.8 * engine2.round);
        return {
          pitch: `${n} paketi ayır — her biri ${Math.round(limit)} sn!`,
          hints: [
            { icon: "\u2190", text: "yanlış → çöp", color: RED },
            { icon: "\u2192", text: "doğru → gönder", color: GREEN }
          ]
        };
      }
      default:
        return { pitch: "", hints: [] };
    }
  }
  function introCard(engine2) {
    artBackdrop(0.35);
    heartsRow(engine2.lives, engine2.startingLives);
    const col = el("div", {
      position: "absolute",
      top: `${stageSize().H * (126 / 844)}px`,
      left: "0",
      right: "0",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap: "18px",
      textAlign: "center"
    });
    if (engine2.isCustomGame) {
      const head = el("div", {
        fontSize: "34px",
        fontWeight: "900",
        color: "#fff",
        textShadow: "0 3px 6px rgba(0,0,0,0.5)",
        lineHeight: "1.1"
      }, col);
      head.textContent = "HADİ!";
    } else {
      brandMark({
        fontSize: "38px",
        filter: "drop-shadow(0 3px 6px rgba(0,0,0,0.45))"
      }, col);
    }
    if (!engine2.isCustomGame) {
      const dots = el("div", {
        display: "flex",
        gap: "8px",
        alignItems: "center",
        justifyContent: "center",
        marginTop: "-4px"
      }, col);
      for (let i = 1; i < engine2.gamesThisRound; i++) {
        el("span", {
          width: "10px",
          height: "10px",
          borderRadius: "50%",
          background: i <= engine2.gameInRound ? HOT2 : "rgba(255,255,255,0.5)",
          display: "inline-block"
        }, dots);
      }
      const giftLit = engine2.gameInRound >= engine2.gamesThisRound;
      const gift = el("span", {
        fontSize: "14px",
        fontWeight: "700",
        lineHeight: "1",
        filter: giftLit ? "none" : "grayscale(1) brightness(1.5)",
        opacity: giftLit ? "1" : "0.6"
      }, dots);
      gift.textContent = "\u{1F381}";
    }
    const card = el("div", {
      width: "calc(100% - 44px)",
      boxSizing: "border-box",
      padding: "30px 26px",
      borderRadius: "22px",
      border: "5px solid transparent",
      background: `linear-gradient(${CREAM5}, ${CREAM5}) padding-box,linear-gradient(135deg, #d9b359, #f2d98c, #cc9e47) border-box`,
      boxShadow: "0 12px 18px rgba(0,0,0,0.25)",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap: "14px",
      transform: "perspective(700px) rotateY(85deg)",
      opacity: "0",
      transition: `transform 0.5s ${SPRING4}, opacity 0.35s ease-out`
    }, col);
    const title = el("div", { fontSize: "34px", fontWeight: "900", color: INK4 }, card);
    title.textContent = GAME_TITLES[engine2.currentGameKind] ?? "";
    const hero = GAME_HEROES[engine2.currentGameKind];
    if (hero) {
      img(hero, { width: "120px", height: "120px", objectFit: "contain" }, card);
    } else {
      const e = el("div", {
        fontSize: "86px",
        width: "120px",
        height: "120px",
        lineHeight: "120px"
      }, card);
      e.textContent = GAME_EMOJI[engine2.currentGameKind] ?? "";
    }
    const { pitch, hints } = introCopy(engine2);
    const pitchEl = el("div", { fontSize: "21px", fontWeight: "700", color: PITCH }, card);
    pitchEl.textContent = pitch;
    const hintRow = el("div", {
      display: "flex",
      gap: "16px",
      justifyContent: "center",
      flexWrap: "wrap"
    }, card);
    for (const h of hints) {
      const label = el("span", {
        fontSize: "15px",
        fontWeight: "900",
        color: h.color,
        display: "inline-flex",
        alignItems: "center",
        gap: "5px"
      }, hintRow);
      const ic = el("span", { fontSize: "14px", lineHeight: "1" }, label);
      ic.textContent = h.icon;
      const tx = el("span", {}, label);
      tx.textContent = h.text;
    }
    void card.offsetWidth;
    card.style.transform = "perspective(700px) rotateY(0deg)";
    card.style.opacity = "1";
  }
  function fireworksCelebration() {
    const { W: W14, H } = stageSize();
    const layer = el("div", {
      position: "absolute",
      inset: "0",
      pointerEvents: "none",
      overflow: "hidden"
    });
    const palette = ["#ffc740", "#f2594d", "#40c7b3", "#f273bf"];
    const spawn = () => {
      const x = (0.12 + Math.random() * 0.76) * W14;
      const y = (0.06 + Math.random() * 0.49) * H;
      const color = palette[Math.floor(Math.random() * palette.length)];
      const scale = 0.7 + Math.random() * 0.55;
      const burst = el("div", { position: "absolute", left: `${x}px`, top: `${y}px` }, layer);
      const flashSize = 26 * scale;
      const flash = el("div", {
        position: "absolute",
        width: `${flashSize}px`,
        height: `${flashSize}px`,
        left: `${-flashSize / 2}px`,
        top: `${-flashSize / 2}px`,
        borderRadius: "50%",
        background: color,
        filter: "blur(3px)",
        transform: "scale(0.4)",
        opacity: "0.9",
        transition: "transform 1.1s ease-out, opacity 1.1s ease-out"
      }, burst);
      const sparks = [];
      for (let i = 0; i < 12; i++) {
        const size = 7 * scale;
        const s = el("div", {
          position: "absolute",
          width: `${size}px`,
          height: `${size}px`,
          left: `${-size / 2}px`,
          top: `${-size / 2}px`,
          borderRadius: "50%",
          background: color,
          transform: "translate(0,0) scale(1)",
          opacity: "1",
          transition: "transform 1.1s ease-out, opacity 1.1s ease-out"
        }, burst);
        sparks.push([s, i / 12 * 2 * Math.PI]);
      }
      void burst.offsetWidth;
      flash.style.transform = "scale(2)";
      flash.style.opacity = "0";
      for (const [s, angle] of sparks) {
        const dx = Math.cos(angle) * 106 * scale;
        const dy = Math.sin(angle) * 106 * scale + 14 * scale;
        s.style.transform = `translate(${dx}px, ${dy}px) scale(0.4)`;
        s.style.opacity = "0";
      }
      setTimeout(() => burst.remove(), 1250);
    };
    spawn();
    const timer = setInterval(spawn, 500);
    return () => {
      clearInterval(timer);
      layer.remove();
    };
  }
  function roundTally(engine2) {
    artBackdrop(0.48);
    const t = engine2.tally;
    if (!t) return;
    const demoEnd = true;
    const timers = [];
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));
    const lastGameWon = engine2.recentFailures?.[engine2.currentGameKind] !== 2;
    const fwCleanup = lastGameWon ? fireworksCelebration() : null;
    const style = el("style");
    style.textContent = "@keyframes meterRattle { from { transform: scale(1.03) rotate(-1.1deg); } to { transform: scale(1.07) rotate(1.1deg); } }@keyframes ctaTwinkle { 0%, 100% { opacity: 0.35; transform: scale(0.8); } 50% { opacity: 1; transform: scale(1.2); } }";
    const col = el("div", {
      position: "absolute",
      top: `${stageSize().H * (63 / 844)}px`,
      bottom: "0",
      left: "0",
      right: "0",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap: "20px"
    });
    const head = el("div", {
      textAlign: "center",
      color: "#fff",
      lineHeight: "1.05",
      textShadow: "0 3px 6px rgba(0,0,0,0.5)",
      transform: "scale(0.4)",
      opacity: "0",
      transition: `transform 0.4s ${SPRING4}, opacity 0.25s`
    }, col);
    const h2 = el("div", { fontSize: "34px", fontWeight: "900" }, head);
    h2.textContent = "TAMAM";
    const card = el("div", {
      width: "calc(100% - 56px)",
      boxSizing: "border-box",
      padding: "24px",
      borderRadius: "20px",
      background: CREAM5,
      display: "grid",
      gap: "14px",
      transform: "scale(0.55)",
      opacity: "0",
      transition: `transform 0.38s ${SPRING4}, opacity 0.2s`
    }, col);
    const tallyRow = (label, emphasized = false) => {
      const row = el("div", {
        display: "flex",
        justifyContent: "space-between",
        alignItems: "baseline"
      }, card);
      const l = el("span", {
        fontSize: emphasized ? "20px" : "16px",
        fontWeight: "800",
        color: PITCH,
        whiteSpace: "pre"
      }, row);
      l.textContent = label;
      const v = el("span", {
        fontSize: emphasized ? "28px" : "20px",
        fontWeight: "900",
        color: INK4,
        fontVariantNumeric: "tabular-nums",
        opacity: "0",
        transform: "translateX(40px)",
        transition: `transform 0.4s ${SPRING4}, opacity 0.3s`
      }, row);
      v.textContent = "\xA0";
      return v;
    };
    const reveal = (v, text, count = null) => {
      v.style.opacity = "1";
      v.style.transform = "translateX(0)";
      if (count) countUp(v, count.to, { prefix: count.prefix, duration: 500 });
      else v.textContent = text;
    };
    const vScore = tallyRow("TUR PUANI");
    const vHearts = tallyRow(`CAN BONUSU  \u2665\xD7${Math.floor(t.heartBonus / 100)}`);
    const vMult = tallyRow("BECERİ ÇARPANI");
    el("div", { height: "2px", background: "rgba(115,71,32,0.4)" }, card);
    const vTotal = tallyRow("TOPLAM", true);
    const meterWrap = el("div", {
      width: "calc(100% - 72px)",
      display: "grid",
      gap: "8px",
      opacity: "0",
      transition: "opacity 0.3s"
    }, col);
    const meterHead = el("div", {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center"
    }, meterWrap);
    const skillLabel = el("span", {
      fontSize: "16px",
      fontWeight: "900",
      color: "#fff",
      textShadow: "0 2px 4px rgba(0,0,0,0.5)"
    }, meterHead);
    skillLabel.textContent = "BECERİ";
    const maxed = t.skillAfter >= 0.999;
    const grew = t.skillAfter > t.skillBefore + 4e-3;
    const deltaPct = Math.round((t.skillAfter - t.skillBefore) * 100);
    const deltaText = maxed ? "MAX" : deltaPct > 0 ? `+${deltaPct}%` : "";
    const delta = el("span", {
      fontSize: "18px",
      fontWeight: "900",
      fontVariantNumeric: "tabular-nums",
      color: maxed ? "#ffb81a" : t.skillAfter >= t.skillBefore ? "#269947" : "#d1382e",
      opacity: "0",
      transform: "scale(1.6)",
      transition: `transform 0.4s ${SPRING4}, opacity 0.25s`
    }, meterHead);
    delta.textContent = deltaText;
    const bar = el("div", {
      position: "relative",
      height: "22px",
      borderRadius: "999px",
      background: "rgba(255,255,255,0.5)"
    }, meterWrap);
    const pct = (v) => `${Math.max(0, Math.min(1, v)) * 100}%`;
    const fill = el("div", {
      position: "absolute",
      left: "0",
      top: "0",
      bottom: "0",
      borderRadius: "999px",
      minWidth: "12px",
      width: pct(grew ? t.skillBefore : t.skillAfter),
      background: "linear-gradient(90deg, #faad26, #f2731f)"
    }, bar);
    const bolt = el("span", {
      position: "absolute",
      right: "4px",
      top: "50%",
      transform: "translateY(-50%)",
      fontSize: "12px",
      lineHeight: "1"
    }, fill);
    bolt.textContent = "\u26A1";
    const applyMaxed = () => {
      bar.style.animation = "meterRattle 0.14s ease-in-out infinite alternate";
      bar.style.boxShadow = "0 0 14px rgba(255,199,64,0.95)";
    };
    el("div", { flex: "1" }, col);
    const shelfSlot = el("div", {
      width: "100%",
      flex: "none",
      height: demoEnd ? "166px" : engine2.wonPrizes.length ? "116px" : "0"
    }, col);
    const appStoreCta = () => {
      const wrap = el("div", {
        position: "relative",
        width: "calc(100% - 56px)",
        boxSizing: "border-box",
        margin: "0 auto",
        padding: "15px 18px 13px",
        borderRadius: "22px",
        border: "5px solid transparent",
        background: `linear-gradient(${CREAM5}, ${CREAM5}) padding-box,linear-gradient(135deg, #d9b359, #f2d98c, #cc9e47) border-box`,
        boxShadow: "0 10px 16px rgba(0,0,0,0.28), 0 0 20px rgba(255,214,110,0.35)",
        display: "grid",
        gap: "11px",
        justifyItems: "center",
        transform: "scale(0.55)",
        opacity: "0",
        transition: `transform 0.42s ${SPRING4}, opacity 0.25s`
      });
      const stamp = el("span", {
        position: "absolute",
        top: "-18px",
        right: "2px",
        padding: "5px 11px",
        borderRadius: "999px",
        background: "#f24059",
        border: "1.5px solid #fff",
        color: "#fff",
        fontSize: "12px",
        fontWeight: "900",
        boxShadow: "0 2px 3px rgba(0,0,0,0.3)",
        transform: "rotate(8deg)",
        pointerEvents: "none"
      }, wrap);
      stamp.textContent = "Ebeveynler için";
      for (const [x, y, d] of [["-9px", "30px", "0s"], ["calc(100% - 3px)", "72%", "0.7s"]]) {
        const s = el("span", {
          position: "absolute",
          left: x,
          top: y,
          fontSize: "18px",
          color: "#ffd859",
          textShadow: "0 1px 2px rgba(0,0,0,0.35)",
          pointerEvents: "none",
          lineHeight: "1",
          animation: `ctaTwinkle 1.6s ease-in-out ${d} infinite`
        }, wrap);
        s.textContent = "\u2726";
      }
      const hook = el("div", {
        textAlign: "center",
        padding: "0 8px",
        fontSize: "19px",
        fontWeight: "900",
        color: INK4,
        lineHeight: "1.2"
      }, wrap);
      hook.textContent = "Mobil uygulama henüz yayında değil";
      const support = el("div", {
        textAlign: "center",
        marginTop: "-4px",
        fontSize: "13px",
        fontWeight: "800",
        color: PITCH,
        lineHeight: "1.3"
      }, wrap);
      support.textContent = "Web oyunu ücretsiz kalır";
      const link = el("button", {
        display: "block",
        cursor: "pointer",
        border: "none",
        borderRadius: "999px",
        background: "#4d2914",
        color: "#fff",
        fontWeight: "900",
        fontSize: "15px",
        fontFamily: "inherit",
        padding: "10px 14px"
      }, wrap);
      link.type = "button";
      link.textContent = "Haber listesine yazıl";
      link.onclick = (ev) => {
        ev.preventDefault();
        Sound.play("tap");
        Haptics.heavy();
        openWaitlist("oyun_turu");
      };
      requestAnimationFrame(() => {
        wrap.style.transform = "scale(1)";
        wrap.style.opacity = "1";
      });
      return wrap;
    };
    if (!demoEnd) el("div", { flex: "1" }, col);
    const btn = el("button", {
      padding: "16px 48px",
      borderRadius: "999px",
      border: "none",
      background: HOT2,
      color: "#fff",
      fontSize: "24px",
      fontWeight: "900",
      fontFamily: "inherit",
      cursor: "pointer",
      boxShadow: "0 6px 10px rgba(0,0,0,0.25)",
      transform: "scale(0.5)",
      opacity: "0",
      transition: `transform 0.4s ${SPRING4}, opacity 0.25s`
    }, col);
    btn.textContent = demoEnd ? "YENİDEN OYNA" : "DEVAM";
    const legacyLabel = el("span", { display: "none" }, btn);
    legacyLabel.textContent = "SONRAKİ TUR";
    btn.onclick = () => {
      Sound.play("tap");
      Haptics.heavy();
      engine2.continueToNextRound();
    };
    el("div", { height: "40px", flex: "none" }, col);
    const fitColumn = () => {
      const stageH = stageSize().H;
      const room = stageH - col.offsetTop - 8;
      if (col.scrollHeight > room) {
        col.style.transformOrigin = "50% 0";
        col.style.transform = `scale(${(room / col.scrollHeight).toFixed(4)})`;
      }
    };
    requestAnimationFrame(fitColumn);
    for (const t2 of [800, 1800, 3e3, 4500, 6e3]) setTimeout(fitColumn, t2);
    void head.offsetWidth;
    head.style.transform = "scale(1)";
    head.style.opacity = "1";
    at(300, () => {
      card.style.transform = "scale(1)";
      card.style.opacity = "1";
    });
    at(600, () => {
      reveal(vScore, null, { to: t.roundScore, prefix: "" });
      Haptics.light();
    });
    at(900, () => {
      reveal(vHearts, null, { to: t.heartBonus, prefix: "+" });
      Haptics.light();
    });
    at(1200, () => {
      reveal(vMult, `\xD7${t.multiplier.toFixed(2)}`);
      Haptics.light();
    });
    at(1500, () => {
      reveal(vTotal, null, { to: t.total, prefix: "+" });
      Haptics.light();
      meterWrap.style.opacity = "1";
    });
    let step7At;
    if (grew) {
      at(2e3, () => {
        fill.style.transition = "width 1s ease-in-out";
        fill.style.width = pct(t.skillAfter);
      });
      step7At = maxed ? 3250 : 3e3;
      if (maxed) at(3e3, () => {
        applyMaxed();
        Haptics.heavy();
      });
      at(step7At, () => {
        delta.style.opacity = "1";
        delta.style.transform = "scale(1)";
        Haptics.success();
      });
    } else {
      step7At = 1500;
      at(1500, () => {
        if (maxed) applyMaxed();
        delta.style.opacity = "1";
        delta.style.transform = "scale(1)";
      });
    }
    at(step7At, () => {
      if (demoEnd) shelfSlot.appendChild(appStoreCta());
      else if (engine2.wonPrizes.length) shelfSlot.appendChild(prizeShelf(engine2));
    });
    const prizeCount = Math.max(1, engine2.wonPrizes.length);
    at(step7At + 350 + prizeCount * 220 + 200, () => {
      btn.style.transform = "scale(1)";
      btn.style.opacity = "1";
      Haptics.success();
    });
    return () => {
      timers.forEach(clearTimeout);
      fwCleanup?.();
    };
  }
  function gameOver(engine2) {
    mpTrack("game_complete", { game_type: "lunapark", multiplication_table: mpTables(engine2) });
    artBackdrop(0.55);
    const col = el("div", {
      position: "absolute",
      inset: "0",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap: "24px",
      textAlign: "center"
    });
    el("div", { flex: "1" }, col);
    const head = el("div", {
      fontSize: "48px",
      fontWeight: "900",
      color: "#fff",
      textShadow: "0 4px 8px rgba(0,0,0,0.5)",
      transform: "scale(0.4)",
      transition: `transform 0.5s ${SPRING4}`
    }, col);
    head.textContent = "OYUN BİTTİ";
    const scoreBlock = el("div", {
      display: "grid",
      gap: "6px",
      justifyItems: "center",
      opacity: "0",
      transition: "opacity 0.5s"
    }, col);
    const scoreLabel = el("div", {
      fontSize: "18px",
      fontWeight: "800",
      color: "rgba(255,255,255,0.85)"
    }, scoreBlock);
    scoreLabel.textContent = "PUAN";
    const score = el("div", {
      fontSize: "64px",
      fontWeight: "900",
      color: "#ff7333",
      // (1.0, 0.45, 0.20)
      textShadow: "0 4px 8px rgba(0,0,0,0.5)",
      fontVariantNumeric: "tabular-nums",
      lineHeight: "1.05"
    }, scoreBlock);
    score.textContent = String(engine2.bankedScore);
    if (engine2.isNewBest) {
      const badge2 = el("div", {
        padding: "6px 16px",
        borderRadius: "999px",
        background: "#f2991a",
        // (0.95, 0.60, 0.10)
        color: "#fff",
        fontSize: "20px",
        fontWeight: "900"
      }, scoreBlock);
      badge2.textContent = "\u2605 YENİ REKOR \u2605";
    } else {
      const best = el("div", {
        fontSize: "17px",
        fontWeight: "800",
        color: "rgba(255,255,255,0.85)",
        fontVariantNumeric: "tabular-nums",
        whiteSpace: "pre"
      }, scoreBlock);
      best.textContent = `EN İYİ  ${engine2.bestScore}`;
    }
    el("div", { flex: "1" }, col);
    const buttons = el("div", {
      width: "100%",
      boxSizing: "border-box",
      padding: "0 34px",
      display: "grid",
      gap: "14px",
      justifyItems: "center",
      opacity: "0",
      transition: "opacity 0.5s"
    }, col);
    const again = el("button", {
      width: "100%",
      padding: "17px 0",
      borderRadius: "999px",
      border: "2px solid rgba(255,255,255,0.65)",
      background: "rgba(0,0,0,0.35)",
      color: "#fff",
      fontSize: "26px",
      fontWeight: "900",
      fontFamily: "inherit",
      cursor: "pointer",
      boxShadow: "0 6px 10px rgba(0,0,0,0.3)"
    }, buttons);
    again.textContent = "YENİDEN OYNA \u25B6";
    again.onclick = () => {
      Haptics.heavy();
      mpTrack("game_restart", { game_type: "lunapark", multiplication_table: mpTables(engine2) });
      engine2.startRun();
    };
    const unlock = el("a", {
      display: "block", cursor: "pointer", color: "#fff",
      fontSize: "15px", fontWeight: "800", textDecoration: "underline"
    }, buttons);
    unlock.textContent = "Ebeveynler: uygulama çıkınca haber ver";
    unlock.href = "/uygulama/?kaynak=oyun_bitti";
    unlock.onclick = (ev) => {
      ev.preventDefault();
      Sound.play("tap");
      openWaitlist("oyun_bitti");
    };
    el("div", { height: "50px", flex: "none" }, col);
    void head.offsetWidth;
    head.style.transform = "scale(1)";
    scoreBlock.style.opacity = "1";
    buttons.style.opacity = "1";
  }
  function missing(engine2) {
    artBackdrop(0.3);
    const note = el("div", {
      position: "absolute",
      top: "45%",
      left: "0",
      right: "0",
      textAlign: "center",
      color: "#fff",
      fontSize: "22px",
      fontWeight: "900"
    });
    note.textContent = `${GAME_TITLES[engine2.currentGameKind]} \u2014 aktarım sürüyor`;
    const skip = el("button", {
      position: "absolute",
      bottom: "120px",
      left: "90px",
      right: "90px",
      padding: "14px",
      borderRadius: "999px",
      border: "none",
      background: HOT2,
      color: "#fff",
      fontWeight: "900",
      fontSize: "18px",
      cursor: "pointer"
    });
    skip.textContent = "ATLA (geliştirici)";
    skip.onclick = () => engine2.finishGame({ won: true });
  }
  var scenes = {
    introCard,
    roundTally,
    gameOver,
    missing,
    candyCount,
    flappy,
    knockout,
    claw,
    train,
    roadTrain,
    gumball,
    safe,
    duckPrize,
    fireworks,
    messages,
    cardTrick,
    fishing,
    stampRush
  };

  // src/prefetch.js
  var IMG = (n) => `assets/img/${n}.png`;
  var SFX = (n) => `assets/sfx/sfx-${n}.mp3`;
  var MUSIC = (n) => `assets/music/${n}.mp3`;
  var TRAIN_WORLD = [
    "ParallaxHills",
    "JapanHills",
    "ParallaxCloud",
    "FgCrossing",
    "FgRoadSign",
    "FgTree",
    "SakuraTree",
    "SceneryBarn",
    "SceneryCottage",
    "SceneryStation",
    "SceneryPagoda",
    "SceneryTorii",
    "SceneryMinka",
    "FxPuff"
  ];
  var SAKIZ_PRIZES = [
    "GumballPrizeKeyring",
    "GumballPrizeSquishy",
    "GumballPrizeBouncyBall",
    "GumballPrizeFigure",
    "GumballPrizePin",
    "GumballPrizeBracelet",
    "GumballPrizeStickers",
    "GumballPrizeRing"
  ];
  var CARNIVAL_PRIZES = [
    "CarnivalPrizeGoldfish",
    "CarnivalPrizeLollipop",
    "CarnivalPrizeCottonCandy",
    "CarnivalPrizeBalloonDog",
    "CarnivalPrizeCandyApple",
    "CarnivalPrizePopcorn",
    "CarnivalPrizePinwheel",
    "CarnivalPrizePlushBanana"
  ];
  var SAFE_PRIZES = [
    "PrizeJewels",
    "PrizeGold",
    "ItemDucky",
    "PrizeDiamond",
    "PrizeCash",
    "PrizeRuby",
    "PrizePearls",
    "PrizeWatch"
  ];
  var CLAW_TOYS = [
    "ItemDucky",
    "ItemTeddy",
    "ToyRobot",
    "ToyDino",
    "ToyBunny",
    "ToyUnicorn",
    "ToyCat",
    "ToyPenguin"
  ];
  var KIND_ASSETS = {
    candyCount: {
      img: ["CandyBackground", "CandyWrap", "CandyMint", "CandyGumdrop", "CandyStar", "CandyBean"],
      sfx: ["tap-1", "tap-2", "tap-3", "correct", "wrong"]
    },
    flappy: {
      img: [
        "FlappyBirdDown",
        "FlappyBirdUp",
        "FlappyCloud",
        "FlappyHills",
        "FlappySunflowers",
        "FlappyWindmill",
        "FlappyPipeBody",
        "FlappyPipeCap"
      ],
      sfx: ["tap-1", "tap-2", "tap-3", "correct", "wrong"]
    },
    knockout: {
      img: ["BoxingBackground", "PropBoxer", "PropGlove"],
      sfx: ["punch-1", "punch-2", "punch-3", "correct", "wrong", "banner"]
    },
    claw: {
      img: ["ClawBackground", "ClawBody", "ClawArm", "ClawLever", "ClawOpen", ...CLAW_TOYS],
      sfx: ["tap-1", "tap-2", "tap-3", "claw-grab", "fumble", "thud", "correct", "wrong", "banner"]
    },
    train: {
      img: [
        "TrainEngine",
        "TrainFlatbed",
        "TrainWheel",
        "TrainTrack",
        "TrainCarriagePassenger",
        "TrainCarriageToys",
        "TrainCarriageParcels",
        "TrainEngineIcon",
        ...TRAIN_WORLD
      ],
      sfx: ["train", "tap-1", "tap-2", "tap-3", "key", "correct", "wrong", "banner"]
    },
    roadTrain: {
      img: [
        "TruckCab",
        "TrailerChassis",
        "TruckWheel",
        "RoadStrip",
        "TrailerTanker",
        "TruckCabIcon",
        ...TRAIN_WORLD
      ],
      sfx: ["truck", "tap-1", "tap-2", "tap-3", "key", "correct", "wrong", "banner"]
    },
    gumball: {
      img: ["GumballBackground", "GumballMachine", "GumballCapsule", ...SAKIZ_PRIZES],
      sfx: ["shake", "pop", "tap-1", "tap-2", "tap-3", "correct", "wrong", "banner"]
    },
    safe: {
      img: ["VaultBackground", "SafeClosed", "SafeOpen", ...SAFE_PRIZES],
      sfx: ["key", "tap-1", "tap-2", "tap-3", "safe-open", "correct", "wrong", "banner"]
    },
    duckPrize: {
      img: ["CarnivalBackground", "DuckRing", "DuckHook", "DuckTrough", ...CARNIVAL_PRIZES],
      sfx: ["splash", "correct", "wrong", "banner"]
    },
    fireworks: {
      img: ["FireworksBackground", "FireworksShell"],
      sfx: ["rocket", "tap-1", "tap-2", "tap-3", "correct", "wrong", "banner"]
    },
    messages: {
      img: ["MessagesIcon"],
      sfx: ["key", "tap-1", "tap-2", "tap-3", "correct", "wrong", "banner"]
    },
    cardTrick: {
      img: ["CardTrickBackground", "CardBack", "CardFaceDuck", "CardFaceStar", "CardFaceHeart"],
      sfx: ["tap-1", "tap-2", "tap-3", "correct", "wrong", "banner"]
    },
    fishing: {
      img: ["FishingBackground", "FishingCloud", "FishingReeds", "FishingFish"],
      sfx: ["bubble", "tap-1", "tap-2", "tap-3", "correct", "wrong", "banner"]
    },
    stampRush: {
      img: [
        "RoomBackground",
        "PropBench",
        "PropConveyor",
        "PropBoxes",
        "GuideDiscard",
        "GuideSend",
        "ItemParcel",
        "ItemTeddy",
        "ItemDucky",
        "FxPuff"
      ],
      sfx: ["whoosh", "toss", "correct", "wrong", "banner"]
    }
  };
  var CORE_ASSETS = {
    img: ["SplashBackground", "logo"],
    sfx: [
      "tally",
      "gameover",
      "banner",
      "tap-1",
      "tap-2",
      "tap-3",
      "correct",
      "wrong"
    ]
  };
  function kindUrls(kind) {
    const m = KIND_ASSETS[kind];
    if (!m) return [];
    return [...m.img.map(IMG), ...m.sfx.map(SFX)];
  }
  var CACHE = "mp-assets-v1";
  var warmed = /* @__PURE__ */ new Set();
  var freshReq = (u) => new Request(
    u + (u.includes("?") ? "&" : "?") + "v=" + CACHE,
    { cache: "no-cache" }
  );
  var refill = async (cache, u) => {
    const res = await fetch(freshReq(u));
    if (!res.ok) throw new Error(String(res.status));
    await cache.put(u, res);
  };
  async function warmUrls(urls, label = "") {
    if (location.protocol === "file:") return;
    const fresh = urls.filter((u) => !warmed.has(u));
    fresh.forEach((u) => warmed.add(u));
    if (!fresh.length) return;
    if ("caches" in window) {
      try {
        const cache = await caches.open(CACHE);
        await Promise.all(fresh.map(async (u) => {
          if (await cache.match(u)) return;
          try {
            await refill(cache, u);
          } catch {
            warmed.delete(u);
          }
        }));
        return;
      } catch {
      }
    }
    fresh.forEach((u) => {
      if (u.endsWith(".png")) {
        const i = new Image();
        i.src = u;
      } else fetch(u).catch(() => warmed.delete(u));
    });
  }
  async function warmWithProgress(urls, onProgress) {
    if (location.protocol === "file:") {
      const total2 = urls.length || 1;
      onProgress?.(total2, total2);
      return;
    }
    const total = urls.length;
    let done = 0;
    const tick = () => onProgress?.(++done, total);
    const cache = "caches" in window ? await caches.open(CACHE).catch(() => null) : null;
    await Promise.all(urls.map(async (u) => {
      try {
        if (cache) {
          if (!await cache.match(u)) await refill(cache, u);
        } else {
          await fetch(u);
        }
        warmed.add(u);
      } catch {
      }
      tick();
    }));
  }
  var Prefetch = {
    core() {
      return warmUrls([...CORE_ASSETS.img.map(IMG), ...CORE_ASSETS.sfx.map(SFX)], "core");
    },
    /// everything the boot loader must have IN HAND before the run starts:
    /// the shell, EVERY sound effect in the game (they total ~360KB), the
    /// opening music track (the playlist always leads with it), and the FULL
    /// manifests of the given games — the site build pre-plans round 1 and
    /// gates the loading bar on exactly those, so when the bar fills the
    /// music and the first round are genuinely ready
    bootUrls(kinds = []) {
      const allSfx = new Set(CORE_ASSETS.sfx);
      for (const m of Object.values(KIND_ASSETS)) m.sfx.forEach((s) => allSfx.add(s));
      const urls = [
        ...CORE_ASSETS.img.map(IMG),
        ...[...allSfx].map(SFX),
        MUSIC("Carrousel de Minuit"),
        ...kinds.flatMap(kindUrls)
      ];
      return [...new Set(urls)];
    },
    /// every game asset + music, in gentle sequential batches — kicked off
    /// right after boot so NOTHING is ever fetched mid-game again
    async warmEverything({ batch = 4, pauseMs = 350, onProgress } = {}) {
      const music = [
        "Carrousel de Minuit",
        "Carrousel de Minuit-2",
        "Flea Market Waltz",
        "Flea Market Waltz-2"
      ].map(MUSIC);
      const queue = [.../* @__PURE__ */ new Set([...Object.keys(KIND_ASSETS).flatMap(kindUrls), ...music])].filter((u) => !warmed.has(u));
      const total = queue.length;
      let done = 0;
      while (queue.length) {
        await warmWithProgress(queue.splice(0, batch), () => onProgress?.(++done, total));
        if (queue.length) await new Promise((r) => setTimeout(r, pauseMs));
      }
    },
    kind(kind) {
      return warmUrls(kindUrls(kind), kind);
    },
    kinds(list) {
      return Promise.all(list.map((k) => this.kind(k)));
    }
  };
  function registerServiceWorker() {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("sw.js").catch(() => {
      });
    }
  }

  // src/main.js
  var stage = document.getElementById("stage");
  var engine = new Engine();
  window.__engine = engine;
  {
    const params = new URLSearchParams(location.search);
    const raw = params.get("tables") ?? params.get("table");
    if (raw) {
      const tables = raw.split(",").map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= 12);
      if (tables.length) {
        engine.lockedTables = tables;
      }
    }
  }
  var STAGE_W = 390;
  var STAGE_H = Math.round(Math.max(700, Math.min(
    950,
    STAGE_W * (innerHeight / Math.max(1, innerWidth))
  )));
  function stageSize() {
    return { W: STAGE_W, H: STAGE_H };
  }
  stage.style.width = `${STAGE_W}px`;
  stage.style.height = `${STAGE_H}px`;
  Sound.sfxEnabled = localStorage.getItem("soundMuted") !== "1";
  if (localStorage.getItem("musicMuted") === "1") Sound.music(false);
  var savedLives = Number(localStorage.getItem("startingLives"));
  if (savedLives >= 1 && savedLives <= 5) engine.startingLives = savedLives;
  engine.beforePlay = (kind) => Prefetch.kind(kind);
  function fit() {
    if (!innerWidth || !innerHeight) return;
    const s = Math.min(innerWidth / STAGE_W, innerHeight / STAGE_H, 1.3);
    stage.style.transform = `translate(-50%, -50%) scale(${s})`;
    syncBleed();
  }
  function clearBleedPaint(bleed) {
    bleed.querySelectorAll(".bleed-paint").forEach((n) => n.remove());
    bleed.style.backgroundColor = "";
    bleed.style.backgroundImage = "";
    bleed.style.backgroundSize = "";
    bleed.style.backgroundPosition = "";
    bleed.style.backgroundRepeat = "";
    bleed.style.filter = "";
  }
  function syncBleed() {
    const bleed = document.getElementById("bleed");
    if (!bleed) return;
    const bg = [...stage.querySelectorAll("img")].find((i) => i.style.objectFit === "cover");
    if (bg) {
      clearBleedPaint(bleed);
      bleed.style.backgroundImage = `url("${bg.src}")`;
      return;
    }
    const painted = stage.querySelector('[data-bleed="paint"]');
    if (painted) {
      paintSceneBleed(bleed, painted);
      return;
    }
    clearBleedPaint(bleed);
    bleed.style.backgroundImage = "none";
  }
  function paintSceneBleed(bleed, node) {
    clearBleedPaint(bleed);
    const s = !innerWidth || !innerHeight ? 1 : Math.min(innerWidth / STAGE_W, innerHeight / STAGE_H, 1.3);
    const stageLeft = (innerWidth - STAGE_W * s) / 2;
    const stageTop = (innerHeight - STAGE_H * s) / 2;
    const horizon = parseFloat(node.dataset.horizon) || 0;
    const hillTop = parseFloat(node.dataset.hillTop) || 0;
    const hillH = parseFloat(node.dataset.hillH) || 0;
    const sky = (node.dataset.sky || "").split("|");
    const ground = (node.dataset.ground || "").split("|");
    const hillsSrc = node.dataset.hills || "";
    bleed.style.filter = "none";
    bleed.style.backgroundImage = "none";
    bleed.style.backgroundColor = sky[0] || "#4d94ed";
    const skyEl = document.createElement("div");
    skyEl.className = "bleed-paint";
    Object.assign(skyEl.style, {
      position: "absolute",
      left: "0",
      right: "0",
      top: `${stageTop}px`,
      height: `${STAGE_H * s}px`,
      background: `linear-gradient(${sky[0]} 0%, ${sky[1]} 55%, ${sky[2]} 100%)`,
      pointerEvents: "none"
    });
    bleed.appendChild(skyEl);
    const groundTop = stageTop + horizon * s;
    const groundH = Math.max(0, (STAGE_H - horizon) * s);
    const groundEl = document.createElement("div");
    groundEl.className = "bleed-paint";
    Object.assign(groundEl.style, {
      position: "absolute",
      left: "0",
      right: "0",
      top: `${groundTop}px`,
      height: `${groundH}px`,
      background: `linear-gradient(${ground[0]}, ${ground[1]})`,
      pointerEvents: "none"
    });
    bleed.appendChild(groundEl);
    const below = document.createElement("div");
    below.className = "bleed-paint";
    Object.assign(below.style, {
      position: "absolute",
      left: "0",
      right: "0",
      top: `${groundTop + groundH}px`,
      bottom: "0",
      background: ground[1] || ground[0] || "#69a64a",
      pointerEvents: "none"
    });
    bleed.appendChild(below);
    if (!hillsSrc || !hillH || !innerWidth) return;
    const strip = document.createElement("div");
    strip.className = "bleed-paint";
    Object.assign(strip.style, {
      position: "absolute",
      left: "0",
      width: "100%",
      top: `${stageTop + hillTop * s}px`,
      height: `${hillH * s}px`,
      overflow: "hidden",
      pointerEvents: "none"
    });
    const tileW = STAGE_W * s;
    const i0 = Math.floor(-stageLeft / tileW) - 1;
    const i1 = Math.ceil((innerWidth - stageLeft) / tileW) + 1;
    for (let i = i0; i <= i1; i++) {
      const im = document.createElement("img");
      im.src = hillsSrc;
      im.alt = "";
      im.draggable = false;
      Object.assign(im.style, {
        position: "absolute",
        top: "0",
        height: "100%",
        left: `${stageLeft + i * tileW}px`,
        width: `${tileW}px`,
        transform: i % 2 === 0 ? "scaleX(-1)" : "none",
        pointerEvents: "none"
      });
      strip.appendChild(im);
    }
    bleed.appendChild(strip);
  }
  addEventListener("resize", fit);
  fit();
  if (window.ResizeObserver) new ResizeObserver(fit).observe(document.documentElement);
  requestAnimationFrame(fit);
  setTimeout(fit, 60);
  setTimeout(fit, 300);
  function el(tag, style = {}, parent = stage) {
    const node = document.createElement(tag);
    Object.assign(node.style, style);
    parent.appendChild(node);
    return node;
  }
  function img(name, style = {}, parent = stage) {
    const node = el("img", style, parent);
    node.src = `assets/img/${name}.png`;
    node.draggable = false;
    return node;
  }
  function clearStage() {
    stage.innerHTML = "";
  }
  function heartsRow(lives, total) {
    const row = el("div", {
      // no notch on the web — the HUD rides high (iOS used 62 for the safe area)
      position: "absolute",
      top: "18px",
      left: "0",
      right: "0",
      display: "flex",
      justifyContent: "center",
      gap: "6px",
      pointerEvents: "none",
      zIndex: 40
    });
    for (let i = 0; i < total; i++) {
      const h = el("span", {
        fontSize: "28px",
        fontWeight: "800",
        color: i < lives ? "#e63848" : "rgba(255,255,255,0.55)",
        textShadow: "0 1px 2px rgba(0,0,0,0.35)"
      }, row);
      h.textContent = i < lives ? "\u2665" : "\u2661";
    }
    return row;
  }
  function pauseButton() {
    const b = el("button", {
      position: "absolute",
      top: "12px",
      left: "18px",
      width: "41px",
      height: "41px",
      borderRadius: "50%",
      border: "none",
      background: "rgba(0,0,0,0.45)",
      color: "#fff",
      fontSize: "15px",
      fontWeight: "900",
      cursor: "pointer",
      zIndex: 41
    });
    b.textContent = "\u23F8";
    b.onclick = () => {
      Sound.play("tap");
      Haptics.light();
      engine.setPaused(true);
    };
    return b;
  }
  var currentTeardown = null;
  function show(sceneFn, ...args) {
    currentTeardown?.();
    clearStage();
    currentTeardown = sceneFn(engine, ...args) ?? null;
    syncBleed();
    setTimeout(syncBleed, 120);
  }
  function route() {
    if (splashActive) return;
    switch (engine.phase) {
      // there is no menu on the web — anything that lands on the title phase
      // (a pause-restart, a lost custom run) rolls straight into a fresh run
      case "title":
        setTimeout(() => {
          if (engine.phase === "title") engine.startRun();
        }, 0);
        break;
      case "intro":
        show(scenes.introCard);
        break;
      case "playing":
        show(scenes[engine.currentGameKind] ?? scenes.missing);
        break;
      case "roundTally":
        show(scenes.roundTally);
        break;
      case "gameOver":
        show(scenes.gameOver);
        break;
    }
  }
  var lastPhase = null;
  var lastKind = null;
  engine.onChange(() => {
    if (engine.phase !== lastPhase || engine.currentGameKind !== lastKind) {
      const phaseChanged = engine.phase !== lastPhase;
      lastPhase = engine.phase;
      lastKind = engine.currentGameKind;
      route();
      if (phaseChanged && !splashActive && engine.phase !== "gameOver") {
        Sound.gameplayMusic();
      }
      if (engine.phase === "intro") {
        if (engine.isCustomGame) {
          Prefetch.kinds(engine.customKinds ?? []);
        } else {
          const order = engine.roundGameOrder ?? [];
          for (let i = engine.gameInRound - 1; i < order.length; i++) {
            Prefetch.kind(order[i]);
          }
        }
      }
    }
    syncPauseSheet();
  });
  var pauseSheet = null;
  function syncPauseSheet() {
    if (engine.paused && !pauseSheet) pauseSheet = buildPauseSheet();
    if (!engine.paused && pauseSheet) {
      pauseSheet.remove();
      pauseSheet = null;
    }
  }
  function buildPauseSheet() {
    const scrim = el("div", {
      position: "absolute",
      inset: "0",
      background: "rgba(0,0,0,0.78)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      zIndex: 100
    });
    const card = el("div", {
      width: "310px",
      padding: "28px",
      borderRadius: "22px",
      background: "#fdf3dc",
      boxShadow: "0 10px 18px rgba(0,0,0,0.35)",
      display: "grid",
      gap: "18px",
      textAlign: "center"
    }, scrim);
    const title = el("div", { fontSize: "28px", fontWeight: "900", color: "#4d2914" }, card);
    title.textContent = "DURDU";
    const mkToggle = (label, get, set) => {
      const row = el("div", { display: "flex", justifyContent: "space-between", alignItems: "center" }, card);
      const l = el("span", { fontSize: "18px", fontWeight: "900", color: "#4d2914" }, row);
      l.textContent = label;
      const t = el("button", {
        width: "52px",
        height: "31px",
        borderRadius: "999px",
        border: "none",
        cursor: "pointer",
        background: get() ? "#27a04d" : "#bbb",
        position: "relative",
        transition: "background 0.2s"
      }, row);
      const knob = el("span", {
        position: "absolute",
        top: "2px",
        left: get() ? "23px" : "2px",
        width: "27px",
        height: "27px",
        borderRadius: "50%",
        background: "#fff",
        transition: "left 0.2s"
      }, t);
      t.onclick = () => {
        set(!get());
        Sound.play("tap");
        t.style.background = get() ? "#27a04d" : "#bbb";
        knob.style.left = get() ? "23px" : "2px";
      };
    };
    mkToggle("SES", () => Sound.sfxEnabled, (v) => Sound.sfxEnabled = v);
    let musicOn = true;
    mkToggle("MÜZİK", () => musicOn, (v) => {
      musicOn = v;
      Sound.music(v);
    });
    const resume = el("button", {
      padding: "15px 0",
      borderRadius: "999px",
      border: "none",
      background: "#d94d26",
      color: "#fff",
      fontSize: "22px",
      fontWeight: "900",
      fontFamily: "inherit",
      cursor: "pointer"
    }, card);
    resume.textContent = "DEVAM ET \u25B6";
    resume.onclick = () => {
      Sound.play("tap");
      Haptics.heavy();
      engine.setPaused(false);
    };
    const quit = el("button", {
      padding: "15px 0",
      borderRadius: "999px",
      background: "rgba(0,0,0,0.35)",
      border: "2px solid rgba(255,255,255,0.65)",
      color: "#fff",
      fontSize: "22px",
      fontWeight: "900",
      fontFamily: "inherit",
      cursor: "pointer"
    }, card);
    quit.textContent = "BAŞTAN";
    quit.onclick = () => {
      Sound.play("tap");
      Haptics.light();
      engine.backToTitle();
    };
    return scrim;
  }
  var splashActive = true;
  function playSplash() {
    clearStage();
    const bg = img("SplashBackground", {
      position: "absolute",
      inset: "0",
      width: "100%",
      height: "100%",
      objectFit: "cover",
      transform: "scale(1)",
      transition: "transform 2.4s ease-out"
    });
    requestAnimationFrame(() => bg.style.transform = "scale(1.06)");
    syncBleed();
    const glow = el("div", {
      position: "absolute",
      left: "50%",
      top: "42%",
      width: "350px",
      height: "350px",
      transform: "translate(-50%,-50%) scale(0.2)",
      opacity: "0",
      borderRadius: "50%",
      background: "radial-gradient(circle, rgba(255,242,191,0.85) 0%, transparent 70%)",
      transition: "transform 0.42s cubic-bezier(0.34,1.56,0.64,1), opacity 0.3s"
    });
    const logo = brandMark({
      position: "absolute",
      left: "50%",
      top: "40%",
      fontSize: "62px",
      transform: "translate(-50%,-50%) scale(0.001) rotate(-14deg)",
      opacity: "0",
      filter: "drop-shadow(0 10px 16px rgba(0,0,0,0.35))",
      transition: "transform 0.42s cubic-bezier(0.34,1.8,0.64,1), opacity 0.15s"
    });
    setTimeout(() => {
      if (window.parent === window) Sound.play("banner");
      Haptics.heavy();
      glow.style.transform = "translate(-50%,-50%) scale(1)";
      glow.style.opacity = "1";
      logo.style.transform = "translate(-50%,-50%) scale(1) rotate(0deg)";
      logo.style.opacity = "1";
      sparkleBurst();
    }, 350);
    setTimeout(() => {
      logo.style.transition = "transform 0.9s ease-in-out";
      let grow = true;
      logo._breathe = setInterval(() => {
        logo.style.transform = `translate(-50%,-50%) scale(${grow ? 1.03 : 1})`;
        grow = !grow;
      }, 900);
    }, 900);
    setTimeout(() => {
      clearInterval(logo._breathe);
      splashActive = false;
      stage.style.transition = "none";
      engine.startRun();
      route();
      Sound.gameplayMusic();
    }, 2050);
  }
  function sparkleBurst() {
    for (let i = 0; i < 10; i++) {
      const angle = i / 10 * Math.PI * 2 - Math.PI / 2;
      const dist = i % 2 === 0 ? 190 : 140;
      const star = el("div", {
        position: "absolute",
        left: "50%",
        top: "42%",
        fontSize: i % 3 === 0 ? "30px" : "20px",
        color: i % 3 === 0 ? "#ffd859" : "#fff8e2",
        transform: "translate(-50%,-50%)",
        opacity: "0.95",
        transition: "transform 0.7s ease-out, opacity 0.7s ease-out",
        pointerEvents: "none",
        zIndex: 5
      });
      star.textContent = i % 2 === 0 ? "\u2726" : "\u2605";
      requestAnimationFrame(() => {
        star.style.transform = `translate(calc(-50% + ${Math.cos(angle) * dist}px),calc(-50% + ${Math.sin(angle) * dist}px)) scale(0.4) rotate(160deg)`;
        star.style.opacity = "0";
      });
    }
  }
  async function boot() {
    registerServiceWorker();
    const lineup = engine.plannedLineup = engine.planRoundLineup();
    const forced = new URLSearchParams(location.search).get("game");
    const gateKinds = forced ? [.../* @__PURE__ */ new Set([forced, ...lineup])] : lineup;
    clearStage();
    el("div", { position: "absolute", inset: "0", background: "#241a12" });
    const logo = brandMark({
      position: "absolute",
      left: "50%",
      top: "40%",
      fontSize: "52px",
      transform: "translate(-50%,-50%)",
      filter: "drop-shadow(0 8px 12px rgba(0,0,0,0.45))"
    });
    const track = el("div", {
      position: "absolute",
      left: "75px",
      right: "75px",
      top: "54%",
      height: "14px",
      borderRadius: "999px",
      background: "rgba(255,255,255,0.18)",
      overflow: "hidden"
    });
    const fill = el("div", {
      width: "0%",
      height: "100%",
      borderRadius: "999px",
      background: "linear-gradient(90deg, #faad26, #f2731f)",
      transition: "width 0.15s ease-out"
    }, track);
    await warmWithProgress(
      Prefetch.bootUrls(gateKinds),
      (done, total) => fill.style.width = `${Math.round(done / total * 100)}%`
    );
    track.remove();
    const begin = () => {
      Sound.unlock();
      Sound.gameplayMusic();
      playSplash();
    };
    if (window.parent !== window) {
      begin();
    } else {
      const tap = el("div", {
        position: "absolute",
        left: "50%",
        top: "54%",
        transform: "translate(-50%,-50%)",
        padding: "15px 36px",
        borderRadius: "999px",
        background: "#d94d26",
        color: "#fff",
        fontSize: "24px",
        fontWeight: "900",
        cursor: "pointer",
        boxShadow: "0 6px 10px rgba(0,0,0,0.4)",
        transition: "opacity 0.6s"
      });
      tap.textContent = "OYNA \u25B6";
      let dim = false;
      const pulse = setInterval(() => tap.style.opacity = (dim = !dim) ? "0.6" : "1", 600);
      stage.addEventListener("pointerdown", () => {
        clearInterval(pulse);
        begin();
      }, { once: true });
    }
    Prefetch.warmEverything({ batch: 5, pauseMs: 250 });
  }
  boot();
})();
