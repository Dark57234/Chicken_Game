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
    clouds: "CLOUD MAP",
    town: "CHICKEN TOWN",
    battle: "QUEST BATTLE",
    gacha: "EGG SUMMONS",
    home: "YOUR CABIN",
    map: "WORLD MAP"
  };
  const prompt = document.getElementById("game-prompt");
  const enter = prompt.querySelector('[value="enter"]');
  let lastFact = "";
  let loading = false;
  Game.ui.promptOpen = () => prompt.open;
  function showPrompt(title, detail, isQuest) {
    if (prompt.open || loading) return;
    prompt.querySelector("h2").textContent = title;
    prompt.querySelector("p").textContent = detail;
    enter.hidden = !isQuest;
    prompt.returnValue = "";
    prompt.showModal();
    (isQuest ? enter : prompt.querySelector('[value="cancel"]')).focus();
  }
  Game.ui.offerQuest = () => showPrompt("Forest quest", "Defeat the forest snakes and face the fox.", true);
  prompt.querySelector("form").addEventListener("submit", event => {
    event.preventDefault();
    prompt.close();
    if (event.submitter === enter) Game.navigate("battle");
  });

  const offlineFacts = JSON.parse(document.getElementById("offline-chicken-facts").textContent);
  const factsReady = location.protocol === "file:" ? Promise.resolve(offlineFacts) :
    fetch("data/chicken-facts.json", { signal: window.AbortSignal?.timeout?.(4000) }).then(r => r.json()).then(items =>
      Array.isArray(items) && items.some(x => typeof x === "string" && x.trim()) ?
        items.filter(x => typeof x === "string" && x.trim()) : offlineFacts
    ).catch(() => offlineFacts);

  // Keep scene changes disabled until art is ready or the player can retry.
  async function loadBattle() {
    loading = true;
    document.querySelector(".top-bar").inert = true;
    screenEl.innerHTML = `<section class="quest-loading" aria-labelledby="loading-title">
      <div><img src="Images/quest-drumstick.png" alt="">
      <h1 id="loading-title">Loading forest quest</h1>
      <progress max="5" value="0" aria-label="Quest artwork loaded"></progress>
      <p><strong>Chicken fact</strong><span id="loading-fact"></span></p></div></section>`;
    const fact = screenEl.querySelector("#loading-fact");
    const bar = screenEl.querySelector("progress");
    const showFact = async () => {
      const facts = await factsReady;
      const choices = facts.filter(value => value !== lastFact);
      lastFact = choices[Math.floor(Math.random() * choices.length)] || facts[0];
      fact.textContent = lastFact;
    };
    try {
      await Promise.all([
        Game.views.battle.prepare((loaded, total) => { bar.max = total; bar.value = loaded; }),
        showFact(), new Promise(resolve => setTimeout(resolve, 1650))
      ]);
      Game.views.battle.render(screenEl);
    } catch {
      screenEl.querySelector("h1").textContent = "Quest artwork could not load";
      bar.hidden = true;
      const retry = document.createElement("button");
      retry.textContent = "Try again";
      retry.onclick = () => Game.navigate("battle");
      screenEl.querySelector(".quest-loading div").append(retry);
    } finally {
      loading = false;
      document.querySelector(".top-bar").inert = false;
    }
  }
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
    if (loading || prompt.open) return;
    const view = Game.views[name];
    if (!Object.hasOwn(Game.views, name) || typeof view?.render !== "function") { Game.ui.toast(`Unknown screen: ${name}`); return; }
    Game.views[Game.state.screen]?.unmount?.();
    Game.state.screen = name;
    screenEl.dataset.screen = name;
    locationTitle.textContent = screenTitles[name] || "CHICKEN TOWN";
    locationTitle.classList.toggle("active", name === "town");
    locationTitle.setAttribute("aria-label", name === "town" ? "Chicken Town" : "Return to Chicken Town");
    instructionsEl.classList.toggle("hidden", name !== "town");
    navEl.querySelectorAll("button").forEach(b =>
      b.classList.toggle("active", b.dataset.screen === name));
    if (name === "battle") loadBattle();
    else view.render(screenEl);
    Game.ui.updateEggs();
  };

  navEl.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-screen]");
    if (btn?.dataset.screen === "battle") Game.ui.offerQuest();
    else if (btn) Game.navigate(btn.dataset.screen);
  });

  locationTitle.addEventListener("click", () => Game.navigate("town"));

  Game.navigate(Game.state.screen);
})(window.Game);
