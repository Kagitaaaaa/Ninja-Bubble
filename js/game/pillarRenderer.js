/**
 * pillarRenderer.js
 * Renderer pilar batu modular ANTI-STRETCH:
 * - Skala seragam 1:1 (tanpa gepeng/melar vertikal)
 * - Tinggi pilar dibentuk dengan mengulang (tiling) segmen pillar_shaft_blank/locked di bawah cap
 * - Angka 0-9 bersih (zero white halo) diletakkan di tengah plakat navy gelap
 * - Kurung scanner emas 9-patch / corner-slice proporsional
 */

export const PILLAR_SCALE = 0.52;
export const PILLAR_DRAW_W = Math.round(227 * PILLAR_SCALE); // ~118px

export function getPillarTopY(value) {
  // Value 1..9 memanjat rapi dari tebing kiri (y=524) menuju tebing kanan (y=324)
  return 550 - (value - 1) * 27;
}

export class PillarRenderer {
  constructor(assets) {
    this.assets = assets;
  }

  /**
   * Menggambar 1 pilar batu modular tanpa stretch di koordinat dunia (worldX).
   */
  drawPillar(ctx, worldX, cameraX, value, isLocked, viewHeight = 768) {
    const cap = isLocked ? this.assets.tiles.capLocked : this.assets.tiles.capBlank;
    const shaft = isLocked ? this.assets.tiles.shaftLocked : this.assets.tiles.shaftBlank;
    if (!cap || !shaft) return;

    ctx.imageSmoothingEnabled = false;

    const topY = getPillarTopY(value);
    const baseScreenX = Math.round(worldX - cameraX - PILLAR_DRAW_W / 2);
    // Cap terkunci sedikit lebih lebar (+6px source untuk pinggiran rune cyan)
    const lockedOffset = isLocked ? Math.round(3 * PILLAR_SCALE) : 0;
    const drawX = baseScreenX - lockedOffset;

    const capW = Math.round(cap.width * PILLAR_SCALE);
    const capH = Math.round(cap.height * PILLAR_SCALE);
    const shaftW = Math.round(shaft.width * PILLAR_SCALE);
    const shaftH = Math.round(shaft.height * PILLAR_SCALE);

    // 1. Gambar segmen batang bata berulang di bawah cap (clipped agar tidak meluber)
    let curY = topY + capH - 2;
    while (curY < viewHeight) {
      const remainingH = viewHeight - curY;
      if (remainingH >= shaftH) {
        ctx.drawImage(shaft, 0, 0, shaft.width, shaft.height, drawX, curY, shaftW, shaftH);
        curY += shaftH - 2;
      } else {
        const srcSliceH = Math.max(1, Math.round(remainingH / PILLAR_SCALE));
        ctx.drawImage(shaft, 0, 0, shaft.width, srcSliceH, drawX, curY, shaftW, remainingH);
        break;
      }
    }

    // 2. Gambar kepala pilar (turf + plakat angka) di atasnya
    ctx.drawImage(cap, 0, 0, cap.width, cap.height, drawX, topY, capW, capH);

    // 3. Gambar digit angka bersih (0-9) di tengah plakat
    const digitImg = this.assets.digits[value];
    if (digitImg) {
      const dScale = 0.44;
      const dw = Math.round(digitImg.width * dScale);
      const dh = Math.round(digitImg.height * dScale);
      const dx = Math.round(worldX - cameraX - dw / 2);
      const dy = Math.round(topY + 136 * PILLAR_SCALE - dh / 2);
      ctx.drawImage(digitImg, 0, 0, digitImg.width, digitImg.height, dx, dy, dw, dh);
    }
  }

  /**
   * Menggambar kurung scanner emas mengelilingi pasangan pilar [j, j+1] + lencana perbandingan.
   */
  drawScanner(ctx, leftX, leftVal, rightX, rightVal, cameraX, pulseSec = 0) {
    const bracketImg = this.assets.tiles.scanner;
    const minTopY = Math.min(getPillarTopY(leftVal), getPillarTopY(rightVal)) - 14;
    const bottomY = 622;
    const padX = PILLAR_DRAW_W / 2 + 14;
    const x1 = Math.round(leftX - cameraX - padX);
    const x2 = Math.round(rightX - cameraX + padX);
    const pulse = Math.round(Math.sin(pulseSec * 5) * 3);

    const bx1 = x1 - pulse;
    const bx2 = x2 + pulse;
    const by1 = minTopY - pulse;
    const by2 = bottomY;

    ctx.imageSmoothingEnabled = false;
    if (bracketImg) {
      // Iris 4 sudut scanner_brackets.png agar ujung kurung tidak pernah melar!
      const sw = bracketImg.width;
      const sh = bracketImg.height;
      const cw = 92;
      const ch = 76;
      const drawCW = Math.round(cw * 0.44);
      const drawCH = Math.round(ch * 0.44);

      // Top-left, Top-right, Bottom-left, Bottom-right corners
      ctx.drawImage(bracketImg, 0, 0, cw, ch, bx1, by1, drawCW, drawCH);
      ctx.drawImage(bracketImg, sw - cw, 0, cw, ch, bx2 - drawCW, by1, drawCW, drawCH);
      ctx.drawImage(bracketImg, 0, sh - ch, cw, ch, bx1, by2 - drawCH, drawCW, drawCH);
      ctx.drawImage(bracketImg, sw - cw, sh - ch, cw, ch, bx2 - drawCW, by2 - drawCH, drawCW, drawCH);
    }

    // Lencana perbandingan navy + bingkai emas di atas pasangan aktif (pakai font Pixeltype)
    const midX = Math.round((bx1 + bx2) / 2);
    const badgeW = 128;
    const badgeH = 38;
    const badgeX = midX - badgeW / 2;
    const badgeY = by1 - 44;

    ctx.save();
    ctx.fillStyle = '#120E1E';
    ctx.fillRect(badgeX - 4, badgeY - 4, badgeW + 8, badgeH + 8);
    ctx.fillStyle = '#D8A444';
    ctx.fillRect(badgeX - 2, badgeY - 2, badgeW + 4, badgeH + 4);
    ctx.fillStyle = '#212854';
    ctx.fillRect(badgeX + 1, badgeY + 1, badgeW - 2, badgeH - 2);
    ctx.fillStyle = '#FFF099';
    ctx.fillRect(badgeX, badgeY - 2, badgeW, 3);

    const op = leftVal > rightVal ? '>' : leftVal === rightVal ? '=' : '<';
    ctx.font = '32px Pixeltype, "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#0D1024';
    ctx.fillText(`${leftVal} ${op} ${rightVal}`, midX + 2, badgeY + badgeH / 2 + 4);
    ctx.fillStyle = leftVal > rightVal ? '#FFD43B' : '#FFFFFF';
    ctx.fillText(`${leftVal} ${op} ${rightVal}`, midX, badgeY + badgeH / 2 + 2);
    ctx.restore();
  }
}
