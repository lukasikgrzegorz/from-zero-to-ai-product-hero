const character = document.querySelector(".character");
const map = document.querySelector(".map");
const npc = document.querySelector(".npc");
const gameMessage = document.querySelector(".game-message");
const stars = document.querySelector(".stars");

// Remove map sprites left from the earlier item system before the game starts.
document.querySelectorAll(".map > .map-item").forEach((item) => item.remove());

const tileSize = 16;
const mapColumns = 13;
const mapRows = 14;
const cameraWidth = 160;
const cameraHeight = 144;
const directions = { up: "up", down: "down", left: "left", right: "right" };
const keyDirections = { ArrowUp: directions.up, ArrowDown: directions.down, ArrowLeft: directions.left, ArrowRight: directions.right };
const npcPatrolPoints = [{ x: 80, y: 80 }, { x: 128, y: 80 }, { x: 128, y: 128 }, { x: 80, y: 128 }];
const npcPatrolSegmentDuration = 2.4;

let x = 90;
let y = 34;
let heldDirections = [];
let npcCollisionActive = false;
let npcCollisionPaused = false;
let npcQuestAwaitingInput = false;
let npcPatrolPausedAt = null;
let npcPatrolPausedDuration = 0;
let messageTimeout = null;

const getPixelSize = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--pixel-size")) || 2;

const clearMovementInput = () => {
   heldDirections = [];
   document.querySelectorAll(".dpad-button").forEach((button) => button.classList.remove("pressed"));
};

const hideGameMessage = () => {
   gameMessage.classList.remove("visible");
   gameMessage.hidden = true;
};

const showGameMessage = (text, duration = 0) => {
   gameMessage.textContent = text;
   gameMessage.hidden = false;
   gameMessage.classList.add("visible");
   clearTimeout(messageTimeout);
   if (duration) messageTimeout = window.setTimeout(hideGameMessage, duration);
};

const dismissNpcQuest = () => {
   if (!npcQuestAwaitingInput) return;
   npcQuestAwaitingInput = false;
   npcCollisionPaused = false;
   npcPatrolPausedDuration += performance.now() - npcPatrolPausedAt;
   npcPatrolPausedAt = null;
   hideGameMessage();
   npc?.setAttribute("walking", "true");
};

const spawnQuestCard = () => {
   if (document.querySelector(".map-item--quest-card")) return;
   const pixelSize = getPixelSize();
   const cardX = tileSize + Math.floor(Math.random() * (mapColumns - 3)) * tileSize;
   const cardY = Math.floor(mapRows / 3) * tileSize;
   const card = document.createElement("div");
   card.className = "map-item map-item--quest-card pixel-art";
   card.dataset.x = cardX;
   card.dataset.y = cardY;
   card.style.transform = `translate3d(${cardX * pixelSize}px, ${cardY * pixelSize}px, 0)`;
   card.innerHTML = `<div class="item_shadow pixel-art"></div><div class="item_sprite pixel-art aiph-glow"><div class="aiph-sparkles" aria-hidden="true"><span class="aiph-spark"></span><span class="aiph-spark"></span><span class="aiph-spark"></span><span class="aiph-spark"></span><span class="aiph-spark"></span><span class="aiph-spark"></span><span class="aiph-spark"></span><span class="aiph-spark"></span></div></div>`;
   map.appendChild(card);
};

const updateQuestCard = () => {
   const card = document.querySelector(".map-item--quest-card");
   if (!card) return;
   if (Math.hypot(x - Number(card.dataset.x), y - Number(card.dataset.y)) >= tileSize * 0.8) return;
   card.remove();
   showGameMessage("ZDOBYTO KARTĘ", 1400);
};

const updateNpc = (pixelSize) => {
   if (!npc || npcCollisionPaused) return;
   const patrolTime = (performance.now() - npcPatrolPausedDuration) / 1000;
   const segmentIndex = Math.floor(patrolTime / npcPatrolSegmentDuration) % npcPatrolPoints.length;
   const segmentProgress = (patrolTime % npcPatrolSegmentDuration) / npcPatrolSegmentDuration;
   const from = npcPatrolPoints[segmentIndex];
   const to = npcPatrolPoints[(segmentIndex + 1) % npcPatrolPoints.length];
   const npcX = Math.round(from.x + (to.x - from.x) * segmentProgress);
   const npcY = Math.round(from.y + (to.y - from.y) * segmentProgress);
   const facing = to.x > from.x ? "right" : to.x < from.x ? "left" : to.y > from.y ? "down" : "up";
   npc.setAttribute("facing", facing);
   npc.style.transform = `translate3d(${npcX * pixelSize}px, ${npcY * pixelSize}px, 0)`;

   const collidesWithNpc = Math.hypot(x - npcX, y - npcY) < tileSize * 0.8;
   if (collidesWithNpc && !npcCollisionActive) {
      npcCollisionActive = true;
      npcCollisionPaused = true;
      npcQuestAwaitingInput = true;
      npcPatrolPausedAt = performance.now();
      clearMovementInput();
      character.setAttribute("walking", "false");
      npc.setAttribute("walking", "false");
      showGameMessage("MASZ QUESTA");
   } else if (!collidesWithNpc) {
      npcCollisionActive = false;
   }
};

const updateGame = () => {
   const pixelSize = getPixelSize();
   const direction = npcCollisionPaused ? null : heldDirections[0];
   if (direction === directions.right) x += 1;
   if (direction === directions.left) x -= 1;
   if (direction === directions.down) y += 1;
   if (direction === directions.up) y -= 1;
   x = Math.min(Math.max(x, 0), (mapColumns - 2) * tileSize);
   y = Math.min(Math.max(y, 24), (mapRows - 3) * tileSize);
   character.setAttribute("facing", direction || character.getAttribute("facing"));
   character.setAttribute("walking", direction ? "true" : "false");

   const cameraX = x - 66;
   const cameraY = Math.min(Math.max(y - 42, 0), mapRows * tileSize - cameraHeight);
   map.style.transform = `translate3d(${-cameraX * pixelSize}px, ${-cameraY * pixelSize}px, 0)`;
   character.style.transform = `translate3d(${x * pixelSize}px, ${y * pixelSize}px, 0)`;
   if (npcCollisionPaused) return;
   updateQuestCard();
   updateNpc(pixelSize);
};

const pressDirection = (direction) => {
   if (!direction || heldDirections.includes(direction) || npcQuestAwaitingInput) return;
   heldDirections.unshift(direction);
};

const releaseDirection = (direction) => {
   heldDirections = heldDirections.filter((heldDirection) => heldDirection !== direction);
};

document.addEventListener("keydown", (event) => {
   if (npcQuestAwaitingInput) {
      event.preventDefault();
      dismissNpcQuest();
      return;
   }
   const direction = keyDirections[event.key];
   if (!direction) return;
   event.preventDefault();
   pressDirection(direction);
});

document.addEventListener("keyup", (event) => {
   const direction = keyDirections[event.key];
   if (!direction) return;
   event.preventDefault();
   releaseDirection(direction);
});

document.addEventListener("click", dismissNpcQuest);

document.querySelectorAll(".dpad-button").forEach((button) => {
   const direction = button.classList.contains("dpad-up") ? directions.up : button.classList.contains("dpad-down") ? directions.down : button.classList.contains("dpad-left") ? directions.left : directions.right;
   button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      if (npcQuestAwaitingInput) {
         dismissNpcQuest();
         return;
      }
      button.classList.add("pressed");
      pressDirection(direction);
   });
   ["pointerup", "pointerleave", "pointercancel"].forEach((eventName) => {
      button.addEventListener(eventName, () => {
         button.classList.remove("pressed");
         releaseDirection(direction);
      });
   });
});

const setupPixelMatrixRain = () => {
   if (!stars || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
   const canvas = document.createElement("canvas");
   canvas.className = "matrix-rain";
   stars.appendChild(canvas);
   const context = canvas.getContext("2d");
   const streams = [];
   let pixelSize = 2;
   let width = 0;
   let height = 0;
   let lastFrame = performance.now();
   const createGlyph = () => Array.from({ length: 15 }, (_, index) => {
      const edge = index % 3 === 0 || index % 3 === 2 || index < 3 || index > 11;
      return edge ? Math.random() > 0.38 : Math.random() > 0.6;
   });
   const createStream = () => ({ x: Math.floor(Math.random() * Math.max(width / pixelSize - 3, 1)) * pixelSize, y: -Math.random() * height, speed: pixelSize * (16 + Math.random() * 24), accentSeed: Math.floor(Math.random() * 89), glyphs: Array.from({ length: 6 + Math.floor(Math.random() * 10) }, createGlyph) });
   const resize = () => {
      const rect = stars.getBoundingClientRect();
      pixelSize = getPixelSize();
      width = Math.round(rect.width);
      height = Math.round(rect.height);
      canvas.width = width;
      canvas.height = height;
      streams.length = 0;
      for (let index = 0; index < 44; index += 1) streams.push(createStream());
   };
   const drawGlyph = (glyph, glyphX, glyphY, color, accentSeed) => glyph.forEach((filled, index) => {
      if (!filled) return;
      context.fillStyle = (index * 13 + accentSeed) % 89 === 0 ? "#ff38d1" : color;
      context.fillRect(glyphX + (index % 3) * pixelSize, glyphY + Math.floor(index / 3) * pixelSize, pixelSize, pixelSize);
   });
   const animate = (now) => {
      const delta = Math.min((now - lastFrame) / 1000, 0.05);
      lastFrame = now;
      context.clearRect(0, 0, width, height);
      const glyphStep = pixelSize * 7;
      streams.forEach((stream) => {
         stream.y += stream.speed * delta;
         if (stream.y > height + stream.glyphs.length * glyphStep) Object.assign(stream, createStream(), { y: -stream.glyphs.length * glyphStep });
         stream.glyphs.forEach((glyph, index) => {
            const alpha = index === 0 ? 1 : Math.max(0.12, 0.75 - index * 0.055);
            drawGlyph(glyph, stream.x, stream.y - index * glyphStep, index === 0 ? "#a8fbff" : `rgba(0, 224, 255, ${alpha})`, stream.accentSeed + index * 31);
         });
      });
      window.requestAnimationFrame(animate);
   };
   resize();
   window.addEventListener("resize", resize);
   window.requestAnimationFrame(animate);
};

setupPixelMatrixRain();
window.setInterval(spawnQuestCard, 10000);

const step = () => {
   updateGame();
   window.requestAnimationFrame(step);
};
step();
