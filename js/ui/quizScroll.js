/**
 * quizScroll.js
 * Evaluasi Akhir setelah Stage 3: 5 Soal Pilihan Ganda (20 poin x 5 = 100, TANPA soal isian!)
 * dengan 2 soal bergambar ilustrasi 64-bit pixel-art pilar asli (Q2 & Q3),
 * dibungkus panel emas-navy RPG dan tersambung ke Google Spreadsheets online.
 */

import { QUIZ_QUESTIONS } from '../config/quizData.js';
import { sheetsClient } from '../data/sheetsClient.js';
import { sessionStore } from '../data/sessionStore.js';
import { audioManager } from '../engine/audioManager.js';
import { formatTimeSec } from './leaderboardModal.js';

export class QuizScroll {
  constructor(modalEl, backdropEl, assets) {
    this.modalEl = modalEl;
    this.backdropEl = backdropEl;
    this.assets = assets;
  }

  _renderQuizVisual(canvas, visual) {
    if (!canvas || !visual || !this.assets) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = false;

    // Backdrop malam dojo mini
    const pano = this.assets.bg?.moonlitPanorama;
    if (pano) {
      ctx.drawImage(pano, 0, 0, pano.width, pano.height, 0, 0, w, h);
      ctx.fillStyle = 'rgba(11, 16, 42, 0.30)';
      ctx.fillRect(0, 0, w, h);
    } else {
      ctx.fillStyle = '#0D1D4D';
      ctx.fillRect(0, 0, w, h);
    }

    const scale = 0.24;
    const startX = 148;
    const gap = 94;
    const baseLineY = 150;

    // Gambar Chibi Ninja di sisi kiri
    const sheet = this.assets.sprites?.ninjaSheet;
    if (sheet) {
      const cw = sheet.width / 4;
      const ch = sheet.height / 5;
      const size = Math.round(cw * 0.24);
      ctx.drawImage(sheet, 0, 0, cw, ch, 26, Math.round(baseLineY - size + 10), size, size);
    }

    // Gambar pilar batu modular + angka 0-9 asli
    for (let i = 0; i < visual.array.length; i++) {
      const val = visual.array[i];
      const isLocked = i >= visual.lockedFrom;
      const cap = isLocked ? this.assets.tiles.capLocked : this.assets.tiles.capBlank;
      const shaft = isLocked ? this.assets.tiles.shaftLocked : this.assets.tiles.shaftBlank;
      const cx = startX + i * gap;
      const topY = baseLineY - val * 11;

      if (cap && shaft) {
        const cw = Math.round(cap.width * scale);
        const ch = Math.round(cap.height * scale);
        const sw = Math.round(shaft.width * scale);
        const sh = Math.round(shaft.height * scale);
        const drawX = Math.round(cx - cw / 2);
        let y = topY + ch - 2;
        while (y < h) {
          ctx.drawImage(shaft, 0, 0, shaft.width, shaft.height, drawX, y, sw, sh);
          y += sh - 2;
        }
        ctx.drawImage(cap, 0, 0, cap.width, cap.height, drawX, topY, cw, ch);
      }

      const dImg = this.assets.digits[val];
      if (dImg) {
        const dw = Math.round(dImg.width * 0.22);
        const dh = Math.round(dImg.height * 0.22);
        ctx.drawImage(dImg, Math.round(cx - dw / 2), Math.round(topY + 136 * scale - dh / 2), dw, dh);
      }
    }

    // Kurung scanner emas pada pasangan yang ditanyakan
    if (visual.highlightPair) {
      const [a, b] = visual.highlightPair;
      const lx = startX + a * gap - 34;
      const rx = startX + b * gap + 34;
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 4;
      ctx.strokeRect(lx, 36, rx - lx, 148);

      const vL = visual.array[a];
      const vR = visual.array[b];
      const op = vL > vR ? '>' : vL === vR ? '=' : '<';
      const midX = Math.round((lx + rx) / 2);
      ctx.fillStyle = '#120E1E';
      ctx.fillRect(midX - 42, 6, 84, 26);
      ctx.strokeStyle = '#D8A444';
      ctx.lineWidth = 2;
      ctx.strokeRect(midX - 42, 6, 84, 26);
      ctx.font = '24px Pixeltype, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FFD43B';
      ctx.fillText(`${vL} ${op} ${vR}`, midX, 20);
    }
  }

  open({ sessionId, playerName, gameScore, completionTimeSec, onFinishToMenu, onOpenLeaderboard }) {
    this.backdropEl.classList.remove('is-hidden');
    this.modalEl.classList.remove('is-hidden');

    let qIdx = 0;
    const answers = new Array(QUIZ_QUESTIONS.length).fill(null);

    const swapToQuestion = async (nextIdx) => {
      audioManager.playSfx('scrollClose');
      this.modalEl.classList.add('is-swapping');
      await new Promise((r) => setTimeout(r, 170));
      qIdx = nextIdx;
      renderQuestion();
      audioManager.playSfx('scrollOpen');
      void this.modalEl.offsetHeight;
      this.modalEl.classList.remove('is-swapping');
    };

    const renderQuestion = () => {
      const q = QUIZ_QUESTIONS[qIdx];
      const isFirst = qIdx === 0;
      const isLast = qIdx === QUIZ_QUESTIONS.length - 1;
      const selected = answers[qIdx];

      const visualHtml = q.visual
        ? `
          <div class="materi-demo-wrap">
            <canvas id="quiz-visual-canvas" width="520" height="190"></canvas>
            <div class="materi-demo-caption">${q.visual.caption}</div>
          </div>
        `
        : '';

      const optsHtml = q.options
        .map(
          (opt, idx) => `
          <button
            type="button"
            class="pixel-btn quiz-option-btn ${selected === idx ? 'is-selected' : ''}"
            data-q-opt="${idx}"
          >
            ${String.fromCharCode(65 + idx)}. ${opt}
          </button>
        `
        )
        .join('');

      this.modalEl.innerHTML = `
        <div class="modal-header">
          <h2 class="modal-title">EVALUASI AKHIR (${qIdx + 1}/${QUIZ_QUESTIONS.length})</h2>
          <span class="modal-step-indicator">Pilihan Ganda</span>
        </div>
        ${visualHtml}
        <p class="modal-body-text">${q.prompt}</p>
        <div class="quiz-options-list">${optsHtml}</div>
        <div id="quiz-err" class="quiz-error-msg is-hidden"></div>
        <div class="modal-footer-nav">
          <button type="button" class="pixel-btn" data-q-prev ${isFirst ? 'disabled' : ''}>Kembali</button>
          <button type="button" class="pixel-btn pixel-btn--gold-edge" data-q-submit>
            ${isLast ? 'Selesai & Kirim Nilai' : 'Lanjut'}
          </button>
        </div>
      `;

      if (q.visual) {
        const cvs = this.modalEl.querySelector('#quiz-visual-canvas');
        this._renderQuizVisual(cvs, q.visual);
      }

      this.modalEl.querySelectorAll('[data-q-opt]').forEach((btn) => {
        btn.addEventListener('click', () => {
          audioManager.playSfx('click');
          answers[qIdx] = Number(btn.getAttribute('data-q-opt'));
          this.modalEl.querySelectorAll('[data-q-opt]').forEach((b) => b.classList.remove('is-selected'));
          btn.classList.add('is-selected');
        });
      });

      const prevBtn = this.modalEl.querySelector('[data-q-prev]');
      if (prevBtn) {
        prevBtn.addEventListener('click', () => {
          if (qIdx > 0) swapToQuestion(qIdx - 1);
        });
      }

      this.modalEl.querySelector('[data-q-submit]').addEventListener('click', async () => {
        if (answers[qIdx] === null) {
          const err = this.modalEl.querySelector('#quiz-err');
          err.textContent = 'Pilih salah satu jawaban (A/B/C/D) terlebih dahulu!';
          err.classList.remove('is-hidden');
          return;
        }
        if (!isLast) await swapToQuestion(qIdx + 1);
        else await finishQuiz();
      });
    };

    const finishQuiz = async () => {
      audioManager.playSfx('scrollClose');
      this.modalEl.classList.add('is-swapping');
      await new Promise((r) => setTimeout(r, 170));

      let quizScore = 0;
      let pilganCorrect = 0;

      QUIZ_QUESTIONS.forEach((q, idx) => {
        if (answers[idx] === q.correctIndex) {
          pilganCorrect += 1;
          quizScore += q.points;
        }
      });

      const speedBonus = Math.max(10, Math.round(50 - Math.max(0, completionTimeSec - 60) * 0.25));
      const finalGameScore = gameScore + speedBonus;
      const totalScore = finalGameScore + quizScore;
      const formattedTime = formatTimeSec(completionTimeSec);

      this.modalEl.innerHTML = `
        <div class="modal-header"><h2 class="modal-title">MENGIRIM DATA...</h2></div>
        <p class="modal-body-text">Menyimpan nilai ${playerName} ke Google Spreadsheets...</p>
      `;
      this.modalEl.classList.remove('is-swapping');

      const finalRecord = {
        sessionId,
        playerName,
        stage: 3,
        status: 'completed',
        completionTimeSec,
        completionTimeFormatted: formattedTime,
        gameScore: finalGameScore,
        quizScore,
        totalScore,
      };

      const syncRes = await sheetsClient.submitFinalResult(finalRecord);
      sessionStore.clearSession();

      audioManager.playSfx('clear');
      this.modalEl.innerHTML = `
        <div class="modal-header">
          <h2 class="modal-title">MISI SELESAI, ${playerName.toUpperCase()}!</h2>
        </div>
        <p class="modal-body-text">
          Kamu menaklukkan 3 Stage Bubble Sort dan menjawab ${pilganCorrect}/${QUIZ_QUESTIONS.length} soal Pilihan Ganda dengan benar!
        </p>
        <div class="result-summary-grid">
          <div class="result-stat-box"><span>Waktu Selesai</span><strong>${formattedTime}</strong></div>
          <div class="result-stat-box"><span>Skor Game + Speed</span><strong>${finalGameScore}</strong></div>
          <div class="result-stat-box"><span>Skor Quiz</span><strong>${quizScore}</strong></div>
          <div class="result-stat-box"><span>Total Skor</span><strong>${totalScore}</strong></div>
        </div>
        <p class="modal-sub-text">
          ${
            syncRes.offline
              ? 'Data tersimpan lokal. Pasang URL Web App Google Spreadsheets di js/config/secrets.local.js agar sinkron online.'
              : 'Data berhasil masuk ke Google Spreadsheets online!'
          }
        </p>
        <div class="modal-footer-nav">
          <button type="button" class="pixel-btn" data-qz-lb>Lihat Peringkat</button>
          <button type="button" class="pixel-btn pixel-btn--gold-edge" data-qz-home>Kembali ke Menu</button>
        </div>
      `;

      this.modalEl.querySelector('[data-qz-lb]').addEventListener('click', () => {
        this.close();
        if (onOpenLeaderboard) onOpenLeaderboard();
      });

      this.modalEl.querySelector('[data-qz-home]').addEventListener('click', () => {
        audioManager.playSfx('click');
        this.close();
        if (onFinishToMenu) onFinishToMenu();
      });
    };

    audioManager.playSfx('scrollOpen');
    renderQuestion();
  }

  close() {
    this.modalEl.classList.add('is-hidden');
    this.backdropEl.classList.add('is-hidden');
  }
}
