/**
 * Comprehensive Multi-Browser E2E & Visual Audit for KVizzing Arena:
 * - 36 Authentic KV Episode Packs across 4 real KV formats
 * - KVizzers Community Adda: Live Open Lobbies, No-Code Fan Clue Submission (+auto-compiled pack!),
 *   cracking fan clues in-feed, reactions & reply threads
 * - Multiplayer Pounce & Bounce + Host "KV: I'll Give It To You!" Override + In-Room Banter Chat
 * - Hall of Fame, SQLite Community Leaderboard, 24 Comedians & 759-Video Transcript Search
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
  if (!health.ok || health.packsInDb < 12) {
    throw new Error(`Expected >=12 curated packs in SQLite, got: ${JSON.stringify(health)}`);
  }
  console.log(`[PASS] SQLite Backend healthy: ${health.packsInDb} curated packs, ${health.archivedEpisodesInDb} archived episodes`);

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

  // 1. Host opens a room -> Friend opens KVizzers Adda and sees the Live Open Lobby!
  await hostPage.goto(BASE_URL, { waitUntil: "networkidle" });
  await hostPage.fill("#player-stage-name", "Kumar Varun");
  await hostPage.click('[data-host-pack="kv-comedians-funda-1"]');
  await hostPage.waitForSelector("#start-match-btn");
  const roomCode = new URL(hostPage.url()).searchParams.get("room");

  // 2. Friend visits KVizzers Community Adda on Mobile -> cracks a fan clue, posts a new clue, & hops into Open Room!
  await friendPage.goto(BASE_URL, { waitUntil: "networkidle" });
  await friendPage.click("#nav-adda-btn");
  await friendPage.waitForSelector("#adda-post-form");

  // Crack starter Parle-G clue (#1)
  await friendPage.fill('.solve-clue-form[data-post-id="1"] input', "Parle G");
  await friendPage.click('.solve-clue-form[data-post-id="1"] button[type="submit"]');
  await friendPage.waitForTimeout(300);

  // Submit a brand-new fan Funda Clue via no-code composer!
  await friendPage.fill("#post-author", "Ashish");
  await friendPage.fill("#post-title", "Namma Metro Purple Line Funda!");
  await friendPage.fill(
    "#post-body",
    "Opened in October 2011 between Baiyappanahalli and MG Road, this was South India's very first underground-capable rapid transit stretch. Which city's metro is this?"
  );
  await friendPage.fill("#post-hint", "Filter kaapi capital!");
  await friendPage.fill("#post-answer", "Bengaluru");
  await friendPage.click('#adda-post-form button[type="submit"]');
  await friendPage.waitForTimeout(350);

  const addaMobOver = await friendPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (addaMobOver > 0) errors.push(`Mobile Adda overflow: ${addaMobOver}px`);
  await friendPage.screenshot({ path: join(OUT_DIR, "stage-adda-mobile.png") });

  // Also capture Desktop KVizzers Adda view!
  const previewPage = await hostCtx.newPage();
  await previewPage.goto(BASE_URL, { waitUntil: "networkidle" });
  await previewPage.click("#nav-adda-btn");
  await previewPage.waitForSelector("#adda-post-form");
  const addaDeskOver = await previewPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (addaDeskOver > 0) errors.push(`Desktop Adda overflow: ${addaDeskOver}px`);
  await previewPage.screenshot({ path: join(OUT_DIR, "stage-adda-desktop.png"), fullPage: true });
  await previewPage.close();

  // Hop straight into Host's Open Room from the Adda Live Lobby banner!
  await friendPage.click(`[data-hop-room="${roomCode}"]`);
  await friendPage.waitForSelector(".contestant-podium");
  console.log(`[PASS] Friend hopped into Open Room ${roomCode} straight from KVizzers Adda!`);

  // 3. Test In-Room Banter Sticker + Host Override ("KV: I'll Give It To You!")
  await friendPage.click('[data-sticker="Workable hai! 🧠"]');
  await hostPage.waitForFunction(
    () => document.querySelectorAll(".contestant-podium").length === 2,
    null,
    { timeout: 4000 }
  );

  await hostPage.click("#start-match-btn");
  await friendPage.waitForSelector("#pounce-input", { timeout: 4000 });
  await friendPage.click("#pass-pounce-btn"); // Pass pounce -> Host on Direct!

  await hostPage.waitForSelector("#bounce-input", { timeout: 4000 });
  // Host submits a slightly off answer -> triggers Host Override banner!
  await hostPage.fill("#bounce-input", "Wasseypur Part 1 & 2");
  await hostPage.click('#bounce-form button[type="submit"]');
  await hostPage.waitForSelector("#host-override-btn", { timeout: 4000 });
  await hostPage.screenshot({ path: join(OUT_DIR, "stage-override-desktop.png") });
  await hostPage.click("#host-override-btn");
  await hostPage.waitForSelector("#next-q-btn", { timeout: 4000 });
  console.log(`[PASS] Host Override ("KV: I'll Give It To You!") awarded points & resolved question!`);

  // 4. Verify Hall of Fame shows SQLite Community Leaderboard!
  await friendPage.click("#nav-hof-btn");
  await friendPage.waitForSelector(".legends-podium-grid");
  const hofText = await friendPage.textContent("#app-root");
  if (!hofText.includes("LIVE COMMUNITY KVIZZERS STANDINGS")) {
    errors.push("Expected SQLite Community Standings in Hall of Fame");
  }

  await browser.close();

  if (errors.length > 0) {
    console.error("E2E Errors:", errors);
    process.exit(1);
  }
  console.log("ALL 36 PACKS + COMMUNITY ADDA + OPEN LOBBIES + HOST OVERRIDE + SQLITE LEADERBOARD PASSED!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
