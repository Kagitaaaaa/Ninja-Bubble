/**
 * bubbleEngine.js
 * Mesin state murni algoritma Bubble Sort dengan aturan ketat SWAP / SKIP,
 * fitur ULANG (reset posisi stage), Early Exit, dan sistem 5 Nyawa (Hearts).
 */

import { GAME_CONFIG } from '../config/gameConfig.js';

export class BubbleSortEngine {
  constructor(maxHearts = GAME_CONFIG.maxHearts) {
    this.maxHearts = maxHearts;
    this.stageConfig = null;
    this.items = [];
    this.passIndex = 0;
    this.scanIndex = 0;
    this.swappedInPass = false;
    this.lockedFromIndex = 0;
    this.hearts = maxHearts;
    this.mistakes = 0;
    this.swapCount = 0;
    this.totalMoves = 0;
    this.isSorted = false;
  }

  loadStage(stageConfig, carryHearts = false) {
    this.stageConfig = stageConfig;
    this.items = stageConfig.initialArray.map((val, idx) => ({
      id: `p-${stageConfig.id}-${idx}-${val}`,
      value: val,
    }));
    this.passIndex = 0;
    this.scanIndex = 0;
    this.swappedInPass = false;
    this.lockedFromIndex = this.items.length;
    if (!carryHearts) {
      this.hearts = this.maxHearts;
    }
    this.mistakes = 0;
    this.swapCount = 0;
    this.totalMoves = 0;
    this.isSorted = false;
  }

  restoreSnapshot(stageConfig, snap) {
    this.stageConfig = stageConfig;
    this.items = Array.isArray(snap.items)
      ? snap.items.map((it) => ({ ...it }))
      : stageConfig.initialArray.map((val, idx) => ({ id: `p-${stageConfig.id}-${idx}-${val}`, value: val }));
    this.passIndex = Number(snap.passIndex ?? 0);
    this.scanIndex = Number(snap.scanIndex ?? 0);
    this.swappedInPass = Boolean(snap.swappedInPass);
    this.lockedFromIndex = Number(snap.lockedFromIndex ?? this.items.length);
    this.hearts = Number(snap.hearts ?? this.maxHearts);
    this.mistakes = Number(snap.mistakes ?? 0);
    this.swapCount = Number(snap.swapCount ?? 0);
    this.totalMoves = Number(snap.totalMoves ?? 0);
    this.isSorted = Boolean(snap.isSorted);
  }

  exportSnapshot() {
    return {
      items: this.items.map((it) => ({ ...it })),
      passIndex: this.passIndex,
      scanIndex: this.scanIndex,
      swappedInPass: this.swappedInPass,
      lockedFromIndex: this.lockedFromIndex,
      hearts: this.hearts,
      mistakes: this.mistakes,
      swapCount: this.swapCount,
      totalMoves: this.totalMoves,
      isSorted: this.isSorted,
    };
  }

  /** Tombol ULANG: reset susunan pilar & scanner stage aktif dari awal */
  resetStageKeepHearts() {
    if (!this.stageConfig) return;
    this.items = this.stageConfig.initialArray.map((val, idx) => ({
      id: `p-${this.stageConfig.id}-${idx}-${val}`,
      value: val,
    }));
    this.passIndex = 0;
    this.scanIndex = 0;
    this.swappedInPass = false;
    this.lockedFromIndex = this.items.length;
    this.isSorted = false;
  }

  retryAfterOutOfHearts() {
    this.hearts = this.maxHearts;
    this.mistakes = 0;
    this.resetStageKeepHearts();
  }

  getActivePair() {
    if (this.isSorted || this.items.length < 2) return null;
    const j = this.scanIndex;
    if (j < 0 || j + 1 >= this.items.length) return null;
    return {
      j,
      left: this.items[j],
      right: this.items[j + 1],
    };
  }

  _deductHeart(reasonMsg) {
    this.mistakes += 1;
    this.hearts = Math.max(0, this.hearts - 1);
    return {
      ok: false,
      gameOver: this.hearts <= 0,
      hearts: this.hearts,
      message: reasonMsg,
    };
  }

  _advanceScanner() {
    const n = this.items.length;
    const maxJ = n - 2 - this.passIndex;

    if (this.scanIndex < maxJ) {
      this.scanIndex += 1;
      return { passEnded: false, earlyExit: false, stageCleared: false, lockedIndex: null };
    }

    // Akhir pass tercapai: kunci pilar paling kanan di daerah aktif
    const newlyLocked = n - 1 - this.passIndex;
    this.lockedFromIndex = newlyLocked;

    // Cek Early Exit (jika 1 pass penuh tanpa pertukaran -> langsung terurut!)
    if (!this.swappedInPass) {
      this.lockedFromIndex = 0;
      this.isSorted = true;
      return {
        passEnded: true,
        earlyExit: true,
        stageCleared: true,
        lockedIndex: 0,
      };
    }

    // Lanjut pass berikutnya atau selesai semua pass
    const nextPass = this.passIndex + 1;
    if (nextPass >= n - 1) {
      this.lockedFromIndex = 0;
      this.isSorted = true;
      return {
        passEnded: true,
        earlyExit: false,
        stageCleared: true,
        lockedIndex: 0,
      };
    }

    this.passIndex = nextPass;
    this.scanIndex = 0;
    this.swappedInPass = false;
    return {
      passEnded: true,
      earlyExit: false,
      stageCleared: false,
      lockedIndex: newlyLocked,
    };
  }

  attemptSwap() {
    const pair = this.getActivePair();
    if (!pair) return { ok: false, message: 'Stage sudah selesai.' };

    const L = pair.left.value;
    const R = pair.right.value;

    if (L <= R) {
      if (L === R) {
        return this._deductHeart(
          `Angkanya sama (${L} = ${R})! Di Bubble Sort, nilai sama tidak ditukar, tekan NEXT.`
        );
      }
      return this._deductHeart(
        `Eits! ${L} sudah lebih kecil dari ${R}. Cukup tekan NEXT!`
      );
    }

    // SWAP Valid (L > R)
    const j = pair.j;
    const temp = this.items[j];
    this.items[j] = this.items[j + 1];
    this.items[j + 1] = temp;
    this.swappedInPass = true;
    this.swapCount += 1;
    this.totalMoves += 1;

    const adv = this._advanceScanner();
    return {
      ok: true,
      action: 'SWAP',
      swappedIndices: [j, j + 1],
      ...adv,
    };
  }

  attemptSkip() {
    const pair = this.getActivePair();
    if (!pair) return { ok: false, message: 'Stage sudah selesai.' };

    const L = pair.left.value;
    const R = pair.right.value;

    if (L > R) {
      return this._deductHeart(
        `Ups! ${L} lebih besar dari ${R}. Tekan SWAP supaya tangga urut menanjak!`
      );
    }

    // SKIP Valid (L <= R)
    this.totalMoves += 1;
    const adv = this._advanceScanner();
    return {
      ok: true,
      action: 'SKIP',
      skippedIndices: [pair.j, pair.j + 1],
      ...adv,
    };
  }
}
