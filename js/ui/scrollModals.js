/**
 * scrollModals.js
 * Pengelola seluruh panel UI berbingkai emas & biru-navy RPG (panel_navy_gold_9slice.png):
 * - Materi 4 Slide (SEMUA 4 SLIDE dilengkapi visual 64-bit pixel art animasi bergaya game asli!)
 * - Input Nama Siswa (Hanya Nama, tanpa Kelas)
 * - About This Game (Pengembang, GitHub, Mata Kuliah, Dosen Pengampu)
 * - Setting Audio (HANYA BGM ON/OFF & SFX ON/OFF)
 * - Konfirmasi Resume / Retry / Stage Clear
 * Mendukung tutup cepat dengan klik area luar panel (backdrop click).
 */

import { GAME_CONFIG } from '../config/gameConfig.js';
import { MATERI_SLIDES } from '../config/materiSlides.js';
import { audioManager } from '../engine/audioManager.js';

export class ScrollModals {
  constructor(els, assets) {
    this.els = els;
    this.assets = assets;
    this.demoRaf = null;
    this.demoTimer = null;
    this.demoStepIdx = 0;
    this._activeOutsideClose = null;
  }

  _stopVisualLoops() {
    if (this.demoTimer) {
      clearInterval(this.demoTimer);
      this.demoTimer = null;
    }
    if (this.demoRaf) {
      cancelAnimationFrame(this.demoRaf);
      this.demoRaf = null;
    }
  }

  handleBackdropClick() {
    if (typeof this._activeOutsideClose === 'function') {
      const fn = this._activeOutsideClose;
      this._activeOutsideClose = null;
      fn();
    }
  }

  closeAllModals() {
    this._stopVisualLoops();
    this._activeOutsideClose = null;
    this.els.backdrop.classList.add('is-hidden');
    this.els.scrollModal.classList.add('is-hidden');
    this.els.settingsModal.classList.add('is-hidden');
    this.els.aboutModal.classList.add('is-hidden');
    this.els.confirmModal.classList.add('is-hidden');
  }

  // -------------------------------------------------------------------------
  // Helper: Menggambar pilar batu asli & backdrop malam pada mini canvas visual
  // -------------------------------------------------------------------------
  _drawMiniBackdrop(ctx, w, h) {
    ctx.imageSmoothingEnabled = false;
    const pano = this.assets.bg?.moonlitPanorama;
    if (pano) {
      ctx.drawImage(pano, 0, 0, pano.width, pano.height, 0, 0, w, h);
      ctx.fillStyle = 'rgba(11, 16, 42, 0.32)';
      ctx.fillRect(0, 0, w, h);
    } else {
      ctx.fillStyle = '#0D1D4D';
      ctx.fillRect(0, 0, w, h);
    }
  }

  _drawMiniPillar(ctx, cx, val, isLocked, baseLineY, scale = 0.25, canvasH = 210) {
    const cap = isLocked ? this.assets.tiles.capLocked : this.assets.tiles.capBlank;
    const shaft = isLocked ? this.assets.tiles.shaftLocked : this.assets.tiles.shaftBlank;
    const topY = baseLineY - val * 13;
    if (cap && shaft) {
      const cw = Math.round(cap.width * scale);
      const ch = Math.round(cap.height * scale);
      const sw = Math.round(shaft.width * scale);
      const sh = Math.round(shaft.height * scale);
      const drawX = Math.round(cx - cw / 2);
      let y = topY + ch - 2;
      while (y < canvasH) {
        ctx.drawImage(shaft, 0, 0, shaft.width, shaft.height, drawX, y, sw, sh);
        y += sh - 2;
      }
      ctx.drawImage(cap, 0, 0, cap.width, cap.height, drawX, topY, cw, ch);
    }
    const dImg = this.assets.digits[val];
    if (dImg) {
      const dw = Math.round(dImg.width * (scale * 0.88));
      const dh = Math.round(dImg.height * (scale * 0.88));
      ctx.drawImage(dImg, Math.round(cx - dw / 2), Math.round(topY + 136 * scale - dh / 2), dw, dh);
    }
    return topY;
  }

  _drawMiniNinja(ctx, x, footY, row, col, scale = 0.24) {
    const sheet = this.assets.sprites?.ninjaSheet;
    if (!sheet) return;
    const cw = sheet.width / 4;
    const ch = sheet.height / 5;
    const size = Math.round(cw * scale);
    const footOff = Math.round(230 * scale);
    ctx.drawImage(sheet, col * cw, row * ch, cw, ch, Math.round(x - size / 2), Math.round(footY - footOff), size, size);
  }

  _drawPixelBubble(ctx, cx, cy, rad, val) {
    // 64-bit crisp stepped pixel bubble matching moonlit cyan aesthetic
    const p = 3; // pixel cluster size
    const r = Math.round(rad / p);
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const dist = Math.hypot(dx, dy);
        if (dist > r + 0.25) continue;
        let fill = null;
        if (dist >= r - 0.85) fill = '#193C7A';
        else if (dist >= r - 1.7) fill = '#4CC9F0';
        else fill = 'rgba(130, 232, 255, 0.45)';
        ctx.fillStyle = fill;
        ctx.fillRect(Math.round(cx + dx * p), Math.round(cy + dy * p), p, p);
      }
    }
    // Specular pixel highlight top-left
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(Math.round(cx - rad * 0.48), Math.round(cy - rad * 0.48), 6, 4);
    ctx.fillRect(Math.round(cx - rad * 0.48), Math.round(cy - rad * 0.28), 3, 3);

    // Value label inside bubble
    ctx.font = '24px Pixeltype, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#0B1330';
    ctx.fillText(String(val), Math.round(cx + 2), Math.round(cy + 3));
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(String(val), Math.round(cx), Math.round(cy + 1));
  }

  // -------------------------------------------------------------------------
  // 1. Setting Modal (HANYA BGM & SFX ON/OFF)
  // -------------------------------------------------------------------------
  openSettings(onClose) {
    audioManager.playSfx('click');
    this.els.backdrop.classList.remove('is-hidden');
    this.els.settingsModal.classList.remove('is-hidden');

    const closeSelf = () => {
      audioManager.playSfx('click');
      this._activeOutsideClose = null;
      this.els.settingsModal.classList.add('is-hidden');
      this.els.backdrop.classList.add('is-hidden');
      if (onClose) onClose();
    };
    this._activeOutsideClose = closeSelf;

    const render = () => {
      const bgmOn = audioManager.isBgmEnabled();
      const sfxOn = audioManager.isSfxEnabled();
      this.els.settingsModal.innerHTML = `
        <div class="modal-header">
          <h2 class="modal-title">SETTING AUDIO</h2>
        </div>
        <div class="setting-row">
          <span class="setting-label">BGM (Musik Latar)</span>
          <button type="button" class="pixel-btn ${bgmOn ? 'pixel-btn--gold-edge' : ''}" data-toggle-bgm>
            ${bgmOn ? 'ON' : 'OFF'}
          </button>
        </div>
        <div class="setting-row">
          <span class="setting-label">SFX (Efek Suara)</span>
          <button type="button" class="pixel-btn ${sfxOn ? 'pixel-btn--gold-edge' : ''}" data-toggle-sfx>
            ${sfxOn ? 'ON' : 'OFF'}
          </button>
        </div>
        <p class="modal-close-hint">Klik area di luar kotak ini untuk menutup</p>
      `;

      this.els.settingsModal.querySelector('[data-toggle-bgm]').addEventListener('click', () => {
        audioManager.setBgm(!audioManager.isBgmEnabled());
        audioManager.playSfx('click');
        render();
      });

      this.els.settingsModal.querySelector('[data-toggle-sfx]').addEventListener('click', () => {
        audioManager.setSfx(!audioManager.isSfxEnabled());
        audioManager.playSfx('click');
        render();
      });
    };
    render();
  }

  // -------------------------------------------------------------------------
  // 2. About This Game (Pengembang, GitHub, Mata Kuliah, Dosen Pengampu)
  // -------------------------------------------------------------------------
  openAbout(onClose) {
    audioManager.playSfx('click');
    const info = GAME_CONFIG.ABOUT_INFO;
    this.els.backdrop.classList.remove('is-hidden');
    this.els.aboutModal.classList.remove('is-hidden');

    const closeSelf = () => {
      audioManager.playSfx('click');
      this._activeOutsideClose = null;
      this.els.aboutModal.classList.add('is-hidden');
      this.els.backdrop.classList.add('is-hidden');
      if (onClose) onClose();
    };
    this._activeOutsideClose = closeSelf;

    this.els.aboutModal.innerHTML = `
      <div class="modal-header">
        <h2 class="modal-title">ABOUT THIS GAME</h2>
      </div>
      <p class="modal-body-text">${info.gameDescription}</p>
      <div class="about-grid">
        <div class="about-item">
          <strong>Pengembang</strong>
          ${info.pengembang}
        </div>
        <div class="about-item">
          <strong>GitHub</strong>
          <a href="${info.githubUrl}" target="_blank" rel="noopener noreferrer" style="color:#6CE5FF;text-decoration:underline;">
            ${info.githubLabel}
          </a>
        </div>
        <div class="about-item">
          <strong>Mata Kuliah</strong>
          ${info.mataKuliah}
        </div>
        <div class="about-item">
          <strong>Dosen Pengampu</strong>
          ${info.dosenPengampu}
        </div>
      </div>
      <p class="modal-close-hint">Klik area di luar kotak ini untuk menutup</p>
    `;
  }

  // -------------------------------------------------------------------------
  // 3. Materi 4 Slide Berbingkai Emas-Navy + Visual Pixel-Art di SEMUA 4 Slide!
  // -------------------------------------------------------------------------
  openMateriScroll() {
    return new Promise((resolve) => {
      let slideIdx = 0;
      audioManager.playSfx('scrollOpen');
      this.els.backdrop.classList.remove('is-hidden');
      this.els.scrollModal.classList.remove('is-hidden');
      this.els.scrollModal.classList.remove('rpg-modal--compact');
      this.els.scrollModal.classList.add('rpg-modal--wide');

      const closeMateri = () => {
        this._stopVisualLoops();
        this._activeOutsideClose = null;
        audioManager.playSfx('scrollClose');
        this.els.scrollModal.classList.add('is-hidden');
        this.els.backdrop.classList.add('is-hidden');
        resolve();
      };
      this._activeOutsideClose = closeMateri;

      const renderSlide = () => {
        this._stopVisualLoops();
        this.els.scrollModal.scrollTop = 0;
        const slide = MATERI_SLIDES[slideIdx];
        let contentHtml = '';

        if (slideIdx === 0) {
          // Slide 1: Pengenalan + Visual perbandingan bersebelahan & nilai terbesar menggelembung ke kanan
          contentHtml = `
            <div class="materi-demo-wrap">
              <canvas id="materi-visual-canvas" width="540" height="190"></canvas>
              <div class="materi-demo-caption" id="materi-demo-caption">
                Bandingkan 2 pilar bersebelahan: jika KIRI &gt; KANAN maka SWAP!
              </div>
            </div>
            <p class="modal-body-text">${slide.paragraphs[0]}</p>
            <ul class="modal-bullet-list">
              ${slide.bullets.map((b) => `<li>${b}</li>`).join('')}
            </ul>
          `;
        } else if (slideIdx === 1) {
          // Slide 2: Analogi Gelembung Air (Bubble) & Tangga Batu Chibi Ninja!
          contentHtml = `
            <div class="materi-demo-wrap">
              <canvas id="materi-visual-canvas" width="540" height="205"></canvas>
              <div class="materi-demo-caption">
                Analogi Bubble: Gelembung terbesar (8) naik paling atas, sama seperti pilar terbesar bergeser ke kanan!
              </div>
            </div>
            <p class="modal-body-text">${slide.paragraphs[2]}</p>
            <ul class="modal-bullet-list">
              <li>Gelembung besar di air naik ke permukaan -> Angka besar di Bubble Sort bergeser ke kanan!</li>
              <li>Setelah tangga urut menanjak [2, 3, 7, 8], Chibi Ninja melompat mulus ke gerbang Torii!</li>
            </ul>
          `;
        } else if (slideIdx === 2) {
          // Slide 3: Demo Otomatis Langkah Demi Langkah dengan pilar asli
          contentHtml = `
            <div class="materi-demo-wrap">
              <canvas id="materi-demo-canvas" width="540" height="215"></canvas>
              <div class="materi-demo-caption" id="materi-demo-caption">Memulai simulasi otomatis...</div>
            </div>
            <p class="modal-sub-text">
              Gunakan <strong>SWAP</strong> jika angka kiri &gt; kanan, <strong>NEXT</strong> jika kiri &lt;= kanan, dan ikon panah melingkar untuk mereset stage.
            </p>
          `;
        } else {
          // Slide 4: Pseudocode + Live Visual Sync!
          const codeHtml = slide.codeLines
            .map((line, i) => `<div class="code-line-row" data-code-line="${i}">${line}</div>`)
            .join('');
          contentHtml = `
            <div class="materi-split-row">
              <div class="materi-demo-wrap" style="flex:1;min-width:240px;">
                <canvas id="materi-visual-canvas" width="320" height="175"></canvas>
                <div class="materi-demo-caption" id="materi-demo-caption" style="font-size:17px;">Trace variabel i, j &amp; swapped</div>
              </div>
              <pre class="modal-code-box" style="flex:1.15;min-width:250px;">${codeHtml}</pre>
            </div>
            <ul class="modal-bullet-list">
              <li><strong>for i &amp; for j</strong>: Mengatur jumlah pass &amp; pergeseran scanner emas.</li>
              <li><strong>if tangga[j] &gt; tangga[j+1]</strong>: Syarat tombol SWAP (kalau sama/kecil tekan NEXT).</li>
              <li><strong>if not swapped: break</strong>: Early Exit jika 1 pass penuh tanpa tukar!</li>
            </ul>
          `;
        }

        const isFirst = slideIdx === 0;
        const isLast = slideIdx === MATERI_SLIDES.length - 1;

        this.els.scrollModal.innerHTML = `
          <div class="modal-header">
            <h2 class="modal-title">${slide.title}</h2>
            <span class="modal-step-indicator">${slideIdx + 1} / ${MATERI_SLIDES.length}</span>
          </div>
          ${contentHtml}
          <div class="modal-footer-nav">
            <button type="button" class="pixel-btn" data-mat-prev ${isFirst ? 'disabled' : ''}>Kembali</button>
            <span class="modal-close-hint">Klik luar area untuk tutup</span>
            ${
              isLast
                ? '<button type="button" class="pixel-btn pixel-btn--gold-edge" data-mat-done>Lanjut / Selesai</button>'
                : '<button type="button" class="pixel-btn pixel-btn--gold-edge" data-mat-next>Lanjut</button>'
            }
          </div>
        `;

        const prevBtn = this.els.scrollModal.querySelector('[data-mat-prev]');
        const nextBtn = this.els.scrollModal.querySelector('[data-mat-next]');
        const doneBtn = this.els.scrollModal.querySelector('[data-mat-done]');

        if (prevBtn) {
          prevBtn.addEventListener('click', () => {
            if (slideIdx > 0) {
              audioManager.playSfx('click');
              slideIdx -= 1;
              renderSlide();
            }
          });
        }
        if (nextBtn) {
          nextBtn.addEventListener('click', () => {
            if (slideIdx < MATERI_SLIDES.length - 1) {
              audioManager.playSfx('click');
              slideIdx += 1;
              renderSlide();
            }
          });
        }
        if (doneBtn) doneBtn.addEventListener('click', closeMateri);

        if (slideIdx === 0) this._startSlide1IntroVisual();
        else if (slideIdx === 1) this._startSlide2BubbleAnalogyVisual();
        else if (slideIdx === 2) this._startSlide3AutoDemo(slide.demoSteps);
        else if (slideIdx === 3) this._startSlide4PseudocodeVisual();
      };

      renderSlide();
    });
  }

  // Slide 1 Visual: Perbandingan Berpasangan (7 > 3 SWAP vs 3 <= 8 NEXT)
  _startSlide1IntroVisual() {
    const canvas = this.els.scrollModal.querySelector('#materi-visual-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const t0 = performance.now();

    const loop = (now) => {
      if (!document.body.contains(canvas)) return;
      const t = (now - t0) / 1000;
      const phase = Math.floor(t / 2.2) % 2;
      this._drawMiniBackdrop(ctx, canvas.width, canvas.height);

      // Kiri: contoh SWAP (7 > 3)
      ctx.fillStyle = 'rgba(16, 22, 54, 0.72)';
      ctx.fillRect(14, 10, 244, 170);
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 3;
      ctx.strokeRect(14, 10, 244, 170);

      const leftVals = phase === 0 ? [7, 3] : [3, 7];
      this._drawMiniPillar(ctx, 88, leftVals[0], false, 176, 0.24, 180);
      this._drawMiniPillar(ctx, 184, leftVals[1], false, 176, 0.24, 180);
      ctx.font = '24px Pixeltype, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FFD43B';
      ctx.fillText(phase === 0 ? '7 > 3  ->  SWAP!' : 'Tertukar! [3, 7]', 136, 32);

      // Kanan: contoh NEXT (3 <= 8)
      ctx.fillStyle = 'rgba(16, 22, 54, 0.72)';
      ctx.fillRect(282, 10, 244, 170);
      ctx.strokeStyle = '#6CE5FF';
      ctx.lineWidth = 3;
      ctx.strokeRect(282, 10, 244, 170);

      this._drawMiniPillar(ctx, 356, 3, false, 176, 0.24, 180);
      this._drawMiniPillar(ctx, 452, 8, true, 176, 0.24, 180);
      ctx.fillStyle = '#6CE5FF';
      ctx.fillText('3 <= 8  ->  NEXT!', 404, 32);

      this.demoRaf = requestAnimationFrame(loop);
    };
    this.demoRaf = requestAnimationFrame(loop);
  }

  // Slide 2 Visual: Analogi Gelembung Air (Bubble) Naik + Tangga Batu Ninja!
  _startSlide2BubbleAnalogyVisual() {
    const canvas = this.els.scrollModal.querySelector('#materi-visual-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const t0 = performance.now();

    const loop = (now) => {
      if (!document.body.contains(canvas)) return;
      const t = (now - t0) / 1000;
      const w = canvas.width;
      const h = canvas.height;
      this._drawMiniBackdrop(ctx, w, h);

      // Panel Kiri: Tabung Air Malam dengan Gelembung Pixel (2, 5, 8 naik sesuai ukuran!)
      ctx.fillStyle = 'rgba(10, 32, 84, 0.85)';
      ctx.fillRect(14, 12, 226, 182);
      ctx.fillStyle = 'rgba(44, 140, 224, 0.35)';
      ctx.fillRect(18, 42, 218, 148);
      // Garis permukaan air berkilau
      ctx.fillStyle = '#8CF5FF';
      for (let wx = 18; wx < 234; wx += 12) {
        const wy = 40 + Math.round(Math.sin(t * 4 + wx * 0.1) * 2);
        ctx.fillRect(wx, wy, 10, 3);
      }
      ctx.strokeStyle = '#D8A444';
      ctx.lineWidth = 3;
      ctx.strokeRect(14, 12, 226, 182);

      ctx.font = '20px Pixeltype, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FFE484';
      ctx.fillText('ANALOGI GELEMBUNG', 127, 30);

      // 3 gelembung: 8 terbesar paling atas, 5 di tengah, 2 paling bawah (mengapung halus!)
      const bob8 = Math.sin(t * 2.6) * 5;
      const bob5 = Math.sin(t * 2.2 + 1.4) * 5;
      const bob2 = Math.sin(t * 1.8 + 2.8) * 4;
      this._drawPixelBubble(ctx, 186, 78 + bob8, 22, 8);
      this._drawPixelBubble(ctx, 122, 118 + bob5, 17, 5);
      this._drawPixelBubble(ctx, 64, 152 + bob2, 13, 2);

      // Panel Kanan: Tangga Pilar Terurut [2, 3, 7, 8] + Chibi Ninja Melompat Girang!
      ctx.fillStyle = 'rgba(16, 22, 54, 0.72)';
      ctx.fillRect(256, 12, 270, 182);
      ctx.strokeStyle = '#D8A444';
      ctx.lineWidth = 3;
      ctx.strokeRect(256, 12, 270, 182);

      ctx.fillStyle = '#6CE5FF';
      ctx.fillText('TANGGA TERURUT [2,3,7,8]', 391, 30);

      const stairs = [2, 3, 7, 8];
      const xs = [294, 358, 422, 486];
      const tops = stairs.map((v, i) => this._drawMiniPillar(ctx, xs[i], v, true, 186, 0.21, 194));

      // Chibi Ninja melompat dari pilar ke pilar terus menerus!
      const cycle = (t * 0.9) % 4;
      const idx = Math.floor(cycle);
      const frac = cycle - idx;
      const nextIdx = (idx + 1) % 4;
      const nx = idx === 3 ? xs[3] : xs[idx] + (xs[nextIdx] - xs[idx]) * frac;
      const baseTop = idx === 3 ? tops[3] : tops[idx] + (tops[nextIdx] - tops[idx]) * frac;
      const jumpArc = Math.sin(frac * Math.PI) * 26;
      const row = idx === 3 ? 4 : frac < 0.5 ? 2 : 3; // victory on top, jump/fall between stairs!
      const col = Math.floor(t * 8) % 4;
      this._drawMiniNinja(ctx, nx, baseTop - jumpArc + 4, row, col, 0.23);

      this.demoRaf = requestAnimationFrame(loop);
    };
    this.demoRaf = requestAnimationFrame(loop);
  }

  // Slide 3 Visual: Auto-Playing Animated Demo dengan pilar asli
  _startSlide3AutoDemo(steps) {
    const canvas = this.els.scrollModal.querySelector('#materi-demo-canvas');
    const caption = this.els.scrollModal.querySelector('#materi-demo-caption');
    if (!canvas || !steps || !steps.length) return;
    const ctx = canvas.getContext('2d');
    this.demoStepIdx = 0;

    const drawStep = (step) => {
      this._drawMiniBackdrop(ctx, canvas.width, canvas.height);
      const startX = 118;
      const gap = 100;
      for (let i = 0; i < step.array.length; i++) {
        this._drawMiniPillar(ctx, startX + i * gap, step.array[i], i >= step.lockedFrom, 176, 0.25, canvas.height);
      }

      if (step.action !== 'DONE') {
        const lx = startX + step.j * gap - 36;
        const rx = startX + (step.j + 1) * gap + 36;
        ctx.strokeStyle = '#FFD43B';
        ctx.lineWidth = 4;
        ctx.strokeRect(lx, 36, rx - lx, 170);

        const label = step.action === 'SKIP' ? 'NEXT' : step.action;
        ctx.fillStyle = '#120E1E';
        ctx.fillRect(Math.round((lx + rx) / 2) - 44, 6, 88, 26);
        ctx.fillStyle = step.action === 'SWAP' ? '#FFD43B' : '#6CE5FF';
        ctx.font = '24px Pixeltype, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, Math.round((lx + rx) / 2), 20);
      } else {
        this._drawMiniNinja(ctx, startX + 3 * gap, 195 - 8 * 13 + 4, 4, 1, 0.25);
      }

      if (caption) caption.textContent = step.text.replaceAll('SKIP', 'NEXT');
    };

    drawStep(steps[0]);
    this.demoTimer = setInterval(() => {
      if (!document.body.contains(canvas)) {
        this._stopVisualLoops();
        return;
      }
      this.demoStepIdx = (this.demoStepIdx + 1) % steps.length;
      drawStep(steps[this.demoStepIdx]);
    }, 1750);
  }

  // Slide 4 Visual: Sync Pseudocode Line Highlight + Mini Pillars
  _startSlide4PseudocodeVisual() {
    const canvas = this.els.scrollModal.querySelector('#materi-visual-canvas');
    const caption = this.els.scrollModal.querySelector('#materi-demo-caption');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const trace = [
      { arr: [7, 3, 8, 2], j: 0, locked: 4, line: 3, msg: 'i=0, j=0 : Cek 7 > 3 (Benar!)' },
      { arr: [3, 7, 8, 2], j: 0, locked: 4, line: 4, msg: 'tukar(7, 3) -> swapped = true' },
      { arr: [3, 7, 8, 2], j: 1, locked: 4, line: 3, msg: 'i=0, j=1 : Cek 7 > 8 (Salah -> NEXT)' },
      { arr: [3, 7, 2, 8], j: 2, locked: 3, line: 4, msg: 'tukar(8, 2) -> Pilar 8 terkunci!' },
      { arr: [2, 3, 7, 8], j: 0, locked: 0, line: 7, msg: 'swapped == false -> break (Early Exit!)' },
    ];
    let idx = 0;

    const drawTrace = () => {
      const tr = trace[idx];
      this._drawMiniBackdrop(ctx, canvas.width, canvas.height);
      const startX = 56;
      const gap = 68;
      for (let k = 0; k < tr.arr.length; k++) {
        this._drawMiniPillar(ctx, startX + k * gap, tr.arr[k], k >= tr.locked, 162, 0.20, canvas.height);
      }
      if (tr.locked > 0) {
        const lx = startX + tr.j * gap - 26;
        const rx = startX + (tr.j + 1) * gap + 26;
        ctx.strokeStyle = '#FFD43B';
        ctx.lineWidth = 3;
        ctx.strokeRect(lx, 24, rx - lx, 144);
      }
      if (caption) caption.textContent = tr.msg;
      this.els.scrollModal.querySelectorAll('.code-line-row').forEach((row) => {
        const ln = Number(row.getAttribute('data-code-line'));
        row.classList.toggle('is-active-line', ln === tr.line);
      });
    };

    drawTrace();
    this.demoTimer = setInterval(() => {
      if (!document.body.contains(canvas)) {
        this._stopVisualLoops();
        return;
      }
      idx = (idx + 1) % trace.length;
      drawTrace();
    }, 1850);
  }

  // -------------------------------------------------------------------------
  // 4. Input Nama Siswa (HANYA NAMA, Tanpa Kelas!)
  // -------------------------------------------------------------------------
  openNameInputScroll() {
    return new Promise((resolve) => {
      audioManager.playSfx('scrollOpen');
      this.els.backdrop.classList.remove('is-hidden');
      this.els.scrollModal.classList.remove('is-hidden');
      this.els.scrollModal.classList.remove('rpg-modal--wide');
      this.els.scrollModal.classList.add('rpg-modal--compact');

      const cancelSelf = () => {
        this._activeOutsideClose = null;
        audioManager.playSfx('scrollClose');
        this.els.scrollModal.classList.add('is-hidden');
        this.els.backdrop.classList.add('is-hidden');
        resolve(null);
      };
      this._activeOutsideClose = cancelSelf;

      this.els.scrollModal.innerHTML = `
        <form id="name-scroll-form" style="display:flex;flex-direction:column;gap:12px;">
          <div class="modal-header">
            <h2 class="modal-title">IDENTITAS SHINOBI</h2>
          </div>
          <p class="modal-body-text">
            Tuliskan namamu sebelum memulai misi menyusun Tangga Gelembung!
          </p>
          <div class="rpg-input-group">
            <label class="rpg-input-label" for="player-name-input">Nama Pemain *</label>
            <input
              id="player-name-input"
              class="pixel-input"
              type="text"
              maxlength="32"
              placeholder="Contoh: Nadhif"
              required
              autocomplete="name"
            />
          </div>
          <div id="name-error-box" class="quiz-error-msg is-hidden"></div>
          <div class="modal-footer-nav">
            <button type="button" class="pixel-btn" data-name-cancel>Kembali</button>
            <button type="submit" class="pixel-btn pixel-btn--gold-edge">Lanjut / Masuk</button>
          </div>
        </form>
      `;

      const form = this.els.scrollModal.querySelector('#name-scroll-form');
      const nameInput = this.els.scrollModal.querySelector('#player-name-input');
      const errBox = this.els.scrollModal.querySelector('#name-error-box');

      setTimeout(() => nameInput.focus(), 60);
      this.els.scrollModal.querySelector('[data-name-cancel]').addEventListener('click', cancelSelf);

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = nameInput.value.trim();
        if (name.length < 2) {
          errBox.textContent = 'Nama minimal 2 karakter ya!';
          errBox.classList.remove('is-hidden');
          return;
        }
        this._activeOutsideClose = null;
        audioManager.playSfx('scrollClose');
        this.els.scrollModal.classList.add('is-hidden');
        this.els.backdrop.classList.add('is-hidden');
        resolve({ playerName: name });
      });
    });
  }

  // -------------------------------------------------------------------------
  // 5. Modal Konfirmasi Umum
  // -------------------------------------------------------------------------
  openConfirm({ title, message, yesLabel = 'YA', noLabel = 'TIDAK', hideNo = false }) {
    return new Promise((resolve) => {
      this._activeOutsideClose = null;
      audioManager.playSfx('click');
      this.els.backdrop.classList.remove('is-hidden');
      this.els.confirmModal.classList.remove('is-hidden');

      this.els.confirmModal.innerHTML = `
        <div class="modal-header">
          <h2 class="modal-title">${title}</h2>
        </div>
        <p class="modal-body-text">${message}</p>
        <div class="modal-actions">
          ${hideNo ? '' : `<button type="button" class="pixel-btn pixel-btn--danger" data-cf-no>${noLabel}</button>`}
          <button type="button" class="pixel-btn pixel-btn--gold-edge" data-cf-yes>${yesLabel}</button>
        </div>
      `;

      const closeWith = (ans) => {
        audioManager.playSfx('click');
        this.els.confirmModal.classList.add('is-hidden');
        this.els.backdrop.classList.add('is-hidden');
        resolve(ans);
      };

      this.els.confirmModal.querySelector('[data-cf-yes]').addEventListener('click', () => closeWith(true));
      const noBtn = this.els.confirmModal.querySelector('[data-cf-no]');
      if (noBtn) noBtn.addEventListener('click', () => closeWith(false));
    });
  }
}
