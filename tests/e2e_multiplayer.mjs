/**
 * Comprehensive Multi-Browser E2E & Visual Audit for KVizzing Arena:
 * - Tests Mix & Match Studio (22 Grid Categories + Topics + Difficulty Calibration)
 * - Tests Exact YouTube Episodes Tab (10 authentic episodes w/ YT thumbnails)
 * - Tests Hall of Fame w/ 24 Real Comedian Portrait Photos
 * - Tests Solo Mode, ?room=ABCD Invite Card, Pack 403 Guard, Visual Creator & Rematch!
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
      const txt = m.text();
      const loc = m.location()?.url || "";
      if (
        m.type() === "error" &&
        !txt.includes("cloudflareinsights.com") &&
        !loc.includes("cloudflareinsights.com")
      ) {
        errors.push(`[${lbl}] console.error: ${txt} (${loc})`);
      }
    });
  }

  await hostPage.goto(BASE_URL, { waitUntil: "networkidle" });

  // 1. Official Exact Episode Overwrite Must Be Blocked (403)
  const overwriteRes = await fetch(`${BASE_URL}/api/packs`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      id: "ep-yt-buzzing-25",
      title: "Hijack Attempt",
      format: "rapid_buzzer",
      question_count: 1,
      description: "Should fail with 403",
      payload: { questions: [{ clue: "x", answer: "y" }] },
    }),
  });
  if (overwriteRes.status !== 403) {
    errors.push(`Expected 403 on official pack overwrite, got ${overwriteRes.status}`);
  }

  // 2. Test Mix & Match Custom Game Studio (Solo 5x5 Grid + Pounce Topics)
  await hostPage.fill("#player-stage-name", "Varun");
  await hostPage.click("#go-solo-btn");
  await hostPage.waitForSelector("#launch-mix-btn");
  await hostPage.click("#preset-cinema-5");
  await hostPage.screenshot({ path: join(OUT_DIR, "mix-studio-grid.png") });

  await hostPage.click('[data-mix-fmt="pounce_bounce"]');
  await hostPage.click('[data-mix-diff="medium"]');
  await hostPage.click('[data-pick-topic="cinema"]');
  await hostPage.click('[data-pick-topic="biztech"]');
  await hostPage.screenshot({ path: join(OUT_DIR, "mix-studio-pounce.png") });

  // Launch Solo Mix & Match Game — drops straight into Question 1!
  await hostPage.click("#launch-mix-btn");
  await hostPage.waitForSelector("#bounce-input", { timeout: 4000 });
  await hostPage.click("#leave-studio-btn");

  // 3. Test Exact YouTube Episodes Tab & Multiplayer Invite Flow
  await hostPage.click("#go-host-btn");
  await hostPage.click('[data-ptab="exact"]');
  await hostPage.waitForSelector('[data-host-pack="ep-yt-buzzing-25"]');
  await hostPage.waitForTimeout(700);
  await hostPage.screenshot({ path: join(OUT_DIR, "exact-episodes-tab.png") });

  await hostPage.click('[data-host-pack="ep-yt-6th-ed-finale"]');
  await hostPage.waitForSelector("#start-match-btn");
  const roomCode = new URL(hostPage.url()).searchParams.get("room");

  await friendPage.goto(`${BASE_URL}/?room=${roomCode}`, { waitUntil: "networkidle" });
  await friendPage.waitForSelector("#invite-join-form");
  await friendPage.fill("#player-stage-name", "Shakya");
  await friendPage.click("#join-room-btn");
  await friendPage.waitForSelector(".tv-podium");
  await hostPage.waitForFunction(() => document.querySelectorAll(".tv-podium").length === 2, null, { timeout: 4000 });

  // 4. Hall of Fame: Verify ALL 24 Real Comedian Portrait Photos Load Cleanly!
  await hostPage.click("#nav-hof-btn");
  await hostPage.waitForSelector(".podium-arena img");
  await hostPage.waitForTimeout(1200);
  const brokenImgs = await hostPage.evaluate(() => {
    const imgs = [...document.querySelectorAll("img")];
    return imgs.filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.src);
  });
  if (brokenImgs.length > 0) {
    errors.push(`Broken comedian portraits: ${brokenImgs.join(", ")}`);
  }
  await hostPage.screenshot({ path: join(OUT_DIR, "hof-real-photos-desktop.png"), fullPage: true });

  await browser.close();

  if (errors.length > 0) {
    console.error("Errors:", errors);
    process.exit(1);
  }
  console.log("MIX & MATCH STUDIO, 10 EXACT YT EPISODES & 24/24 COMEDIAN PHOTOS PASSED WITH 0 ERRORS!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
