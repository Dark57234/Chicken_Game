/**
 * walker.js – shared walking logic (same rules as the town):
 * WASD / arrow keys, click-to-walk, wall sliding, hop animation, facing flip.
 * Used by town, cabin and quest. Pass in the collision test and speed; call
 * update(dt) each frame and read `hen` to draw.
 */
(function (Game) {
  const KEYMAP = {
    ArrowLeft: "left", a: "left", A: "left",
    ArrowRight: "right", d: "right", D: "right",
    ArrowUp: "up", w: "up", W: "up",
    ArrowDown: "down", s: "down", S: "down"
  };

  Game.walker = {
    create({ x, y, speed, hitsSolid, isPaused, move }) {
      const hen = { x, y, facing: 1, moving: false, t: 0 };
      const keys = new Set();
      let target = null;
      const clearKeys = () => keys.clear();

      function update(dt) {
        if (isPaused && isPaused()) { hen.moving = false; return; }
        let dx = (keys.has("right") ? 1 : 0) - (keys.has("left") ? 1 : 0);
        let dy = (keys.has("down") ? 1 : 0) - (keys.has("up") ? 1 : 0);
        let step = (typeof speed === "function" ? speed() : speed) * dt;
        if (dx || dy) target = null;
        else if (target) {
          const tx = target.x - hen.x, ty = target.y - hen.y;
          const d = Math.hypot(tx, ty);
          if (d < 1.5) target = null;
          else { dx = tx / d; dy = ty / d; step = Math.min(step, d); }
        }
        hen.moving = false;
        if (dx || dy) {
          const len = Math.hypot(dx, dy) || 1;
          if (move) {
            const beforeX = hen.x, beforeY = hen.y;
            const scrolled = move(hen, dx * step / len, dy * step / len) || 0;
            if (target) target.x -= scrolled;
            hen.moving = scrolled !== 0 || hen.x !== beforeX || hen.y !== beforeY;
            if (!hen.moving) target = null;
            if (dx) hen.facing = dx > 0 ? 1 : -1;
            if (hen.moving) hen.t += dt;
            return;
          }
          const nx = hen.x + (dx / len) * step, ny = hen.y + (dy / len) * step;
          let moved = false;
          if (dx && !hitsSolid(nx, hen.y)) { hen.x = nx; moved = true; }   // slide along walls
          if (dy && !hitsSolid(hen.x, ny)) { hen.y = ny; moved = true; }
          if (!moved) target = null;
          hen.moving = moved;
          if (dx) hen.facing = dx > 0 ? 1 : -1;
          hen.t += dt;
        }
      }

      function onKeyDown(e) {
        const k = KEYMAP[e.key];
        if (k && !isPaused?.() && !e.altKey && !e.ctrlKey && !e.metaKey) { keys.add(k); e.preventDefault(); }
      }
      function onKeyUp(e) { const k = KEYMAP[e.key]; if (k) keys.delete(k); }

      return {
        hen, keys, update,
        setTarget(p) { target = p; },
        stop() { keys.clear(); target = null; hen.moving = false; },
        attach() { window.addEventListener("keydown", onKeyDown); window.addEventListener("keyup", onKeyUp); window.addEventListener("blur", clearKeys); },
        detach() { window.removeEventListener("keydown", onKeyDown); window.removeEventListener("keyup", onKeyUp); window.removeEventListener("blur", clearKeys); }
      };
    }
  };
})(window.Game);
