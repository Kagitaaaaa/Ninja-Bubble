/**
 * sessionStore.js
 * Auto-save progress ke localStorage dan auto-pause timer saat tab disembunyikan,
 * di-refresh, atau ditutup secara tidak sengaja (agar bisa "Lanjutkan sebagai <Nama>?").
 */

const SESSION_KEY = 'tangga_gelembung_session_v1';
const LOCAL_LB_KEY = 'tangga_gelembung_leaderboard_v1';
const AUDIO_PREF_KEY = 'tangga_gelembung_audio_v1';

export const sessionStore = {
  getSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.playerName || parsed.completed) return null;
      return parsed;
    } catch {
      return null;
    }
  },

  saveSession(snapshot) {
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify({
        ...snapshot,
        updatedAt: Date.now(),
      }));
    } catch {
      // Abaikan jika storage penuh atau private mode
    }
  },

  clearSession() {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // Abaikan
    }
  },

  getAudioPrefs() {
    try {
      const raw = localStorage.getItem(AUDIO_PREF_KEY);
      if (!raw) return { bgm: true, sfx: true };
      const p = JSON.parse(raw);
      return { bgm: p.bgm !== false, sfx: p.sfx !== false };
    } catch {
      return { bgm: true, sfx: true };
    }
  },

  saveAudioPrefs(prefs) {
    try {
      localStorage.setItem(AUDIO_PREF_KEY, JSON.stringify({
        bgm: Boolean(prefs.bgm),
        sfx: Boolean(prefs.sfx),
      }));
    } catch {
      // Abaikan
    }
  },

  getLocalLeaderboard() {
    try {
      const raw = localStorage.getItem(LOCAL_LB_KEY);
      if (!raw) return [];
      const list = JSON.parse(raw);
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  },

  upsertLocalLeaderboard(entry) {
    try {
      const list = this.getLocalLeaderboard().filter(
        (item) => item.sessionId !== entry.sessionId
      );
      list.push(entry);
      list.sort((a, b) => {
        if ((b.totalScore || 0) !== (a.totalScore || 0)) {
          return (b.totalScore || 0) - (a.totalScore || 0);
        }
        return (a.completionTimeSec || 9999) - (b.completionTimeSec || 9999);
      });
      localStorage.setItem(LOCAL_LB_KEY, JSON.stringify(list.slice(0, 50)));
    } catch {
      // Abaikan
    }
  },

  deleteFromLocalLeaderboard(sessionId, playerName) {
    try {
      const list = this.getLocalLeaderboard().filter((item) => {
        if (sessionId && item.sessionId === sessionId) return false;
        if (!sessionId && playerName && item.playerName === playerName) return false;
        return true;
      });
      localStorage.setItem(LOCAL_LB_KEY, JSON.stringify(list));
    } catch {
      // Abaikan
    }
  },
};

export function createSessionId() {
  if (window.crypto && typeof window.crypto.randomUUID === 'function') {
    return window.crypto.randomUUID();
  }
  return 'sess-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
}

/**
 * Pasang listener auto-pause & auto-save saat siswa me-refresh atau menutup tab.
 * Data Google Spreadsheets TETAP aman (tidak dihapus) pada kejadian tak disengaja.
 */
export function attachAccidentalExitGuard(onAutoPauseAndSave) {
  const handleFreeze = () => {
    if (typeof onAutoPauseAndSave === 'function') {
      onAutoPauseAndSave();
    }
  };

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      handleFreeze();
    }
  });
  window.addEventListener('pagehide', handleFreeze);
  window.addEventListener('beforeunload', handleFreeze);
}
