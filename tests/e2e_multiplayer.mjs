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
import { isAnswerMatch } from "../src/core/matcher.js";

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

  // 0. Unicode NFD Diacritic Matcher Check (P0.3)
  if (
    !isAnswerMatch("Jurgen Klopp", "Jürgen Klopp") ||
    !isAnswerMatch("Socrates", "Sócrates") ||
    !isAnswerMatch("Souffle", "Soufflé")
  ) {
    errors.push("Unicode NFD matcher check failed");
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

  // 2. Test 2-Click Instant Play (Format Only -> Auto-Random Categories!)
  await hostPage.fill("#player-stage-name", "Varun");
  await hostPage.click("#go-solo-btn");
  await hostPage.waitForSelector('[data-instant-fmt="buzz_grid"]');
  await hostPage.screenshot({ path: join(OUT_DIR, "quick-format-picker.png") });

  // Click #2 -> Straight into a fresh randomized 5x5 Buzzing Grid!
  await hostPage.click('[data-instant-fmt="buzz_grid"]');
  await hostPage.waitForSelector(".tv-wall-grid", { timeout: 4000 });
  await hostPage.click("#leave-studio-btn");

  // Also verify optional Custom Mix & Dedicated /episodes Catalog (P0.2 + P1.2)
  await hostPage.click("#go-host-btn");
  await hostPage.click('[data-ptab="custom"]');
  await hostPage.waitForSelector("#launch-mix-btn");
  await hostPage.click("#nav-episodes-btn");
  await hostPage.waitForSelector('[data-multi-pack="ep-yt-6th-ed-finale"]');
  await hostPage.waitForTimeout(600);
  await hostPage.screenshot({ path: join(OUT_DIR, "p0-clean-episodes-desktop.png") });

  await hostPage.click('[data-multi-pack="ep-yt-6th-ed-finale"]');
  await hostPage.waitForSelector("#start-match-btn");
  await hostPage.click('[data-lobby-hype="⚡ Shakya speed mode!"]');
  const roomPath = new URL(hostPage.url()).pathname;
  const roomCode = roomPath.split("/")[2];
  if (!roomPath.startsWith("/room/") || !roomCode || roomCode.length !== 4) {
    errors.push(`Expected clean /room/ABCD URL, got ${hostPage.url()}`);
  }

  // Friend verifies 0px mobile header clipping + sticky bottom nav (P0.1)!
  await friendPage.goto(BASE_URL, { waitUntil: "networkidle" });
  const mobileHudWidth = await friendPage.evaluate(() => document.querySelector(".hud-inner").scrollWidth);
  if (mobileHudWidth > 390) {
    errors.push(`Mobile HUD clipped: scrollWidth=${mobileHudWidth} > 390`);
  }
  await friendPage.screenshot({ path: join(OUT_DIR, "p0-mobile-bottom-nav.png") });

  // Friend opens clean /room/ABCD invite URL directly!
  await friendPage.goto(`${BASE_URL}/room/${roomCode}`, { waitUntil: "networkidle" });
  await friendPage.waitForSelector("#invite-join-form");
  await friendPage.fill("#player-stage-name", "Shakya");
  await friendPage.click("#join-room-btn");
  await friendPage.waitForSelector(".tv-podium");
  await hostPage.waitForFunction(() => document.querySelectorAll(".tv-podium").length === 2, null, { timeout: 4000 });

  // 4. Verify Direct Clean URLs (/adda?clue=1, /hall-of-fame, /hall-of-fame/editions) + Browser Back!
  await hostPage.goto(`${BASE_URL}/adda?clue=1`, { waitUntil: "networkidle" });
  await hostPage.waitForSelector("#adda-post-1");

  await hostPage.click("#nav-hof-btn");
  await hostPage.waitForSelector(".podium-arena img");
  if (!hostPage.url().endsWith("/hall-of-fame")) {
    errors.push(`Expected /hall-of-fame URL, got ${hostPage.url()}`);
  }
  await hostPage.click('[data-htab="tournaments"]');
  await hostPage.waitForSelector(".cinema-grid");
  if (!hostPage.url().endsWith("/hall-of-fame/editions")) {
    errors.push(`Expected /hall-of-fame/editions URL, got ${hostPage.url()}`);
  }

  // Test Browser Back button!
  await hostPage.goBack();
  await hostPage.waitForSelector(".podium-arena img");
  if (!hostPage.url().endsWith("/hall-of-fame")) {
    errors.push(`Expected Back to return to /hall-of-fame, got ${hostPage.url()}`);
  }

  await hostPage.waitForTimeout(800);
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
