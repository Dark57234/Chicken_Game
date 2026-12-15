# Phase 3 prompt log | Chicken Town

AI tool used for this revision: ChatGPT Codex. The earlier project log is preserved in PHASE_2_PROMPT_LOG.md. Entries below summarize the actual requests in this conversation, followed by the implementation and verification. They are paraphrases unless quoted.

| Request | Implementation outcome |
|---|---|
| Replace the default swing with the supplied sword, have the fox fire eight projectiles with a dodge opening, make its charge reach the chicken’s position, clear the quest overlay, and turn attacking snakes toward the chicken. | The attack draws a directional sword. The fox records a target during its wind-up, alternates charge and wave attacks, and leaves two adjacent lanes open. The HUD is transparent and the snake sprite follows its attack direction. |
| Show the supplied drumstick and JSON-backed chicken facts while the quest loads. Mark Map, Cabin and Pull as coming soon. Give the small map quest option the same video-game-style interaction. | Both entries use the same confirmation and asset-loading flow. Locked actions open a dialog without replacing the active scene. |
| “based on the phase 3 logic implementation part add/update the deliverable parts for this assignment” | Reviewed the live quest path against the rubric, extracted the targeting rule, consolidated combat values, removed obsolete battle mocks, fixed movement input during dialogs, and assembled the draft and logs. |

## Integration and debugging record

| Issue found during review | Correction and observed result |
|---|---|
| Phase 2 documented hard-coded enemy HP and an attack stub even though the playable battle had separate rules. | Removed the unused battle and quest mocks. The view now reads shared quest values. The browser check reached the 340-HP fox after ten snake defeats. |
| Target selection allocated several arrays and sorted every candidate for each swing. | Replaced the pipeline with a single pass. Focused checks selected the closer forward enemy, rejected out-of-range enemies and switched sides when facing changed. |
| The battle paused during a dialog, but the shared keyboard listener could still record a new direction. | Added a dialog check to movement keydown. A focused input check held position after a blocked keypress and moved after a fresh keypress. |

## Executed checks

A scripted Chrome session exercised the UI. For combat, a temporary test fixture placed enemies within reach and advanced cooldowns between strikes. This checked event handling and game state separately from real-time player skill. The submitted app contains no fixture or test controls.

| Check | Observed result |
|---|---|
| Open Map, Cabin and Pull, then dismiss each | Each displayed Coming soon and kept the current town session. |
| Enter from the floating marker and from the menu | Both showed the drumstick and a fact before the quest canvas appeared. |
| Swing at empty space, then hit a snake and immediately swing again | A miss displayed feedback. The first valid hit left 25 HP. The immediate repeat dealt no damage. |
| Defeat ten snakes, then the fox | The HUD reached 10/10, the fox started at 340 HP, and victory added 100 eggs once. |
| Apply two hits in the same protection interval, then enough spaced hits for defeat | The second immediate hit was ignored. Defeat stopped at zero HP with no reward. Restart restored 100 HP and cleared the boss and enemies. |

## Group manual playtest

Record the tester, browser and actual result after each hands-on run. The automated checks above do not establish whether dodge timing feels fair.

| Action | What to look for | Tester’s observation |
|---|---|---|
| Walk east into the sign, cancel, leave the zone and return | Cancel keeps the chicken in town. Re-entry offers the quest again. | |
| At the fox, move after the charge mark appears and cross into the shockwave opening | The fox stops at the mark. The chicken can pass through the visible gap without damage. | |
| Open a locked feature during combat, press a movement key, release it and dismiss | The fight resumes at the same position, without unintended movement. | |

## Phase 4 | December 15, 2026

**Tool** — ChatGPT Codex

**User prompt, verbatim**

> based on the phase 4 section add the requierments accordingly on the chicken game zip file

**Work performed** — Compared page 4 of Vibe Coding Lab(3).pdf with Chicken_Game (3).zip. Reviewed the scripts loaded by the HTML, removed unused combat mocks, added validation and clearer feedback, documented the components and wrote the final report.

**Verification and revision** — Created tests/phase4.cjs and ran five negative groups and two positive groups. Corrected a test expectation after comparing a fixed random draw to the Epic prize list. TEST_RESULTS.md distinguishes the automated checks from the browser playthrough still needed.

**Student review** — Check the reconstructed Phase 1 scope against the original proposal and personalize the reflection and individual evaluation. Prior entries above reflect their original revisions.
