/**
 * views/gacha.js – the Pull screen. Pull x1 / x10 spend eggs, show the base
 * odds and pity counters, and list what was won.
 */
(function (Game) {
  const pct = (value) => `${Math.round(value * 100)}%`;

  Game.views.gacha = {
    render(root) {
      const odds = Game.logic.odds;
      root.innerHTML = `
        <section class="gacha">
          <h2>Pull</h2>
          <p class="hint">Each pull is 10 eggs. Pull x10 always includes a Rare or better.</p>
          <div class="gacha-stage">
            <img class="banner-skin" src="Images/Bone_Hen.png" alt="Bone Hen skin">
            <span class="special">Legendary ◇ Bone Hen</span>
          </div>
          <p class="odds">Base odds: Legendary ${pct(odds.legendary)} · Epic ${pct(odds.epic)} · Rare ${pct(odds.rare)} · Common ${pct(odds.common)}</p>
          <div class="pull-buttons">
            <button id="pull1">Pull x1</button>
            <button id="pull10">Pull x10</button>
          </div>
          <p class="pity" id="pity"></p>
          <div class="pull-results" id="pull-results" role="status"></div>
        </section>`;

      const out = root.querySelector("#pull-results");
      const pityEl = root.querySelector("#pity");

      if (Game.state.pullNotice) {
        out.textContent = Game.state.pullNotice;
        delete Game.state.pullNotice;
      }

      const showPity = () => {
        const p = Game.logic.getPity();
        pityEl.textContent =
          `Legendary pity: ${p.sinceLegendary}/${p.hard} pulls` +
          (p.sinceLegendary >= p.softFrom ? " (chance rising!)" : "") +
          ` · Epic+ pity: ${p.sinceEpic}/${p.epicEvery}`;
      };

      const doPull = (n) => {
        const r = Game.logic.pull(n);
        // A failed pull must not leave old prizes looking like new winnings.
        if (!r.ok) {
          out.textContent = r.error;
          return;
        }
        Game.ui.updateEggs();
        out.innerHTML = r.items.map(i => `
          <div class="item tier-${i.tier}">
            ${i.image ? `<img src="${i.image}" alt="">` : `<span class="item-icon">${i.icon}</span>`}
            <span>${i.name}</span>
            ${i.dupe ? `<small>Already owned: +${i.eggs} Eggs</small>` : ""}
          </div>`).join("");
        if (r.items.some(i => i.tier === "legendary")) Game.ui.toast("LEGENDARY pull!");
        showPity();
      };

      root.querySelector("#pull1").onclick = () => doPull(1);
      root.querySelector("#pull10").onclick = () => doPull(10);
      showPity();
    }
  };
})(window.Game);
