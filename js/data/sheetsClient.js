/**
 * sheetsClient.js
 * Jembatan integrasi ke Google Spreadsheets:
 * - Lokal (localhost): memakai `SHEETS_WEB_APP_URL` dari `secrets.local.js` (jika ada).
 * - Produksi Vercel: otomatis memakai Serverless Proxy `/api/sheets` (mengambil Env Var aman di server).
 * - Offline / tanpa konfigurasi: otomatis fallback aman ke `localStorage`.
 */

import { GAME_CONFIG } from '../config/gameConfig.js';
import { sessionStore } from './sessionStore.js';

function isLocalOrStaticNoApiHost() {
  if (typeof window === 'undefined') return true;
  const { hostname, protocol } = window.location;
  if (protocol === 'file:') return true;
  if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]') {
    return true;
  }
  if (hostname.endsWith('.github.io')) {
    return true;
  }
  return false;
}

function getEndpoint() {
  const directUrl = (GAME_CONFIG.SHEETS_WEB_APP_URL || '').trim();
  if (directUrl) return directUrl;

  const vercelApiUrl = (GAME_CONFIG.VERCEL_API_URL || '').trim();
  if (vercelApiUrl && !isLocalOrStaticNoApiHost()) {
    return vercelApiUrl;
  }
  return '';
}

async function postToSheets(payload) {
  const url = getEndpoint();
  if (!url) {
    return { ok: true, offline: true };
  }
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      return { ok: false, offline: true, status: res.status };
    }
    const data = await res.json().catch(() => ({ ok: true }));
    if (data && data.unconfigured) {
      return { ok: false, offline: true, unconfigured: true, error: data.error };
    }
    return { ok: true, ...data };
  } catch (err) {
    return { ok: false, offline: true, error: err?.message || 'Network error' };
  }
}

export const sheetsClient = {
  isRemoteConfigured() {
    return Boolean(getEndpoint());
  },

  async upsertPlayer(sessionData) {
    return postToSheets({
      action: 'upsert',
      sessionId: sessionData.sessionId,
      playerName: sessionData.playerName,
      stage: sessionData.stageId || 1,
      status: 'in_progress',
      elapsedSec: Math.round((sessionData.elapsedMs || 0) / 1000),
      gameScore: sessionData.accumulatedGameScore || 0,
    });
  },

  async submitFinalResult(result) {
    sessionStore.upsertLocalLeaderboard(result);
    const remote = await postToSheets({
      action: 'submitFinal',
      ...result,
    });
    return { ...remote, localSaved: true };
  },

  async deletePlayer(sessionId, playerName) {
    sessionStore.deleteFromLocalLeaderboard(sessionId, playerName);
    if (!sessionId && !playerName) return { ok: true };
    return postToSheets({
      action: 'delete',
      sessionId: sessionId || '',
      playerName: playerName || '',
    });
  },

  async fetchLeaderboard() {
    const url = getEndpoint();
    const localRows = sessionStore.getLocalLeaderboard().filter((r) => r.status === 'completed');

    if (!url) {
      return {
        ok: true,
        source: 'local',
        rows: localRows,
      };
    }

    try {
      const sep = url.includes('?') ? '&' : '?';
      const res = await fetch(`${url}${sep}action=leaderboard&t=${Date.now()}`, {
        method: 'GET',
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = await res.json();
      if (data && data.unconfigured) {
        return {
          ok: true,
          source: 'local',
          rows: localRows,
        };
      }
      if (data && data.ok === false) {
        throw new Error(data.error || 'Gagal memuat Google Spreadsheets');
      }
      const rawRows = Array.isArray(data?.rows) ? data.rows : [];
      const rows = rawRows.map((r) => {
        const sec = Math.max(0, Math.floor(Number(r?.completionTimeSec) || 0));
        const rawFmt = String(r?.completionTimeFormatted || '').trim();
        const mm = String(Math.floor(sec / 60)).padStart(2, '0');
        const ss = String(sec % 60).padStart(2, '0');
        return {
          ...r,
          completionTimeSec: sec,
          completionTimeFormatted: /^\d{2,}:\d{2}$/.test(rawFmt) ? rawFmt : `${mm}:${ss}`,
        };
      });
      return {
        ok: true,
        source: 'remote',
        rows,
      };
    } catch (err) {
      return {
        ok: false,
        source: 'local_fallback',
        error: err?.message || 'Gagal memuat Google Spreadsheets',
        rows: localRows,
      };
    }
  },
};
