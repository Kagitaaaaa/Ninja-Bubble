/**
 * Code.gs - Backend Google Apps Script Web App untuk "Ninja Bubble"
 *
 * Spreadsheet tetap 100% PRIVATE (Restricted - hanya pemilik akun Google yang bisa membuka).
 * Cara pasang:
 * 1. Buka Spreadsheet Anda -> Extensions -> Apps Script -> tempel seluruh isi file ini.
 * 2. (Opsional jika script standalone) Simpan ID Spreadsheet di Project Settings -> Script Properties
 *    dengan key `SPREADSHEET_ID`.
 * 3. Deploy -> New deployment -> Web app:
 *    - Execute as: Me
 *    - Who has access: Anyone
 */

const SPREADSHEET_ID =
  PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID') || '';
const SHEET_NAME = 'Leaderboard';
const HEADERS = [
  'Timestamp',
  'SessionID',
  'PlayerName',
  'Stage',
  'Status',
  'CompletionTimeSec',
  'CompletionTimeFormatted',
  'GameScore',
  'QuizScore',
  'TotalScore',
];

function getOrCreateSheet_() {
  const ss =
    SpreadsheetApp.getActiveSpreadsheet() ||
    (SPREADSHEET_ID ? SpreadsheetApp.openById(SPREADSHEET_ID) : null);
  if (!ss) {
    throw new Error('Spreadsheet tidak ditemukan. Set Script Property SPREADSHEET_ID.');
  }
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
  }
  return sheet;
}

function formatWibNow_() {
  return Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd HH:mm:ss');
}

function formatDuration_(totalSec) {
  const sec = Math.max(0, Math.floor(Number(totalSec) || 0));
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return m + ':' + s;
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function findRowsBySessionOrName_(sheet, sessionId, playerName) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const data = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
  const matches = [];
  for (let i = 0; i < data.length; i++) {
    const rowSid = String(data[i][1] || '').trim();
    const rowName = String(data[i][2] || '').trim().toLowerCase();
    const matchBySid = sessionId && rowSid === String(sessionId).trim();
    const matchByName = !sessionId && playerName && rowName === String(playerName).trim().toLowerCase();
    if (matchBySid || matchByName) {
      matches.push(i + 2);
    }
  }
  return matches;
}

function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) ? String(e.parameter.action) : 'leaderboard';
  if (action !== 'leaderboard') {
    return jsonResponse_({ ok: false, error: 'Unknown GET action' });
  }

  const sheet = getOrCreateSheet_();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) {
    return jsonResponse_({ ok: true, rows: [] });
  }

  const values = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
  const rows = values
    .filter((r) => String(r[4] || '') === 'completed')
    .map((r) => ({
      playerName: String(r[2] || ''),
      completionTimeSec: Number(r[5] || 0),
      completionTimeFormatted: formatDuration_(r[5]),
      gameScore: Number(r[7] || 0),
      quizScore: Number(r[8] || 0),
      totalScore: Number(r[9] || 0),
    }))
    .sort((a, b) => {
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
      return a.completionTimeSec - b.completionTimeSec;
    });

  return jsonResponse_({ ok: true, rows: rows.slice(0, 100) });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const body = JSON.parse(raw);
    const action = String(body.action || '');
    const sheet = getOrCreateSheet_();
    const now = formatWibNow_();

    if (action === 'delete') {
      const rowsToDelete = findRowsBySessionOrName_(sheet, body.sessionId, body.playerName);
      for (let i = rowsToDelete.length - 1; i >= 0; i--) {
        sheet.deleteRow(rowsToDelete[i]);
      }
      return jsonResponse_({ ok: true, deletedCount: rowsToDelete.length });
    }

    if (action === 'upsert') {
      const elapsedSec = Number(body.elapsedSec || 0);
      const rowData = [
        now,
        String(body.sessionId || ''),
        String(body.playerName || 'Ninja'),
        Number(body.stage || 1),
        'in_progress',
        elapsedSec,
        formatDuration_(elapsedSec),
        Number(body.gameScore || 0),
        0,
        Number(body.gameScore || 0),
      ];
      const existing = findRowsBySessionOrName_(sheet, body.sessionId, '');
      if (existing.length > 0) {
        sheet.getRange(existing[0], 1, 1, HEADERS.length).setValues([rowData]);
      } else {
        sheet.appendRow(rowData);
      }
      return jsonResponse_({ ok: true, status: 'upserted' });
    }

    if (action === 'submitFinal') {
      const compSec = Number(body.completionTimeSec || 0);
      const rowData = [
        now,
        String(body.sessionId || ''),
        String(body.playerName || 'Ninja'),
        3,
        'completed',
        compSec,
        String(body.completionTimeFormatted || formatDuration_(compSec)),
        Number(body.gameScore || 0),
        Number(body.quizScore || 0),
        Number(body.totalScore || 0),
      ];
      const existing = findRowsBySessionOrName_(sheet, body.sessionId, '');
      if (existing.length > 0) {
        sheet.getRange(existing[0], 1, 1, HEADERS.length).setValues([rowData]);
      } else {
        sheet.appendRow(rowData);
      }
      return jsonResponse_({ ok: true, status: 'submitted' });
    }

    return jsonResponse_({ ok: false, error: 'Unknown POST action' });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message });
  } finally {
    lock.releaseLock();
  }
}
