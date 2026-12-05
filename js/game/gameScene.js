/**
 * gameScene.js
 * Loop Canvas utama & pengatur alur permainan:
 * - Mode Menu Pagi (awan, burung 'M', parallax pagi)
 * - Transisi Pagi -> Malam + Cliff Pop-Slide Entrance
 * - Buka Materi otomatis di Stage 1 -> Ninja masuk tebing + Dialog + Mini-Tutorial
 * - Gameplay 3 Stage (SWAP / SKIP / ULANG), efek tukar pilar, kamera wide-parallax
 * - Auto-Run & Jump pilar demi pilar menuju Torii + Victory lompat girang
 * - Mode Latar Evaluasi Aurora (bg_aurora_snow)
 */

import { GAME_CONFIG } from '../config/gameConfig.js';
import { STAGES } from '../config/levels.js';
import { ParallaxCamera } from '../engine/parallaxCamera.js';
import { TweenRunner, ease, lerp } from '../engine/tween.js';
import { audioManager } from '../engine/audioManager.js';
import { BubbleSortEngine } from './bubbleEngine.js';
import { PillarRenderer, getPillarTopY } from './pillarRenderer.js';
import { NinjaAnimator } from './ninjaAnimator.js';

export class GameScene {
  constructor(canvas, assets, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.assets = assets;
    this.cb = callbacks;

    this.camera = new ParallaxCamera(assets, GAME_CONFIG.viewWidth, GAME_CONFIG.viewHeight);
    this.tweens = new TweenRunner();
    this.engine = new BubbleSortEngine(GAME_CONFIG.maxHearts);
    this.pillarRenderer = new PillarRenderer(assets);
    this.ninja = new NinjaAnimator(assets);

    this.mode = 'menu'; // 'menu' | 'playing' | 'quiz'
    this.stageIndex = 0;
    this.inputLocked = true;
    this.timerRunning = false;
    this.elapsedMs = 0;
    this.accumulatedGameScore = 0;
    this.lastSavedSec = -1;

    // Animasi tukar dua pilar & efek partikel
    this.swapAnim = null;
    this.particles = [];
    this.shakeTime = 0;
    this.rafId = null;
    this.lastTs = 0;

    // Pointer drag pan untuk jurang lebar (Medium & Hard)
    this.dragState = { active: false, lastClientX: 0, moved: false };
    this._bindCanvasDragPan();
  }

  startLoop() {
    this.lastTs = performance.now();
    const tick = (now) => {
      const dtMs = Math.min(48, Math.max(1, now - this.lastTs));
      this.lastTs = now;
      this.update(dtMs);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  _bindCanvasDragPan() {
    const stageEl = this.canvas.parentElement;
    const isRotated = () => stageEl && stageEl.classList.contains('stage-rotated');

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.mode !== 'playing') return;
      if (this.camera.getMaxCameraX() <= 0) return;
      this.dragState.active = true;
      this.dragState.lastClientX = isRotated() ? e.clientY : e.clientX;
      this.dragState.moved = false;
      this.canvas.setPointerCapture(e.pointerId);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.dragState.active) return;
      const cur = isRotated() ? e.clientY : e.clientX;
      const delta = cur - this.dragState.lastClientX;
      this.dragState.lastClientX = cur;
      if (Math.abs(delta) > 2) this.dragState.moved = true;
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = GAME_CONFIG.viewWidth / Math.max(1, isRotated() ? rect.height : rect.width);
      this.camera.panBy(-delta * scaleX);
    });

    const endDrag = () => {
      this.dragState.active = false;
    };
    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);
  }

  showMenuScene() {
    this.tweens.clear();
    this.mode = 'menu';
    this.inputLocked = true;
    this.timerRunning = false;
    this.camera.setWorldWidth(GAME_CONFIG.viewWidth);
    this.camera.focusOnX(GAME_CONFIG.viewWidth / 2, true);
    this.camera.cliffLeftOffsetX = 0;
    this.camera.cliffRightOffsetX = 0;
    this.camera.setTheme('morning');
    audioManager.playBgm('morning');
  }

  showQuizBackdrop() {
    this.mode = 'quiz';
    this.inputLocked = true;
    this.timerRunning = false;
    this.camera.setWorldWidth(GAME_CONFIG.viewWidth);
    this.camera.focusOnX(GAME_CONFIG.viewWidth / 2, true);
    this.camera.cliffLeftOffsetX = 0;
    this.camera.cliffRightOffsetX = 0;
    this.camera.setTheme('moonlit');
    audioManager.playBgm('quiz');
  }

  getPillarWorldX(index) {
    const cfg = STAGES[this.stageIndex];
    return cfg.pillarStartX + index * cfg.pillarGap;
  }

  _focusActivePair(immediate = false) {
    const pair = this.engine.getActivePair();
    if (!pair) return;
    const midX = (this.getPillarWorldX(pair.j) + this.getPillarWorldX(pair.j + 1)) / 2;
    this.camera.focusOnX(midX, immediate);
  }

  async startFreshGame() {
    this.stageIndex = 0;
    this.elapsedMs = 0;
    this.accumulatedGameScore = 0;
    this.mode = 'playing';
    this.inputLocked = true;
    this.timerRunning = false;

    const cfg = STAGES[0];
    this.engine.loadStage(cfg, false);
    this.camera.setWorldWidth(cfg.worldWidth);
    this.camera.focusOnX(cfg.worldWidth / 2, true);

    // Siapkan posisi awal: tema pagi + tebing masih di luar layar + ninja di luar kiri
    this.camera.startThemeCrossfade('morning', cfg.theme);
    this.camera.cliffLeftOffsetX = -320;
    this.camera.cliffRightOffsetX = 360;
    this.ninja.x = -90;
    this.ninja.y = GAME_CONFIG.leftCliffTopY;
    this.ninja.facing = 1;
    this.ninja.setState('idle');

    this.cb.onHudUpdate(this.getHudState());
    audioManager.playBgm('night');

    // 1. Transisi Pagi -> Malam + Cliff Pop-Slide Entrance
    await Promise.all([
      this.tweens.add({
        durationMs: 1150,
        easing: ease.inOutQuad,
        onUpdate: (v) => this.camera.setThemeCrossfadeProgress(v),
      }),
      this.tweens.add({
        durationMs: 950,
        easing: ease.outBack,
        onUpdate: (v) => {
          this.camera.cliffLeftOffsetX = lerp(-320, 0, v);
          this.camera.cliffRightOffsetX = lerp(360, 0, v);
        },
      }),
    ]);

    // 2. Auto-Open Materi Ninja Scroll 4 Slide saat Stage 1 mulai
    await this.cb.openInitialMateri();

    // 3. Ninja berjalan ke tepi tebing kiri -> Dialog -> Tutorial animasi singkat
    this.ninja.setState('run');
    await this.tweens.add({
      durationMs: 900,
      easing: ease.outCubic,
      onUpdate: (v) => {
        this.ninja.x = lerp(-50, 174, v);
      },
    });
    this.ninja.setState('idle');

    await this.cb.showEntranceDialog(
      'Chibi Ninja',
      'Aduh, jalannya nggak bener nih! Tolong bantu aku untuk membuka jalan ninjaku!'
    );

    await this.cb.runMiniTutorial();

    // Buka kontrol gameplay & nyalakan timer
    this.inputLocked = false;
    this.timerRunning = true;
    this._focusActivePair(false);
    this.cb.onHudUpdate(this.getHudState());
    this.cb.onProgressChange();
  }

  async resumeFromSnapshot(snap) {
    this.tweens.clear();
    this.mode = 'playing';
    this.stageIndex = Math.max(0, Math.min(STAGES.length - 1, Number(snap.stageIndex ?? 0)));
    const cfg = STAGES[this.stageIndex];
    this.engine.restoreSnapshot(cfg, snap.engineSnapshot || {});
    this.elapsedMs = Number(snap.elapsedMs ?? 0);
    this.accumulatedGameScore = Number(snap.accumulatedGameScore ?? 0);

    this.camera.setWorldWidth(cfg.worldWidth);
    this.camera.setTheme(cfg.theme);
    this.camera.cliffLeftOffsetX = 0;
    this.camera.cliffRightOffsetX = 0;

    this.ninja.x = 174;
    this.ninja.y = GAME_CONFIG.leftCliffTopY;
    this.ninja.facing = 1;
    this.ninja.setState('idle');

    this._focusActivePair(true);
    this.inputLocked = false;
    this.timerRunning = true;
    audioManager.playBgm('night');
    this.cb.onHudUpdate(this.getHudState());
  }

  async _loadNextStage(nextIdx) {
    this.stageIndex = nextIdx;
    const cfg = STAGES[nextIdx];
    this.engine.loadStage(cfg, false);
    this.camera.setWorldWidth(cfg.worldWidth);
    this.camera.focusOnX(0, true);
    this.camera.setTheme(cfg.theme);

    this.camera.cliffLeftOffsetX = -280;
    this.camera.cliffRightOffsetX = 340;
    this.ninja.x = -50;
    this.ninja.y = GAME_CONFIG.leftCliffTopY;
    this.ninja.facing = 1;
    this.ninja.setState('run');

    await this.tweens.add({
      durationMs: 750,
      easing: ease.outBack,
      onUpdate: (v) => {
        this.camera.cliffLeftOffsetX = lerp(-280, 0, v);
        this.camera.cliffRightOffsetX = lerp(340, 0, v);
        this.ninja.x = lerp(-50, 174, v);
      },
    });
    this.ninja.setState('idle');
    this._focusActivePair(false);
    this.inputLocked = false;
    this.timerRunning = true;
    this.cb.onHudUpdate(this.getHudState());
    this.cb.onToast(`Memasuki ${cfg.badge} : ${cfg.name}!`, 'info');
    this.cb.onProgressChange();
  }

  async handleSwap() {
    if (this.inputLocked || this.mode !== 'playing') return;
    const res = this.engine.attemptSwap();
    await this._processActionResult(res);
  }

  async handleSkip() {
    if (this.inputLocked || this.mode !== 'playing') return;
    const res = this.engine.attemptSkip();
    await this._processActionResult(res);
  }

  handleUlang() {
    if (this.inputLocked || this.mode !== 'playing') return;
    audioManager.playSfx('click');
    this.engine.resetStageKeepHearts();
    this._focusActivePair(false);
    this.cb.onHudUpdate(this.getHudState());
    this.cb.onToast('Susunan pilar dan scanner di-reset ke awal stage.', 'info');
    this.cb.onProgressChange();
  }

  async _processActionResult(res) {
    if (!res.ok) {
      audioManager.playSfx('error');
      this.shakeTime = 0.28;
      this.cb.onHeartDamaged();
      this.cb.onToast(res.message, 'error');
      this.cb.onHudUpdate(this.getHudState());
      this.cb.onProgressChange();

      if (res.gameOver) {
        this.inputLocked = true;
        this.timerRunning = false;
        const retry = await this.cb.showOutOfHeartsModal();
        if (retry) {
          this.engine.retryAfterOutOfHearts();
          this._focusActivePair(false);
          this.inputLocked = false;
          this.timerRunning = true;
          this.cb.onHudUpdate(this.getHudState());
          this.cb.onProgressChange();
        }
      }
      return;
    }

    this.inputLocked = true;
    if (res.action === 'SWAP') {
      audioManager.playSfx('swap');
      const [idxA, idxB] = res.swappedIndices;
      const valA = this.engine.items[idxB].value; // nilai lama di idxA sebelum swap
      const valB = this.engine.items[idxA].value;
      const xA = this.getPillarWorldX(idxA);
      const xB = this.getPillarWorldX(idxB);

      this._spawnDust(xA, getPillarTopY(valB) + 20);
      this._spawnDust(xB, getPillarTopY(valA) + 20);

      await this.tweens.add({
        durationMs: 320,
        easing: ease.inOutQuad,
        onUpdate: (v) => {
          this.swapAnim = {
            idxA,
            idxB,
            xA: lerp(xA, xB, v),
            xB: lerp(xB, xA, v),
            valA: valB,
            valB: valA,
          };
        },
      });
      this.swapAnim = null;
    } else {
      audioManager.playSfx('compare');
    }

    if (res.passEnded && !res.stageCleared) {
      audioManager.playSfx('passLock');
      this._spawnSparkles(this.getPillarWorldX(res.lockedIndex), getPillarTopY(this.engine.items[res.lockedIndex].value));
      this.cb.onToast('Pass selesai! Pilar paling kanan kini terkunci biru cyan.', 'success');
    }

    this.cb.onHudUpdate(this.getHudState());
    this.cb.onProgressChange();

    if (res.stageCleared) {
      await this._runStageClearVictory(res.earlyExit);
      return;
    }

    this._focusActivePair(false);
    this.inputLocked = false;
  }

  async _runStageClearVictory(earlyExit) {
    this.timerRunning = false;
    this.inputLocked = true;
    audioManager.playSfx('passLock');
    const msg = earlyExit
      ? 'Early Exit! Semua pilar sudah terurut! Chibi Ninja segera melompat!'
      : 'Semua pilar terurut! Chibi Ninja meluncur menuju gerbang Torii!';
    this.cb.onToast(msg, 'success');

    // Hitung skor stage (max 100 per stage: base 70 + 6 * sisa hati)
    const stagePoints = 70 + this.engine.hearts * 6;
    this.accumulatedGameScore += stagePoints;

    // Jalankan Chibi Ninja melompati setiap pilar hingga ke tebing kanan & Torii!
    const cfg = STAGES[this.stageIndex];
    this.ninja.facing = 1;

    // Langkah awal menuju tepi tebing kiri
    this.ninja.setState('run');
    await this.tweens.add({
      durationMs: 260,
      easing: ease.linear,
      onUpdate: (v) => {
        this.ninja.x = lerp(174, 240, v);
        this.camera.focusOnX(this.ninja.x + 120);
      },
    });

    // Lompat dari pilar ke pilar (Jump saat naik -> Fall "><" saat turun!)
    for (let idx = 0; idx < this.engine.items.length; idx++) {
      const targetX = this.getPillarWorldX(idx);
      const targetY = getPillarTopY(this.engine.items[idx].value) + 4;
      const startX = this.ninja.x;
      const startY = this.ninja.y;
      const peakY = Math.min(startY, targetY) - 68;

      audioManager.playSfx('jump');
      await this.tweens.add({
        durationMs: 360,
        easing: ease.linear,
        onUpdate: (t) => {
          this.ninja.x = lerp(startX, targetX, t);
          if (t < 0.5) {
            this.ninja.setState('jump');
            const u = ease.outCubic(t * 2);
            this.ninja.y = lerp(startY, peakY, u);
          } else {
            this.ninja.setState('fall');
            const u = (t - 0.5) * 2;
            this.ninja.y = lerp(peakY, targetY, u * u);
          }
          this.camera.focusOnX(this.ninja.x + 80);
        },
      });
      audioManager.playSfx('fall');
      this._spawnDust(targetX, targetY);
    }

    // Lompat terakhir menuju tebing kanan & gerbang Torii!
    const toriiCliffX = cfg.worldWidth - 265;
    const toriiFinalX = cfg.worldWidth - 135;
    const lastStartX = this.ninja.x;
    const lastStartY = this.ninja.y;
    const lastTargetY = GAME_CONFIG.rightCliffTopY;
    const lastPeakY = Math.min(lastStartY, lastTargetY) - 72;

    audioManager.playSfx('jump');
    await this.tweens.add({
      durationMs: 420,
      easing: ease.linear,
      onUpdate: (t) => {
        this.ninja.x = lerp(lastStartX, toriiCliffX, t);
        if (t < 0.5) {
          this.ninja.setState('jump');
          this.ninja.y = lerp(lastStartY, lastPeakY, ease.outCubic(t * 2));
        } else {
          this.ninja.setState('fall');
          const u = (t - 0.5) * 2;
          this.ninja.y = lerp(lastPeakY, lastTargetY, u * u);
        }
        this.camera.focusOnX(this.ninja.x);
      },
    });

    // Lari mendekati gerbang Torii lalu Victory (lompat girang)!
    this.ninja.setState('run');
    await this.tweens.add({
      durationMs: 320,
      easing: ease.linear,
      onUpdate: (v) => {
        this.ninja.x = lerp(toriiCliffX, toriiFinalX, v);
      },
    });

    this.ninja.setState('victory');
    audioManager.playSfx('clear');
    this._spawnSparkles(toriiFinalX, lastTargetY - 40);

    // Biarkan lompat girang tampil selama ~1.4 detik
    await new Promise((r) => setTimeout(r, 1450));

    if (this.stageIndex + 1 < STAGES.length) {
      await this.cb.showStageClearModal(cfg, stagePoints, false);
      await this.cb.runFadeTransition(async () => {
        await this._loadNextStage(this.stageIndex + 1);
      });
    } else {
      await this.cb.showStageClearModal(cfg, stagePoints, true);
      await this.cb.runFadeTransition(async () => {
        this.showQuizBackdrop();
        this.cb.openFinalQuiz({
          gameScore: this.accumulatedGameScore,
          completionTimeSec: Math.round(this.elapsedMs / 1000),
        });
      });
    }
  }

  _spawnDust(x, y) {
    this.particles.push({ type: 'dust', x, y, age: 0, dur: 0.4 });
  }

  _spawnSparkles(x, y) {
    this.particles.push({ type: 'sparkle', x, y, age: 0, dur: 0.6 });
  }

  pauseTimer() {
    this.timerRunning = false;
  }

  resumeTimer() {
    if (this.mode === 'playing' && !this.inputLocked) {
      this.timerRunning = true;
    }
  }

  panLeft() {
    this.camera.panBy(-220);
  }

  panRight() {
    this.camera.panBy(220);
  }

  getHudState() {
    const cfg = STAGES[this.stageIndex] || STAGES[0];
    return {
      stageIndex: this.stageIndex,
      stageBadge: cfg.badge,
      stageName: cfg.name,
      hearts: this.engine.hearts,
      maxHearts: this.engine.maxHearts,
      passNum: this.engine.passIndex + 1,
      swapCount: this.engine.swapCount,
      elapsedMs: this.elapsedMs,
      timerPaused: !this.timerRunning,
      canPan: this.camera.getMaxCameraX() > 0,
      cameraRatio: this.camera.getMaxCameraX() > 0 ? this.camera.cameraX / this.camera.getMaxCameraX() : 0,
      worldWidth: cfg.worldWidth,
      viewWidth: GAME_CONFIG.viewWidth,
    };
  }

  exportProgressSnapshot() {
    return {
      stageIndex: this.stageIndex,
      stageId: STAGES[this.stageIndex]?.id || 1,
      elapsedMs: this.elapsedMs,
      accumulatedGameScore: this.accumulatedGameScore,
      engineSnapshot: this.engine.exportSnapshot(),
      resumePending: true,
    };
  }

  update(dtMs) {
    const dtSec = dtMs / 1000;
    this.tweens.update(dtMs);
    this.camera.update(dtSec);
    this.ninja.update(dtSec);

    if (this.mode === 'playing' && this.timerRunning) {
      this.elapsedMs += dtMs;
      const curSec = Math.floor(this.elapsedMs / 1000);
      if (curSec !== this.lastSavedSec) {
        this.lastSavedSec = curSec;
        this.cb.onTimerTick(this.elapsedMs);
      }
    }

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dtSec);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      this.particles[i].age += dtSec;
      if (this.particles[i].age >= this.particles[i].dur) {
        this.particles.splice(i, 1);
      }
    }

    if (this.mode === 'playing' && this.camera.getMaxCameraX() > 0) {
      this.cb.onCameraUpdate(this.camera.cameraX / this.camera.getMaxCameraX(), this.camera.viewWidth / this.camera.worldWidth);
    }
  }

  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, GAME_CONFIG.viewWidth, GAME_CONFIG.viewHeight);
    ctx.imageSmoothingEnabled = false;

    ctx.save();
    if (this.shakeTime > 0) {
      const mag = 6 * (this.shakeTime / 0.28);
      ctx.translate(Math.round((Math.random() - 0.5) * mag * 2), Math.round((Math.random() - 0.5) * mag));
    }

    // 1. Render semua layer PNG parallax belakang + tebing kiri/kanan + air terjun/awan/burung/bintang jatuh
    this.camera.renderBackground(ctx);

    // 2. Render pilar modular & scanner emas + Chibi Ninja saat in-game
    if (this.mode === 'playing') {
      const camX = this.camera.cameraX;
      const items = this.engine.items;

      for (let i = 0; i < items.length; i++) {
        if (this.swapAnim && (i === this.swapAnim.idxA || i === this.swapAnim.idxB)) {
          continue;
        }
        const worldX = this.getPillarWorldX(i);
        const isLocked = i >= this.engine.lockedFromIndex;
        this.pillarRenderer.drawPillar(ctx, worldX, camX, items[i].value, isLocked);
      }

      if (this.swapAnim) {
        const s = this.swapAnim;
        this.pillarRenderer.drawPillar(ctx, s.xA, camX, s.valA, false);
        this.pillarRenderer.drawPillar(ctx, s.xB, camX, s.valB, false);
      }

      const pair = this.engine.getActivePair();
      if (pair && !this.swapAnim && !this.inputLocked) {
        this.pillarRenderer.drawScanner(
          ctx,
          this.getPillarWorldX(pair.j),
          pair.left.value,
          this.getPillarWorldX(pair.j + 1),
          pair.right.value,
          camX,
          this.camera.timeSec
        );
      }

      // Chibi Ninja
      this.ninja.draw(ctx, camX);

      // Partikel debu & kilau bintang
      for (const p of this.particles) {
        const img = p.type === 'dust' ? this.assets.tiles.dust : this.assets.tiles.sparkles;
        if (!img) continue;
        const alpha = 1 - p.age / p.dur;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.drawImage(
          img,
          Math.round(p.x - camX - 38),
          Math.round(p.y - 34 - p.age * 24),
          76,
          44
        );
        ctx.restore();
      }
    }

    // 3. Semak foreground parallax terdepan
    this.camera.renderForegroundBushes(ctx);
    ctx.restore();
  }
}
