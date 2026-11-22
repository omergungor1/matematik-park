//
// audio.js — port of Sound.swift
//
// Every effect is an mp3 named after its key; a missing file is a silent
// no-op. NO prefetching: each play loads on demand and is released when it
// finishes. Music is a shuffled playlist that opens with "Carrousel de
// Minuit" once per session, then random, and runs unbroken until a run ends.
//

const SFX_GAIN = { gameover: 0.5, 'claw-grab': 0.5 };   // ship hot in the files
const TAP_VARIANTS = 3;

// ---- sfx on the Web Audio API -------------------------------------------
// One AudioContext, one decoded buffer per file (fetched lazily, cached
// forever), one throwaway source node per play. No media elements: mobile
// Safari degrades badly as `new Audio()` instances accumulate — this stays
// smooth no matter how long the session runs.

let ctx = null;
const buffers = new Map();       // file -> AudioBuffer | 'loading' | 'missing'

function audioCtx() {
  if (!ctx) {
    const AC = window.AudioContext ?? window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

async function bufferFor(file) {
  const hit = buffers.get(file);
  if (hit && hit !== 'loading') return hit === 'missing' ? null : hit;
  if (hit === 'loading') return null;    // first play triggers the load; done when ready
  buffers.set(file, 'loading');
  try {
    const res = await fetch(`assets/sfx/sfx-${file}.mp3`);
    if (!res.ok) throw new Error('missing');
    const data = await res.arrayBuffer();
    const buf = await audioCtx().decodeAudioData(data);
    buffers.set(file, buf);
    return buf;
  } catch {
    buffers.set(file, 'missing');        // silent no-op forever, like iOS
    return null;
  }
}

export const Sound = {
  sfxEnabled: true,

  /// true when the browser will actually let audio through right now
  probeUnlocked() {
    const ac = audioCtx();
    return !!ac && ac.state === 'running';
  },
  /// call from inside a user gesture to unlock the pipeline
  unlock() { audioCtx(); },

  play(name, volume = 1.0) {
    if (!this.sfxEnabled) return;
    const file = name === 'tap'
      ? `tap-${1 + Math.floor(Math.random() * TAP_VARIANTS)}`
      : name;
    const ac = audioCtx();
    if (!ac) {                            // ancient fallback: media element
      const a = new Audio(`assets/sfx/sfx-${file}.mp3`);
      a.volume = Math.min(1, volume * (SFX_GAIN[name] ?? 1.0));
      a.play().catch(() => {});
      return;
    }
    bufferFor(file).then(buf => {
      if (!buf) {
        // file:// pages block fetch(), so the decoded-buffer path stays
        // silent there. A plain audio element can still play the mp3.
        const a = new Audio(`assets/sfx/sfx-${file}.mp3`);
        a.volume = Math.min(1, volume * (SFX_GAIN[name] ?? 1.0));
        a.play().catch(() => {});
        return;
      }
      // the game now auto-starts before the first gesture — a sound scheduled
      // on a suspended context would QUEUE and burst out at unlock, so sounds
      // that can't play right now are simply dropped (iOS-style)
      if (ac.state !== 'running') return;
      const src = ac.createBufferSource();
      src.buffer = buf;
      const gain = ac.createGain();
      gain.gain.value = Math.min(1, volume * (SFX_GAIN[name] ?? 1.0));
      src.connect(gain).connect(ac.destination);
      src.start();
    });
  },

  music(on) { Music.setEnabled(on); },
  menuMusic() { Music.stop(); },
  cutMusic() { Music.cut(); },
  gameplayMusic() { Music.playPlaylist(); },
};

const TRACKS = [
  'Carrousel de Minuit',
  'Carrousel de Minuit-2',
  'Flea Market Waltz',
  'Flea Market Waltz-2',
];
const OPENER = 'Carrousel de Minuit';
const MUSIC_VOLUME = 0.45;

const Music = {
  enabled: true,
  mode: 'none',           // 'none' | 'playlist'
  resumeMode: 'none',     // what the OFF toggle silenced
  player: null,
  playlist: [],
  trackIndex: 0,
  playedOpener: false,

  setEnabled(on) {
    this.enabled = on;
    if (window.parent !== window) {
      this.mode = on ? 'playlist' : 'none';
      parent.postMessage({ type: 'mp-music', action: on ? 'play' : 'stop' }, '*');
      return;
    }
    if (on) {
      if (this.resumeMode === 'playlist' && this.mode === 'none') {
        this.resumeMode = 'none';
        this.mode = 'playlist';
        this.loadPlaylist();
        this.trackIndex = 0;
        this.startTrack();
      }
    } else {
      this.resumeMode = this.mode;
      this.stopCurrent();
      this.mode = 'none';
    }
  },

  stop() {
    if (window.parent !== window) {
      this.mode = 'none';
      parent.postMessage({ type: 'mp-music', action: 'stop' }, '*');
      return;
    }
    if (this.mode !== 'none') { this.mode = 'none'; this.stopCurrent(); }
  },
  cut() {
    if (window.parent !== window) {
      this.mode = 'none';
      parent.postMessage({ type: 'mp-music', action: 'stop' }, '*');
      return;
    }
    this.mode = 'none';
    this.stopCurrent();
  },

  playPlaylist() {
    if (!this.enabled || this.mode === 'playlist') return;
    if (window.parent !== window) {
      this.mode = 'playlist';
      parent.postMessage({ type: 'mp-music', action: 'play' }, '*');
      return;
    }
    this.mode = 'playlist';
    this.stopCurrent();
    this.loadPlaylist();
    this.trackIndex = 0;
    this.startTrack();
  },

  loadPlaylist() {
    const tracks = [...TRACKS].sort(() => Math.random() - 0.5);
    if (!this.playedOpener) {
      const i = tracks.indexOf(OPENER);
      if (i >= 0) { [tracks[0], tracks[i]] = [tracks[i], tracks[0]]; this.playedOpener = true; }
    }
    this.playlist = tracks;
  },

  startTrack() {
    if (!this.playlist.length) return;
    const name = this.playlist[this.trackIndex % this.playlist.length];
    const audio = new Audio(`assets/music/${name}.mp3`);
    audio.volume = MUSIC_VOLUME;
    audio.addEventListener('ended', () => {
      if (this.mode !== 'playlist' || this.player !== audio) return;
      this.trackIndex += 1;
      if (this.trackIndex >= this.playlist.length) {
        this.playlist.sort(() => Math.random() - 0.5);
        this.trackIndex = 0;
      }
      this.startTrack();
    });
    audio.play().catch(() => {});
    this.player = audio;
  },

  stopCurrent() {
    if (this.player) { this.player.pause(); this.player = null; }
  },
};

// browsers block audio before the first gesture — on EVERY early gesture,
// unlock the sfx context, pre-decode the hot-path sounds, and kick the music
// until it's actually audible
let audioLive = false;
function unlockOnGesture() {
  if (audioLive) return;
  audioCtx();
  ['tap-1', 'tap-2', 'tap-3', 'correct', 'wrong'].forEach(f => bufferFor(f));
  if (window.parent !== window) {
    audioLive = true;
    for (const ev of ['pointerdown', 'touchstart', 'keydown']) {
      document.removeEventListener(ev, unlockOnGesture);
    }
    return;
  }
  if (Music.mode === 'playlist' && (!Music.player || Music.player.paused)) {
    Music.startTrack();
  }
  if (Music.player && !Music.player.paused) {
    audioLive = true;
    for (const ev of ['pointerdown', 'touchstart', 'keydown']) {
      document.removeEventListener(ev, unlockOnGesture);
    }
  }
}
for (const ev of ['pointerdown', 'touchstart', 'keydown']) {
  document.addEventListener(ev, unlockOnGesture);
}

// playtest hook — read-only view of the music state
window.__musicMode = () => Music.mode;

export const Haptics = {
  // vibration is best-effort on web; mirrors the Haptics API names
  light() { navigator.vibrate?.(10); },
  heavy() { navigator.vibrate?.(30); },
  success() { navigator.vibrate?.([15, 40, 15]); },
  error() { navigator.vibrate?.([40, 60, 40]); },
};
