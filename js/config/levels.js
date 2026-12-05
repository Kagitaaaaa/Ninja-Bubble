/**
 * levels.js
 * 3 Stage dengan SATU latar malam bulan (moonlit) dan jarak pilar -> tebing kanan
 * yang rapat & seimbang (sama persis di Stage 1, 2, dan 3: 136px dari pusat pilar terakhir ke tepi tebing!).
 */

export const STAGES = [
  {
    id: 1,
    difficulty: 'EASY',
    badge: 'STAGE 1',
    name: 'Gerbang Bulan (Easy)',
    theme: 'moonlit',
    worldWidth: 1376,
    initialArray: [7, 3, 8, 2],
    pillarGap: 180,
    pillarStartX: 368,
    description: '4 Pilar Batu : Kuasai dasar membandingkan dua pilar bersebelahan.',
  },
  {
    id: 2,
    difficulty: 'MEDIUM',
    badge: 'STAGE 2',
    name: 'Jurang Bulan (Medium)',
    theme: 'moonlit',
    worldWidth: 1716,
    initialArray: [6, 2, 8, 4, 6, 3],
    pillarGap: 176,
    pillarStartX: 368,
    description: '6 Pilar Batu : Jurang lebih lebar! Perhatikan angka kembar (6 = 6 jangan ditukar).',
  },
  {
    id: 3,
    difficulty: 'HARD',
    badge: 'STAGE 3',
    name: 'Puncak Bulan (Hard)',
    theme: 'moonlit',
    worldWidth: 2054,
    initialArray: [9, 4, 7, 2, 8, 1, 6, 3],
    pillarGap: 174,
    pillarStartX: 368,
    description: '8 Pilar Batu : Geser kamera melintasi jurang terlebar dan susun hingga puncak!',
  },
];
