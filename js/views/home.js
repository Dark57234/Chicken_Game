/* The cottage chest opens the wardrobe and inventory. */
(function (Game) {
  // Options you do not own yet are shown locked. Pulls unlock them.
  function choices(name, kind, options, selected) {
    return Object.entries(options).map(function ([id, option]) {
      const owned = Game.logic.owns(kind, id);
      let swatch = "";
      if (option.shades) swatch = `<span class="feather-swatch" style="background-color: ${option.shades[0]}"></span>`;
      else if (option.src) swatch = `<img class="skin-thumb" src="${option.src}" alt="">`;
      const label = owned ? option.name : `🔒 ${option.name}`;
      return `<label class="wardrobe-choice${owned ? "" : " locked"}">
        <input type="radio" name="${name}" value="${id}" ${id === selected ? "checked" : ""} ${owned ? "" : "disabled"}>
        <span>${swatch}${label}</span>
      </label>`;
    }).join("");
  }

  let cleanup;

  Game.views.home = {
    unmount() { cleanup?.(); },
    render(root) {
      const look = Game.hen.getLook();
      const inventory = Game.logic.getInventory();
      root.innerHTML = `
        <section class="room" aria-label="Lil Hen's cabin">
          <div class="cottage-scene" tabindex="-1" aria-label="Cottage floor">
            <img class="cottage-art" src="Images/CozyPixelChickenCottage.png" alt="" draggable="false">
            <button class="cottage-chest" id="chest" type="button"
                    aria-label="Open chest" aria-haspopup="dialog" aria-controls="cottage-wardrobe">
              <span>Open chest</span>
            </button>
            <span class="cottage-shadow" aria-hidden="true"></span>
            <canvas class="cottage-hen" width="100" height="100" aria-hidden="true"></canvas>
          </div>

          <dialog class="chest-dialog" id="cottage-wardrobe" aria-labelledby="wardrobe-title">
            <header class="chest-heading">
              <img src="Images/PixelArtTreasureChestIcon.png" alt="">
              <h2 id="wardrobe-title">Lil Hen's Wardrobe</h2>
              <button class="btn" id="close-chest" type="button" autofocus>Done</button>
            </header>
            <section class="wardrobe" aria-label="Customize Lil Hen">
              <div class="hen-portrait">
                <canvas width="120" height="120" aria-hidden="true"></canvas>
              </div>
              <div class="wardrobe-options">
                <fieldset>
                  <legend>Feather color</legend>
                  <div class="wardrobe-choices">${choices("color", "colors", Game.hen.colors, look.color)}</div>
                </fieldset>
                <fieldset>
                  <legend>Outfit</legend>
                  <div class="wardrobe-choices">${choices("outfit", "outfits", Game.hen.outfits, look.outfit)}</div>
                </fieldset>
                <fieldset>
                  <legend>Skin</legend>
                  <div class="wardrobe-choices">${choices("skin", "skins", Game.hen.skins, look.skin)}</div>
                </fieldset>
              </div>
            </section>
            <section class="inventory-panel" aria-labelledby="inventory-title">
              <h3 class="panel-title" id="inventory-title">Inventory</h3>
              <ul>${inventory.map(function (item) {
                return `<li>${item.icon} ${item.name} ×${item.qty}</li>`;
              }).join("")}</ul>
            </section>
          </dialog>

          <div class="cottage-controls">
            <span>Walk with WASD or arrows. Tap the bed, nest or crate to jump onto it.</span>
            <button class="btn" id="jump" type="button">Jump <kbd>Space</kbd></button>
          </div>
        </section>`;

      const chest = root.querySelector("#chest");
      const dialog = root.querySelector("#cottage-wardrobe");
      const preview = root.querySelector(".hen-portrait canvas");
      const cabinHen = root.querySelector(".cottage-hen");
      const wardrobe = root.querySelector(".wardrobe-options");

      function drawHen(canvas) {
        const ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        // Fit the sprite inside the canvas, keeping its proportions (skins can be taller than wide).
        const width = Math.min(canvas.width, canvas.height / Game.hen.aspect());
        Game.hen.draw(ctx, canvas.width / 2, canvas.height, width, 1);
      }

      // Feet use a 400 by 400 grid so the floor and bed line up at every size.
      const size = 400;
      // Each piece has a footprint on the floor and a height above it.
      const bed = { left: 51, right: 138, back: 231, front: 310, height: 47 };
      const trunk = { left: 145, right: 225, back: 231, front: 251, height: 49 };
      const nest = { left: 225, right: 292, back: 231, front: 251, height: 33 };
      const crate = { left: 292, right: 349, back: 231, front: 251, height: 53 };
      const furniture = [bed, trunk, nest, crate];

      function surfaceAt(x, y) {
        return furniture.find(function (piece) {
          return x >= piece.left && x < piece.right && y >= piece.back && y < piece.front;
        });
      }

      let height = 0;
      let velocity = 0;
      let airborne = false;
      let destination = null;
      let chestArmed = true;
      const walker = Game.walker.create({
        x: 264, y: 295, speed: 125,
        isPaused: function () { return dialog.open; },
        hitsSolid: function (x, y) {
          if (x < 51 || x > 348 || y < 231 || y > 352) return true;
          const piece = surfaceAt(x, y);
          if (!piece) return y < 251;
          return height < piece.height;
        }
      });
      const hen = walker.hen;
      let last = performance.now();
      let frame;

      function jump() {
        if (dialog.open || airborne) return;
        velocity = 475;
        airborne = true;
      }

      function openChest() {
        chestArmed = false;
        destination = null;
        walker.stop();
        dialog.showModal();
      }

      function updateChest() {
        const dx = Math.max(trunk.left - hen.x, hen.x - trunk.right, 0);
        const distance = Math.hypot(dx, Math.max(0, hen.y - trunk.front));
        if (distance > 34) chestArmed = true;
        if (chestArmed && !airborne && distance < 21 &&
            (height === 0 || surfaceAt(hen.x, hen.y) === trunk)) openChest();
      }

      // Resolve walking and jump height together so furniture can act as a landing surface.
      function updateMovement(dt) {
        if (walker.keys.size) destination = null;
        if (destination) {
          const distance = Math.hypot(destination.x - hen.x, destination.y - hen.y);
          if (distance < 2) destination = null;
          else {
            const piece = destination.piece;
            const dx = Math.max(piece.left - hen.x, hen.x - piece.right, 0);
            const dy = Math.max(0, hen.y - piece.front);
            if (Math.hypot(dx, dy) < 32 && height < piece.height) jump();
            walker.setTarget(destination);
          }
        }
        walker.update(dt);
        const floor = surfaceAt(hen.x, hen.y)?.height || 0;
        if (height > floor) airborne = true;
        if (airborne) {
          const gravity = 1700;
          height += velocity * dt - gravity * dt * dt / 2;
          velocity -= gravity * dt;
          if (height <= floor && velocity <= 0) {
            height = floor;
            velocity = 0;
            airborne = false;
          }
        }
        const bob = !airborne && hen.moving ? Math.abs(Math.sin(hen.t * 14)) * 4 : 0;
        shadow.style.left = cabinHen.style.left = hen.x / size * 100 + "%";
        shadow.style.top = (hen.y - floor) / size * 100 + "%";
        cabinHen.style.top = (hen.y - height - bob) / size * 100 + "%";
        cabinHen.style.transform = "translate(-50%, -95%) scaleX(" + hen.facing + ")";
        updateChest();
      }

      function onKeyDown(event) {
        if (dialog.open || event.code !== "Space" || event.target.closest("button")) return;
        event.preventDefault();
        if (!event.repeat) jump();
      }

      function animate(now) {
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        if (!dialog.open) updateMovement(dt);
        frame = requestAnimationFrame(animate);
      }

      const scene = root.querySelector(".cottage-scene");
      const shadow = root.querySelector(".cottage-shadow");
      const jumpButton = root.querySelector("#jump");

      scene.onclick = function (event) {
        if (chest.contains(event.target) || dialog.open) return;
        const rect = scene.getBoundingClientRect();
        const x = Math.max(51, Math.min(348, (event.clientX - rect.left) / rect.width * size));
        const y = (event.clientY - rect.top) / rect.height * size;
        const piece = furniture.find(function (item) {
          return x >= item.left && x < item.right && y >= item.back - item.height - 20 && y < item.front;
        });
        destination = null;
        if (piece) {
          destination = {
            x: Math.max(piece.left + 4, Math.min(piece.right - 4, x)),
            y: Math.max(piece.back + 4, Math.min(piece.front - 6, y + piece.height)),
            piece
          };
          walker.setTarget(destination);
        } else {
          walker.setTarget({ x, y: Math.max(x < bed.right ? bed.front : 251, Math.min(352, y)) });
        }
        scene.focus({ preventScroll: true });
      };
      jumpButton.onclick = jump;
      walker.attach();
      window.addEventListener("keydown", onKeyDown);
      scene.focus({ preventScroll: true });
      frame = requestAnimationFrame(animate);

      // Redraw when a skin picture finishes loading.
      const onHenLook = function () { drawHen(preview); drawHen(cabinHen); };
      document.addEventListener("hen-look", onHenLook);
      cleanup = function () {
        cancelAnimationFrame(frame);
        walker.detach();
        window.removeEventListener("keydown", onKeyDown);
        document.removeEventListener("hen-look", onHenLook);
      };

      chest.onclick = openChest;
      dialog.onclose = function () { scene.focus({ preventScroll: true }); };
      root.querySelector("#close-chest").onclick = function () { dialog.close(); };
      wardrobe.addEventListener("change", function () {
        Game.hen.setLook(
          wardrobe.querySelector('[name="color"]:checked').value,
          wardrobe.querySelector('[name="outfit"]:checked').value,
          wardrobe.querySelector('[name="skin"]:checked').value
        );
        drawHen(preview);
        drawHen(cabinHen);
      });
      drawHen(preview);
      drawHen(cabinHen);
    }
  };
})(window.Game);
