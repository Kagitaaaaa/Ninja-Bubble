/**
 * pauseModal.js
 * Modal Pause In-Game berbingkai emas-navy (klik area luar atau Lanjutkan untuk melanjutkan).
 * Keluar ke Menu menghapus data pemain dari Google Spreadsheets & localStorage!
 */

import { audioManager } from '../engine/audioManager.js';

export class PauseModal {
  constructor(modalEl, backdropEl) {
    this.modalEl = modalEl;
    this.backdropEl = backdropEl;
    this._onOutsideResume = null;
  }

  handleBackdropClick() {
    if (typeof this._onOutsideResume === 'function') {
      const fn = this._onOutsideResume;
      this._onOutsideResume = null;
      fn();
    }
  }

  open({ playerName, onResume, onQuitConfirmed }) {
    audioManager.playSfx('click');
    this.backdropEl.classList.remove('is-hidden');
    this.modalEl.classList.remove('is-hidden');

    const resumeNow = () => {
      audioManager.playSfx('click');
      this._onOutsideResume = null;
      this.close();
      if (onResume) onResume();
    };
    this._onOutsideResume = resumeNow;

    this.modalEl.innerHTML = `
      <div class="modal-header">
        <h2 class="modal-title">GAME PAUSED</h2>
      </div>
      <p class="modal-body-text">
        Timer dibekukan sementara untuk <strong>${playerName}</strong>.<br />
        Jika memilih <strong>Keluar ke Menu</strong>, progres &amp; data pemain akan dihapus dari Google Spreadsheets.
      </p>
      <div class="modal-footer-nav">
        <button type="button" class="pixel-btn pixel-btn--danger" data-ps-quit>Keluar ke Menu</button>
        <button type="button" class="pixel-btn pixel-btn--gold-edge" data-ps-resume>Lanjutkan</button>
      </div>
      <p class="modal-close-hint">Atau klik area luar kotak ini untuk lanjut</p>
    `;

    this.modalEl.querySelector('[data-ps-resume]').addEventListener('click', resumeNow);

    this.modalEl.querySelector('[data-ps-quit]').addEventListener('click', async () => {
      audioManager.playSfx('click');
      this._onOutsideResume = null;
      const quitBtn = this.modalEl.querySelector('[data-ps-quit]');
      quitBtn.disabled = true;
      quitBtn.textContent = 'Menghapus...';
      if (onQuitConfirmed) await onQuitConfirmed();
      this.close();
    });
  }

  close() {
    this._onOutsideResume = null;
    this.modalEl.classList.add('is-hidden');
    this.backdropEl.classList.add('is-hidden');
  }
}
