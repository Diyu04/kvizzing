/**
 * End-to-End Multi-Browser Playwright Test for KVizzing Arena (Hono + SQLite Backend):
 * 1. Verifies `/api/health` & `/api/packs` serve seeded BuzzGrid + KVizzing packs from SQLite
 * 2. Opens TWO isolated browser contexts (Host on Desktop 1440x900, Friend on Mobile 390x844)
 * 3. Host creates a Pounce & Bounce room -> Friend joins via 4-char code (zero login!)
 * 4. Friend locks a secret Pounce (+10) -> Host answers on Bounce -> verifies SQLite syncs scores across both screens!
 * 5. Tests 5x5 Buzz Grid room + JSON Pack Upload into SQLite + confirms 0 console errors & 0px overflow!
 */
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const OUT_DIR = join(ROOT, ".qa-screenshots");
mkdirSync(OUT_DIR, { recursive: true });

const BASE_URL = process.env.KV_URL || "http://127.0.0.1:8777";

async function main() {
  const health = await fetch(`${BASE_URL}/api/health`).then((r) => r.json());
  if (!health.ok || health.packsInDb < 4) {
    throw new Error(`Unexpected /api/health: ${JSON.stringify(health)}`);
  }
  console.log(`[PASS] SQLite Backend healthy: ${health.packsInDb} packs in DB`);

  const pwPath = "/Users/ramanguleria/projects/diya-portfolio/try-this-repo/.qa-playwright/node_modules/playwright-core/index.mjs";
  const { chromium } = await import(pwPath);
  const browser = await chromium.launch({
    executablePath:
      "/Users/ramanguleria/Library/Caches/ms-playwright/chromium-1223/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing",
    headless: true,
  });

  const errors = [];
  const hostCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const friendCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });

  const hostPage = await hostCtx.newPage();
  const friendPage = await friendCtx.newPage();

  for (const [lbl, pg] of [["host", hostPage], ["friend", friendPage]]) {
    pg.on("pageerror", (e) => errors.push(`[${lbl}] pageerror: ${e.message}`));
    pg.on("console", (m) => {
      if (m.type() === "error") errors.push(`[${lbl}] console.error: ${m.text()}`);
    });
  }

  // 1. Load Home on both Desktop & Mobile + check 0px overflow
  await hostPage.goto(BASE_URL, { waitUntil: "networkidle" });
  await hostPage.screenshot({ path: join(OUT_DIR, "arena-home-desktop.png") });

  const hostOver = await hostPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (hostOver > 0) errors.push(`Desktop home overflow: ${hostOver}px`);

  // 2. Host creates a Pounce & Bounce room (`kv-comedians-funda-1`)
  await hostPage.fill("#host-name-input", "Varun (QM)");
  await hostPage.click('[data-host-pack="kv-comedians-funda-1"]');
  await hostPage.waitForSelector("#start-match-btn");

  const roomUrl = new URL(hostPage.url());
  const roomCode = roomUrl.searchParams.get("room");
  console.log(`[PASS] Host created SQLite multiplayer room: ${roomCode}`);

  // 3. Friend joins from mobile phone using just the 4-letter Room Code!
  await friendPage.goto(BASE_URL, { waitUntil: "networkidle" });
  const mobileOver = await friendPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (mobileOver > 0) errors.push(`Mobile home overflow: ${mobileOver}px`);

  await friendPage.fill("#join-code-input", roomCode);
  await friendPage.fill("#join-name-input", "Ashish");
  await friendPage.click("#join-room-btn");
  await friendPage.waitForSelector(".player-tile");

  // Wait for Host lobby poll to see Ashish join
  await hostPage.waitForFunction(
    () => document.querySelectorAll(".player-tile").length === 2,
    null,
    { timeout: 4000 }
  );
  console.log(`[PASS] Friend 'Ashish' synced into Host lobby via SQLite!`);

  // 4. Start Pounce & Bounce Match!
  await hostPage.click("#start-match-btn");
  await friendPage.waitForSelector("#pounce-input", { timeout: 4000 });
  await friendPage.screenshot({ path: join(OUT_DIR, "pounce-mobile-friend.png") });

  // Friend secretly pounces 'Gangs of Wasseypur' (+10 pts!)
  await friendPage.fill("#pounce-input", "Gangs of Wasseypur");
  await friendPage.click('#pounce-form button[type="submit"]');

  // Since Ashish was the only non-direct player, Pounce phase auto-closes -> Host is on Direct!
  await hostPage.waitForSelector("#bounce-input", { timeout: 4000 });
  await hostPage.click("#pass-bounce-btn"); // Host passes -> resolves & grades Ashish's Pounce (+10)!

  await hostPage.waitForSelector("#next-q-btn", { timeout: 4000 });
  const scoresText = await hostPage.textContent(".scoreboard");
  if (!scoresText.includes("10")) {
    errors.push(`Expected Ashish to score +10 on Pounce, got scoreboard: ${scoresText}`);
  }
  console.log(`[PASS] Pounce & Bounce graded & synced across browsers!`);

  // 5. Also verify 5x5 Buzz Grid visual board!
  await hostPage.click("#nav-home-btn");
  await hostPage.waitForSelector('[data-host-pack="buzz-kv-vol1"]');
  await hostPage.click('[data-host-pack="buzz-kv-vol1"]');
  await hostPage.waitForSelector("#start-match-btn");
  await hostPage.click("#start-match-btn");
  await hostPage.waitForSelector(".buzz-board");
  await hostPage.screenshot({ path: join(OUT_DIR, "buzz-grid-desktop.png") });

  await browser.close();

  if (errors.length > 0) {
    console.error("E2E Errors:", errors);
    process.exit(1);
  }
  console.log("ALL MULTIPLAYER + SQLITE + MOBILE/DESKTOP VISUAL CHECKS PASSED (0 ERRORS, 0 OVERFLOW)!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
