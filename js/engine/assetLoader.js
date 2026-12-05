/**
 * assetLoader.js
 * Pemuat terpusat untuk aset bersih Main Menu pagi, latar malam tunggal (moonlit),
 * awan animasi PNG, pilar modular, angka 0-9, dan sprite sheet Chibi Ninja.
 */

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Gagal memuat gambar: ${src}`));
    img.src = src;
  });
}

export async function loadAllGameAssets(onProgress) {
  const manifest = [
    // Backgrounds & clean foreground cliffs / bushes
    ['bg.mainMenu', './assets/bg/bg_main_menu.png'],
    ['bg.moonlitPanorama', './assets/bg/bg_moonlit_panorama.png'],
    ['bg.cliffLeft', './assets/bg/cliff_left_moonlit.png'],
    ['bg.cliffRight', './assets/bg/cliff_right_moonlit.png'],
    ['bg.fgBushes', './assets/bg/fg_bushes_moonlit.png'],

    // Animated PNG Sprite Sheets (NO waterfall FX; clouds + morning birds + night shooting star!)
    ['sprites.ninjaSheet', './assets/sprites/ninja_spritesheet.png'],
    ['sprites.cloudsMorning', './assets/sprites/fx_clouds_morning.png'],
    ['sprites.cloudsNight', './assets/sprites/fx_clouds_night.png'],
    ['sprites.birds', './assets/sprites/fx_morning_birds_sheet.png'],
    ['sprites.shootingStar', './assets/sprites/fx_shooting_star_sheet.png'],

    // Modular anti-stretch stone pillars & FX
    ['tiles.capBlank', './assets/tiles/pillar_cap_blank.png'],
    ['tiles.shaftBlank', './assets/tiles/pillar_shaft_blank.png'],
    ['tiles.capLocked', './assets/tiles/pillar_cap_locked.png'],
    ['tiles.shaftLocked', './assets/tiles/pillar_shaft_locked.png'],
    ['tiles.scanner', './assets/tiles/scanner_brackets.png'],
    ['tiles.swapArrows', './assets/tiles/icon_swap_arrows.png'],
    ['tiles.dust', './assets/tiles/fx_dust_puffs.png'],
    ['tiles.sparkles', './assets/tiles/fx_sparkles.png'],

    // Exact UI images
    ['ui.titleLogo', './assets/ui/title_ninja_bubble.png'],
    ['ui.heartFull', './assets/ui/heart_full.png'],
    ['ui.heartEmpty', './assets/ui/heart_empty.png'],
    ['ui.portrait', './assets/ui/hud_portrait_ninja.png'],
    ['ui.btnSwap', './assets/ui/btn_swap.png'],
    ['ui.btnNext', './assets/ui/btn_next.png'],
  ];

  for (let d = 0; d <= 9; d++) {
    manifest.push([`digits.${d}`, `./assets/tiles/digits/digit_${d}.png`]);
  }

  const assets = {
    bg: {},
    sprites: {},
    tiles: {},
    ui: {},
    digits: {},
  };

  let loaded = 0;
  const total = manifest.length;

  await Promise.all(
    manifest.map(async ([key, src]) => {
      const img = await loadImage(src);
      const [group, name] = key.split('.');
      if (group === 'digits') {
        assets.digits[Number(name)] = img;
      } else {
        assets[group][name] = img;
      }
      loaded += 1;
      if (onProgress) onProgress(loaded / total);
    })
  );

  return assets;
}
