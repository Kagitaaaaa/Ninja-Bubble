/**
 * materiSlides.js
 * Konten 4 Slide Gulungan Ninja Vertikal Materi Bubble Sort (SMK Kelas X)
 * beserta skrip demo animasi otomatis untuk Slide 3.
 */

export const MATERI_SLIDES = [
  {
    id: 1,
    title: 'Slide 1/4 : Pengenalan Bubble Sort',
    subtitle: 'Apa itu algoritma Bubble Sort?',
    paragraphs: [
      'Bubble Sort adalah algoritma pengurutan (sorting) sederhana yang membandingkan dua elemen bersebelahan secara berulang dari kiri ke kanan.',
      'Jika elemen di sebelah kiri lebih besar daripada sebelah kanan (untuk urutan menanjak), keduanya ditukar (SWAP). Jika sudah urut atau bernilai sama, cukup lewati (SKIP).',
      'Seperti gelembung udara di dalam air yang naik ke permukaan, angka terbesar akan perlahan "menggelembung" ke posisi paling kanan pada setiap putaran (pass).',
    ],
    bullets: [
      'Bandingkan pasangan bersebelahan: indeks j dan j + 1.',
      'Setiap selesai 1 pass penuh, 1 pilar paling kanan pasti berada di posisi akhir dan terkunci.',
      'Ulangi pass berikutnya hingga seluruh tangga tersusun rapi dari rendah ke tinggi!',
    ],
  },
  {
    id: 2,
    title: 'Slide 2/4 : Analogi & Contoh Sehari-hari',
    subtitle: 'Membayangkan Bubble Sort dalam kehidupan nyata',
    paragraphs: [
      'Bayangkan kamu diminta merapikan barisan teman saat upacara dari yang paling pendek ke paling tinggi:',
      'Kamu cukup mengecek dua siswa yang berdiri bersebelahan mulai dari barisan paling depan. Jika siswa kiri lebih tinggi dari kanan, minta mereka bertukar tempat.',
      'Dalam game ini, setiap pilar batu memiliki angka ketinggian. Chibi Ninja hanya bisa melompat menyeberangi jurang jika tangga batu tersusun menanjak dari kiri ke kanan!',
    ],
    bullets: [
      'Contoh awal: [7, 3, 8, 2]',
      'Cek (7, 3) -> 7 > 3, maka SWAP menjadi [3, 7, 8, 2]',
      'Cek (7, 8) -> 7 <= 8, maka SKIP',
      'Cek (8, 2) -> 8 > 2, maka SWAP menjadi [3, 7, 2, 8] (angka 8 terkunci di kanan!)',
    ],
  },
  {
    id: 3,
    title: 'Slide 3/4 : Contoh Pemakaian (Demo Otomatis)',
    subtitle: 'Perhatikan bagaimana scanner emas menguji pilar batu secara otomatis',
    type: 'animated_demo',
    demoInitialArray: [7, 3, 8, 2],
    demoSteps: [
      { array: [7, 3, 8, 2], j: 0, lockedFrom: 4, action: 'CEK', text: 'Pass 1: Scanner memeriksa pilar 7 dan 3. Karena 7 > 3...' },
      { array: [3, 7, 8, 2], j: 0, lockedFrom: 4, action: 'SWAP', text: 'Tekan SWAP! Pilar 7 dan 3 bertukar posisi.' },
      { array: [3, 7, 8, 2], j: 1, lockedFrom: 4, action: 'SKIP', text: 'Scanner geser: 7 <= 8 sudah benar, tekan SKIP.' },
      { array: [3, 7, 8, 2], j: 2, lockedFrom: 4, action: 'CEK', text: 'Scanner memeriksa 8 dan 2. Karena 8 > 2...' },
      { array: [3, 7, 2, 8], j: 2, lockedFrom: 3, action: 'SWAP', text: 'Tekan SWAP! Akhir Pass 1: angka 8 terbesar terkunci biru cyan!' },
      { array: [3, 7, 2, 8], j: 0, lockedFrom: 3, action: 'SKIP', text: 'Pass 2: Cek 3 <= 7 -> SKIP.' },
      { array: [3, 2, 7, 8], j: 1, lockedFrom: 2, action: 'SWAP', text: 'Cek 7 > 2 -> SWAP! Sekarang 7 ikut terkunci.' },
      { array: [2, 3, 7, 8], j: 0, lockedFrom: 0, action: 'DONE', text: 'Pass 3: Cek 3 > 2 -> SWAP! Semua pilar [2, 3, 7, 8] terurut sempurna!' },
    ],
  },
  {
    id: 4,
    title: 'Slide 4/4 : Pseudocode & Penjelasan Tiap Baris',
    subtitle: 'Menghubungkan permainan dengan kode program',
    codeLines: [
      'for i = 0 to n - 2:',
      '    swapped = false',
      '    for j = 0 to n - 2 - i:',
      '        if tangga[j] > tangga[j + 1]:',
      '            tukar(tangga[j], tangga[j + 1])',
      '            swapped = true',
      '    if not swapped:',
      '        break',
    ],
    explanations: [
      'Baris 1 (for i): Mengatur jumlah pass dari 0 hingga n - 2.',
      'Baris 2 (swapped = false): Penanda apakah ada pertukaran dalam 1 pass ini.',
      'Baris 3 (for j): Menggeser scanner dari kiri sampai batas sebelum pilar terkunci (n - 2 - i).',
      'Baris 4 (if tangga[j] > tangga[j+1]): Syarat SWAP. Jika sama atau lebih kecil, lakukan SKIP.',
      'Baris 5-6 (tukar & swapped = true): Menukar dua pilar dan mencatat adanya pertukaran.',
      'Baris 7-8 (if not swapped: break): Fitur Early Exit! Jika 1 pass penuh tanpa SWAP, barisan sudah terurut dan langsung selesai.',
    ],
  },
];
