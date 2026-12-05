/**
 * quizData.js
 * Evaluasi Akhir setelah Stage 3: 5 Soal Pilihan Ganda (20 poin per soal = maks 100),
 * termasuk 2 soal dengan ilustrasi visual pixel-art pilar batu asli (Q2 & Q3)!
 */

export const QUIZ_QUESTIONS = [
  {
    id: 'q1',
    type: 'pilgan',
    points: 20,
    prompt: '1. Bagaimana cara kerja dasar algoritma Bubble Sort saat memindai barisan pilar?',
    options: [
      'Langsung mencari pilar terpendek di seluruh jurang lalu memindahkannya ke depan',
      'Membandingkan dua pilar yang bersebelahan (indeks j dan j+1) lalu menukar jika salah urutan',
      'Membagi daftar pilar menjadi dua bagian secara acak',
      'Mengurutkan pilar dari kanan ke kiri tanpa melakukan pertukaran',
    ],
    correctIndex: 1,
  },
  {
    id: 'q2',
    type: 'pilgan',
    points: 20,
    visual: {
      kind: 'pass1_trace',
      array: [5, 2, 8, 1],
      lockedFrom: 4,
      highlightPair: [0, 1],
      caption: 'Susunan pilar awal sebelum Pass 1 dimulai: [5, 2, 8, 1]',
    },
    prompt: '2. Perhatikan gambar susunan pilar [5, 2, 8, 1] di atas! Bagaimana urutan pilar tepat setelah Pass 1 selesai?',
    options: [
      '[1, 2, 5, 8]',
      '[2, 5, 1, 8]',
      '[2, 1, 5, 8]',
      '[5, 2, 1, 8]',
    ],
    correctIndex: 1,
  },
  {
    id: 'q3',
    type: 'pilgan',
    points: 20,
    visual: {
      kind: 'equal_pair',
      array: [3, 6, 6, 8],
      lockedFrom: 3,
      highlightPair: [1, 2],
      caption: 'Scanner emas menyorot dua pilar kembar [6, 6] (pilar 8 sudah terkunci)',
    },
    prompt: '3. Perhatikan posisi scanner emas pada dua pilar [6, 6] di atas! Tombol aksi apa yang BENAR ditekan?',
    options: [
      'Tekan SWAP agar kedua pilar bertukar posisi',
      'Tekan tombol ULANG untuk mereset seluruh tangga',
      'Tekan NEXT karena angka yang sama tidak perlu ditukar (menjaga stabilitas urutan)',
      'Hentikan permainan karena ada angka kembar',
    ],
    correctIndex: 2,
  },
  {
    id: 'q4',
    type: 'pilgan',
    points: 20,
    prompt: '4. Apa yang terjadi jika dalam satu pass penuh tidak ada satu pun aksi SWAP yang dilakukan (swapped == false)?',
    options: [
      'Permainan mengulang lagi dari Stage 1',
      'Seluruh pilar sudah pasti terurut dan algoritma langsung selesai (Early Exit)',
      'Nyawa pemain berkurang 1 hati',
      'Pilar paling kiri dihapus dari jurang',
    ],
    correctIndex: 1,
  },
  {
    id: 'q5',
    type: 'pilgan',
    points: 20,
    prompt: '5. Mengapa pilar paling kanan di daerah aktif dikunci dengan warna biru cyan setiap kali 1 pass selesai?',
    options: [
      'Karena pilar paling kanan sudah pasti berisi nilai terbesar pada pass tersebut',
      'Agar pemain tidak bisa melihat angkanya lagi',
      'Karena pilar tersebut adalah pilar paling rendah',
      'Supaya jumlah pilar menjadi lebih sedikit',
    ],
    correctIndex: 0,
  },
];
