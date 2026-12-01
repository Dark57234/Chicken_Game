/**
 * views/town.js – Main Town (walkable overworld).
 * Uses Images/Main_Town.png as the map and Images/OriChicken.png as the player.
 *
 * - The map is drawn zoomed in (pixel-art, no smoothing) with a camera that
 *   follows the chicken sideways and is locked vertically, so the cloud bank
 *   at the bottom of the image (it hides content that is still to come) is
 *   never visible.
 * - Houses and other props are solid; walking up to a door opens a pop-up.
 *   Most doors say "you can't get in"; the cottage marked HOME_HOUSE leads to
 *   the Home screen.
 * - The right-hand road leads directly into the quest.
 *
 * All coordinates below are in MAP pixels (the source image is 480 x 320).
 * The chicken's position is its FEET point.
 */
(function (Game) {
  const MAP_W = 480;
  const VIEW_W = 320;       // how many map pixels fit across the screen (zoom)
  const VIEW_H = 163;       // map rows shown; clouds start at ~row 166, so never reveal them
  const SPEED = 62;         // map px per second
  const SPRITE = 16;        // chicken is drawn 16 x 16 map px (source is 20 x 20)
  const HALF_FOOT = 4;      // half width of the chicken's collision box

  const HOME_HOUSE = "cottageW";   // the one house you can enter (leads to Home screen)

  // Solid things the chicken can't walk through: [x1, y1, x2, y2]
  const SOLIDS = [
    [40, 28, 78, 52],     // north-west cottage
    [80, 38, 92, 52],     // signpost
    [178, 32, 232, 74],   // red shop
    [255, 48, 295, 76],   // market stall
    [310, 28, 350, 58],   // north-east cottage
    [42, 93, 82, 122],    // west cottage
    [36, 108, 58, 130],   // fence by the west cottage
    [90, 106, 110, 120],  // clothes line
    [90, 82, 105, 104],   // tree
    [196, 116, 240, 134],  // chicken statue
    [365, 125, 405, 154], // east cottage
    // forest border
    [0, 0, 480, 24],
    [0, 0, 24, 100],
    [0, 100, 40, 200],
    [440, 0, 480, 96],
    [440, 140, 480, 200]
  ];

  // Doors / interaction zones (the patch of ground in front of each door)
  const ZONES = [
    { id: "cottageNW", name: "Rose Cottage",    rect: [60, 52, 74, 60],    kind: "house" },
    { id: "shop",      name: "Corner Shop",     rect: [198, 74, 214, 82],  kind: "house" },
    { id: "stall",     name: "Market Stall",    rect: [262, 76, 288, 84],  kind: "house" },
    { id: "cottageNE", name: "Teal Cottage",    rect: [330, 58, 346, 66],  kind: "house" },
    { id: "cottageW",  name: "Your Cottage",    rect: [62, 122, 78, 130],  kind: "house" },
    { id: "cottageE",  name: "Riverside House", rect: [370, 154, 388, 160], kind: "house" },
    { id: "quest",     name: "Quest",           rect: [440, 98, 456, 140], kind: "quest" }
  ];

  const BOUNDS = { minX: 20, maxX: 458, minY: 26, maxY: 160 };

  // Images are loaded once and shared
  const townImg = new Image(); townImg.src = "Images/Main_Town.png";
  const henImg = new Image();  henImg.src = "Images/OriChicken.png";

  let cleanup = null; // tears down the previous render's loop + listeners

  const hitsSolid = (x, y) => {
    const l = x - HALF_FOOT, r = x + HALF_FOOT, t = y - 2, b = y;
    if (l < BOUNDS.minX || r > BOUNDS.maxX || b < BOUNDS.minY || b > BOUNDS.maxY) return true;
    return SOLIDS.some(([x1, y1, x2, y2]) => r > x1 && l < x2 && b > y1 && t < y2);
  };
  const zoneAt = (x, y) =>
    ZONES.find(z => x >= z.rect[0] && x <= z.rect[2] && y >= z.rect[1] && y <= z.rect[3]);

  Game.views.town = {
    unmount() { cleanup?.(); },
    render(root) {
      if (cleanup) cleanup();

      root.innerHTML = `
        <section class="town" aria-label="Main Town">
          <canvas class="town-canvas" tabindex="0"></canvas>
          <div class="town-popup hidden" role="dialog" aria-modal="true">
            <div class="town-popup-card">
              <h2 id="town-popup-title"></h2>
              <p id="town-popup-text"></p>
              <button class="btn" id="town-popup-ok">OK</button>
            </div>
          </div>
        </section>`;

      const wrap = root.querySelector(".town");
      const canvas = root.querySelector("canvas");
      const ctx = canvas.getContext("2d");
      const popup = root.querySelector(".town-popup");
      const titleEl = root.querySelector("#town-popup-title");
      const textEl = root.querySelector("#town-popup-text");
      const okBtn = root.querySelector("#town-popup-ok");

      const walker = Game.walker.create({
        x: 215, y: 150, speed: SPEED, hitsSolid,
        isPaused: () => !popup.classList.contains("hidden")
      });
      const hen = walker.hen;
      walker.attach();
      let activeZone = null;
      let popupAction = null;
      let scale = 3, viewW = 960, viewH = 489;
      let running = true, last = performance.now();

      function resize() {
        viewW = Math.max(280, wrap.parentElement.clientWidth);
        scale = viewW / VIEW_W;
        viewH = Math.round(VIEW_H * scale);
        const dpr = window.devicePixelRatio || 1;
        canvas.style.width = viewW + "px";
        canvas.style.height = viewH + "px";
        canvas.width = Math.round(viewW * dpr);
        canvas.height = Math.round(viewH * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.imageSmoothingEnabled = false;
      }

      function showPopup(title, text, okLabel, action) {
        titleEl.textContent = title;
        textEl.textContent = text;
        okBtn.textContent = okLabel || "OK";
        popupAction = action || null;
        popup.classList.remove("hidden");
        okBtn.focus();
        walker.stop();
      }
      function closePopup() {
        popup.classList.add("hidden");
        const a = popupAction; popupAction = null;
        canvas.focus();
        if (a) a();
      }
      okBtn.onclick = closePopup;
      popup.addEventListener("click", e => { if (e.target === popup) closePopup(); });

      function enterZone(z) {
        if (z.kind === "quest") {
          Game.navigate("battle");
        } else if (z.id === HOME_HOUSE) {
          showPopup(z.name, "Home sweet home! Heading inside…", "Go inside",
            () => Game.navigate("home"));
        } else {
          showPopup(z.name, "You can't access this house.");
        }
      }

      function update(dt) {
        walker.update(dt);

        const z = zoneAt(hen.x, hen.y);
        if (!z) activeZone = null;
        else if (activeZone !== z.id) { activeZone = z.id; enterZone(z); }
      }

      function draw(now) {
        const camX = Math.max(0, Math.min(MAP_W - VIEW_W, hen.x - VIEW_W / 2));
        ctx.clearRect(0, 0, viewW, viewH);
        if (!townImg.naturalWidth) return;
        ctx.drawImage(townImg, camX, 0, VIEW_W, VIEW_H, 0, 0, viewW, viewH);

        // little "Quest" signpost hint at the end of the right-hand path
        const bob = Math.sin(now / 300) * 1.5;
        ctx.font = `bold ${Math.round(4.2 * scale)}px "Trebuchet MS", sans-serif`;
        ctx.textAlign = "right";
        ctx.lineWidth = Math.max(2, scale * 0.9); ctx.lineJoin = "round";
        ctx.strokeStyle = "#1f2430"; ctx.fillStyle = "#fff";
        ctx.strokeText("Quest ▶", (438 - camX) * scale, (98 + bob) * scale);
        ctx.fillText("Quest ▶", (438 - camX) * scale, (98 + bob) * scale);

        // chicken: shadow, then sprite (bobs while walking, flips to face left)
        const px = (hen.x - camX) * scale, py = hen.y * scale;
        ctx.fillStyle = "rgba(0,0,0,.22)";
        ctx.beginPath();
        ctx.ellipse(px, py, 6 * scale, 2 * scale, 0, 0, Math.PI * 2);
        ctx.fill();
        const hop = hen.moving ? Math.abs(Math.sin(hen.t * 14)) * 2 : 0;
        const w = SPRITE * scale;
        ctx.save();
        ctx.translate(px, py - hop * scale);
        ctx.scale(hen.facing, 1);
        // sprite's visible pixels end ~1px above its bottom edge; nudge so feet sit on the point
        if (henImg.naturalWidth) ctx.drawImage(henImg, -w / 2, -w + scale, w, w);
        ctx.restore();
      }

      function loop(now) {
        if (!running) return;
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        update(dt);
        if (!running) return;
        draw(now);
        requestAnimationFrame(loop);
      }

      function onCanvasClick(e) {
        const r = canvas.getBoundingClientRect();
        const camX = Math.max(0, Math.min(MAP_W - VIEW_W, hen.x - VIEW_W / 2));
        walker.setTarget({
          x: camX + (e.clientX - r.left) / scale,
          y: (e.clientY - r.top) / scale
        });
      }

      window.addEventListener("resize", resize);
      canvas.addEventListener("click", onCanvasClick);

      cleanup = () => {
        running = false;
        walker.detach();
        window.removeEventListener("resize", resize);
        cleanup = null;
      };

      resize();
      requestAnimationFrame(t => { last = t; loop(t); });
    }
  };
})(window.Game);
