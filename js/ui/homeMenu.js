/**
 * homeMenu.js
 * Pengelola Halaman Awal Pagi (Main Menu):
 * - 4 tombol pojok kanan atas abu-abu (Materi, About, Peringkat, Setting)
 * - Tombol "TEKAN UNTUK MASUK / MULAI" + cek sesi tersimpan ("Lanjutkan sebagai <Nama>?")
 * - Auto-request fullscreen & orientation lock landscape pada sentuhan pertama mobile
 */

import { sessionStore, createSessionId } from '../data/sessionStore.js';
import { sheetsClient } from '../data/sheetsClient.js';
import { audioManager } from '../engine/audioManager.js';

export function tryMobileAutoLandscape() {
  const isCoarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  if (!isCoarse) return;
  try {
    const el = document.documentElement;
    if (!document.fullscreenElement && el.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    }
    if (screen.orientation && screen.orientation.lock) {
      screen.orientation.lock('landscape').catch(() => {});
    }
  } catch {
    // Browser mobile (mis. iOS Safari) tidak mengizinkan lock -> ditangani oleh portrait fallback
  }
}

export class HomeMenu {
  constructor(els, scrollModals, leaderboardModal, handlers) {
    this.els = els;
    this.scrollModals = scrollModals;
    this.leaderboardModal = leaderboardModal;
    this.handlers = handlers;
    this._bindEvents();
  }

  _bindEvents() {
    this.els.btnMateri.addEventListener('click', () => {
      audioManager.unlock();
      this.scrollModals.openMateriScroll();
    });

    this.els.btnAbout.addEventListener('click', () => {
      audioManager.unlock();
      this.scrollModals.openAbout();
    });

    this.els.btnLeaderboard.addEventListener('click', () => {
      audioManager.unlock();
      this.leaderboardModal.open();
    });

    this.els.btnSettings.addEventListener('click', () => {
      audioManager.unlock();
      this.scrollModals.openSettings();
    });

    this.els.btnStart.addEventListener('click', async () => {
      await audioManager.unlock();
      tryMobileAutoLandscape();
      audioManager.playSfx('click');

      const saved = sessionStore.getSession();
      if (saved && saved.playerName) {
        const resumeYes = await this.scrollModals.openConfirm({
          title: 'SESI TERSIMPAN DITEMUKAN',
          message: `Lanjutkan sebagai "${saved.playerName}"?`,
          yesLabel: 'YA',
          noLabel: 'TIDAK',
        });

        if (resumeYes) {
          this.handlers.onResumeSession(saved);
          return;
        }

        // TIDAK -> hapus semua baris milik pemain tersebut di Google Spreadsheets & bersihkan sesi lokal!
        await sheetsClient.deletePlayer(saved.sessionId, saved.playerName);
        sessionStore.clearSession();
      }

      const identity = await this.scrollModals.openNameInputScroll();
      if (!identity) return;

      const newSession = {
        sessionId: createSessionId(),
        playerName: identity.playerName,
        stageIndex: 0,
        stageId: 1,
        elapsedMs: 0,
        accumulatedGameScore: 0,
        resumePending: true,
      };
      sessionStore.saveSession(newSession);
      sheetsClient.upsertPlayer(newSession);
      this.handlers.onStartNewSession(newSession);
    });
  }

  show() {
    this.els.homeScreen.classList.remove('is-hidden');
    this.els.hudScreen.classList.add('is-hidden');
  }

  hide() {
    this.els.homeScreen.classList.add('is-hidden');
  }
}
