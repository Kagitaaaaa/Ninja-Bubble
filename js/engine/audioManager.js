/**
 * audioManager.js
 * Pengelola BGM loop dan efek suara (SFX) dengan Web Audio API + fallback synthesizer.
 * Mematuhi saklar BGM: ON/OFF dan SFX: ON/OFF di menu Setting secara real-time.
 */

import { sessionStore } from '../data/sessionStore.js';

const BGM_TRACKS = {
  morning: './assets/audio/bgm_morning_home.wav',
  night: './assets/audio/bgm_night_stage.wav',
  quiz: './assets/audio/bgm_scroll_quiz.wav',
};

const SFX_FILES = {
  click: './assets/audio/sfx_ui_click.wav',
  scrollOpen: './assets/audio/sfx_scroll_open.wav',
  scrollClose: './assets/audio/sfx_scroll_close.wav',
  compare: './assets/audio/sfx_compare_tick.wav',
  swap: './assets/audio/sfx_swap_stone.wav',
  error: './assets/audio/sfx_error_heart.wav',
  passLock: './assets/audio/sfx_pass_lock.wav',
  jump: './assets/audio/sfx_ninja_jump.wav',
  fall: './assets/audio/sfx_ninja_fall.wav',
  clear: './assets/audio/sfx_stage_clear.wav',
};

class AudioManager {
  constructor() {
    this.prefs = sessionStore.getAudioPrefs();
    this.ctx = null;
    this.bgmGain = null;
    this.sfxGain = null;
    this.buffers = new Map();
    this.currentBgmName = null;
    this.currentBgmSource = null;
    this.unlocked = false;
    this.loadingPromise = null;
  }

  _ensureContext() {
    if (this.ctx) return true;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    this.ctx = new AudioCtx();
    this.bgmGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();
    this.bgmGain.gain.value = this.prefs.bgm ? 0.42 : 0;
    this.sfxGain.gain.value = this.prefs.sfx ? 0.72 : 0;
    this.bgmGain.connect(this.ctx.destination);
    this.sfxGain.connect(this.ctx.destination);
    return true;
  }

  async preload() {
    if (this.loadingPromise) return this.loadingPromise;
    if (!this._ensureContext()) return;
    const allEntries = [
      ...Object.entries(BGM_TRACKS).map(([k, url]) => [`bgm:${k}`, url]),
      ...Object.entries(SFX_FILES).map(([k, url]) => [`sfx:${k}`, url]),
    ];
    this.loadingPromise = Promise.all(
      allEntries.map(async ([key, url]) => {
        try {
          const res = await fetch(url);
          if (!res.ok) return;
          const arrBuf = await res.arrayBuffer();
          const audioBuf = await this.ctx.decodeAudioData(arrBuf);
          this.buffers.set(key, audioBuf);
        } catch {
          // Fallback synth tetap siap dipakai jika file audio gagal di-decode
        }
      })
    );
    return this.loadingPromise;
  }

  async unlock() {
    if (!this._ensureContext()) return;
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
    await this.preload();
    if (this.prefs.bgm && this.currentBgmName && !this.currentBgmSource) {
      this._startBgmSource(this.currentBgmName);
    }
  }

  isBgmEnabled() {
    return this.prefs.bgm;
  }

  isSfxEnabled() {
    return this.prefs.sfx;
  }

  setBgm(enabled) {
    this.prefs.bgm = Boolean(enabled);
    sessionStore.saveAudioPrefs(this.prefs);
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setValueAtTime(this.prefs.bgm ? 0.42 : 0, this.ctx.currentTime);
    }
    if (!this.prefs.bgm) {
      this._stopBgmSource();
    } else if (this.currentBgmName && this.unlocked) {
      this._startBgmSource(this.currentBgmName);
    }
  }

  setSfx(enabled) {
    this.prefs.sfx = Boolean(enabled);
    sessionStore.saveAudioPrefs(this.prefs);
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setValueAtTime(this.prefs.sfx ? 0.72 : 0, this.ctx.currentTime);
    }
  }

  playBgm(trackName) {
    if (this.currentBgmName === trackName && this.currentBgmSource) return;
    this.currentBgmName = trackName;
    if (!this.prefs.bgm) return;
    if (!this._ensureContext()) return;
    if (this.ctx.state === 'suspended') {
      return;
    }
    this._startBgmSource(trackName);
  }

  stopBgm() {
    this.currentBgmName = null;
    this._stopBgmSource();
  }

  _stopBgmSource() {
    if (this.currentBgmSource) {
      try {
        this.currentBgmSource.stop();
        this.currentBgmSource.disconnect();
      } catch {
        // Abaikan jika sudah berhenti
      }
      this.currentBgmSource = null;
    }
  }

  _startBgmSource(trackName) {
    this._stopBgmSource();
    const buf = this.buffers.get(`bgm:${trackName}`);
    if (!buf || !this.ctx || !this.bgmGain) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.connect(this.bgmGain);
    src.start(0);
    this.currentBgmSource = src;
  }

  playSfx(sfxName) {
    if (!this.prefs.sfx) return;
    if (!this._ensureContext()) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    const buf = this.buffers.get(`sfx:${sfxName}`);
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.connect(this.sfxGain);
      src.start(0);
      return;
    }
    this._playSynthFallback(sfxName);
  }

  _playSynthFallback(sfxName) {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = sfxName === 'error' ? 'square' : 'triangle';

    const freqMap = {
      click: [780, 980, 0.06],
      scrollOpen: [440, 740, 0.14],
      scrollClose: [740, 440, 0.14],
      compare: [620, 720, 0.06],
      swap: [260, 420, 0.14],
      error: [220, 120, 0.2],
      passLock: [587, 880, 0.18],
      jump: [300, 650, 0.12],
      fall: [480, 180, 0.16],
      clear: [587, 1174, 0.3],
    };
    const [f1, f2, dur] = freqMap[sfxName] || [520, 640, 0.08];
    osc.frequency.setValueAtTime(f1, now);
    osc.frequency.exponentialRampToValueAtTime(f2, now + dur);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + dur);
  }
}

export const audioManager = new AudioManager();
