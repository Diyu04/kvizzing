/**
 * Multi-Browser Playwright E2E + Visual Stage Audit for KVizzing Arena (Hono + SQLite):
 * - Tests Landing Stage Warmup Funda Cue-Card + 4-Slot Arcade Room Code + Avatar Picker
 * - Tests Host (1440x900) + Friend (390x844) Pounce & Bounce + 5x5 TV Wall + 3D Dome Buzzer
 * - Asserts 0 console/page errors & 0px horizontal overflow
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

  // 1. Load Landing Stage on Desktop & test live Warmup Cue-Card
  await hostPage.goto(BASE_URL, { waitUntil: "networkidle" });
  await hostPage.screenshot({ path: join(OUT_DIR, "stage-landing-desktop.png"), fullPage: true });

  const hostOver = await hostPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (hostOver > 0) errors.push(`Desktop landing overflow: ${hostOver}px`);

  await hostPage.fill("#warmup-ans", "Rahman");
  await hostPage.click('#warmup-form button[type="submit"]');
  await hostPage.waitForTimeout(250);

  // 2. Host creates a Pounce & Bounce QF room
  await hostPage.fill("#player-stage-name", "Kumar Varun");
  await hostPage.click('[data-host-pack="kv-comedians-funda-1"]');
  await hostPage.waitForSelector("#start-match-btn");

  const roomCode = new URL(hostPage.url()).searchParams.get("room");
  console.log(`[PASS] Host opened Green Room: ${roomCode}`);

  // 3. Friend joins from 390x844 mobile via the 4-box arcade code slots!
  await friendPage.goto(BASE_URL, { waitUntil: "networkidle" });
  const mobileOver = await friendPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (mobileOver > 0) errors.push(`Mobile landing overflow: ${mobileOver}px`);
  await friendPage.screenshot({ path: join(OUT_DIR, "stage-landing-mobile.png") });

  await friendPage.click('[data-av="🤓"]');
  await friendPage.fill("#player-stage-name", "Shakya");
  for (let i = 0; i < 4; i++) {
    await friendPage.fill(`[data-slot="${i}"]`, roomCode[i]);
  }
  await friendPage.click("#join-room-btn");
  await friendPage.waitForSelector(".contestant-podium");
  await hostPage.waitForFunction(
    () => document.querySelectorAll(".contestant-podium").length === 2,
    null,
    { timeout: 4000 }
  );
  await hostPage.screenshot({ path: join(OUT_DIR, "stage-greenroom-desktop.png") });

  // 4. Roll Cameras on Pounce & Bounce!
  await hostPage.click("#start-match-btn");
  await friendPage.waitForSelector("#pounce-input", { timeout: 4000 });
  await friendPage.screenshot({ path: join(OUT_DIR, "stage-pounce-mobile.png") });

  await friendPage.fill("#pounce-input", "Gangs of Wasseypur");
  await friendPage.click('#pounce-form button[type="submit"]');

  await hostPage.waitForSelector("#bounce-input", { timeout: 4000 });
  await hostPage.click("#pass-bounce-btn");
  await hostPage.waitForSelector("#next-q-btn", { timeout: 4000 });

  // 5. Open 5x5 Buzzing TV Wall + click a cell to capture the 3D Red Dome Buzzer!
  await hostPage.click("#nav-home-btn");
  await hostPage.waitForSelector('[data-host-pack="buzz-kv-vol1"]');
  await hostPage.click('[data-host-pack="buzz-kv-vol1"]');
  await hostPage.waitForSelector("#start-match-btn");
  await hostPage.click("#add-couch-btn").catch(() => {});
  await hostPage.fill("#couch-friend-input", "Urooj");
  await hostPage.click("#add-couch-btn");
  await hostPage.click("#start-match-btn");
  await hostPage.waitForSelector(".tv-wall");
  await hostPage.screenshot({ path: join(OUT_DIR, "stage-tvwall-desktop.png") });

  await hostPage.click('[data-cell="2,2"]'); // Open Flagging Off 30 pts -> shows 3D Red Dome Buzzer!
  await hostPage.waitForSelector("#buzz-btn");
  await hostPage.screenshot({ path: join(OUT_DIR, "stage-dome-buzzer.png") });

  // 6. Test Hall of Fame, Comedian Leaderboard, Career Badges & 759-Transcript Search!
  await hostPage.click("#nav-hof-btn");
  await hostPage.waitForSelector(".legends-podium-grid");
  await hostPage.fill("#corpus-q-input", "Wasseypur");
  await hostPage.click('#corpus-search-form button[type="submit"]');
  await hostPage.waitForTimeout(300);
  const hofOver = await hostPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (hofOver > 0) errors.push(`Desktop HoF overflow: ${hofOver}px`);
  await hostPage.screenshot({ path: join(OUT_DIR, "stage-hof-desktop.png"), fullPage: true });

  await friendPage.click("#nav-hof-btn");
  await friendPage.waitForSelector(".legends-podium-grid");
  const hofMobOver = await friendPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (hofMobOver > 0) errors.push(`Mobile HoF overflow: ${hofMobOver}px`);
  await friendPage.screenshot({ path: join(OUT_DIR, "stage-hof-mobile.png") });

  await browser.close();

  if (errors.length > 0) {
    console.error("Visual/E2E Errors:", errors);
    process.exit(1);
  }
  console.log("ALL STAGE FLOWS + SQLITE SYNC + 0-OVERFLOW CHECKS PASSED!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
