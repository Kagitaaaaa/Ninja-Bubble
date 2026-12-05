/**
 * parallaxCamera.js
 * Kamera jurang lebar ("dijembarin") + latar bersih:
 * - Main Menu: bg_main_menu.png + awan pagi PNG melayang halus + burung kecil pagi
 * - In-Game (Stage 1-3 & Evaluasi): HANYA latar malam bulan bersih (bg_moonlit_panorama + cliff_left/right bersih)
 *   + awan malam PNG melayang halus + bintang jatuh malam (TANPA animasi air terjun!)
 *   + semak gelap foreground 64-bit di depan dasar pilar persis acuan visual!
 */

import { clamp, lerp } from './tween.js';

export class ParallaxCamera {
  constructor(assets, viewWidth = 1376, viewHeight = 768) {
    this.assets = assets;
    this.viewWidth = viewWidth;
    this.viewHeight = viewHeight;
    this.worldWidth = viewWidth;
    this.cameraX = 0;
    this.targetCameraX = 0;

    // Offset pop-slide entrance tebing kiri & kanan (0 = posisi final)
    this.cliffLeftOffsetX = 0;
    this.cliffRightOffsetX = 0;

    // Mode latar: 'morning' (Main Menu) atau 'moonlit' (In-Game & Evaluasi)
    this.theme = 'morning';
    this.transitionFromTheme = null;
    this.transitionAlpha = 1;

    this.timeSec = 0;
    this.shootingStarTimer = 3.2;
    this.shootingStarActive = false;
    this.shootingStarElapsed = 0;
    this.shootingStarX = 460;
    this.shootingStarY = 32;
  }

  setWorldWidth(worldWidth) {
    this.worldWidth = Math.max(this.viewWidth, worldWidth);
    const maxX = this.getMaxCameraX();
    this.cameraX = clamp(this.cameraX, 0, maxX);
    this.targetCameraX = clamp(this.targetCameraX, 0, maxX);
  }

  getMaxCameraX() {
    return Math.max(0, this.worldWidth - this.viewWidth);
  }

  setTheme(themeName) {
    this.theme = themeName === 'morning' ? 'morning' : 'moonlit';
    this.transitionFromTheme = null;
    this.transitionAlpha = 1;
  }

  startThemeCrossfade(fromTheme, toTheme) {
    this.transitionFromTheme = fromTheme === 'morning' ? 'morning' : 'moonlit';
    this.theme = toTheme === 'morning' ? 'morning' : 'moonlit';
    this.transitionAlpha = 0;
  }

  setThemeCrossfadeProgress(alpha) {
    this.transitionAlpha = clamp(alpha, 0, 1);
    if (alpha >= 1) {
      this.transitionFromTheme = null;
    }
  }

  focusOnX(worldX, immediate = false) {
    const desired = clamp(worldX - this.viewWidth * 0.5, 0, this.getMaxCameraX());
    this.targetCameraX = desired;
    if (immediate) {
      this.cameraX = desired;
    }
  }

  panBy(dx) {
    this.targetCameraX = clamp(this.targetCameraX + dx, 0, this.getMaxCameraX());
  }

  update(dtSec) {
    this.timeSec += dtSec;
    this.cameraX = lerp(this.cameraX, this.targetCameraX, Math.min(1, dtSec * 8.5));
    if (Math.abs(this.cameraX - this.targetCameraX) < 0.35) {
      this.cameraX = this.targetCameraX;
    }

    if (this.theme === 'moonlit') {
      if (this.shootingStarActive) {
        this.shootingStarElapsed += dtSec;
        if (this.shootingStarElapsed >= 0.65) {
          this.shootingStarActive = false;
          this.shootingStarTimer = 6.0 + (Math.sin(this.timeSec * 2.7) + 1) * 3.0;
        }
      } else {
        this.shootingStarTimer -= dtSec;
        if (this.shootingStarTimer <= 0) {
          this.shootingStarActive = true;
          this.shootingStarElapsed = 0;
          this.shootingStarX = 280 + ((this.timeSec * 197) % 660);
          this.shootingStarY = 22 + ((this.timeSec * 61) % 68);
        }
      }
    } else {
      this.shootingStarActive = false;
    }
  }

  _drawDriftingClouds(ctx, sheet, speedMul, alpha) {
    if (!sheet) return;
    const cw = sheet.width / 3;
    const ch = sheet.height;
    const clouds = [
      { col: 0, startX: 140, y: 26, speed: 15 * speedMul, scale: 0.92, op: 0.88 },
      { col: 1, startX: 620, y: 82, speed: 10 * speedMul, scale: 0.82, op: 0.82 },
      { col: 2, startX: 1060, y: 34, speed: 18 * speedMul, scale: 0.95, op: 0.9 },
      { col: 0, startX: 420, y: 128, speed: 8 * speedMul, scale: 0.65, op: 0.68 },
    ];
    for (const c of clouds) {
      const dw = Math.round(cw * c.scale);
      const dh = Math.round(ch * c.scale);
      const span = this.viewWidth + dw + 120;
      const x = ((c.startX + this.timeSec * c.speed - this.cameraX * 0.14) % span + span) % span - dw - 40;
      ctx.save();
      ctx.globalAlpha = alpha * c.op;
      ctx.drawImage(sheet, c.col * cw, 0, cw, ch, Math.round(x), c.y, dw, dh);
      ctx.restore();
    }
  }

  _drawMorningScene(ctx, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;

    // 1. Latar Main Menu pagi bersih (persis acuan pengguna!)
    if (this.assets.bg.mainMenu) {
      ctx.drawImage(this.assets.bg.mainMenu, 0, 0, this.viewWidth, this.viewHeight);
    }

    // 2. Animasi awan pagi PNG melayang halus
    this._drawDriftingClouds(ctx, this.assets.sprites.cloudsMorning, 1.0, alpha);

    // 3. Burung kecil pagi 'M' melintas tenang di langit atas
    const bs = this.assets.sprites.birds;
    if (bs) {
      const fw = bs.width / 4;
      const fh = bs.height;
      const frame = Math.floor(this.timeSec * 5) % 4;
      const flock = [
        { bx: 210, y: 118, spd: 22, off: 0 },
        { bx: 260, y: 132, spd: 22, off: 1 },
        { bx: 840, y: 88, spd: 18, off: 2 },
      ];
      for (const b of flock) {
        const span = this.viewWidth + 100;
        const x = ((b.bx + this.timeSec * b.spd) % span + span) % span - 50;
        ctx.drawImage(bs, ((frame + b.off) % 4) * fw, 0, fw, fh, Math.round(x), b.y, fw, fh);
      }
    }

    ctx.restore();
  }

  _drawMoonlitScene(ctx, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;

    // 1. Panorama malam bulan bersih (tanpa tebing foreground, gerak parallax lembut untuk stage lebar!)
    const pano = this.assets.bg.moonlitPanorama;
    if (pano) {
      // Pada worldWidth > 1376, geser panorama secara halus 0.20x lalu sambung mulus jika perlu
      const maxCam = this.getMaxCameraX();
      const shiftX = maxCam > 0 ? Math.round(this.cameraX * 0.22) : 0;
      const panoW = pano.width;
      const offset = ((shiftX % panoW) + panoW) % panoW;
      ctx.drawImage(pano, -offset, 0, panoW, this.viewHeight);
      if (offset > 0) {
        // Mirror tile di sisi kanan agar horizon gunung & langit tetap menyatu mulus tanpa sambungan tajam!
        ctx.save();
        ctx.translate(panoW - offset + panoW, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(pano, 0, 0, panoW, this.viewHeight);
        ctx.restore();
      }
    }

    // 2. Animasi awan malam PNG melayang pelan di langit berbintang (TANPA animasi air terjun!)
    this._drawDriftingClouds(ctx, this.assets.sprites.cloudsNight, 0.85, alpha);

    // 3. Bintang jatuh pixel periodik di langit malam
    if (this.shootingStarActive && this.assets.sprites.shootingStar) {
      const ss = this.assets.sprites.shootingStar;
      const fw = ss.width / 6;
      const fh = ss.height;
      const fIdx = Math.min(5, Math.floor((this.shootingStarElapsed / 0.65) * 6));
      ctx.drawImage(
        ss,
        fIdx * fw,
        0,
        fw,
        fh,
        Math.round(this.shootingStarX - this.cameraX * 0.08),
        Math.round(this.shootingStarY),
        fw,
        fh
      );
    }

    // 4. Tebing Kiri & Kanan bersih (extracted diff-mask, ZERO sky box, anchored ke ujung jurang!)
    const cliffL = this.assets.bg.cliffLeft;
    const cliffR = this.assets.bg.cliffRight;
    if (cliffL) {
      const lx = Math.round(0 - this.cameraX + this.cliffLeftOffsetX);
      ctx.drawImage(cliffL, lx, 0);
    }
    if (cliffR) {
      const rx = Math.round(this.worldWidth - cliffR.width - this.cameraX + this.cliffRightOffsetX);
      ctx.drawImage(cliffR, rx, 0);
    }

    ctx.restore();
  }

  renderBackground(ctx) {
    ctx.imageSmoothingEnabled = false;
    if (this.transitionFromTheme && this.transitionAlpha < 1) {
      if (this.transitionFromTheme === 'morning') {
        this._drawMorningScene(ctx, 1);
        this._drawMoonlitScene(ctx, this.transitionAlpha);
      } else {
        this._drawMoonlitScene(ctx, 1);
        this._drawMorningScene(ctx, this.transitionAlpha);
      }
    } else if (this.theme === 'morning') {
      this._drawMorningScene(ctx, 1);
    } else {
      this._drawMoonlitScene(ctx, 1);
    }
  }

  /**
   * Semak gelap 64-bit foreground di depan bagian bawah pilar batu (persis acuan In-Game Image 2!).
   * Tidak ditampilkan di Main Menu pagi agar lembah pinus pagi tampil utuh bersih.
   */
  renderForegroundBushes(ctx) {
    if (this.theme === 'morning' && !this.transitionFromTheme) return;
    const bushes = this.assets.bg.fgBushes;
    if (!bushes) return;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = this.transitionFromTheme === 'morning' ? this.transitionAlpha : 1;
    const bw = bushes.width;
    const shift = ((Math.round(this.cameraX * 1.08) % bw) + bw) % bw;
    const y = this.viewHeight - bushes.height;
    ctx.drawImage(bushes, -shift, y);
    if (shift > 0) {
      ctx.drawImage(bushes, bw - shift, y);
    }
    ctx.restore();
  }
}
