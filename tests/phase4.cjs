// Run with Node.js from any directory. No packages or real browser saves needed.
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const assert = require("node:assert/strict");
const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const noop = () => {};
const elements = new Map();
function element(id) {
  if (!elements.has(id)) elements.set(id, {
    style: {}, dataset: {}, classList: { remove: noop, add: noop, toggle: noop },
    getBoundingClientRect: () => ({width: 960, height: 540}),
    getContext: () => ({setTransform: noop}), focus: noop,
    addEventListener: noop, removeEventListener: noop, querySelector: element
  });
  return elements.get(id);
}
let save = '{"pity":{"sinceEpic":-1,"sinceLegendary":99},"owned":{"colors":{"classic":false,"mint":true}}}';
const ctx = vm.createContext({
  localStorage: {getItem: () => save, setItem: (_, value) => { save = value; }},
  Image: class { dataset = {}; }, performance, requestAnimationFrame: noop,
  cancelAnimationFrame: noop, addEventListener: noop, removeEventListener: noop
});
ctx.window = ctx;
for (const file of ["state", "stubs", "walker", "views/gacha"]) {
  vm.runInContext(read("js/" + file + ".js"), ctx);
}
const {state, logic, views, ui} = ctx.Game;
ui.updateEggs = noop;
const snapshot = () => JSON.stringify([state,save]);
function unchanged(action, error) {
  const before = snapshot();
  const result = action();
  assert.equal(result.ok, false);
  assert.match(result.error, error);
  assert.equal(snapshot(), before);
}
assert.equal(state.pity.sinceEpic + state.pity.sinceLegendary, 0);
assert.ok(logic.owns("colors","classic") && logic.owns("colors","mint"));
views.gacha.render(element("root"));
assert.match(element("#pull-results").textContent, /reset to zero/);
console.log("PASS N1 invalid saved counters and starter override");
for (const n of [-1, 0, 1.5, "10", NaN, Infinity, 2]) {
  unchanged(() => logic.pull(n), /Choose Pull x1 or Pull x10/);
}
console.log("PASS N2 invalid quantities");
state.eggs = 9;
unchanged(() => logic.pull(1), /Need 10 eggs/);
views.gacha.render(element("root"));
element("#pull1").onclick();
assert.match(element("#pull-results").textContent, /You have 9/);
state.eggs = 99;
unchanged(() => logic.pull(10), /Need 100 eggs/);
console.log("PASS N3 insufficient eggs and feedback");
for (const stop of ["clouds","palace"]) unchanged(() => logic.travelTo(stop), /Clear the forest quest/);
unchanged(() => logic.travelTo("moon"), /on the map/);
console.log("PASS N4 locked and unknown destinations");
vm.runInContext("Math.random = () => 0.99",ctx);
state.eggs = 100;
const batch = logic.pull(10);
assert.equal(batch.items.length,10);
assert.equal(batch.items[9].tier,"epic");
assert.equal(state.eggs,0);
assert.equal(state.inventory[1].qty,12);
assert.ok(logic.owns("colors","golden"));
state.pity.sinceLegendary = 59;
state.eggs = 10;
assert.equal(logic.pull(1).items[0].tier,"legendary");
assert.equal(state.pity.sinceLegendary,0);
assert.ok(logic.owns("skins","bone"));
console.log("PASS P1 exact funds, feed, Epic and Legendary guarantees");

// Instrument only the in-memory copy to position enemies without waiting for animation.
const battle = read("js/views/battle.js").replace("Game.state.player.hp = 100;", `
  Game.state.player.hp = 100;
  Game.test = {attack, takeDamage, player, spawnSnake,
    approach() {
      const enemy = boss || enemies[0];
      enemy.x = player.x + 10;
      enemy.y = player.y;
      player.attackCooldown = 0;
    }
  };`);
vm.runInContext(battle,ctx);
const mount = () => { views.battle.render(element("root")); return ctx.Game.test; };
let b = mount();
b.attack();
assert.match(element("#quest-message").textContent,/missed/);
b.takeDamage(100,"Snake");
assert.equal(state.eggs,0);
assert.equal(logic.isCleared("forest"),false);
b = mount();
assert.equal(b.player.hp,100);
console.log("PASS N5 miss, defeat without reward and restart");
function strike(n) {
  for (let i=0; i<n; i++) { b.approach(); b.attack(); }
}
for (let i=0; i<10; i++) { assert.ok(b.spawnSnake()); strike(2); }
assert.match(element("#quest-fox-health").textContent,/340/);
strike(11);
assert.equal(state.eggs,100);
assert.equal(state.cleared.length,1);
assert.ok(logic.travelTo("clouds").ok && logic.travelTo("palace").ok);
views.battle.unmount();
console.log("PASS P2 ten snakes, fox, single payout and map unlock");

