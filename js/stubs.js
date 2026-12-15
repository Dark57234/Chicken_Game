/** Shared rules for pulls, inventory and world travel. Combat lives in battle.js. */
(function (Game) {
  const L = Game.logic;

  /* ---------------- Pull (gacha) ----------------
   * Base odds per pull: Legendary 1%, Epic 7%, Rare 22%, Common 70%.
   * Soft pity: from pull 50 with no Legendary the chance climbs 7% a pull.
   * Hard pity: pull 60 is always a Legendary.
   * Epic or better is guaranteed every 10 pulls.
   * Pull x10 always includes at least one Rare or better.
   * Counters and owned cosmetics are saved in localStorage.
   */
  const PULL_COST = 10;
  const SAVE_KEY = "chicken-town.pulls";
  const ODDS = { legendary: 0.01, epic: 0.07, rare: 0.22 };
  const PITY = { softFrom: 50, hard: 60, epicEvery: 10 };
  const DUPLICATE_EGGS = { rare: 20, epic: 50, legendary: 200 };
  // Cosmetic prizes are stored in Game.state.owned by kind: colors, outfits, skins.
  const PRIZES = {
    common: [{ kind: "item", id: "feed", name: "Golden Feed", icon: "🌾" }],
    rare: [
      { kind: "outfits", id: "scarf", name: "Blue scarf", icon: "🧣" },
      { kind: "colors", id: "rose", name: "Rosy feathers", icon: "🌸" },
      { kind: "colors", id: "lavender", name: "Lavender feathers", icon: "💜" },
      { kind: "colors", id: "mint", name: "Mint feathers", icon: "🍃" }
    ],
    epic: [
      { kind: "outfits", id: "straw", name: "Straw hat", icon: "👒" },
      { kind: "outfits", id: "crown", name: "Gold crown", icon: "👑" },
      { kind: "colors", id: "golden", name: "Golden feathers", icon: "✨" }
    ],
    legendary: [
      { kind: "skins", id: "bone", name: "Bone Hen", icon: "💀", image: "Images/Bone_Hen.png" }
    ]
  };

  // Only restore possible counter values. A guarantee resets its counter to zero.
  function readCounter(value, limit) {
    return Number.isInteger(value) && value >= 0 && value < limit ? value : 0;
  }

  function loadPulls() {
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    } catch {
      Game.state.pullNotice = "Saved pulls could not be read. Using starter settings.";
    }
    const owned = { colors: { classic: true }, outfits: { none: true }, skins: { none: true } };
    for (const kind of Object.keys(owned)) {
      const part = saved?.owned?.[kind];
      // Ignore unknown keys and keep the starter appearance available.
      for (const prize of Object.values(PRIZES).flat()) {
        if (prize.kind === kind && part?.[prize.id] === true) owned[kind][prize.id] = true;
      }
    }
    Game.state.owned = owned;
    Game.state.pity = {
      sinceLegendary: readCounter(saved?.pity?.sinceLegendary, PITY.hard),
      sinceEpic: readCounter(saved?.pity?.sinceEpic, PITY.epicEvery)
    };
    if (saved && Object.keys(Game.state.pity).some(key =>
      saved.pity?.[key] !== Game.state.pity[key])) {
      Game.state.pullNotice = "Invalid saved pull counters were reset to zero.";
    }
  }

  function savePulls() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ pity: Game.state.pity, owned: Game.state.owned }));
    } catch { /* storage unavailable: pulls still work this session */ }
  }

  /** Legendary chance for the n-th pull since the last Legendary (n starts at 1). */
  function legendaryChance(n) {
    if (n >= PITY.hard) return 1;
    if (n >= PITY.softFrom) return Math.min(1, ODDS.legendary + 0.07 * (n - PITY.softFrom + 1));
    return ODDS.legendary;
  }

  /** Pick the tier of one pull (pity counters are updated elsewhere). */
  function pullTier() {
    const pity = Game.state.pity;
    if (Math.random() < legendaryChance(pity.sinceLegendary + 1)) return "legendary";
    if (pity.sinceEpic + 1 >= PITY.epicEvery) return "epic";
    // Epic and Rare share the rest of the roll, so the base odds stay exact.
    const x = Math.random() * (1 - ODDS.legendary);
    if (x < ODDS.epic) return "epic";
    if (x < ODDS.epic + ODDS.rare) return "rare";
    return "common";
  }

  function advancePity(tier) {
    const pity = Game.state.pity;
    pity.sinceLegendary = tier === "legendary" ? 0 : pity.sinceLegendary + 1;
    pity.sinceEpic = tier === "legendary" || tier === "epic" ? 0 : pity.sinceEpic + 1;
  }

  /** Grant one prize of a tier. Owned cosmetics turn into eggs instead. */
  function grant(tier) {
    const pool = PRIZES[tier];
    const prize = pool[Math.floor(Math.random() * pool.length)];
    const base = { tier, name: prize.name, icon: prize.icon, image: prize.image };
    if (prize.kind === "item") {
      const slot = Game.state.inventory.find(i => i.id === prize.id);
      if (slot) slot.qty += 1;
      else Game.state.inventory.push({ id: prize.id, name: prize.name, icon: prize.icon, qty: 1 });
      return { ...base, dupe: false, eggs: 0 };
    }
    const owned = Game.state.owned[prize.kind];
    if (owned[prize.id]) {
      const eggs = DUPLICATE_EGGS[tier];
      Game.state.eggs += eggs;
      return { ...base, dupe: true, eggs };
    }
    owned[prize.id] = true;
    return { ...base, dupe: false, eggs: 0 };
  }

  /** Pull `count` times (10 eggs each). Returns { ok, cost, items } in pull order. */
  Game.logic.pull = function (count) {
    // Validate before charging or rolling. A negative cost would credit free eggs.
    if (count !== 1 && count !== 10) {
      return { ok: false, error: "Choose Pull x1 or Pull x10.", items: [] };
    }
    const cost = count * PULL_COST;
    if (Game.state.eggs < cost) return { ok: false, error: `Need ${cost} eggs for this pull. You have ${Game.state.eggs}. Win a quest to earn more.`, items: [] };
    Game.state.eggs -= cost;
    const tiers = [];
    for (let i = 0; i < count; i++) {
      let tier = pullTier();
      // Pull x10 guarantee: the last pull becomes Rare or better if the batch has none.
      if (count >= 10 && i === count - 1 && tier === "common" && tiers.every(t => t === "common")) tier = "rare";
      advancePity(tier);
      tiers.push(tier);
    }
    const items = tiers.map(grant);
    savePulls();
    return { ok: true, cost, items };
  };

  /** Pity counters for the Pull screen. */
  Game.logic.getPity = function () {
    const pity = Game.state.pity;
    return { sinceLegendary: pity.sinceLegendary, sinceEpic: pity.sinceEpic, hard: PITY.hard, softFrom: PITY.softFrom, epicEvery: PITY.epicEvery };
  };

  /** Base odds for display. */
  Game.logic.odds = { ...ODDS, common: 1 - ODDS.legendary - ODDS.epic - ODDS.rare };

  /** True when the player owns a cosmetic (kind: colors | outfits | skins). */
  Game.logic.owns = function (kind, id) {
    return !!Game.state.owned?.[kind]?.[id];
  };

  loadPulls();

  /** Home: list stored inventory items. */
  L.getInventory = function () {
    // Return a separate list so the cabin can sort without changing slot order.
    return Game.state.inventory.slice();
  };

  /* ---------------- World map (Images/World_Map.png, 480 x 300) ----------------
   * Coordinates are MAP pixels and mark where the chicken's feet stand.
   * PATH is the road the chicken walks, in order: town -> forest -> clouds -> palace.
   * Points with a `loc` are stops; the others only bend the road.
   */
  const LOCATIONS = [
    { id: "town", name: "Chicken Town", short: "Town", action: "Enter town",
      blurb: "Home sweet home. Cottages, the corner shop and the big chicken statue." },
    { id: "forest", name: "Whispering Forest", short: "Forest", action: "Start quest",
      blurb: "Snakes hide between the trees, and a fox boss guards the road east." },
    { id: "clouds", name: "The Clouds", short: "Clouds", action: "Enter the clouds", requires: "forest",
      blurb: "Past the forest the road sinks deep into the clouds before climbing back out toward the castle." },
    { id: "palace", name: "Cloud Palace", short: "Palace", labelBelow: true, action: "Knock on the gate", requires: "forest",
      blurb: "Over the old stone bridge, the castle at the edge of the clouds. Its gate is still shut tight." }
  ];
  const PATH = [
    { x: 78, y: 146, loc: "town" },                              // sand ring by the statue
    { x: 98, y: 141 }, { x: 116, y: 135 }, { x: 128, y: 132 },  // town's east sand path
    { x: 146, y: 141 },                                          // into the trees (no path drawn here)
    { x: 168, y: 151, loc: "forest" },                           // beside the pond
    { x: 200, y: 158 }, { x: 228, y: 168 },
    { x: 236, y: 180 }, { x: 240, y: 194 },                      // down the sandy clearing
    { x: 248, y: 218 }, { x: 258, y: 238 },                      // into the clouds
    { x: 272, y: 250, loc: "clouds" },
    { x: 284, y: 232 }, { x: 276, y: 206 },                      // back out of the clouds
    { x: 268, y: 188 }, { x: 258, y: 162 }, { x: 262, y: 138 }, { x: 274, y: 126 }, // up the sand
    { x: 288, y: 121 }, { x: 300, y: 117 }, { x: 311, y: 116 }, { x: 322, y: 118 }, { x: 332, y: 123 }, // over the bridge
    { x: 334, y: 138 }, { x: 342, y: 148 }, { x: 356, y: 151 },  // sand path round to the gate
    { x: 368, y: 146, loc: "palace" }
  ];
  const QUEST_NAMES = { forest: "the forest quest" };

  /** Quest progress: has this quest been won at least once? */
  L.isCleared = function (questId) {
    return (Game.state.cleared || []).includes(questId);
  };

  /** Quest progress: called by the battle view after a victory. */
  L.completeQuest = function (questId) {
    Game.state.cleared = Game.state.cleared || [];
    if (!Game.state.cleared.includes(questId)) Game.state.cleared.push(questId);
  };

  /** Map: every location in road order, with its position and lock state. */
  L.getLocations = function () {
    return LOCATIONS.map(function (loc) {
      const p = PATH.find(pt => pt.loc === loc.id);
      return { ...loc, x: p.x, y: p.y, locked: !!loc.requires && !L.isCleared(loc.requires) };
    });
  };

  /** Map: the road as a list of points (copies, safe to read). */
  L.getMapPath = function () {
    return PATH.map(pt => ({ ...pt }));
  };

  /** Map: travel to a location. Locked locations stay out of reach. */
  L.travelTo = function (locationId) {
    const loc = L.getLocations().find(l => l.id === locationId);
    if (!loc) return { ok: false, error: "That place isn't on the map." };
    if (loc.locked) {
      return { ok: false, error: `${loc.name} is locked. Clear ${QUEST_NAMES[loc.requires] || "more quests"} first!` };
    }
    Game.state.location = locationId;
    return { ok: true, location: locationId };
  };
})(window.Game);
