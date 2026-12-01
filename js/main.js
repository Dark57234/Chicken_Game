/**
 * main.js – router and UI helpers.
 * Responsibilities: switch screens from the nav bar, keep the egg counter
 * in sync, and show toast messages. Contains no game rules.
 */
(function (Game) {
  const screenEl = document.getElementById("screen");
  const navEl = document.getElementById("nav");
  const toastEl = document.getElementById("toast");
  const locationTitle = document.getElementById("location-title");
  const instructionsEl = document.querySelector(".instructions");
  const screenTitles = {
    town: "CHICKEN TOWN",
    battle: "QUEST BATTLE",
    gacha: "EGG SUMMONS",
    home: "YOUR CABIN",
    map: "WORLD MAP"
  };
  let toastTimer = null;

  /** Show a short message at the bottom of the screen. */
  Game.ui.toast = function (msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add("hidden"), 2200);
  };

  /** Refresh the egg counter in the top bar. */
  Game.ui.updateEggs = function () {
    document.getElementById("egg-count").textContent = Game.state.eggs;
  };

  /** Switch to a screen by name (town | battle | gacha | home | map). */
  Game.navigate = function (name) {
    const view = Game.views[name];
    if (!view) { Game.ui.toast(`Unknown screen: ${name}`); return; }
    Game.views[Game.state.screen]?.unmount?.();
    Game.state.screen = name;
    screenEl.dataset.screen = name;
    locationTitle.textContent = screenTitles[name] || "CHICKEN TOWN";
    locationTitle.classList.toggle("active", name === "town");
    locationTitle.setAttribute("aria-label", name === "town" ? "Chicken Town" : "Return to Chicken Town");
    instructionsEl.classList.toggle("hidden", name !== "town");
    navEl.querySelectorAll("button").forEach(b =>
      b.classList.toggle("active", b.dataset.screen === name));
    view.render(screenEl);
    Game.ui.updateEggs();
  };

  navEl.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-screen]");
    if (btn) Game.navigate(btn.dataset.screen);
  });

  locationTitle.addEventListener("click", () => Game.navigate("town"));

  Game.navigate(Game.state.screen);
})(window.Game);
