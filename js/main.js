/**
 * main.js
 * Titik masuk utama aplikasi:
 * - Preload aset PNG & audio
 * - Inisialisasi Scene, HUD, Pause, Materi, Quiz 5+2, Leaderboard & Home Menu
 * - Penjaga sesi auto-pause & auto-save saat browser di-refresh / ditutup
 * - Mobile Portrait Fallback & shortcut keyboard
 */

import { loadLocalSecrets } from './config/gameConfig.js';
import { loadAllGameAssets } from './engine/assetLoader.js';
import { audioManager } from './engine/audioManager.js';
import { GameScene } from './game/gameScene.js';
import { sessionStore, attachAccidentalExitGuard } from './data/sessionStore.js';
import { sheetsClient } from './data/sheetsClient.js';
import { ScrollModals } from './ui/scrollModals.js';
import { LeaderboardModal, formatTimeSec } from './ui/leaderboardModal.js';
import { PauseModal } from './ui/pauseModal.js';
import { QuizScroll } from './ui/quizScroll.js';
import { HomeMenu, tryMobileAutoLandscape } from './ui/homeMenu.js';

function getDomRefs() {
  return {
    stage: document.getElementById('game-stage'),
    canvas: document.getElementById('game-canvas'),
    bootLoader: document.getElementById('boot-loader'),
    bootBarFill: document.getElementById('boot-bar-fill'),
    bootStatus: document.getElementById('boot-status'),
    homeScreen: document.getElementById('screen-home'),
    hudScreen: document.getElementById('screen-hud'),
    fadeCurtain: document.getElementById('fade-curtain'),
    toast: document.getElementById('game-toast'),

    // Home Menu Controls
    btnFullscreen: document.getElementById('home-btn-fullscreen'),
    btnMateri: document.getElementById('home-btn-materi'),
    btnAbout: document.getElementById('home-btn-about'),
    btnLeaderboard: document.getElementById('home-btn-leaderboard'),
    btnSettings: document.getElementById('home-btn-settings'),
    btnStart: document.getElementById('home-btn-start'),

    // In-Game HUD
    hudHeartsRow: document.getElementById('hud-hearts-row'),
    hudStageBadge: document.getElementById('hud-stage-badge'),
    hudTimerBadge: document.getElementById('hud-timer-badge'),
    hudCounterBadge: document.getElementById('hud-counter-badge'),
    hudBtnMateri: document.getElementById('hud-btn-materi'),
    hudBtnPause: document.getElementById('hud-btn-pause'),
    hudBtnSettings: document.getElementById('hud-btn-settings'),
    btnSwap: document.getElementById('btn-action-swap'),
    btnSkip: document.getElementById('btn-action-skip'),
    btnUlang: document.getElementById('btn-action-ulang'),
    cameraPanBar: document.getElementById('camera-pan-bar'),
    camPanLeft: document.getElementById('cam-pan-left'),
    camPanRight: document.getElementById('cam-pan-right'),
    minimapTrack: document.getElementById('camera-minimap-track'),
    minimapThumb: document.getElementById('camera-minimap-thumb'),

    // Dialog & Tutorial
    dialogLayer: document.getElementById('dialog-layer'),
    dialogSpeaker: document.getElementById('dialog-speaker'),
    dialogText: document.getElementById('dialog-text'),
    dialogNextBtn: document.getElementById('dialog-next-btn'),
    tutorialLayer: document.getElementById('tutorial-layer'),
    tutorialTitle: document.getElementById('tutorial-title'),
    tutorialText: document.getElementById('tutorial-text'),
    tutorialNextBtn: document.getElementById('tutorial-next-btn'),

    // Modals
    backdrop: document.getElementById('modal-backdrop'),
    scrollModal: document.getElementById('scroll-modal'),
    quizModal: document.getElementById('quiz-modal'),
    pauseModal: document.getElementById('pause-modal'),
    settingsModal: document.getElementById('settings-modal'),
    aboutModal: document.getElementById('about-modal'),
    leaderboardModal: document.getElementById('leaderboard-modal'),
    confirmModal: document.getElementById('confirm-modal'),

    // Portrait Overlay
    portraitOverlay: document.getElementById('portrait-overlay'),
    btnTryLandscape: document.getElementById('btn-try-landscape'),
    btnForceRotate: document.getElementById('btn-force-rotate'),
  };
}

async function bootstrap() {
  await loadLocalSecrets();
  const els = getDomRefs();
  let assets;
  try {
    assets = await loadAllGameAssets((ratio) => {
      els.bootBarFill.style.width = `${Math.round(ratio * 100)}%`;
    });
  } catch (err) {
    els.bootStatus.textContent = `Gagal memuat aset: ${err.message}`;
    return;
  }

  els.bootLoader.classList.add('is-hidden');

  const scrollModals = new ScrollModals(els, assets);
  const leaderboardModal = new LeaderboardModal(els.leaderboardModal, els.backdrop);
  const pauseModal = new PauseModal(els.pauseModal, els.backdrop);
  const quizScroll = new QuizScroll(els.quizModal, els.backdrop, assets);

  let activeSessionMeta = null;
  let toastTimeout = null;
  let isPausedModalOpen = false;

  const showToast = (message, kind = 'info') => {
    els.toast.textContent = message;
    els.toast.classList.remove('is-hidden', 'toast-error', 'toast-success');
    if (kind === 'error') els.toast.classList.add('toast-error');
    if (kind === 'success') els.toast.classList.add('toast-success');
    if (toastTimeout) clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      els.toast.classList.add('is-hidden');
    }, 3200);
  };

  const runFadeTransition = async (midCallback) => {
    els.fadeCurtain.classList.add('is-black');
    await new Promise((r) => setTimeout(r, 430));
    if (midCallback) await midCallback();
    els.fadeCurtain.classList.remove('is-black');
    await new Promise((r) => setTimeout(r, 380));
  };

  const renderHearts = (hearts, maxHearts) => {
    els.hudHeartsRow.innerHTML = '';
    for (let i = 0; i < maxHearts; i++) {
      const img = document.createElement('img');
      img.className = 'pixel-img hud-heart-icon';
      img.src = i < hearts ? './assets/ui/heart_full.png' : './assets/ui/heart_empty.png';
      img.alt = i < hearts ? 'Hati Penuh' : 'Hati Kosong';
      els.hudHeartsRow.appendChild(img);
    }
  };

  const syncSessionToStorage = () => {
    if (!activeSessionMeta) return;
    if (scene.mode !== 'playing') return;
    const progress = scene.exportProgressSnapshot();
    const merged = {
      ...activeSessionMeta,
      ...progress,
    };
    activeSessionMeta = merged;
    sessionStore.saveSession(merged);
  };

  const scene = new GameScene(els.canvas, assets, {
    onHudUpdate(hud) {
      renderHearts(hud.hearts, hud.maxHearts);
      els.hudStageBadge.textContent = hud.stageBadge;
      els.hudTimerBadge.textContent = formatTimeSec(Math.round(hud.elapsedMs / 1000));
      els.hudTimerBadge.classList.toggle('is-paused', hud.timerPaused);
      els.hudCounterBadge.textContent = `PASS ${hud.passNum} | SWAP ${hud.swapCount}`;
      els.cameraPanBar.classList.toggle('is-hidden', !hud.canPan);
      els.minimapTrack.classList.toggle('is-hidden', !hud.canPan);
    },
    onTimerTick(elapsedMs) {
      els.hudTimerBadge.textContent = formatTimeSec(Math.round(elapsedMs / 1000));
      syncSessionToStorage();
    },
    onCameraUpdate(ratio, viewRatio) {
      const pctW = Math.max(18, Math.round(viewRatio * 100));
      const leftPct = Math.round(ratio * (100 - pctW));
      els.minimapThumb.style.width = `${pctW}%`;
      els.minimapThumb.style.left = `${leftPct}%`;
    },
    onHeartDamaged() {
      els.hudHeartsRow.classList.remove('is-damaged');
      void els.hudHeartsRow.offsetWidth;
      els.hudHeartsRow.classList.add('is-damaged');
    },
    onToast(msg, kind) {
      showToast(msg, kind);
    },
    onProgressChange() {
      syncSessionToStorage();
      if (activeSessionMeta) {
        sheetsClient.upsertPlayer(activeSessionMeta);
      }
    },
    async openInitialMateri() {
      await scrollModals.openMateriScroll();
    },
    showEntranceDialog(speaker, text) {
      return new Promise((resolve) => {
        audioManager.playSfx('click');
        els.dialogSpeaker.textContent = speaker;
        els.dialogText.textContent = text;
        els.dialogLayer.classList.remove('is-hidden');
        const onNext = () => {
          audioManager.playSfx('click');
          els.dialogLayer.classList.add('is-hidden');
          els.dialogNextBtn.removeEventListener('click', onNext);
          resolve();
        };
        els.dialogNextBtn.addEventListener('click', onNext);
      });
    },
    runMiniTutorial() {
      return new Promise((resolve) => {
        const steps = [
          {
            title: 'TUTORIAL 1/3 : TOMBOL SWAP',
            text: 'Lihat 2 pilar yang dikurung scanner emas. Jika angka KIRI lebih besar dari KANAN (contoh: 7 > 3), tekan SWAP untuk menukarnya!',
            target: els.btnSwap,
          },
          {
            title: 'TUTORIAL 2/3 : TOMBOL NEXT (SKIP)',
            text: 'Jika angka KIRI lebih kecil atau SAMA DENGAN kanan (contoh: 3 <= 8 atau 6 = 6), tekan tombol biru NEXT untuk menggeser scanner tanpa kehilangan hati.',
            target: els.btnSkip,
          },
          {
            title: 'TUTORIAL 3/3 : IKON ULANG & 5 HATI',
            text: 'Kamu punya 5 Hati per stage. Jika salah pencet, 1 hati berkurang! Ikon panah melingkar di samping NEXT mereset posisi pilar stage ke awal. Selamat bermain!',
            target: els.btnUlang,
          },
        ];
        let sIdx = 0;
        els.tutorialLayer.classList.remove('is-hidden');

        const clearHighlights = () => {
          [els.btnSwap, els.btnSkip, els.btnUlang].forEach((b) => b.classList.remove('tutorial-highlight'));
        };

        const showStep = () => {
          clearHighlights();
          const st = steps[sIdx];
          els.tutorialTitle.textContent = st.title;
          els.tutorialText.textContent = st.text;
          st.target.classList.add('tutorial-highlight');
          els.tutorialNextBtn.textContent = sIdx === steps.length - 1 ? 'Mulai Susun Tangga!' : 'Lanjut';
        };

        const onStepNext = () => {
          audioManager.playSfx('click');
          sIdx += 1;
          if (sIdx >= steps.length) {
            clearHighlights();
            els.tutorialLayer.classList.add('is-hidden');
            els.tutorialNextBtn.removeEventListener('click', onStepNext);
            resolve();
            return;
          }
          showStep();
        };
        els.tutorialNextBtn.addEventListener('click', onStepNext);
        showStep();
      });
    },
    showOutOfHeartsModal() {
      return scrollModals.openConfirm({
        title: 'NYAWA HABIS!',
        message: 'Semua 5 hati habis. Tenang, ayo coba susun ulang stage ini dengan lebih teliti!',
        yesLabel: 'Ulang Stage Ini',
        hideNo: true,
      });
    },
    showStageClearModal(cfg, stagePoints, isFinalStage) {
      return scrollModals.openConfirm({
        title: `${cfg.badge} SELESAI!`,
        message: isFinalStage
          ? `Hebat! Seluruh 3 Stage berhasil dilalui (+${stagePoints} poin). Sekarang bersiaplah untuk Evaluasi Akhir di Gulungan Kertas!`
          : `Mantap! Chibi Ninja berhasil melompat ke Gerbang Torii (+${stagePoints} poin). Siap lanjut ke stage berikutnya?`,
        yesLabel: isFinalStage ? 'Buka Evaluasi Akhir' : 'Lanjut Stage Berikutnya',
        hideNo: true,
      });
    },
    runFadeTransition,
    openFinalQuiz({ gameScore, completionTimeSec }) {
      els.hudScreen.classList.add('is-hidden');
      const meta = activeSessionMeta || {
        sessionId: 'local-final',
        playerName: 'Shinobi',
      };
      quizScroll.open({
        sessionId: meta.sessionId,
        playerName: meta.playerName,
        gameScore,
        completionTimeSec,
        onFinishToMenu: async () => {
          activeSessionMeta = null;
          await runFadeTransition(() => {
            homeMenu.show();
            scene.showMenuScene();
          });
        },
        onOpenLeaderboard: () => {
          homeMenu.show();
          scene.showMenuScene();
          leaderboardModal.open();
        },
      });
    },
  });

  // Home Menu
  const homeMenu = new HomeMenu(els, scrollModals, leaderboardModal, {
    async onStartNewSession(session) {
      activeSessionMeta = session;
      await runFadeTransition(() => {
        homeMenu.hide();
        els.hudScreen.classList.remove('is-hidden');
      });
      await scene.startFreshGame();
    },
    async onResumeSession(saved) {
      activeSessionMeta = saved;
      await runFadeTransition(async () => {
        homeMenu.hide();
        els.hudScreen.classList.remove('is-hidden');
        await scene.resumeFromSnapshot(saved);
      });
      showToast(`Selamat datang kembali, ${saved.playerName}!`, 'success');
    },
  });

  // In-Game Action Buttons
  els.btnSwap.addEventListener('click', () => scene.handleSwap());
  els.btnSkip.addEventListener('click', () => scene.handleSkip());
  els.btnUlang.addEventListener('click', () => scene.handleUlang());
  els.camPanLeft.addEventListener('click', () => scene.panLeft());
  els.camPanRight.addEventListener('click', () => scene.panRight());

  // Interactive Golden Shuriken Minimap Scrollbar Drag/Click (Stage 2 & 3)
  let minimapDragging = false;
  const scrubMinimapFromClient = (clientX, clientY) => {
    if (scene.mode !== 'playing') return;
    const maxCamX = scene.camera.getMaxCameraX();
    if (maxCamX <= 0) return;
    const rect = els.minimapTrack.getBoundingClientRect();
    const isRot = els.stage.classList.contains('stage-rotated');
    const ratio = isRot
      ? (clientY - rect.top) / Math.max(1, rect.height)
      : (clientX - rect.left) / Math.max(1, rect.width);
    const clamped = Math.max(0, Math.min(1, ratio));
    scene.camera.targetCameraX = clamped * maxCamX;
    scene.camera.cameraX = scene.camera.targetCameraX;
  };
  els.minimapTrack.addEventListener('pointerdown', (e) => {
    minimapDragging = true;
    els.minimapTrack.classList.add('is-dragging');
    els.minimapTrack.setPointerCapture(e.pointerId);
    scrubMinimapFromClient(e.clientX, e.clientY);
  });
  els.minimapTrack.addEventListener('pointermove', (e) => {
    if (!minimapDragging) return;
    scrubMinimapFromClient(e.clientX, e.clientY);
  });
  const endMinimapDrag = () => {
    minimapDragging = false;
    els.minimapTrack.classList.remove('is-dragging');
  };
  els.minimapTrack.addEventListener('pointerup', endMinimapDrag);
  els.minimapTrack.addEventListener('pointercancel', endMinimapDrag);

  // Exact 3 Top-Right In-Game Buttons: Materi, Pause, Setting
  els.hudBtnMateri.addEventListener('click', async () => {
    if (scene.mode !== 'playing') return;
    scene.pauseTimer();
    els.hudTimerBadge.classList.add('is-paused');
    await scrollModals.openMateriScroll();
    scene.resumeTimer();
    els.hudTimerBadge.classList.toggle('is-paused', !scene.timerRunning);
  });

  els.hudBtnSettings.addEventListener('click', () => {
    if (scene.mode !== 'playing') return;
    scene.pauseTimer();
    els.hudTimerBadge.classList.add('is-paused');
    scrollModals.openSettings(() => {
      scene.resumeTimer();
      els.hudTimerBadge.classList.toggle('is-paused', !scene.timerRunning);
    });
  });

  els.hudBtnPause.addEventListener('click', () => {
    if (scene.mode !== 'playing' || isPausedModalOpen) return;
    isPausedModalOpen = true;
    scene.pauseTimer();
    els.hudTimerBadge.classList.add('is-paused');
    syncSessionToStorage();

    pauseModal.open({
      playerName: activeSessionMeta?.playerName || 'Shinobi',
      onResume: () => {
        isPausedModalOpen = false;
        scene.resumeTimer();
        els.hudTimerBadge.classList.toggle('is-paused', !scene.timerRunning);
      },
      onQuitConfirmed: async () => {
        isPausedModalOpen = false;
        // CRITICAL RULE: Keluar eksplisit dari Pause -> hapus data dari Google Spreadsheets & localStorage
        if (activeSessionMeta) {
          await sheetsClient.deletePlayer(activeSessionMeta.sessionId, activeSessionMeta.playerName);
        }
        sessionStore.clearSession();
        activeSessionMeta = null;
        await runFadeTransition(() => {
          els.hudScreen.classList.add('is-hidden');
          homeMenu.show();
          scene.showMenuScene();
        });
      },
    });
  });

  // Accidental Refresh / Tab Hide / Exit Guard (auto-pause timer & keep progress for Resume)
  attachAccidentalExitGuard(() => {
    if (scene.mode === 'playing') {
      scene.pauseTimer();
      syncSessionToStorage();
      els.hudTimerBadge.classList.add('is-paused');
    }
  });

  // Keyboard shortcuts & Escape modal closing + Click outside backdrop to close!
  els.backdrop.addEventListener('click', (e) => {
    if (e.target !== els.backdrop) return;
    if (!els.pauseModal.classList.contains('is-hidden')) {
      pauseModal.handleBackdropClick();
    } else if (!els.leaderboardModal.classList.contains('is-hidden')) {
      leaderboardModal.handleBackdropClick();
    } else if (
      !els.scrollModal.classList.contains('is-hidden') ||
      !els.settingsModal.classList.contains('is-hidden') ||
      !els.aboutModal.classList.contains('is-hidden')
    ) {
      scrollModals.handleBackdropClick();
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!els.pauseModal.classList.contains('is-hidden')) {
        pauseModal.handleBackdropClick();
      } else if (!els.leaderboardModal.classList.contains('is-hidden')) {
        leaderboardModal.handleBackdropClick();
      } else if (
        !els.scrollModal.classList.contains('is-hidden') ||
        !els.settingsModal.classList.contains('is-hidden') ||
        !els.aboutModal.classList.contains('is-hidden')
      ) {
        scrollModals.handleBackdropClick();
      }
      return;
    }

    if (scene.mode !== 'playing' || scene.inputLocked) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (e.key === 'ArrowLeft') scene.panLeft();
    else if (e.key === 'ArrowRight') scene.panRight();
    else if (e.key === 'a' || e.key === 'A' || e.key === '1') scene.handleSwap();
    else if (e.key === 'd' || e.key === 'D' || e.key === '2') scene.handleSkip();
    else if (e.key === 'r' || e.key === 'R') scene.handleUlang();
  });

  // Strict Viewport Fit (guarantees 16:9 stage NEVER clips top/bottom/sides on any screen!)
  let forceRotateMode = false;
  const fitStageToViewport = () => {
    const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    const vv = window.visualViewport;
    const vw = Math.floor(isFs ? window.innerWidth : (vv ? vv.width : window.innerWidth));
    const vh = Math.floor(isFs ? window.innerHeight : (vv ? vv.height : window.innerHeight));
    const ratio = 16 / 9;

    if (forceRotateMode && vh > vw) {
      let rotW = vh;
      let rotH = Math.floor(vh / ratio);
      if (rotH > vw) {
        rotH = vw;
        rotW = Math.floor(vw * ratio);
      }
      els.stage.style.width = `${rotW}px`;
      els.stage.style.height = `${rotH}px`;
      return;
    }

    let stageW = vw;
    let stageH = Math.floor(vw / ratio);
    if (stageH > vh) {
      stageH = vh;
      stageW = Math.floor(vh * ratio);
    }
    els.stage.style.width = `${stageW}px`;
    els.stage.style.height = `${stageH}px`;
  };

  const checkMobileOrientation = () => {
    const isCoarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    const isPortrait = window.innerHeight > window.innerWidth;
    if (isCoarse && isPortrait && !forceRotateMode) {
      els.portraitOverlay.classList.add('is-active');
    } else {
      els.portraitOverlay.classList.remove('is-active');
    }
    if (!isPortrait) {
      forceRotateMode = false;
      els.stage.classList.remove('stage-rotated');
    }
    fitStageToViewport();
  };
  window.addEventListener('resize', checkMobileOrientation);
  window.addEventListener('orientationchange', checkMobileOrientation);
  const onFullscreenResize = () => {
    requestAnimationFrame(() => checkMobileOrientation());
    setTimeout(checkMobileOrientation, 120);
  };
  document.addEventListener('fullscreenchange', onFullscreenResize);
  document.addEventListener('webkitfullscreenchange', onFullscreenResize);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', fitStageToViewport);
  }
  checkMobileOrientation();

  els.btnTryLandscape.addEventListener('click', () => {
    tryMobileAutoLandscape();
    setTimeout(checkMobileOrientation, 300);
  });

  els.btnForceRotate.addEventListener('click', () => {
    forceRotateMode = true;
    els.stage.classList.add('stage-rotated');
    els.portraitOverlay.classList.remove('is-active');
    fitStageToViewport();
  });

  // Start Main Menu Pagi!
  homeMenu.show();
  scene.showMenuScene();
  scene.startLoop();

  // Buka kunci audio pada interaksi pertama di halaman mana pun
  const firstUnlock = () => {
    audioManager.unlock();
    window.removeEventListener('pointerdown', firstUnlock);
    window.removeEventListener('keydown', firstUnlock);
  };
  window.addEventListener('pointerdown', firstUnlock, { passive: true });
  window.addEventListener('keydown', firstUnlock);
}

bootstrap();
