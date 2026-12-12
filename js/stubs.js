/**
 * stubs.js – FUNCTIONAL STUBS (Phase 2).
 * Placeholder core-logic functions that return hard-coded / mock values.
 * Views call these instead of real logic; Phase 3 replaces the bodies
 * while keeping the signatures and return shapes stable.
 */
(function (Game) {
  const L = Game.logic;

  /** Battle: player attacks the current enemy. Returns mock damage numbers. */
  L.attack = function (enemyId) {
    // TODO(Phase 3): real damage formula, enemy AI, win/lose conditions
    return { enemyId, damageDealt: 10, damageTaken: 5, enemyHp: 60, enemyDefeated: false };
  };

  /** Quest: info about the current quest shown in the quest box. */
  L.getQuest = function () {
    // TODO(Phase 3): load from quest table by Game.state.questLevel
    return { level: 1, title: "Defeat the Snake and the Fox", enemies: [
      { id: "snake", name: "Snake", icon: "🐍", hp: 60, maxHp: 100 },
      { id: "fox", name: "Fox", icon: "🦊", hp: 80, maxHp: 100 }
    ]};
  };

  /** Gacha: pull `count` times (each pull costs 10 eggs). Mock results only. */
  L.pull = function (count) {
    // TODO(Phase 3): real drop table, rarity odds, pity counter
    const cost = count * 10;
    if (Game.state.eggs < cost) return { ok: false, error: "Not enough eggs!", items: [] };
    Game.state.eggs -= cost;
    const mock = [
      { name: "Straw Hat", icon: "👒", special: false },
      { name: "Tiny Table", icon: "🪑", special: false },
      { name: "Golden Crown", icon: "👑", special: true }
    ];
    const items = Array.from({ length: count }, (_, i) => mock[i % mock.length]);
    return { ok: true, cost, items };
  };

  /** Home: list stored inventory items. */
  L.getInventory = function () {
    // TODO(Phase 3): persist to localStorage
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
