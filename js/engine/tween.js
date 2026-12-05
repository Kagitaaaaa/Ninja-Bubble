/**
 * tween.js
 * Kumpulan fungsi easing & utilitas animasi ringan untuk fade, pop-slide tebing,
 * pertukaran pilar, lompatan ninja, dan animasi gulungan kertas.
 */

export const ease = {
  linear: (t) => t,
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inOutQuad: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  outBack: (t) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
};

export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export class TweenRunner {
  constructor() {
    this.active = [];
  }

  add({ durationMs, easing = ease.outCubic, onUpdate, onComplete }) {
    return new Promise((resolve) => {
      this.active.push({
        elapsed: 0,
        durationMs: Math.max(1, durationMs),
        easing,
        onUpdate,
        onComplete,
        resolve,
      });
    });
  }

  update(dtMs) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const tw = this.active[i];
      tw.elapsed += dtMs;
      const raw = clamp(tw.elapsed / tw.durationMs, 0, 1);
      const val = tw.easing(raw);
      if (tw.onUpdate) tw.onUpdate(val, raw);
      if (raw >= 1) {
        this.active.splice(i, 1);
        if (tw.onComplete) tw.onComplete();
        tw.resolve();
      }
    }
  }

  clear() {
    while (this.active.length > 0) {
      const tw = this.active.pop();
      tw.resolve();
    }
  }
}
