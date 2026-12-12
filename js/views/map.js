/**
 * views/map.js – World map screen (wireframe 4).
 * The player sprite marks the currently selected location.
 */
(function (Game) {
  Game.views.map = {
    render(root) {
      const locs = Game.logic.getLocations();
      const pts = locs.map(l => `${l.x},${l.y}`).join(" ");
      root.innerHTML = `
        <section class="map" aria-label="World map">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none">
            <polyline points="${pts}" fill="none" stroke="#fbbf3c" stroke-width="1.2"
                      stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"
                      style="stroke-width:5px"/>
          </svg>
          ${locs.map(function (loc) {
            const current = loc.id === Game.state.location;
            return `
              <button class="map-node${current ? " current" : ""}" type="button"
                      ${current ? 'aria-current="location"' : ""}
                      data-loc="${loc.id}" style="--map-x:${loc.x}%;top:${loc.y}%">
                ${loc.name}
                ${current ? '<canvas width="40" height="40" aria-hidden="true"></canvas>' : '<span class="dot"></span>'}
              </button>`;
          }).join("")}
        </section>`;

      const marker = root.querySelector(".map-node canvas");
      if (marker) Game.hen.draw(marker.getContext("2d"), 20, 40, 40, 1);

      root.querySelectorAll(".map-node").forEach(btn => {
        btn.onclick = () => {
          const r = Game.logic.travelTo(btn.dataset.loc); // stub
          if (!r.ok) { Game.ui.toast(r.error); return; }
          Game.ui.toast(`Traveled to ${btn.dataset.loc} (mock)`);
          Game.views.map.render(root); // re-render to move the "current" marker
        };
      });
    }
  };
})(window.Game);
