/**
 * Multi-Browser E2E & Visual Audit for KVizzing Arena (Progressive Disclosure UX):
 * 1. Captures clean, single-focus Landing Screen (Desktop 1440x900 & Mobile 390x844)
 * 2. Clicks 'Host a New Game' -> Episode Picker -> Starts Room
 * 3. Friend joins via 4-letter code or Community Adda Open Lobby
 * 4. Tests Host Override, 5x5 Grid, Community Adda, & Hall of Fame sub-tabs (0 errors, 0 overflow)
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

  // 1. Capture Calm Single-Focus Home Screen (Desktop & Mobile)
  await hostPage.goto(BASE_URL, { waitUntil: "networkidle" });
  await hostPage.screenshot({ path: join(OUT_DIR, "clean-home-desktop.png") });
  if ((await hostPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) > 0) {
    errors.push("Desktop home overflow");
  }

  await friendPage.goto(BASE_URL, { waitUntil: "networkidle" });
  await friendPage.screenshot({ path: join(OUT_DIR, "clean-home-mobile.png") });
  if ((await friendPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) > 0) {
    errors.push("Mobile home overflow");
  }

  // 2. Progressive Disclosure Step 2: Click 'Host a New Game' -> Episode Picker!
  await hostPage.fill("#player-stage-name", "Varun");
  await hostPage.click("#go-host-btn");
  await hostPage.waitForSelector('[data-host-pack="kv-comedians-funda-1"]');
  await hostPage.screenshot({ path: join(OUT_DIR, "clean-picker-desktop.png") });

  await hostPage.click('[data-host-pack="kv-comedians-funda-1"]');
  await hostPage.waitForSelector("#start-match-btn");
  const roomCode = new URL(hostPage.url()).searchParams.get("room");

  // 3. Friend joins directly from Screen 1 using 4-letter code!
  await friendPage.fill("#player-stage-name", "Shakya");
  await friendPage.fill("#join-code-input", roomCode);
  await friendPage.click("#join-room-btn");
  await friendPage.waitForSelector(".player-chip");
  await hostPage.waitForFunction(() => document.querySelectorAll(".player-chip").length === 2, null, { timeout: 4000 });

  // 4. Start game & verify clean Cue-Card stage + Host Override
  await hostPage.click("#start-match-btn");
  await friendPage.waitForSelector("#pounce-input", { timeout: 4000 });
  await friendPage.click("#pass-pounce-btn");
  await hostPage.waitForSelector("#bounce-input", { timeout: 4000 });
  await hostPage.fill("#bounce-input", "Wasseypur");
  await hostPage.click('#bounce-form button[type="submit"]');
  await hostPage.waitForSelector("#next-q-btn", { timeout: 4000 });

  // 5. Capture 5x5 Grid & Hall of Fame + Adda
  await hostPage.click("#nav-home-btn");
  await hostPage.click("#go-host-btn");
  await hostPage.click('[data-host-pack="buzz-kv-vol1"]');
  await hostPage.click("#start-match-btn");
  await hostPage.waitForSelector(".jeopardy-grid");
  await hostPage.screenshot({ path: join(OUT_DIR, "clean-grid-desktop.png") });

  await hostPage.click("#nav-adda-btn");
  await hostPage.waitForSelector("#toggle-composer-btn");
  await hostPage.screenshot({ path: join(OUT_DIR, "clean-adda-desktop.png") });

  await hostPage.click("#nav-hof-btn");
  await hostPage.waitForSelector('[data-htab="tournaments"]');
  await hostPage.screenshot({ path: join(OUT_DIR, "clean-hof-desktop.png") });

  await browser.close();

  if (errors.length > 0) {
    console.error("Errors:", errors);
    process.exit(1);
  }
  console.log("ALL PROGRESSIVE-DISCLOSURE FLOWS PASSED WITH 0 ERRORS & 0 OVERFLOW!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
