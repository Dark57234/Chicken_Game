# Phase 4 test results | Chicken Town

**December 15, 2026 · Windows · Node.js 24.20.0 · 7 of 7 groups passed**

From the extracted Chicken_Game folder, run **node tests/phase4.cjs**. No packages are required. Each run creates isolated game state and simulated browser storage. The tests use the game scripts with lightweight substitutes for the screen, canvas and animation clock. The fight simulation positions enemies and clears swing cooldowns in memory. It leaves the installed game unchanged.

## Negative cases

| ID and input | Expected | Observed | Result |
| --- | --- | --- | --- |
| N1. Load Epic counter −1, Legendary counter 99, Classic disabled and Mint owned | Restore valid defaults, keep Mint and explain the repair | Both counters became 0. Classic and Mint were available. Pull displayed a reset notice. | PASS |
| N2. Request −1, 0, 1.5, string "10", NaN, Infinity or 2 pulls | Reject every unsupported quantity before charging or granting | Each returned “Choose Pull x1 or Pull x10.” Serialized game and save data stayed identical. | PASS |
| N3. Request one pull with 9 eggs and ten with 99 | Reject both without modifying balance, rewards or counters | Both states stayed unchanged. The single-pull control reported the 10-egg cost and the 9-egg balance. | PASS |
| N4. Travel to clouds or palace before victory, then try moon | Explain the prerequisite or unknown destination and stay in town | Both locks named the forest quest. The unknown stop returned a map error. No state changed. | PASS |
| N5. Swing with no enemy, take lethal damage and restart | Give aiming advice, withhold rewards and restore health on restart | Miss message appeared. No eggs or clear were granted. The new encounter started at 100 HP. | PASS |

## Positive controls

| ID and input | Expected | Observed | Result |
| --- | --- | --- | --- |
| P1. Use a fixed 0.99 draw and exactly 100 eggs. Then test a single pull at 59 without a Legendary. | Ten items, Epic guarantee, then a guaranteed Legendary and counter reset | Nine feed added, Golden feathers unlocked, zero eggs left after the batch. Bone Hen unlocked on the separate funded pull and the counter reset. | PASS |
| P2. Defeat ten snakes in two swings each. Strike the fox eleven times. | Spawn the fox, pay once and allow travel to both locked stops | Fox started with 340 HP. The extra swing left one clear and 100 eggs. Both travel calls succeeded. | PASS |

The first P1 run expected the crown. A 0.99 draw selects the last Epic prize, Golden feathers. The corrected assertion passed without changing prize selection.

## Browser checklist — pending manual verification

The headless browser returned no usable page output. These steps cover visual behavior and live input outside the automated checks.

- **M1** Walk with arrows and click a destination. Check that buildings block movement. Enter the cabin, jump, open the chest, close it and return to town.
- **M2** Pull once, then try a batch with fewer than 100 eggs. Check that the old cards disappear. In the cabin, equip a prize if available and verify that locked options stay disabled. Reload and check the saved appearance.
- **M3** Cancel and reopen the quest dialog. Enter, check the loading fact and move through the forest. Check attack timing, enemy warnings and restart after defeat.
- **M4** In a disposable copy, move Images/Fox_Boss.png outside Images before opening the game. Start a quest and check for Try again. Restore the file, retry and verify combat opens.
- **M5** Resize the browser. Check navigation, egg balance, battle controls and map labels for clipping.
