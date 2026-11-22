//
// prefetch.js — intelligent asset warming.
//
// Three layers:
//   1. A service worker (sw.js) serves everything cache-first, so anything
//      fetched once is instant on every later visit.
//   2. Targeted warming: the moment a round's lineup is known, the NEXT
//      mini game's sprites + sfx download in the background while the
//      current one is played.
//   3. An idle trickle slowly pulls every remaining asset (music last), so
//      even a custom game the player invents is warm within a minute.
//
// Warming uses the Cache Storage API when available (persists), and falls
// back to plain fetch/Image() priming of the HTTP cache otherwise.
//

const IMG = n => `assets/img/${n}.png`;
const SFX = n => `assets/sfx/sfx-${n}.mp3`;
const MUSIC = n => `assets/music/${n}.mp3`;

// shared train-world scenery both skins draw from
const TRAIN_WORLD = ['ParallaxHills', 'JapanHills', 'ParallaxCloud', 'FgCrossing',
  'FgRoadSign', 'FgTree', 'SakuraTree', 'SceneryBarn', 'SceneryCottage',
  'SceneryStation', 'SceneryPagoda', 'SceneryTorii', 'SceneryMinka', 'FxPuff'];

const SAKIZ_PRIZES = ['GumballPrizeKeyring', 'GumballPrizeSquishy',
  'GumballPrizeBouncyBall', 'GumballPrizeFigure', 'GumballPrizePin',
  'GumballPrizeBracelet', 'GumballPrizeStickers', 'GumballPrizeRing'];
const CARNIVAL_PRIZES = ['CarnivalPrizeGoldfish', 'CarnivalPrizeLollipop',
  'CarnivalPrizeCottonCandy', 'CarnivalPrizeBalloonDog', 'CarnivalPrizeCandyApple',
  'CarnivalPrizePopcorn', 'CarnivalPrizePinwheel', 'CarnivalPrizePlushBanana'];
const SAFE_PRIZES = ['PrizeJewels', 'PrizeGold', 'ItemDucky', 'PrizeDiamond',
  'PrizeCash', 'PrizeRuby', 'PrizePearls', 'PrizeWatch'];
const CLAW_TOYS = ['ItemDucky', 'ItemTeddy', 'ToyRobot', 'ToyDino', 'ToyBunny',
  'ToyUnicorn', 'ToyCat', 'ToyPenguin'];

// per-game manifests: every sprite the scene (and its intro card) touches,
// plus the sfx it fires
export const KIND_ASSETS = {
  candyCount: {
    img: ['CandyBackground', 'CandyWrap', 'CandyMint', 'CandyGumdrop', 'CandyStar', 'CandyBean'],
    sfx: ['tap-1', 'tap-2', 'tap-3', 'correct', 'wrong'],
  },
  flappy: {
    img: ['FlappyBirdDown', 'FlappyBirdUp', 'FlappyCloud', 'FlappyHills',
      'FlappySunflowers', 'FlappyWindmill', 'FlappyPipeBody', 'FlappyPipeCap'],
    sfx: ['tap-1', 'tap-2', 'tap-3', 'correct', 'wrong'],
  },
  knockout: {
    img: ['BoxingBackground', 'PropBoxer', 'PropGlove'],
    sfx: ['punch-1', 'punch-2', 'punch-3', 'correct', 'wrong', 'banner'],
  },
  claw: {
    img: ['ClawBackground', 'ClawBody', 'ClawArm', 'ClawLever', 'ClawOpen', ...CLAW_TOYS],
    sfx: ['tap-1', 'tap-2', 'tap-3', 'claw-grab', 'fumble', 'thud', 'correct', 'wrong', 'banner'],
  },
  train: {
    img: ['TrainEngine', 'TrainFlatbed', 'TrainWheel', 'TrainTrack',
      'TrainCarriagePassenger', 'TrainCarriageToys', 'TrainCarriageParcels',
      'TrainEngineIcon', ...TRAIN_WORLD],
    sfx: ['train', 'tap-1', 'tap-2', 'tap-3', 'key', 'correct', 'wrong', 'banner'],
  },
  roadTrain: {
    img: ['TruckCab', 'TrailerChassis', 'TruckWheel', 'RoadStrip', 'TrailerTanker',
      'TruckCabIcon', ...TRAIN_WORLD],
    sfx: ['truck', 'tap-1', 'tap-2', 'tap-3', 'key', 'correct', 'wrong', 'banner'],
  },
  gumball: {
    img: ['GumballBackground', 'GumballMachine', 'GumballCapsule', ...SAKIZ_PRIZES],
    sfx: ['shake', 'pop', 'tap-1', 'tap-2', 'tap-3', 'correct', 'wrong', 'banner'],
  },
  safe: {
    img: ['VaultBackground', 'SafeClosed', 'SafeOpen', ...SAFE_PRIZES],
    sfx: ['key', 'tap-1', 'tap-2', 'tap-3', 'safe-open', 'correct', 'wrong', 'banner'],
  },
  duckPrize: {
    img: ['CarnivalBackground', 'DuckRing', 'DuckHook', 'DuckTrough', ...CARNIVAL_PRIZES],
    sfx: ['splash', 'correct', 'wrong', 'banner'],
  },
  fireworks: {
    img: ['FireworksBackground', 'FireworksShell'],
    sfx: ['rocket', 'tap-1', 'tap-2', 'tap-3', 'correct', 'wrong', 'banner'],
  },
  messages: {
    img: ['MessagesIcon'],
    sfx: ['key', 'tap-1', 'tap-2', 'tap-3', 'correct', 'wrong', 'banner'],
  },
  cardTrick: {
    img: ['CardTrickBackground', 'CardBack', 'CardFaceDuck', 'CardFaceStar', 'CardFaceHeart'],
    sfx: ['tap-1', 'tap-2', 'tap-3', 'correct', 'wrong', 'banner'],
  },
  fishing: {
    img: ['FishingBackground', 'FishingCloud', 'FishingReeds', 'FishingFish'],
    sfx: ['bubble', 'tap-1', 'tap-2', 'tap-3', 'correct', 'wrong', 'banner'],
  },
  stampRush: {
    img: ['RoomBackground', 'PropBench', 'PropConveyor', 'PropBoxes',
      'GuideDiscard', 'GuideSend', 'ItemParcel', 'ItemTeddy', 'ItemDucky', 'FxPuff'],
    sfx: ['whoosh', 'toss', 'correct', 'wrong', 'banner'],
  },
};

// what the shell needs before/right after the splash
export const CORE_ASSETS = {
  img: ['SplashBackground', 'MathalleyLogo'],
  sfx: ['park', 'tally', 'gameover', 'banner',
        'tap-1', 'tap-2', 'tap-3', 'correct', 'wrong'],
};

function kindUrls(kind) {
  const m = KIND_ASSETS[kind];
  if (!m) return [];
  return [...m.img.map(IMG), ...m.sfx.map(SFX)];
}

// ---- the warmer ----------------------------------------------------------

// MUST match sw.js's CACHE — the SW serves from (and prunes to) that ONE
// bucket, so a half-bumped pair silently voids all prefetching
const CACHE = 'mathalley-assets-v7';
const warmed = new Set();

// refill fetches bust BOTH stale layers: the versioned query defeats CDN
// edge copies (Cloudflare caches per full URL and ignores a client's
// no-cache), cache:'no-cache' defeats the browser's year-long immutable
// copy. The response is stored under the CLEAN url so lookups keep matching.
const freshReq = u => new Request(
  u + (u.includes('?') ? '&' : '?') + 'v=' + CACHE, { cache: 'no-cache' });
const refill = async (cache, u) => {
  const res = await fetch(freshReq(u));
  if (!res.ok) throw new Error(String(res.status));
  await cache.put(u, res);
};

async function warmUrls(urls, label = '') {
  // file:// pages cannot use fetch() or the Cache API (the open() call
  // never settles). Sprites load through <img>, which works locally.
  if (location.protocol === 'file:') return;
  const fresh = urls.filter(u => !warmed.has(u));
  fresh.forEach(u => warmed.add(u));
  if (!fresh.length) return;
  if ('caches' in window) {
    try {
      const cache = await caches.open(CACHE);
      await Promise.all(fresh.map(async u => {
        if (await cache.match(u)) return;
        try { await refill(cache, u); } catch { warmed.delete(u); }   // 404s retryable
      }));
      return;
    } catch { /* fall through to HTTP-cache priming */ }
  }
  fresh.forEach(u => {
    if (u.endsWith('.png')) { const i = new Image(); i.src = u; }
    else fetch(u).catch(() => warmed.delete(u));
  });
}

// progress-aware warm: fetches each URL (Cache Storage when available, the
// HTTP cache otherwise — the server marks assets immutable so either way a
// stored asset is never fetched again), reporting done/total as it lands
export async function warmWithProgress(urls, onProgress) {
  if (location.protocol === 'file:') {
    const total = urls.length || 1;
    onProgress?.(total, total);
    return;
  }
  const total = urls.length;
  let done = 0;
  const tick = () => onProgress?.(++done, total);
  const cache = ('caches' in window)
    ? await caches.open(CACHE).catch(() => null) : null;
  await Promise.all(urls.map(async u => {
    try {
      if (cache) {
        if (!(await cache.match(u))) await refill(cache, u);
      } else {
        await fetch(u);        // lands in the HTTP cache (immutable headers)
      }
      warmed.add(u);
    } catch { /* missing file: skip, no retry storm */ }
    tick();
  }));
}

export const Prefetch = {
  core() { return warmUrls([...CORE_ASSETS.img.map(IMG), ...CORE_ASSETS.sfx.map(SFX)], 'core'); },

  /// everything the boot loader must have IN HAND before the run starts:
  /// the shell, EVERY sound effect in the game (they total ~360KB), the
  /// opening music track (the playlist always leads with it), and the FULL
  /// manifests of the given games — the site build pre-plans round 1 and
  /// gates the loading bar on exactly those, so when the bar fills the
  /// music and the first round are genuinely ready
  bootUrls(kinds = []) {
    const allSfx = new Set(CORE_ASSETS.sfx);
    for (const m of Object.values(KIND_ASSETS)) m.sfx.forEach(s => allSfx.add(s));
    const urls = [...CORE_ASSETS.img.map(IMG), ...[...allSfx].map(SFX),
                  MUSIC('Carrousel de Minuit'),
                  ...kinds.flatMap(kindUrls)];
    return [...new Set(urls)];
  },

  /// every game asset + music, in gentle sequential batches — kicked off
  /// right after boot so NOTHING is ever fetched mid-game again
  async warmEverything({ batch = 4, pauseMs = 350, onProgress } = {}) {
    const music = ['Carrousel de Minuit', 'Carrousel de Minuit-2',
                   'Flea Market Waltz', 'Flea Market Waltz-2'].map(MUSIC);
    const queue = [...new Set([...Object.keys(KIND_ASSETS).flatMap(kindUrls), ...music])]
      .filter(u => !warmed.has(u));
    const total = queue.length;
    let done = 0;
    while (queue.length) {
      await warmWithProgress(queue.splice(0, batch), () => onProgress?.(++done, total));
      if (queue.length) await new Promise(r => setTimeout(r, pauseMs));
    }
  },
  kind(kind) { return warmUrls(kindUrls(kind), kind); },
  kinds(list) { return Promise.all(list.map(k => this.kind(k))); },
};

// register the service worker — makes every cached asset instant on the
// NEXT visit too (requires https or localhost; silently skipped elsewhere)
export function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}
