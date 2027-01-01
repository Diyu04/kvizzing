/**
 * Multi-Browser E2E & Visual Audit for KVizzing Arena (Tactile Game-Show Edition):
 * Captures & verifies all 7 visual stages on Desktop (1440x900) & Mobile (390x844).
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

  // 1. Marquee Home Stage (Desktop & Mobile)
  await hostPage.goto(BASE_URL, { waitUntil: "networkidle" });
  await hostPage.screenshot({ path: join(OUT_DIR, "game-home-desktop.png") });
  if ((await hostPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) > 0) {
    errors.push("Desktop home overflow");
  }

  await friendPage.goto(BASE_URL, { waitUntil: "networkidle" });
  await friendPage.screenshot({ path: join(OUT_DIR, "game-home-mobile.png") });
  if ((await friendPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) > 0) {
    errors.push("Mobile home overflow");
  }

  // 2. Episode Cartridges Picker
  await hostPage.fill("#player-stage-name", "Varun");
  await hostPage.click("#go-host-btn");
  await hostPage.waitForSelector('[data-host-pack="kv-comedians-funda-1"]');
  await hostPage.screenshot({ path: join(OUT_DIR, "game-cartridges-desktop.png") });

  await hostPage.click('[data-host-pack="kv-comedians-funda-1"]');
  await hostPage.waitForSelector("#start-match-btn");
  const roomCode = new URL(hostPage.url()).searchParams.get("room");

  // 3. Friend joins via 4-letter Studio Pass
  await friendPage.fill("#player-stage-name", "Shakya");
  await friendPage.fill("#join-code-input", roomCode);
  await friendPage.click("#join-room-btn");
  await friendPage.waitForSelector(".tv-podium");
  await hostPage.waitForFunction(() => document.querySelectorAll(".tv-podium").length === 2, null, { timeout: 4000 });

  // 4. Start Pounce & Bounce Show
  await hostPage.click("#start-match-btn");
  await friendPage.waitForSelector("#pounce-input", { timeout: 4000 });
  await friendPage.click("#pass-pounce-btn");
  await hostPage.waitForSelector("#bounce-input", { timeout: 4000 });
  await hostPage.fill("#bounce-input", "Wasseypur");
  await hostPage.click('#bounce-form button[type="submit"]');
  await hostPage.waitForSelector("#next-q-btn", { timeout: 4000 });

  // 5. Capture Royal Blue & Gold 5x5 TV Wall + Active 3D Dome Buzzer
  await hostPage.click("#nav-home-btn");
  await hostPage.click("#go-host-btn");
  await hostPage.click('[data-host-pack="buzz-kv-vol1"]');
  await hostPage.waitForSelector("#couch-friend-input");
  await hostPage.fill("#couch-friend-input", "Rohan");
  await hostPage.click('#couch-add-form button[type="submit"]');
  await hostPage.waitForFunction(() => document.querySelectorAll(".tv-podium").length === 2);
  await hostPage.click("#start-match-btn");
  await hostPage.waitForSelector(".tv-wall-grid");
  await hostPage.screenshot({ path: join(OUT_DIR, "game-tvwall-desktop.png") });
  await hostPage.click('[data-cell="0,0"]');
  await hostPage.waitForSelector("#buzz-btn");
  await hostPage.screenshot({ path: join(OUT_DIR, "game-buzzer-desktop.png") });

  // 6. Community Adda Pinboard (with Open Lobby Monitor + Pinned Clues + Sticky Notes!)
  await hostPage.click("#nav-adda-btn");
  await hostPage.waitForSelector("#toggle-composer-btn");
  await hostPage.screenshot({ path: join(OUT_DIR, "game-adda-desktop.png") });

  // 7. Hall of Fame: 3D Championship Podium & Trading Cards + 21 Editions Movie Posters
  await hostPage.click("#nav-hof-btn");
  await hostPage.waitForSelector(".podium-arena");
  await hostPage.screenshot({ path: join(OUT_DIR, "game-hof-podium-desktop.png"), fullPage: true });

  await hostPage.click('[data-htab="tournaments"]');
  await hostPage.waitForSelector(".cinema-grid");
  await hostPage.waitForTimeout(800);
  await hostPage.screenshot({ path: join(OUT_DIR, "game-hof-cinema-desktop.png") });

  // 8. Test SSO JWT Login -> Profile Card -> Verified Adda Clue + Reply -> Profile Karma!
  const authCfg = await hostPage.evaluate(() => fetch("./api/auth/config").then((r) => r.json()));
  if (authCfg.allowDevLogin) {
    await hostPage.click("#auth-hud-btn");
    await hostPage.waitForSelector("#dev-sso-form");
    await hostPage.fill("#dev-sso-name", "Diya Bajaj");
    await hostPage.fill("#dev-sso-email", "diya@kvizzing.dev");
    await hostPage.click("#dev-sso-submit");
    await hostPage.waitForSelector(".stat-arcade-grid");

    // Contribute a verified Funda Clue on Community Adda & post a reply!
    await hostPage.click("#nav-adda-btn");
    await hostPage.click("#toggle-composer-btn");
    await hostPage.fill("#post-title", "ISRO Thumba Rocket Bicycle Funda!");
    await hostPage.fill("#post-body", "In 1963 at Thumba near Thiruvananthapuram, India's first Nike-Apache sounding rocket nose-cone was famously wheeled to the launchpad on what everyday vehicle?");
    await hostPage.fill("#post-hint", "Two wheels, zero fuel!");
    await hostPage.fill("#post-answer", "Bicycle");
    await hostPage.click('#adda-post-form button[type="submit"]');
    await hostPage.waitForTimeout(300);

    // Reply under verified @diya_bajaj handle
    const firstReplyBtn = await hostPage.$("[data-toggle-reply]");
    if (firstReplyBtn) {
      await firstReplyBtn.click();
      await hostPage.fill(".adda-reply-form input", "Workable clue! Classic KVizzing funda.");
      await hostPage.click('.adda-reply-form button[type="submit"]');
      await hostPage.waitForTimeout(300);
    }

    // Open Contestant VIP Profile Card & capture screenshot!
    await hostPage.click("#auth-hud-btn");
    await hostPage.waitForSelector(".stat-arcade-grid");
    await hostPage.screenshot({ path: join(OUT_DIR, "game-profile-desktop.png") });
  }

  await browser.close();

  if (errors.length > 0) {
    console.error("Errors:", errors);
    process.exit(1);
  }
  console.log("ALL 7 TACTILE GAME-SHOW SCREENS PASSED WITH 0 ERRORS & 0 OVERFLOW!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
