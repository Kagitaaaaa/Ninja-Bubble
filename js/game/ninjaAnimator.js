/**
 * ninjaAnimator.js
 * Pengontrol animasi 5 state Chibi Ninja dari ninja_spritesheet.png (4 kolom x 5 baris, 256x256 per sel):
 * 0 = idle, 1 = run, 2 = jump, 3 = fall (mata ><), 4 = victory (lompat girang).
 */

const STATE_ROW = {
  idle: 0,
  run: 1,
  jump: 2,
  fall: 3,
  victory: 4,
};

const STATE_FPS = {
  idle: 5.5,
  run: 10,
  jump: 8,
  fall: 9,
  victory: 8,
};

export class NinjaAnimator {
  constructor(assets) {
    this.assets = assets;
    this.state = 'idle';
    this.x = -70;
    this.y = 524; // Posisi telapak kaki (foot-grounded)
    this.facing = 1;
    this.animTime = 0;
    this.scale = 0.48;
  }

  setState(nextState) {
    if (this.state !== nextState) {
      this.state = nextState;
      this.animTime = 0;
    }
  }

  update(dtSec) {
    this.animTime += dtSec;
  }

  draw(ctx, cameraX) {
    const sheet = this.assets.sprites.ninjaSheet;
    if (!sheet) return;

    const cellW = sheet.width / 4;
    const cellH = sheet.height / 5;
    const row = STATE_ROW[this.state] ?? 0;
    const fps = STATE_FPS[this.state] ?? 6;
    const col = Math.floor(this.animTime * fps) % 4;

    const drawSize = Math.round(cellW * this.scale);
    // Telapak kaki di dalam sel 256x256 berada di sekitar y=230
    const footOffset = Math.round(230 * this.scale);
    const drawX = Math.round(this.x - cameraX - drawSize / 2);
    const drawY = Math.round(this.y - footOffset);

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (this.facing < 0) {
      ctx.translate(drawX + drawSize / 2, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(
        sheet,
        col * cellW,
        row * cellH,
        cellW,
        cellH,
        -drawSize / 2,
        drawY,
        drawSize,
        drawSize
      );
    } else {
      ctx.drawImage(
        sheet,
        col * cellW,
        row * cellH,
        cellW,
        cellH,
        drawX,
        drawY,
        drawSize,
        drawSize
      );
    }
    ctx.restore();
  }
}
