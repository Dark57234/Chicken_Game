# Chicken Town | Phase 3 app draft

Extract the entire ZIP, then open **index.html** in a desktop browser. The game runs offline. Each fresh page load starts a new session with 100 eggs.

| Phase 3 deliverable | Where to find it |
|---|---|
| A. Functional app draft | Open index.html. The playable loop runs from town to forest combat to the result screen. |
| B. Integration and debugging | PROMPT_LOG.md records the requests, implementation decisions, test method and results. |
| C. Code quality review | REFACTORING_LOG.md reviews five critical sections and identifies the changes applied. |
| Individual submission | Each student completes a separate copy of SELF_EVALUATION.md. |

## Play the draft

1. Choose **Quests**, or walk east to the floating Quest sign. Select **Enter quest**. Both routes load the forest artwork and show a chicken fact.
2. Move with WASD, the arrow keys or a click. Walk right to find snakes. Face a snake and press **J** or **Attack** twice, allowing the sword to recover between hits.
3. Defeat ten snakes to summon the fox. Move off its marked charge endpoint and look for the open lanes in its eight-projectile shockwave.
4. Defeating the fox awards 100 eggs. At zero HP the player can restart or return to town. Map, Cabin and Pull show a Coming soon prompt.

## Input, processing and output

| Player input or event | Rule executed | Visible output |
|---|---|---|
| Enter the forest | Decode six battle images and select a fact. Hosted builds read data/chicken-facts.json. The offline build has a bundled copy in index.html. | Loading meter and fact, followed by the battle canvas |
| Swing the sword | Reject attacks on cooldown. Select the nearest enemy within facing and reach limits. Subtract 25 snake HP or 34 fox HP. | Hit or miss message, health bar and defeat counter |
| Take an enemy hit | Apply damage once during the invulnerability interval and clamp HP at zero. | Health update or defeat screen |
| Defeat the tenth snake or the fox | Advance to the boss, or finish the active quest and credit the reward once. | Fox HUD or victory screen and updated egg balance |
