/**
 * Lightweight zero-dependency Canvas Confetti, Stage Shake & Floating Arcade Banner Popups!
 */
export function burstConfetti() {
  const canvas = document.createElement("canvas");
  canvas.style.cssText =
    "position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9999;";
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  document.body.appendChild(canvas);

  const ctx = canvas.getContext("2d");
  const colors = ["#FFD60A", "#FF3366", "#00E5A3", "#38BDF8", "#A855F7", "#FFFDF5"];
  const pieces = Array.from({ length: 80 }, () => ({
    x: canvas.width * (0.22 + Math.random() * 0.56),
    y: canvas.height * 0.4,
    vx: (Math.random() - 0.5) * 17,
    vy: -Math.random() * 15 - 5,
    size: 6 + Math.random() * 7,
    rot: Math.random() * Math.PI * 2,
    vRot: (Math.random() - 0.5) * 0.26,
    color: colors[Math.floor(Math.random() * colors.length)],
  }));

  let frame = 0;
  function tick() {
    frame++;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const p of pieces) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.42;
      p.vx *= 0.99;
      p.rot += p.vRot;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
      ctx.restore();
    }
    if (frame < 85) {
      requestAnimationFrame(tick);
    } else {
      canvas.remove();
    }
  }
  requestAnimationFrame(tick);
}

export function triggerStageShake() {
  document.body.classList.remove("stage-shake");
  void document.body.offsetWidth;
  document.body.classList.add("stage-shake");
  setTimeout(() => document.body.classList.remove("stage-shake"), 480);
}

/**
 * Spawns an animated comic/game-show floating FX badge ("🎯 +10 PTS!", "⏰ TIME'S UP!", "↪️ BOUNCED!")
 */
export function spawnActionBanner(label, tone = "good") {
  const el = document.createElement("div");
  el.className = `fx-banner-pop fx-${tone}`;
  el.textContent = label;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1650);
}
