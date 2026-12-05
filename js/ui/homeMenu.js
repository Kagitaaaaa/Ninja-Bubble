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

export function isPcDesktopBrowser() {
  const isCoarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const uaMobile =
    Boolean(navigator.userAgentData?.mobile) ||
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent || '');
  const canFullscreen = Boolean(
    document.fullscreenEnabled ||
      document.webkitFullscreenEnabled ||
      document.documentElement.requestFullscreen ||
      document.documentElement.webkitRequestFullscreen
  );
  return !isCoarse && !uaMobile && canFullscreen;
}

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
    this._setupFullscreenBtn();
    this._bindEvents();
  }

  _setupFullscreenBtn() {
    const btn = this.els.btnFullscreen;
    if (!btn) return;
    if (!isPcDesktopBrowser()) {
      btn.classList.add('is-hidden');
      return;
    }
    btn.classList.remove('is-hidden');

    const syncIcon = () => {
      const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
      const img = btn.querySelector('img');
      if (img) {
        img.src = isFs
          ? './assets/ui/btn_menu_fullscreen_exit.png'
          : './assets/ui/btn_menu_fullscreen.png';
        img.alt = isFs ? 'Keluar Fullscreen' : 'Fullscreen';
      }
      const label = isFs ? 'Keluar Layar Penuh' : 'Layar Penuh (Fullscreen)';
      btn.title = label;
      btn.setAttribute('aria-label', label);
    };

    syncIcon();
    document.addEventListener('fullscreenchange', syncIcon);
    document.addEventListener('webkitfullscreenchange', syncIcon);

    btn.addEventListener('click', () => {
      const activeFs =
        document.fullscreenElement ||
        document.webkitFullscreenElement ||
        document.mozFullScreenElement ||
        document.msFullscreenElement;

      // WAJIB dipanggil sinkron langsung di dalam event click (sebelum await apapun)
      // agar browser tidak menolak permintaan Fullscreen karena user-gesture kedaluwarsa.
      if (!activeFs) {
        const root = document.documentElement;
        const req =
          root.requestFullscreen ||
          root.webkitRequestFullscreen ||
          root.mozRequestFullScreen ||
          root.msRequestFullscreen;
        if (req) {
          try {
            const p = req.call(root, { navigationUI: 'hide' });
            if (p && typeof p.catch === 'function') {
              p.catch(() => {
                try {
                  const p2 = req.call(root);
                  if (p2 && typeof p2.catch === 'function') p2.catch(() => {});
                } catch {
                  // Abaikan
                }
              });
            }
          } catch {
            try {
              req.call(root);
            } catch {
              // Abaikan
            }
          }
        }
      } else {
        const exit =
          document.exitFullscreen ||
          document.webkitExitFullscreen ||
          document.mozCancelFullScreen ||
          document.msExitFullscreen;
        if (exit) {
          try {
            const p = exit.call(document);
            if (p && typeof p.catch === 'function') p.catch(() => {});
          } catch {
            // Abaikan
          }
        }
      }

      audioManager.unlock();
      audioManager.playSfx('click');
    });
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
      tryMobileAutoLandscape();
      await audioManager.unlock();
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
