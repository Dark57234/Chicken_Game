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

  function validChoice(options, value, fallback) {
    return typeof value === "string" && Object.prototype.hasOwnProperty.call(options, value)
      ? value : fallback;
  }

  function loadLook() {
    let saved;
    try {
      saved = JSON.parse(localStorage.getItem(storageKey));
    } catch {
      // The wardrobe also works when browser storage is unavailable.
    }
    return {
      color: validChoice(colors, saved?.color, "classic"),
      outfit: validChoice(outfits, saved?.outfit, "none")
    };
  }

  const look = loadLook();
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = size;
  const spriteContext = sprite.getContext("2d");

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

  // Rebuild the tiny sprite only when the player chooses a new look.
  function paintLook() {
    const [light, middle, shadow] = colors[look.color].shades;
    spriteContext.clearRect(0, 0, size, size);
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

  function setLook(color, outfit) {
    look.color = validChoice(colors, color, "classic");
    look.outfit = validChoice(outfits, outfit, "none");
    paintLook();
    try {
      localStorage.setItem(storageKey, JSON.stringify(look));
    } catch {
      // Keep the current look for the rest of this play session.
    }
  }

  // Canvas views share the same sprite, including its scale and facing behavior.
  function draw(ctx, x, feetY, width, facing) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(x, feetY);
    ctx.scale(facing, 1);
    ctx.drawImage(sprite, -width / 2, -width, width, width);
    ctx.restore();
  }

  paintLook();
  Game.hen = { colors, outfits, getLook() { return { ...look }; }, setLook, draw };
})(window.Game);
