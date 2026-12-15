/* Lil Hen uses the original pixel art with separate colors for the feathers. */
(function (Game) {
  const size = 20;
  const storageKey = "chicken-town.lil-hen";
  const henPixels = [
    "....................",
    "....................",
    "............oo......",
    "...........odro.....",
    "...........odrro....",
    "............oodro...",
    "...........omoooo...",
    "...........ollllmo..",
    ".....oo....ollelmo..",
    "....olloo..ollemyyo.",
    "....olmlloomlllloo..",
    ".....osmlllllllllmo.",
    "....omloomllllllllo.",
    "....osmollllolmlmlo.",
    ".....omooooommlmlmo.",
    "......osssmmmmmmso..",
    ".......oosommmsoo...",
    ".........osooooo....",
    ".........osyooyo....",
    "...................."
  ];
  // Feather colors go from highlight to shadow. The beak, feet, and eye keep their colors.
  const colors = {
    classic: { name: "Classic", shades: ["#faede1", "#e8cdac", "#8c6538"] },
    golden: { name: "Golden", shades: ["#ffdb78", "#e7a447", "#a7692c"] },
    rose: { name: "Rosy", shades: ["#ffc2d1", "#e787a7", "#a94971"] },
    lavender: { name: "Lavender", shades: ["#e8d3ff", "#bea0e6", "#8059ac"] },
    mint: { name: "Mint", shades: ["#bdf5cf", "#78cb9f", "#3e8969"] }
  };
  const outfits = {
    none: { name: "No outfit" },
    straw: {
      name: "Straw hat",
      x: 8, y: 1, coversComb: true,
      palette: { o: "#66401f", l: "#ffe49a", m: "#d6a24d", b: "#9e4835" },
      pixels: ["...oooo...", "..ollmmo..", "..olmmmo..", ".obbbbbbo.", "olllllmmmo", ".oooooooo."]
    },
    scarf: {
      name: "Blue scarf",
      x: 9, y: 10,
      palette: { o: "#26466a", l: "#9de5fa", m: "#428cbd" },
      pixels: ["..o...oo", ".olooomo", "olllmmo.", "oomooo..", ".omo....", ".oo....."]
    },
    crown: {
      name: "Gold crown",
      x: 9, y: 0, coversComb: true,
      palette: { o: "#704119", l: "#fff096", m: "#efb741", g: "#de5075" },
      pixels: ["....o....", "o..olo..o", "loolmlool", "ollmgmllo", ".ommmmmo.", ".ooooooo."]
    }
  };
  // Full-body skins replace the pixel hen with a picture. Skins are pull prizes.
  const skins = {
    none: { name: "Default" },
    bone: { name: "Bone Hen", src: "Images/Bone_Hen.png" }
  };

  function validChoice(options, value, fallback) {
    return typeof value === "string" && Object.prototype.hasOwnProperty.call(options, value)
      ? value : fallback;
  }

  // A choice counts only if it exists and the player owns it (see Game.logic.owns).
  function choose(kind, options, value, fallback) {
    const id = validChoice(options, value, fallback);
    return Game.logic.owns(kind, id) ? id : fallback;
  }

  function loadLook() {
    let saved;
    try {
      saved = JSON.parse(localStorage.getItem(storageKey));
    } catch {
      // The wardrobe also works when browser storage is unavailable.
    }
    return {
      color: choose("colors", colors, saved?.color, "classic"),
      outfit: choose("outfits", outfits, saved?.outfit, "none"),
      skin: choose("skins", skins, saved?.skin, "none")
    };
  }

  const look = loadLook();
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = size;
  const spriteContext = sprite.getContext("2d");

  // Skin pictures load once. When one finishes loading, the views redraw the hen.
  const skinImages = {};
  function skinImage(id) {
    if (!skinImages[id]) {
      const img = new Image();
      img.onload = function () {
        if (look.skin !== id) return;
        paintLook();
        document.dispatchEvent(new Event("hen-look"));
      };
      img.src = skins[id].src;
      skinImages[id] = img;
    }
    return skinImages[id];
  }

  function paintPixels(rows, palette, left, top) {
    rows.forEach(function (row, y) {
      for (let x = 0; x < row.length; x++) {
        const color = palette[row[x]];
        if (color) {
          spriteContext.fillStyle = color;
          spriteContext.fillRect(left + x, top + y, 1, 1);
        }
      }
    });
  }

  // Rebuild the sprite only when the player chooses a new look.
  function paintLook() {
    const skin = skins[look.skin];
    if (skin.src) {
      const img = skinImage(look.skin);
      if (!img.complete || !img.naturalWidth) return; // onload paints it later
      sprite.width = img.naturalWidth;
      sprite.height = img.naturalHeight;
      spriteContext.drawImage(img, 0, 0);
      return;
    }
    sprite.width = sprite.height = size;
    const [light, middle, shadow] = colors[look.color].shades;
    paintPixels(henPixels, {
      o: "#534015", l: light, m: middle, s: shadow,
      r: "#d8191b", y: "#fad000", d: "#a31114", e: "#000000"
    }, 0, 0);

    const outfit = outfits[look.outfit];
    if (outfit.pixels) {
      if (outfit.coversComb) spriteContext.clearRect(0, 0, size, 6);
      paintPixels(outfit.pixels, outfit.palette, outfit.x, outfit.y);
    }
  }

  // Validate each choice before repainting and saving the shared character.
  function setLook(color, outfit, skin) {
    look.color = choose("colors", colors, color, "classic");
    look.outfit = choose("outfits", outfits, outfit, "none");
    look.skin = choose("skins", skins, skin, "none");
    paintLook();
    try {
      localStorage.setItem(storageKey, JSON.stringify(look));
    } catch {
      // Keep the current look for the rest of this play session.
    }
  }

  // Canvas views share the same sprite, including its scale and facing behavior.
  // The height follows the sprite's shape, so skin pictures keep their proportions.
  function draw(ctx, x, feetY, width, facing) {
    const height = width * sprite.height / sprite.width;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(x, feetY);
    ctx.scale(facing, 1);
    ctx.drawImage(sprite, -width / 2, -height, width, height);
    ctx.restore();
  }

  Object.keys(skins).forEach(function (id) { if (skins[id].src) skinImage(id); });
  paintLook();
  Game.hen = {
    colors, outfits, skins,
    getLook() { return { ...look }; },
    setLook, draw,
    aspect() { return sprite.height / sprite.width; }
  };
})(window.Game);
