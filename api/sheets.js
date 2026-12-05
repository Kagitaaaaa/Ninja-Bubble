/**
 * Vercel Serverless Function: /api/sheets
 * Proxy aman antara frontend game statis di Vercel dan Google Apps Script Web App.
 *
 * Keunggulan:
 * - URL rahasia SHEETS_WEB_APP_URL disimpan di Environment Variables Vercel,
 *   tidak pernah masuk ke GitHub maupun terlihat di kode client/browser.
 * - Spreadsheet tetap 100% private pada akun Google pemilik.
 */

const ALLOWED_POST_ACTIONS = new Set(['upsert', 'submitFinal', 'delete']);
const UPSTREAM_TIMEOUT_MS = 8500;

async function readJsonBody(req) {
  if (Buffer.isBuffer(req.body)) {
    const raw = req.body.toString('utf8').trim();
    return raw ? JSON.parse(raw) : {};
  }
  if (typeof req.body === 'string') {
    return req.body.trim() ? JSON.parse(req.body) : {};
  }
  if (req.body && typeof req.body === 'object') {
    return req.body;
  }

  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  return raw ? JSON.parse(raw) : {};
}

function getQueryParam(req, key) {
  if (req.query && typeof req.query[key] === 'string') {
    return req.query[key];
  }
  try {
    const url = new URL(req.url || '/', 'http://localhost');
    return url.searchParams.get(key) || '';
  } catch {
    return '';
  }
}

function sendJson(res, statusCode, payload) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.status(statusCode).send(JSON.stringify(payload));
}

function isValidAppsScriptUrl(value) {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && parsed.hostname === 'script.google.com';
  } catch {
    return false;
  }
}

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Cache-Control', 'no-store');
    res.status(204).end();
    return;
  }

  if (req.method !== 'GET' && req.method !== 'POST') {
    sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    return;
  }

  const targetUrl = (process.env.SHEETS_WEB_APP_URL || '').trim();
  if (!targetUrl) {
    sendJson(res, 200, {
      ok: false,
      offline: true,
      unconfigured: true,
      rows: [],
      error: 'SHEETS_WEB_APP_URL belum diatur di Vercel Environment Variables.',
    });
    return;
  }

  if (!isValidAppsScriptUrl(targetUrl)) {
    sendJson(res, 500, {
      ok: false,
      error: 'Konfigurasi SHEETS_WEB_APP_URL tidak valid (harus URL https://script.google.com/.../exec).',
    });
    return;
  }

  const signal =
    typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
      ? AbortSignal.timeout(UPSTREAM_TIMEOUT_MS)
      : undefined;

  try {
    if (req.method === 'GET') {
      const action = getQueryParam(req, 'action') || 'leaderboard';
      if (action !== 'leaderboard') {
        sendJson(res, 400, { ok: false, error: 'Unknown GET action' });
        return;
      }

      const sep = targetUrl.includes('?') ? '&' : '?';
      const upstreamUrl = `${targetUrl}${sep}action=leaderboard&t=${Date.now()}`;
      const upstreamRes = await fetch(upstreamUrl, {
        method: 'GET',
        redirect: 'follow',
        signal,
      });

      if (!upstreamRes.ok) {
        sendJson(res, 502, { ok: false, error: `Upstream HTTP ${upstreamRes.status}` });
        return;
      }

      const text = await upstreamRes.text();
      const data = JSON.parse(text);
      sendJson(res, 200, data);
      return;
    }

    let body;
    try {
      body = await readJsonBody(req);
    } catch {
      sendJson(res, 400, { ok: false, error: 'Invalid JSON body' });
      return;
    }

    const action = String(body?.action || '');
    if (!ALLOWED_POST_ACTIONS.has(action)) {
      sendJson(res, 400, { ok: false, error: 'Unknown POST action' });
      return;
    }

    const upstreamRes = await fetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body),
      redirect: 'follow',
      signal,
    });

    if (!upstreamRes.ok) {
      sendJson(res, 502, { ok: false, error: `Upstream HTTP ${upstreamRes.status}` });
      return;
    }

    const text = await upstreamRes.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      data = { ok: true };
    }
    sendJson(res, 200, data);
  } catch (err) {
    sendJson(res, 502, {
      ok: false,
      offline: true,
      error: err?.message || 'Gagal menghubungi Google Apps Script',
    });
  }
};
