/** Side-scrolling quest battle with shared movement and a looping forest path. */
(function (Game) {
  const BG_LEFT = 30, BG_W = 391; // End at source column 420, where the road edges line up better.
  const BG_H = 200;
  const SNAKE_SOURCE = { x: 192, y: 624, w: 960, h: 528 };
  const FOX_SOURCE = { x: 60, y: 180, w: 1080, h: 1080 };
  const MAX_SNAKES = 10;
  const WIN_REWARD = 100;
  const FOX_HP = 340;
  const SNAKE_DAMAGE = 10;
  const BOSS_DAMAGE = 30;
  const PLAYER_SNAKE_DAMAGE = 25;
  const PLAYER_BOSS_DAMAGE = 34;
  const TOWN_SPEED = 62;

  const backgroundImage = new Image();
  backgroundImage.dataset.path = "Images/Quest_Background.png";
  const snakeImage = new Image();
  snakeImage.dataset.path = "Images/Snake_enemy1.png";
  const swordImage = new Image();
  swordImage.dataset.path = "Images/Sword.png";
  const foxImage = new Image();
  foxImage.dataset.path = "Images/Fox_Boss.png";
  const roastedImage = new Image();
  roastedImage.dataset.path = "Images/Roasted_chicken_death.png";

  let cleanup = null;

  Game.views.battle = {
    async prepare(onProgress) {
      const art = [backgroundImage, snakeImage, swordImage, foxImage, roastedImage];
      let loaded = 0;
      await Promise.all(art.map(async image => {
        if (!image.naturalWidth) image.src = image.dataset.path;
        await image.decode();
        onProgress(++loaded, art.length);
      }));
    },
    unmount() { cleanup?.(); },
    render(root) {
      if (cleanup) cleanup();

      root.innerHTML = `
        <section class="quest-stage" aria-label="Forest quest battle">
          <canvas class="quest-canvas" tabindex="0" aria-label="Move the chicken with WASD, arrow keys, or click. Attack with J."></canvas>
          <div class="quest-hud">
            <div class="quest-hud-card">
              <div class="quest-hud-heading"><strong>LIL HEN</strong><span id="quest-player-health">100 / 100 HP</span></div>
              <div class="quest-health-track"><i id="quest-player-health-fill"></i></div>
              <p id="quest-progress">Snakes defeated: 0 / 10</p>
            </div>
            <div class="quest-hud-card fox-hud hidden" id="fox-hud">
              <div class="quest-hud-heading"><strong>FOX BOSS</strong><span id="quest-fox-health">${FOX_HP} / ${FOX_HP} HP</span></div>
              <div class="quest-health-track fox-health-track"><i id="quest-fox-health-fill"></i></div>
            </div>
          </div>
          <p class="quest-message" id="quest-message" role="status" aria-live="polite">Move with WASD, arrows, or click a spot. Press J to attack.</p>
          <div class="quest-controls">
            <span>Move: WASD / arrows / click <b>•</b> Attack: J</span>
            <button class="quest-attack" id="quest-attack" type="button"><img src="Images/Sword.png" alt=""> Attack <kbd>J</kbd></button>
          </div>
          <div class="quest-end-sign hidden" id="quest-outcome">
            <div class="quest-sign-board">
              <span class="quest-sign-kicker">Quest result</span>
              <h2 id="quest-outcome-title"></h2>
              <p id="quest-outcome-text"></p>
              <div class="quest-outcome-actions">
                <button class="quest-attack" id="quest-restart" type="button">Restart quest</button>
                <button class="quest-secondary" id="quest-return" type="button">Return to town</button>
              </div>
            </div>
          </div>
        </section>`;

      const canvas = root.querySelector(".quest-canvas");
      const ctx = canvas.getContext("2d");
      const playerHealthText = root.querySelector("#quest-player-health");
      const playerHealthFill = root.querySelector("#quest-player-health-fill");
      const progressText = root.querySelector("#quest-progress");
      const foxHud = root.querySelector("#fox-hud");
      const foxHealthText = root.querySelector("#quest-fox-health");
      const foxHealthFill = root.querySelector("#quest-fox-health-fill");
      const messageEl = root.querySelector("#quest-message");
      const outcome = root.querySelector("#quest-outcome");
      const outcomeTitle = root.querySelector("#quest-outcome-title");
      const outcomeText = root.querySelector("#quest-outcome-text");
      const attackButton = root.querySelector("#quest-attack");

      const controls = root.querySelector(".quest-controls");
      const restartButton = root.querySelector("#quest-restart");
      const walker = Game.walker.create({
        x: 0, y: 0, speed: () => TOWN_SPEED * movementScale,
        move: movePlayer,
        isPaused: () => Game.ui.promptOpen() || (phase !== "snakes" && phase !== "boss")
      });
      const player = Object.assign(walker.hen, {
        hp: 100, size: 72,
        attackCooldown: 0, attackTimer: 0, invulnerable: 0
      });
      let width = 0, height = 0, dpr = 1, movementScale = 1, backgroundTileWidth = 0;
      let scrollOffset = 0;
      let distanceSinceSpawn = 0;
      let spawnPending = false;
      let snakesDefeated = 0;
      let enemies = [];
      let projectiles = [];
      let boss = null;
      let phase = "snakes";
      let statusTimer = 0;
      let running = true;
      let lastFrame = performance.now();
      let frameId = 0;

      function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
      function positiveModulo(value, divisor) { return ((value % divisor) + divisor) % divisor; }
      function ready(image) { return image.complete && image.naturalWidth > 0; }
      function setMessage(message, seconds = 2) {
        messageEl.textContent = message;
        statusTimer = seconds;
      }

      function resize() {
        const bounds = canvas.getBoundingClientRect();
        width = Math.max(1, bounds.width || window.innerWidth);
        height = Math.max(1, bounds.height || window.innerHeight);
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        movementScale = width / 320;
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.imageSmoothingEnabled = false;
        backgroundTileWidth = height * BG_W / BG_H;
        player.size = clamp(height * .105, 58, 94);
        player.y = clamp(player.y || height * .555, height * .44, height * .75);
        if (!player.x) player.x = width * .32;
        player.x = clamp(player.x, 36, width - 36);
        if (boss) {
          boss.targetX = clamp(boss.targetX, 36, width - 36);
          boss.targetY = clamp(boss.targetY, height * .44, height * .75);
          boss.size = clamp(height * .22, 112, 205);
          boss.x = clamp(boss.x, boss.size * .45, width - boss.size * .45);
          boss.y = clamp(boss.y, height * .44, height * .75);
        }
      }

      function updateHud() {
        playerHealthText.textContent = `${player.hp} / 100 HP`;
        playerHealthFill.style.width = `${player.hp}%`;
        progressText.textContent = `Snakes defeated: ${snakesDefeated} / ${MAX_SNAKES}`;
        if (boss) {
          foxHealthText.textContent = `${boss.hp} / ${FOX_HP} HP`;
          foxHealthFill.style.width = `${(boss.hp / FOX_HP) * 100}%`;
        }
      }

      // Only the first terminal event can award eggs or unlock the road.
      function finishQuest(result) {
        if (phase === "victory" || phase === "defeat") return;
        phase = result;
        walker.stop();
        player.attackTimer = 0;
        player.invulnerable = 0;
        outcomeTitle.textContent = result === "victory" ? "QUEST COMPLETE!" : "You're BBQ!";
        outcomeText.textContent = result === "victory"
          ? `You defeated the fox boss and earned ${WIN_REWARD} eggs.`
          : "The forest got too hot. Give it another go?";
        if (result === "victory") {
          Game.state.eggs += WIN_REWARD;
          Game.ui.updateEggs();
          Game.logic.completeQuest("forest"); // unlocks the clouds and palace on the map
        }
        outcome.classList.toggle("quest-defeat-sign", result === "defeat");
        outcome.classList.remove("hidden");
        attackButton.disabled = true;
        controls.classList.add("hidden");
        messageEl.classList.add("hidden");
        restartButton.focus();
      }

      function takeDamage(amount, source) {
        if (phase !== "snakes" && phase !== "boss") return;
        if (player.invulnerable > 0) return;
        player.hp = Math.max(0, player.hp - amount);
        Game.state.player.hp = player.hp;
        player.invulnerable = .8;
        updateHud();
        setMessage(`${source} hit for ${amount} damage.`, 1.2);
        if (player.hp <= 0) finishQuest("defeat");
      }

      function spawnSnake() {
        if (phase !== "snakes" || enemies.length >= 2) return false;
        const verticalJitter = (Math.random() - .5) * height * .11;
        enemies.push({
          x: width + 80 + Math.random() * 80,
          y: clamp(player.y + verticalJitter, height * .45, height * .74),
          hp: 50,
          width: player.size * 1.7,
          height: player.size * .94,
          facing: -1,
          attackCooldown: .5,
          hitFlash: 0
        });
        setMessage("A forest snake is closing in!", 1.4);
        return true;
      }

      function startBoss() {
        phase = "boss";
        walker.stop();
        enemies = [];
        projectiles = [];
        boss = {
          x: clamp(Math.max(player.x + width * .35, width * .82), 90, width - 90),
          y: player.y,
          hp: FOX_HP,
          size: clamp(height * .22, 112, 205),
          facing: -1,
          hitFlash: 0,
          state: "idle",
          mode: "charge",
          timer: 1.2,
          attackNumber: 0,
          targetX: player.x, targetY: player.y,
          waveDirection: -1, waveLanes: [],
          chargeHit: false
        };
        foxHud.classList.remove("hidden");
        updateHud();
        setMessage("The fox boss is here! The forest has stopped scrolling.", 3);
      }

      function maybeSpawnSnake() {
        if (spawnPending && enemies.length < 2 && phase === "snakes") {
          if (spawnSnake()) {
            spawnPending = false;
            distanceSinceSpawn = 0;
          }
        }
      }

      // Apply a swing to one reachable target and advance the encounter on a kill.
      function attack() {
        if ((phase !== "snakes" && phase !== "boss") || player.attackCooldown > 0) return;
        player.attackCooldown = .38;
        player.attackTimer = .2;
        const candidates = enemies.slice();
        if (boss) candidates.push(boss);
        const target = candidates
          .filter(enemy => ((enemy.x - player.x) * player.facing) > -24)
          .map(enemy => ({ enemy, distance: Math.hypot(enemy.x - player.x, (enemy.y - player.y) * 1.25) }))
          .filter(entry => entry.distance < player.size * 1.65 + (entry.enemy.width || entry.enemy.size) * .38)
          .sort((a, b) => a.distance - b.distance)[0]?.enemy;

        if (!target) {
          setMessage("Your attack missed. Face an enemy and move closer.", .9);
          return;
        }

        const isBoss = target === boss;
        target.hp = Math.max(0, target.hp - (isBoss ? PLAYER_BOSS_DAMAGE : PLAYER_SNAKE_DAMAGE));
        target.hitFlash = .18;
        if (isBoss) {
          updateHud();
          setMessage(`Fox boss hit for ${PLAYER_BOSS_DAMAGE} damage.`, 1);
          if (boss.hp <= 0) finishQuest("victory");
          return;
        }

        if (target.hp <= 0) {
          enemies = enemies.filter(enemy => enemy !== target);
          snakesDefeated++;
          updateHud();
          setMessage(`Snake defeated! ${snakesDefeated} of ${MAX_SNAKES}.`, 1.2);
          if (snakesDefeated >= MAX_SNAKES) {
            startBoss();
          } else {
            maybeSpawnSnake();
          }
        } else {
          setMessage(`Snake hit for ${PLAYER_SNAKE_DAMAGE} damage.`, .9);
        }
      }

      function movePlayer(player, movement, verticalMovement) {
        player.y = clamp(player.y + verticalMovement, height * .44, height * .75);
        let cameraShift = 0;
        if (phase === "boss") {
          player.x = clamp(player.x + movement, 36, width - 36);
        } else if (movement > 0) {
          const nextX = player.x + movement;
          const cameraAnchor = width * .62;
          if (nextX > cameraAnchor) {
            cameraShift = nextX - cameraAnchor;
            player.x = cameraAnchor;
          } else player.x = Math.min(nextX, width - 36);
        } else if (movement < 0) {
          const nextX = player.x + movement;
          const cameraAnchor = width * .3;
          if (nextX < cameraAnchor) {
            cameraShift = nextX - cameraAnchor;
            player.x = cameraAnchor;
          } else player.x = Math.max(nextX, 36);
        }

        if (cameraShift) {
          // The path is a repeating image strip; wrapping the offset returns its left edge to the start.
          scrollOffset = positiveModulo(scrollOffset + cameraShift, backgroundTileWidth || 1);
          enemies.forEach(enemy => { enemy.x -= cameraShift; });
          if (cameraShift > 0 && phase === "snakes") {
            distanceSinceSpawn += cameraShift;
            if (distanceSinceSpawn >= Math.max(360, width * .48)) spawnPending = true;
          }
        }
        return cameraShift;
      }

      function updateSnakes(dt) {
        enemies.forEach(enemy => {
          enemy.attackCooldown = Math.max(0, enemy.attackCooldown - dt);
          enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
          const dx = player.x - enemy.x;
          const dy = player.y - enemy.y;
          if (Math.abs(dx) > 1) enemy.facing = Math.sign(dx);
          if (Math.abs(dx) > 8) enemy.x += Math.sign(dx) * 92 * dt;
          if (Math.abs(dy) > 4) enemy.y += Math.sign(dy) * 44 * dt;

          const closeX = Math.abs(player.x - enemy.x) < player.size * .5 + enemy.width * .3;
          const closeY = Math.abs(player.y - enemy.y) < player.size * .66;
          if (closeX && closeY && enemy.attackCooldown <= 0) {
            enemy.attackCooldown = 1.1;
            takeDamage(SNAKE_DAMAGE, "Snake");
          }
        });
        enemies = enemies.filter(enemy => enemy.x > -enemy.width);
      }

      function updateBoss(dt) {
        if (!boss) return;
        boss.hitFlash = Math.max(0, boss.hitFlash - dt);
        if (boss.state === "idle" && Math.abs(player.x - boss.x) > 1) boss.facing = Math.sign(player.x - boss.x);
        const standOff = player.size * .7 + boss.size * .32;
        if (boss.state === "idle") {
          if (boss.x - player.x > standOff + 18) boss.x -= Math.min(75 * dt, boss.x - player.x - standOff);
          boss.timer -= dt;
          if (boss.timer <= 0) {
            boss.mode = boss.attackNumber % 2 === 0 ? "charge" : "wave";
            boss.attackNumber++;
            boss.state = "tell";
            boss.timer = .72;
            boss.targetX = player.x;
            boss.targetY = player.y;
            if (boss.mode === "wave") {
              boss.waveDirection = Math.sign(player.x - boss.x) || boss.facing;
              const gap = 1 + Math.floor(Math.random() * 7);
              boss.waveLanes = Array.from({ length: 10 }, (_, i) => i)
                .filter(i => i !== gap && i !== gap + 1);
              // Even a chicken on the opposite edge can reach the opening during the tell.
              boss.timer = Math.max(.95, height * .31 / (TOWN_SPEED * movementScale) + .22);
            }
            boss.chargeHit = false;
            setMessage(boss.mode === "charge" ? "Fox charge! Dodge the marked spot." : "Shockwave! Move into the opening.", boss.timer);
          }
        } else if (boss.state === "tell") {
          boss.timer -= dt;
          if (boss.timer <= 0) {
            if (boss.mode === "charge") {
              boss.state = "charge";

            } else {
              for (const lane of boss.waveLanes) {
                projectiles.push({ x: boss.x, lane, vx: boss.waveDirection * Math.max(230, width * .55) });
              }
              boss.state = "recover";
              boss.timer = .72;
              boss.timerAfterAttack = 1.35;
            }
          }
        } else if (boss.state === "charge") {
          const dx = boss.targetX - boss.x, dy = boss.targetY - boss.y;
          const distance = Math.hypot(dx, dy);
          const step = Math.max(470, width * .82) * dt;
          const fraction = distance ? Math.min(1, step / distance) : 1;
          const oldX = boss.x, oldY = boss.y;
          boss.x += dx * fraction;
          boss.y += dy * fraction;
          // Test the whole step so a long frame cannot skip a contact.
          const sx = boss.x - oldX, sy = boss.y - oldY;
          const along = clamp(((player.x - oldX) * sx + (player.y - oldY) * sy) / (sx*sx + sy*sy || 1), 0, 1);
          if (!boss.chargeHit && Math.abs(oldX + along*sx - player.x) < player.size * .42 + boss.size * .27 &&
              Math.abs(oldY + along*sy - player.y) < player.size * .65) {
            boss.chargeHit = true;
            takeDamage(BOSS_DAMAGE, "Fox charge");
          }
          if (fraction === 1) {
            boss.state = "recover";
            boss.timer = .72;
            boss.timerAfterAttack = 1.35;
          }
        } else if (boss.state === "recover") {
          boss.timer -= dt;
          if (boss.timer <= 0) {
            boss.state = "idle";
            boss.timer = boss.timerAfterAttack || 1.25;
            boss.timerAfterAttack = 0;
          }
        }

        projectiles.forEach(projectile => {
          const oldX = projectile.x;
          projectile.x += projectile.vx * dt;
          const reach = waveRadius() + player.size * .22;
          if (player.x >= Math.min(oldX, projectile.x) - reach && player.x <= Math.max(oldX, projectile.x) + reach &&
              Math.abs(laneY(projectile.lane) - player.y) <= height * .031 * .65) {
            takeDamage(BOSS_DAMAGE, "Fox shockwave");
            projectile.x = projectile.vx > 0 ? width + 100 : -100;
          }
        });
        projectiles = projectiles.filter(projectile => projectile.x > -80 && projectile.x < width + 80);
      }

      function update(dt) {
        if (phase !== "snakes" && phase !== "boss") return;
        if (statusTimer > 0) {
          statusTimer -= dt;
          if (statusTimer <= 0) messageEl.textContent = "Move with WASD, arrows, or click a spot. Press J to attack.";
        }
        player.attackCooldown = Math.max(0, player.attackCooldown - dt);
        player.attackTimer = Math.max(0, player.attackTimer - dt);
        player.invulnerable = Math.max(0, player.invulnerable - dt);
        walker.update(dt);
        maybeSpawnSnake();
        if (phase === "snakes") updateSnakes(dt);
        if (phase === "boss") updateBoss(dt);
      }

      function drawBackground() {
        ctx.fillStyle = "#426c3c";
        ctx.fillRect(0, 0, width, height);
        if (!ready(backgroundImage)) {
          ctx.fillStyle = "#d0b36a";
          ctx.fillRect(0, height * .49, width, height * .12);
          return;
        }
        const tileWidth = backgroundTileWidth || height * BG_W / BG_H;
        const offset = positiveModulo(scrollOffset, tileWidth);
        for (let x = -offset; x < width; x += tileWidth) {
          ctx.drawImage(backgroundImage, BG_LEFT, 0, BG_W, BG_H, x, 0, tileWidth, height);
        }
      }

      function drawShadow(x, y, w) {
        ctx.fillStyle = "rgba(21, 37, 24, .34)";
        ctx.beginPath();
        ctx.ellipse(x, y, w * .32, Math.max(5, w * .075), 0, 0, Math.PI * 2);
        ctx.fill();
      }

      function drawHealthBar(x, y, w, hp, maxHp) {
        ctx.fillStyle = "rgba(255,255,255,.92)";
        ctx.fillRect(x - w / 2 - 2, y - 2, w + 4, 10);
        ctx.fillStyle = "#5a3630";
        ctx.fillRect(x - w / 2, y, w, 6);
        ctx.fillStyle = hp / maxHp > .35 ? "#39a978" : "#e76f51";
        ctx.fillRect(x - w / 2, y, w * Math.max(0, hp / maxHp), 6);
      }

      function drawImageSprite(image, source, x, feetY, w, h, facing, flash = 0) {
        ctx.save();
        ctx.translate(x, feetY);
        if (facing < 0) ctx.scale(-1, 1);
        if (flash > 0) {
          ctx.shadowColor = "#fff6a8";
          ctx.shadowBlur = 22;
        }
        if (ready(image)) {
          if (source) ctx.drawImage(image, source.x, source.y, source.w, source.h, -w / 2, -h, w, h);
          else ctx.drawImage(image, -w / 2, -h, w, h);
        } else {
          ctx.fillStyle = "#fff4c7";
          ctx.fillRect(-w / 2, -h, w, h);
        }
        ctx.restore();
      }

      function laneY(lane) { return height * (.44 + (lane + .5) * .031); }
      function waveRadius() { return height * .031 * .42; }

      function draw() {
        ctx.clearRect(0, 0, width, height);
        ctx.imageSmoothingEnabled = false;
        drawBackground();

        enemies.forEach(enemy => {
          drawShadow(enemy.x, enemy.y, enemy.width);
          drawImageSprite(snakeImage, SNAKE_SOURCE, enemy.x, enemy.y, enemy.width, enemy.height, -enemy.facing, enemy.hitFlash);
          drawHealthBar(enemy.x, enemy.y - enemy.height - 13, enemy.width * .68, enemy.hp, 50);
        });

        if (boss) {
          if (boss.state === "tell" && boss.mode === "charge") {
            ctx.strokeStyle = "rgba(255, 132, 76, .75)";
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(boss.x, boss.y);
            ctx.lineTo(boss.targetX, boss.targetY);
            ctx.stroke();
            ctx.beginPath();
            ctx.ellipse(boss.targetX, boss.targetY, player.size * .34, player.size * .13, 0, 0, Math.PI * 2);
            ctx.stroke();
          } else if (boss.state === "tell" && boss.mode === "wave") {
            const edge = boss.waveDirection > 0 ? width : 0;
            for (const lane of boss.waveLanes) {
              const y = laneY(lane) - player.size * .42;
              ctx.fillStyle = "rgba(255, 142, 59, .3)";
              ctx.fillRect(boss.x, y - waveRadius(), edge - boss.x, waveRadius() * 2);
            }
          }
          drawShadow(boss.x, boss.y, boss.size);
          drawImageSprite(foxImage, FOX_SOURCE, boss.x, boss.y, boss.size, boss.size, boss.facing, boss.hitFlash);
          projectiles.forEach(projectile => {
            ctx.fillStyle = "#f08b49";
            ctx.beginPath();
            ctx.arc(projectile.x, laneY(projectile.lane) - player.size * .42, waveRadius(), 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#fff0a5";
            ctx.beginPath();
            ctx.arc(projectile.x, laneY(projectile.lane) - player.size * .42, waveRadius() * .43, 0, Math.PI * 2);
            ctx.fill();
          });
          if (boss.state === "tell") {
            ctx.fillStyle = "#7c302b";
            ctx.font = `800 ${Math.max(14, height * .023)}px Inter, sans-serif`;
            ctx.textAlign = "center";
            ctx.fillText(boss.mode === "charge" ? "CHARGING!" : "SHOCKWAVE!", boss.x, boss.y - boss.size - 24);
          }
        }

        drawShadow(player.x, player.y, player.size * (phase === "defeat" ? 1.5 : 1));
        if (player.invulnerable > 0 && Math.floor(player.invulnerable * 16) % 2 === 0) ctx.globalAlpha = .48;
        if (phase === "defeat") {
          drawImageSprite(roastedImage, null, player.x, player.y, player.size * 1.52, player.size * .95, player.facing);
        } else {
          const hop = player.moving ? Math.abs(Math.sin(player.t * 14)) * 2 * movementScale : 0;
          Game.hen.draw(ctx, player.x, player.y - hop, player.size, player.facing);
        }
        ctx.globalAlpha = 1;
        if (player.attackTimer > 0 && ready(swordImage)) {
          const progress = 1 - player.attackTimer / .2;
          const size = player.size * 1.25;
          ctx.save();
          ctx.translate(player.x + player.facing * player.size * .28, player.y - player.size * .48);
          ctx.scale(player.facing, 1);
          ctx.rotate(-.78 + progress * 2.2);
          ctx.drawImage(swordImage, -size * .13, -size * .86, size, size);
          ctx.restore();
        }
      }

      function loop(now) {
        if (!running) return;
        const dt = Math.min(.05, (now - lastFrame) / 1000);
        lastFrame = now;
        if (!Game.ui.promptOpen()) update(dt);
        draw();
        frameId = requestAnimationFrame(loop);
      }

      function onKeyDown(event) {
        if (Game.ui.promptOpen()) return;
        if (event.key === "Escape") { Game.navigate("town"); return; }
        if ((event.key === "j" || event.key === "J") && !event.repeat) {
          event.preventDefault();
          attack();
        }
      }
      function onCanvasClick(event) {
        if (phase !== "snakes" && phase !== "boss") return;
        const rect = canvas.getBoundingClientRect();
        walker.stop();
        walker.setTarget({
          x: clamp(event.clientX - rect.left, 36, width - 36),
          y: clamp(event.clientY - rect.top, height * .44, height * .75)
        });
      }

      window.addEventListener("keydown", onKeyDown);
      walker.attach();
      window.addEventListener("resize", resize);
      canvas.addEventListener("click", onCanvasClick);
      attackButton.addEventListener("click", attack);
      root.querySelector("#quest-restart").addEventListener("click", () => Game.navigate("battle"));
      root.querySelector("#quest-return").addEventListener("click", () => Game.navigate("town"));

      cleanup = () => {
        running = false;
        cancelAnimationFrame(frameId);
        window.removeEventListener("keydown", onKeyDown);
        walker.detach();
        window.removeEventListener("resize", resize);
        canvas.removeEventListener("click", onCanvasClick);
        cleanup = null;
      };

      resize();
      Game.state.player.hp = 100;
      updateHud();
      frameId = requestAnimationFrame(now => { lastFrame = now; loop(now); });
    }
  };
})(window.Game);

