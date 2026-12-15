# Chicken Town | Final report

**Vibe Coding Lab · Phase 4 · December 15, 2026**

Extract the entire folder and open **index.html** in a modern desktop browser. No installation is required for play. Use WASD, arrow keys or a click to move. Choose Quests, confirm entry and press J or Attack to swing. Press Escape during battle to return to town. In the cabin, click the chest to change outfits and use Space to jump.

## Phase 1 — Requirements and design

The original Phase 1 proposal was absent from this archive. This reconstruction uses the wireframe descriptions in PHASE_2_PROMPT_LOG.md and the submitted game. It distinguishes the playable features from future areas.

The game gives players a short browser adventure where winning a fight changes both the places they can visit and the rewards they can afford. The town connects four activities without requiring separate pages, accounts or a server.

| Player requirement | Acceptance criterion | Evidence |
| --- | --- | --- |
| Explore and return home | Walk around town, enter the cottage and open the chest | Manual checklist M1 |
| Fight a forest quest | Ten snakes lead to a fox. Defeat permits a fresh attempt. Victory pays 100 eggs once. | N5, P2 |
| Spend eggs on rewards | A single pull costs 10 eggs and a batch costs 100. Reject invalid orders without changing progress. | N2, N3, P1 |
| Personalize Lil Hen | Award cosmetics and limit wardrobe choices to owned items | P1 covers awards, M2 covers appearance |
| Unlock travel | Block both eastern stops until the first forest victory | N4, P2 |
| Recover from bad input | Keep usable save fields and explain any counter reset | N1 |

The design uses HTML for controls and dialogs, CSS for layout, and plain JavaScript with Canvas for movement and combat. The earlier prompts divided generation by screen. Shared rules let each screen request an action and present its result. ChatGPT Codex assisted with the Phase 3 and 4 reviews. Earlier tool choices are left unspecified where the logs do not identify them.

## Phase 2 — Interface and components

The original skeleton separated the screen layouts from placeholder logic. The current version retains that organization. The script order in index.html ensures the shared objects exist before the first town frame.

| File or directory | Responsibility |
| --- | --- |
| index.html and css/styles.css | Header, egg balance, navigation, confirmation dialog, layout and screen styles |
| Images/ and data/chicken-facts.json | Artwork and loading tips. The HTML embeds backup facts for offline play. |
| js/state.js | Initial balance, inventory, player health, current screen and quest progress |
| js/stubs.js | Despite the original filename, contains active reward rules, save validation, inventory access and road unlocks |
| js/main.js | Routes navigation, releases the previous view, loads quest assets and updates shared feedback |
| js/walker.js and js/hen.js | Movement, collision callbacks, pixel art, saved appearance and ownership checks |
| js/views/town.js and home.js | Town camera, doors, cottage furniture, jumps and wardrobe |
| js/views/battle.js | Forest encounter, enemy movement, targeting, damage, outcome and restart |
| js/views/gacha.js and map.js | Pull results and counters, road animation, destination actions and lock messages |
| tests/phase4.cjs | Repeatable tests using isolated state and simulated controls |

## Phase 3 — Implementing the game loop

The router hands each view the same screen container. A view releases its animation and listeners when appropriate before the next scene starts. Quest entry waits for five images and shows a fact. If artwork fails, the loader offers another attempt and restores navigation.

The sword checks facing and reach, then selects the nearest eligible enemy. Each snake takes two 25-point hits. After ten defeats, the fox alternates charges and projectile waves. Its 340 HP takes ten 34-point hits. The first terminal event ends the encounter. Victory adds 100 eggs and records the forest clear. The map reads that record when building the next list of stops.

Pulls spend eggs before granting prizes. A duplicate cosmetic returns eggs. Ten pulls guarantee at least one Rare or better, with an Epic or better by the tenth consecutive pull without one. The Legendary guarantee triggers by pull 60. Browser storage keeps cosmetics, appearance and guarantee counters when available. Eggs, inventory quantities and forest progress reset on reload. The Clouds and Cloud Palace are reachable stops after victory, with their interiors reserved for future work.

The earlier logs describe earlier revisions. This ZIP uses battle.js for targeting and has active Map, Cabin and Pull screens.

## Phase 4 — Refinement and verification

Five negative groups and two positive groups passed. See TEST_RESULTS.md for inputs, expected outcomes, observations and coverage limits. Changes included checking quantities before arithmetic, replacing stale prize cards with actionable feedback, validating saved counters, removing unused combat placeholders and sharing one fox health constant between combat and the display. Quest movement now also respects the confirmation dialog.

## Reflection on AI-assisted development

The strongest use of AI in this project was connecting repeated patterns. The town, cabin and forest need different boundaries, but all three need to move the same character. A shared walker lets each scene describe its own obstacles. The same approach helped quest entry. A player who starts from the map should see the same confirmation and loading sequence as someone using the header.

The biggest risk came from accepting a plausible implementation without checking its assumptions. Two buttons offered only one or ten pulls, yet the underlying function accepted negative numbers. Subtracting a negative cost increased the balance. Checking the quantity inside the rule protects every caller. Comparing the whole state before and after rejection also catches changes to inventory and guarantee counters that a visual check of the balance would miss.

The documentation also showed how quickly generated explanations can fall behind. The earlier log referred to a separate targeting file and unavailable screens. Following the scripts loaded by index.html gave a more accurate picture. Preserving the old records while documenting the current behavior makes those changes traceable.

Testing required judgment too. A fixed random draw initially produced Golden feathers when the test expected a crown. Checking the prize order showed that the test had the wrong expectation. Changing the reward table to make the test pass would have introduced an unnecessary gameplay change.

For another iteration, the most useful prompt would specify the starting state, the action, the expected result and which values must stay unchanged. Automated tests can establish those facts quickly. A player still needs to judge the timing of a dodge, the readability of a message and whether a path feels crowded. A short playthrough after each major change would complement the repeatable logic checks.

## Supporting records

See PHASE_2_PROMPT_LOG.md, PROMPT_LOG.md (Phases 3 and 4), REFACTORING_LOG.md and TEST_RESULTS.md. Each group member should complete their own SELF_EVALUATION.md before submitting.
