/**
 * leaderboardModal.js
 * Modal Peringkat (Leaderboard) berbingkai emas-navy terhubung ke Google Spreadsheets online.
 * Mendukung klik area luar modal untuk menutup.
 */

import { GAME_CONFIG } from '../config/gameConfig.js';
import { sheetsClient } from '../data/sheetsClient.js';
import { audioManager } from '../engine/audioManager.js';

export function formatTimeSec(totalSec) {
  const sec = Math.max(0, Math.floor(Number(totalSec) || 0));
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function normalizeDisplayTime(formatted, totalSec) {
  const raw = String(formatted || '').trim();
  if (/^\d{2,}:\d{2}$/.test(raw)) return raw;
  return formatTimeSec(totalSec);
}

export class LeaderboardModal {
  constructor(modalEl, backdropEl, onClose) {
    this.modalEl = modalEl;
    this.backdropEl = backdropEl;
    this.onClose = onClose;
    this.isOpen = false;
  }

  handleBackdropClick() {
    if (this.isOpen) {
      audioManager.playSfx('click');
      this.close();
    }
  }

  async open() {
    audioManager.playSfx('click');
    this.isOpen = true;
    this.backdropEl.classList.remove('is-hidden');
    this.modalEl.classList.remove('is-hidden');
    this._renderLoading();

    const result = await sheetsClient.fetchLeaderboard();
    if (this.isOpen) {
      this._renderRows(result);
    }
  }

  close() {
    this.isOpen = false;
    this.modalEl.classList.add('is-hidden');
    this.backdropEl.classList.add('is-hidden');
    if (this.onClose) this.onClose();
  }

  _renderLoading() {
    this.modalEl.innerHTML = `
      <div class="modal-header">
        <h2 class="modal-title">PAPAN PERINGKAT</h2>
      </div>
      <div class="state-banner">Memuat peringkat dari Google Spreadsheets...</div>
      <p class="modal-close-hint">Klik area di luar kotak ini untuk menutup</p>
    `;
  }

  _renderRows(result) {
    const rows = Array.isArray(result.rows) ? result.rows : [];
    const sheetLink = (GAME_CONFIG.SHEETS_SPREADSHEET_URL || '').trim();
    const statusText =
      result.source === 'remote'
        ? 'Online: Terhubung langsung ke Google Spreadsheets.'
        : result.source === 'local'
        ? 'Google Spreadsheets Web App URL belum diisi di js/config/secrets.local.js (saat ini menampilkan cache lokal).'
        : `Koneksi Google Spreadsheets terganggu (${result.error || 'offline'}). Menampilkan cache lokal.`;

    let bodyHtml = '';
    if (rows.length === 0) {
      bodyHtml = `
        <div class="state-banner">
          Belum ada catatan juara yang selesai.<br />
          Selesaikan Stage 1 sampai Evaluasi Akhir untuk masuk peringkat!
        </div>
      `;
    } else {
      const trs = rows
        .map(
          (row, idx) => `
          <tr>
            <td>#${idx + 1}</td>
            <td>${this._escape(row.playerName)}</td>
            <td>${this._escape(normalizeDisplayTime(row.completionTimeFormatted, row.completionTimeSec))}</td>
            <td>${Number(row.gameScore || 0)}</td>
            <td>${Number(row.quizScore || 0)}</td>
            <td><strong>${Number(row.totalScore || 0)}</strong></td>
          </tr>
        `
        )
        .join('');

      bodyHtml = `
        <div class="leaderboard-table-wrap">
          <table class="leaderboard-table">
            <thead>
              <tr>
                <th>Rank</th>
                <th>Nama</th>
                <th>Waktu</th>
                <th>Game</th>
                <th>Quiz</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>${trs}</tbody>
          </table>
        </div>
      `;
    }

    const sheetLinkBtn = sheetLink
      ? `<a class="pixel-btn" href="${this._escape(sheetLink)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">Buka Spreadsheets</a>`
      : '';

    this.modalEl.innerHTML = `
      <div class="modal-header">
        <h2 class="modal-title">PAPAN PERINGKAT</h2>
      </div>
      <p class="modal-sub-text">${this._escape(statusText)}</p>
      ${bodyHtml}
      <div class="modal-footer-nav">
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="pixel-btn" data-lb-refresh>Muat Ulang</button>
          ${sheetLinkBtn}
        </div>
        <span class="modal-close-hint">Klik luar area untuk tutup</span>
      </div>
    `;

    const refBtn = this.modalEl.querySelector('[data-lb-refresh]');
    if (refBtn) refBtn.addEventListener('click', () => this.open());
  }

  _escape(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}
