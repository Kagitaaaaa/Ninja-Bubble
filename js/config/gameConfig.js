/**
 * gameConfig.js
 * Pusat konfigurasi game online, metadata About This Game, dan loader secrets lokal.
 */

export const GAME_CONFIG = {
  title: 'Ninja Bubble : Tangga Gelembung',
  subtitle: 'Belajar Bubble Sort • Informatika SMK Kelas X',
  viewWidth: 1376,
  viewHeight: 768,
  leftCliffTopY: 524,
  rightCliffTopY: 324,
  maxHearts: 5,

  /**
   * Nilai default aman (kosong untuk GitHub).
   * - Lokal (localhost): `loadLocalSecrets()` membaca `js/config/secrets.local.js` (.gitignored).
   * - Produksi Vercel: otomatis memanggil proxy `/api/sheets` yang memakai Vercel Env Var.
   */
  SHEETS_SPREADSHEET_URL: '',
  SHEETS_WEB_APP_URL: '',
  VERCEL_API_URL: '/api/sheets',

  ABOUT_INFO: {
    gameDescription:
      'Ninja Bubble adalah game edukasi 64-bit pixel art untuk siswa SMK Kelas X guna mempelajari algoritma Bubble Sort secara interaktif. Pemain membantu Chibi Ninja menyusun pilar batu menggunakan tombol SWAP dan NEXT agar dapat melompat menuju gerbang Torii.',
    pengembang: 'Nadhif Athaasyam Nurdewana - K3524062',
    githubUrl: 'https://github.com/Kagitaaaaa/Ninja-Bubble',
    githubLabel: 'https://github.com/Kagitaaaaa/Ninja-Bubble',
    mataKuliah: 'Desain Multimedia Interaktif',
    dosenPengampu: 'Dr. Dwi Maryono, S.Si., M.Kom.',
  },
};

export async function loadLocalSecrets() {
  const host = typeof window !== 'undefined' ? window.location.hostname : '';
  const isLocalHost = host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
  if (!isLocalHost) return;

  try {
    const mod = await import('./secrets.local.js');
    if (mod && mod.LOCAL_SECRETS && typeof mod.LOCAL_SECRETS === 'object') {
      Object.assign(GAME_CONFIG, mod.LOCAL_SECRETS);
    }
  } catch {
    // Aman jika secrets.local.js belum ada: game otomatis memakai fallback localStorage offline.
  }
}
