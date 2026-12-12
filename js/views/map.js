/**
 * views/map.js – World map screen.
 * Draws Images/World_Map.png (480 x 300 pixel art) and lets Lil Hen walk the
 * road between stops: Chicken Town -> Whispering Forest -> The Clouds -> Cloud Palace.
 *
 * - Click a stop (or press A/D, the left/right arrows) to walk there along the road.
 *   The chicken passes through every stop in between, like an overworld map.
 * - Press Enter / E (or the button in the card) to use the stop you're standing on:
 *   the town opens the walkable town, the forest offers the quest.
 * - The clouds and palace stay locked until the forest quest has been won.
 * - The clouds stop opens Game.views.clouds (the cloud map) once that view exists.
 *
 * Positions come from Game.logic (stubs.js) in MAP pixels; the canvas scales them.
 */
(function (Game) {
  const MAP_W = 480, MAP_H = 300;
  const SPEED = 70;   // map px per second along the road
  const SPRITE = 16;  // chicken size in map px (same as the town)

  const mapImg = new Image();
  mapImg.src = "Images/World_Map.png";

  let cleanup = null;

  // Turn the road into segments with running distance so we can walk by distance.
  function buildRoad(points) {
    let total = 0;
    const pts = points.map((p, i) => {
      if (i > 0) total += Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y);
      return { ...p, s: total };
    });
    return { pts, length: total };
  }
  function pointAt(road, s) {
    const pts = road.pts;
    s = Math.max(0, Math.min(road.length, s));
    for (let i = 1; i < pts.length; i++) {
      if (s <= pts[i].s) {
        const a = pts[i - 1], b = pts[i];
        const t = (s - a.s) / ((b.s - a.s) || 1);
        return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, dir: Math.sign(b.x - a.x) || 1 };
      }
    }
    const last = pts[pts.length - 1];
    return { x: last.x, y: last.y, dir: 1 };
  }

  Game.views.map = {
    unmount() { cleanup?.(); },
    render(root) {
      if (cleanup) cleanup();

      const road = buildRoad(Game.logic.getMapPath());
      const stopS = id => road.pts.find(p => p.loc === id).s;
      let locs = Game.logic.getLocations();
      if (!locs.some(l => l.id === Game.state.location)) Game.state.location = "town";

      root.innerHTML = `
        <section class="map" aria-label="World map">
          <canvas class="map-canvas" aria-hidden="true"></canvas>
          <div class="map-nodes"></div>
          <div class="map-card" aria-live="polite">
            <h2 class="map-card-title"></h2>
            <p class="map-card-text"></p>
            <div class="map-card-actions">
              <button class="btn map-action" type="button"></button>
              <span class="map-hint">Click a stop or use <kbd>A</kbd>/<kbd>D</kbd> to walk · <kbd>Enter</kbd> to go in</span>
            </div>
          </div>
        </section>`;

      const wrap = root.querySelector(".map");
      const canvas = root.querySelector(".map-canvas");
      const ctx = canvas.getContext("2d");
      const nodesEl = root.querySelector(".map-nodes");
      const cardTitle = root.querySelector(".map-card-title");
      const cardText = root.querySelector(".map-card-text");
      const actionBtn = root.querySelector(".map-action");

      // The chicken lives at a distance `s` along the road.
      let s = stopS(Game.state.location);
      let targetS = s;
      let targetId = null;     // stop we're walking to
      let facing = 1, walkT = 0;
      let scale = 2, running = true, last = performance.now();

      const currentStop = () => targetId ? null : locs.find(l => l.id === Game.state.location);

      function renderNodes() {
        nodesEl.innerHTML = locs.map(loc => {
          const here = !targetId && loc.id === Game.state.location;
          const heading = loc.id === targetId;
          return `<button class="map-node${here ? " current" : ""}${heading ? " heading" : ""}${loc.locked ? " locked" : ""}${loc.labelBelow ? " below" : ""}"
                    type="button" data-loc="${loc.id}"
                    style="left:${(loc.x / MAP_W) * 100}%;top:${(loc.y / MAP_H) * 100}%"
                    ${here ? 'aria-current="location"' : ""}
                    aria-label="${loc.name}${loc.locked ? " (locked)" : ""}${here ? " (you are here)" : ""}">
                    <span class="map-node-label">${loc.locked ? "🔒 " : ""}<span class="long">${loc.name}</span><span class="short">${loc.short}</span></span>
                    <span class="map-node-pin" aria-hidden="true"></span>
                  </button>`;
        }).join("");
      }

      function renderCard() {
        const target = targetId && locs.find(l => l.id === targetId);
        const stop = target || currentStop();
        cardTitle.textContent = target ? `Walking to ${target.name}…` : stop.name;
        cardText.textContent = stop.blurb;
        actionBtn.hidden = !!target || !stop.action;
        actionBtn.textContent = stop.action || "";
      }

      function refresh() { locs = Game.logic.getLocations(); renderNodes(); renderCard(); }

      function walkTo(id) {
        if (Game.ui.promptOpen()) return;
        const loc = locs.find(l => l.id === id);
        if (!loc) return;
        if (loc.locked) { Game.ui.toast(Game.logic.travelTo(id).error); return; }
        if (id === Game.state.location && !targetId) { useStop(); return; }
        targetId = id;
        targetS = stopS(id);
        refresh();
      }

      function arrive() {
        const r = Game.logic.travelTo(targetId);
        targetId = null;
        if (!r.ok) Game.ui.toast(r.error);
        refresh();
      }

      // Step to the neighbouring stop in road order (-1 = west, +1 = east).
      function stepStop(dir) {
        const from = targetId || Game.state.location;
        const i = locs.findIndex(l => l.id === from);
        const next = locs[i + dir];
        if (next) walkTo(next.id);
      }

      function useStop() {
        const stop = currentStop();
        if (!stop || !stop.action) return;
        if (stop.id === "town") Game.navigate("town");
        else if (stop.id === "forest") Game.ui.offerQuest();
        else if (stop.id === "palace") Game.ui.toast("Nobody answers… the Cloud Palace opens in a future update.");
        else if (stop.id === "clouds") {
          // Hook for the cloud map: register Game.views.clouds and this opens it.
          if (Game.views.clouds) Game.navigate("clouds");
          else Game.ui.toast("The cloud map is coming soon!");
        }
      }

      nodesEl.addEventListener("click", e => {
        const btn = e.target.closest(".map-node");
        if (btn) walkTo(btn.dataset.loc);
      });
      actionBtn.onclick = useStop;

      function onKey(e) {
        if (Game.ui.promptOpen() || e.altKey || e.ctrlKey || e.metaKey) return;
        const k = e.key;
        if (k === "ArrowLeft" || k === "a" || k === "A") { stepStop(-1); e.preventDefault(); }
        else if (k === "ArrowRight" || k === "d" || k === "D") { stepStop(1); e.preventDefault(); }
        else if ((k === "Enter" || k === "e" || k === "E") && !e.target.closest?.("button, input, textarea, select")) {
          useStop(); e.preventDefault();
        }
      }

      function resize() {
        const w = wrap.clientWidth || 480;
        const h = Math.round(w * MAP_H / MAP_W);
        scale = w / MAP_W;
        const dpr = window.devicePixelRatio || 1;
        canvas.style.width = w + "px";
        canvas.style.height = h + "px";
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.imageSmoothingEnabled = false;
      }

      function update(dt) {
        if (Game.ui.promptOpen()) return;
        if (targetId === null) return;
        const d = targetS - s;
        if (Math.abs(d) <= SPEED * dt) { s = targetS; walkT += dt; arrive(); return; }
        s += Math.sign(d) * SPEED * dt;
        walkT += dt;
        facing = pointAt(road, s).dir * Math.sign(d);
      }

      function drawRoad() {
        // Dotted trail: open road in cream, locked road greyed out.
        // The locked stretch starts at the last open stop before the first locked one.
        const i = locs.findIndex(l => l.locked);
        const greyFrom = i < 0 ? Infinity : i === 0 ? 0 : stopS(locs[i - 1].id);
        for (let d = 0; d <= road.length; d += 7) {
          const p = pointAt(road, d);
          const grey = d > greyFrom;
          const r = 1.3 * scale;
          ctx.fillStyle = grey ? "rgba(70,70,70,.45)" : "#5b3a16";
          ctx.fillRect(p.x * scale - r - scale * .5, p.y * scale - r - scale * .5, (r + scale * .5) * 2, (r + scale * .5) * 2);
          ctx.fillStyle = grey ? "rgba(220,220,220,.7)" : "#fff3c4";
          ctx.fillRect(p.x * scale - r, p.y * scale - r, r * 2, r * 2);
        }
      }

      function draw(now) {
        const w = canvas.width, h = canvas.height;
        ctx.clearRect(0, 0, w, h);
        if (mapImg.naturalWidth) ctx.drawImage(mapImg, 0, 0, MAP_W * scale, MAP_H * scale);
        drawRoad();

        const p = pointAt(road, s);
        const moving = targetId !== null;
        const px = p.x * scale, py = p.y * scale;
        ctx.fillStyle = "rgba(0,0,0,.25)";
        ctx.beginPath();
        ctx.ellipse(px, py, 6 * scale, 2 * scale, 0, 0, Math.PI * 2);
        ctx.fill();
        const hop = moving ? Math.abs(Math.sin(walkT * 14)) * 2 : Math.max(0, Math.sin(now / 350)) * 0.6;
        Game.hen.draw(ctx, px, py - hop * scale + scale, SPRITE * scale, facing);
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

      window.addEventListener("resize", resize);
      window.addEventListener("keydown", onKey);
      cleanup = () => {
        running = false;
        window.removeEventListener("resize", resize);
        window.removeEventListener("keydown", onKey);
        cleanup = null;
      };

      refresh();
      resize();
      if (!mapImg.complete) mapImg.addEventListener("load", resize, { once: true });
      requestAnimationFrame(t => { last = t; loop(t); });
    }
  };
})(window.Game);
