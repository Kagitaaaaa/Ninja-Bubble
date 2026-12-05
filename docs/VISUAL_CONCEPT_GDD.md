# Tangga Gelembung (Bubble Stairs) — Visual Concept & Game Design Document

Media pembelajaran interaktif berbasis **HTML5 + CSS + JavaScript** untuk siswa **SMK Kelas X (Informatika / PPLG / TJKT)** dengan gaya **16-bit/HD Moonlit Shinobi Pixel Art** tanpa pseudocode pada layar bermain utama.

---

## 1. Aset PNG Terpisah (Modular Layers)

Seluruh aset disimpan terpisah sebagai **`.png`** agar mudah dianimasikan di HTML5 Canvas / Phaser:

* **Latar Bersih (`1376×768` PNG)**: [bg_moonlit_dojo.png](../assets/bg/bg_moonlit_dojo.png)
* **Sprite Sheet Chibi Ninja (`4×2` Transparent PNG)**: [ninja_spritesheet.png](../assets/sprites/ninja_spritesheet.png)
* **Pilar Modular (`Transparent PNG`)**: [pillar_stone_blank.png](../assets/tiles/pillar_stone_blank.png) & [pillar_stone_locked.png](../assets/tiles/pillar_stone_locked.png)
* **Komponen UI RPG Bersih (`PNG`)**: [hud_top_left.png](../assets/ui/hud_top_left.png), [hud_top_right.png](../assets/ui/hud_top_right.png), [hud_bottom_buttons.png](../assets/ui/hud_bottom_buttons.png)

---

## 2. Visual Layar Permainan (Tanpa Pseudocode)

### Fase 1: Menyusun Tangga (`Compare & Swap`)

![UI Bersih Tanpa Pseudocode - Moonlit Shinobi Dojo](./images/concept_ui_clean.png)

* **UI Bersih & Taktil**: Kiri atas menampilkan potret Chibi Ninja + 3 hati + nama stage; kanan atas menampilkan `PASS | SWAP`, 3 slot bintang, serta tombol audio & pengaturan (**tanpa blok pseudocode**); bawah tengah menampilkan tombol **SWAP**, **NEXT**, dan **JALAN!**.
* **Mekanik Bubble Sort**: Scanner emas selalu mengunci 2 pilar bersebelahan (`j` dan `j+1`) dengan indikator angka `7 > 3`.

### Fase 2: Tangga Terurut & Ninja Melintas (`Sorted & Walk`)

![Fase Berjalan Menuju Gerbang Torii - Moonlit Shinobi Dojo](./images/concept_walking_phase.png)

* Setelah array tersusun menanjak `[2, 3, 5, 7, 8]`, puncak pilar menyala cyan-emerald dan Chibi Ninja melompat menaiki anak tangga menuju gerbang *Torii*.

---

## 3. Alur Gameplay & Animasi Karakter

```mermaid
flowchart TD
    A["Idle di tebing kiri: Array acak dimuat"] --> B["Kunai Ready: Sorot pasangan j dan j+1"]
    B --> C{"Aksi Pemain"}
    C -->|"SWAP"| D{"Apakah arr[j] > arr[j+1]?"}
    D -->|"Ya (Benar)"| E["Katana Cyan Slash + Tukar Pilar"]
    D -->|"Tidak (Salah)"| F["Screen Shake + Toast Penjelas, -1 Hati"]
    C -->|"NEXT"| G{"Apakah arr[j] <= arr[j+1]?"}
    G -->|"Ya (Benar)"| H["Geser scanner ke pasangan berikutnya"]
    G -->|"Tidak (Salah)"| F
    E --> H
    H --> I{"Akhir Pass?"}
    I -->|"Belum"| B
    I -->|"Ya"| J["Kunci pilar kanan (Locked Cyan Rim)"]
    J --> K{"Semua terurut?"}
    K -->|"Belum"| B
    K -->|"Ya"| L["Run & Hop: Ninja melompati tangga ke Torii"]
    L --> M["Victory Salute: Modal Bintang & Audio Clear"]
```

---

## 4. Kurikulum, Prompt Asset, Audio & Skill

Lihat dokumen lengkapnya di:
* **Panduan Prompt Asset PNG, Animasi, BGM/SFX, & Skill**: [ASSET_PROMPTS_AUDIO_SKILL.md](./ASSET_PROMPTS_AUDIO_SKILL.md)
* **Skill Proyek**: [`.agents/skills/guardian-pixel-bubble-html/SKILL.md`](../.agents/skills/guardian-pixel-bubble-html/SKILL.md)
