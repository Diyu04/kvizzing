import { sfx } from "./core/audio.js";
import { burstConfetti, spawnActionBanner, triggerStageShake } from "./core/confetti.js";
import { isAnswerMatch } from "./core/matcher.js";
import { getCurrentTier, loadCareer, recordCareerEvent } from "./core/career.js";
import {
  applyRoomAction,
  createInitialRoomState,
  sanitizeRoomForClient,
} from "./core/game-engine.js";
import { QUESTION_BANK } from "./data/question-bank.js";
import { buildMixAndMatchPack, countMatchingPool } from "./core/mix-builder.js";

const STAGE_AVATARS = ["🎤", "🧠", "⚡", "🎲", "🏏", "🎬"];

const QUICK_STICKERS = [
  "Workable hai! 🧠",
  "Shakya was faster! ⚡",
  "Pounce khula hai! 🐾",
  "No Googling! 👀",
];

const BACKSTAGE_FACTS = [
  "KV Trivia: Ashish Shakya buzzed Severus Snape in 0.28 seconds in Buzzing Ep. 28!",
  "KV Trivia: Rohan Joshi ('Mojorojo') holds a record 6 KVizzing Championship titles across 59 episodes!",
  "KV Trivia: Biswa's India Quiz victory speech thanked Rohan & Ashish for not participating!",
  "KV Trivia: Kenny Sebastian studied for 1 single day before winning the MELA Edition Finale!",
];

function loadCompletedPacks() {
  try {
    return JSON.parse(localStorage.getItem("kv_completed_packs") || "{}");
  } catch {
    return {};
  }
}

function saveCompletedPacks(map) {
  localStorage.setItem("kv_completed_packs", JSON.stringify(map));
}

function recordPackCompletion(room, myScore) {
  if (!room?.packId || room.packId === "mix-and-match") return;
  const packMeta = state.packs.find((p) => p.id === room.packId);
  const qCnt = packMeta?.question_count || 7;
  const maxRef = room.format === "buzz_grid" ? 350 : room.format === "progressive_connect" ? qCnt * 30 : qCnt * 10;
  const ratio = myScore / Math.max(10, maxRef);
  const stars = ratio >= 0.65 ? 3 : ratio >= 0.35 ? 2 : 1;

  const map = loadCompletedPacks();
  const prev = map[room.packId];
  map[room.packId] = {
    bestScore: prev ? Math.max(prev.bestScore, myScore) : myScore,
    stars: prev ? Math.max(prev.stars, stars) : stars,
  };
  saveCompletedPacks(map);
}

function getDailyChallenge() {
  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const utcDays = Math.floor(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) / 86_400_000);
  const dayNumber = Math.max(1, utcDays - 20540);
  const pool = QUESTION_BANK.pounceQuestions;
  const dailyCard = pool[(dayNumber * 41) % pool.length];

  let saved = { lastDate: "", streak: 0, usedHint: false, solveSecs: 0 };
  try {
    saved = { ...saved, ...JSON.parse(localStorage.getItem("kv_daily_v1") || "{}") };
  } catch {}

  const yesterdayIso = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  const solvedToday = saved.lastDate === todayIso;
  const activeStreak = solvedToday || saved.lastDate === yesterdayIso ? saved.streak : 0;

  return { todayIso, yesterdayIso, dayNumber, dailyCard, saved, solvedToday, activeStreak };
}

let PLAYER_ID = (() => {
  let id = localStorage.getItem("kv_player_uid");
  if (!id) {
    id = "p-" + Math.random().toString(36).slice(2, 10);
    localStorage.setItem("kv_player_uid", id);
  }
  return id;
})();

const GUEST_ID = localStorage.getItem("kv_player_uid") || PLAYER_ID;
let SESSION_TOKEN = localStorage.getItem("kv_auth_jwt") || "";
let PLAYER_NAME = localStorage.getItem("kv_player_name") || "";
let PLAYER_AVATAR = localStorage.getItem("kv_player_avatar") || "🎤";

function pushBtn(label, { id = "", variant = "gold", size = "", type = "button", attrs = "", disabled = false } = {}) {
  return `<button ${id ? `id="${id}"` : ""} class="push-btn ${variant} ${size}" type="${type}" ${disabled ? "disabled" : ""} ${attrs}>
    <span class="push-shadow"></span>
    <span class="push-edge"></span>
    <span class="push-front">${label}</span>
  </button>`;
}

const state = {
  view: "play",        // 'play' | 'adda' | 'hof' | 'profile'
  playStep: "entry",   // 'entry' | 'pick_pack' | 'warmup'
  playMode: "multi",   // 'solo' | 'multi'
  pickerTab: "quick",  // 'quick' | 'custom' | 'exact' | 'community'
  exactSeries: "all",  // 'all' | 'Buzzing with KVizzing' | 'KVizzing World Cup 2026' | 'Comedians Finals'
  exactSearch: "",
  mixFormat: "buzz_grid",
  mixDifficulty: "mixed",
  mixCategories: [],
  mixTopics: [],
  mixCount: 8,
  hofTab: "comics",    // 'comics' | 'tournaments' | 'badges' | 'archive'
  authConfig: { googleClientId: null, allowDevLogin: false },
  user: null,
  viewedProfile: null,
  editingProfile: false,
  openReplyForPost: {},
  showComposer: false,
  composerKind: "funda_clue",
  backendMode: "checking",
  packs: [],
  packSearch: "",
  formatFilter: "all",
  hof: null,
  dbLeaderboard: { topPlayers: [], recentMatches: [] },
  community: { openLobbies: [], posts: [] },
  solvedPostAnswers: {},
  hintShownPosts: {},
  comicSort: "titles",
  corpusQuery: "",
  corpusResults: [],
  warmupIdx: 0,
  warmupSolved: false,
  warmupHint: false,
  showBanter: false,
  room: null,
  roomVersion: 0,
  actingPlayerId: PLAYER_ID,
  pollTimer: null,
  clockTimer: null,
  recordedFinishForRoom: null,
};

const localFallbackDb = { packs: [], rooms: new Map(), posts: [] };
const API_BASE = window.KV_API_BASE || "/api";

function extractInviteRoomCode() {
  const pathMatch = window.location.pathname.match(/^\/room\/([A-Za-z0-9]{4})\/?$/);
  if (pathMatch) return pathMatch[1].toUpperCase();
  const qRoom = new URLSearchParams(window.location.search).get("room");
  return qRoom ? qRoom.toUpperCase().slice(0, 4) : "";
}

function computeUrlForState() {
  if (state.view === "privacy") return "/privacy";
  if (state.view === "terms") return "/terms";
  if (state.view === "profile") {
    const h = state.viewedProfile?.handle || state.user?.handle || state.viewedProfile?.playerId;
    return h ? `/u/${encodeURIComponent(h)}` : "/profile";
  }
  if (state.view === "adda") {
    const clue = new URLSearchParams(window.location.search).get("clue");
    return clue && window.location.pathname.startsWith("/adda") ? `/adda?clue=${encodeURIComponent(clue)}` : "/adda";
  }
  if (state.view === "hof") {
    if (state.hofTab === "tournaments") return "/hall-of-fame/editions";
    if (state.hofTab === "badges") return "/hall-of-fame/trophies";
    if (state.hofTab === "archive") return "/hall-of-fame/vault";
    return "/hall-of-fame";
  }
  if (state.room) {
    return state.room.isSolo ? "/solo/play" : `/room/${state.room.code}`;
  }
  if (state.playStep === "warmup") return "/warmup";
  if (state.playStep === "pick_pack") {
    const base = state.playMode === "solo" ? "/solo" : "/host";
    if (state.pickerTab === "custom") return `${base}/custom`;
    if (state.pickerTab === "exact") return state.playMode === "solo" ? "/solo/episodes" : "/episodes";
    if (state.pickerTab === "community") return state.playMode === "solo" ? "/solo/packs" : "/packs";
    return base;
  }
  const inv = extractInviteRoomCode();
  if (inv && !state.ignoreUrlInvite) return `/room/${inv}`;
  return "/";
}

function syncBrowserUrl() {
  if (state.suppressUrlSync) return;
  const target = computeUrlForState();
  const current = window.location.pathname + window.location.search;
  if (target !== current) {
    window.history.pushState({}, "", target);
  }
  // Keep document title descriptive for sharing & browser history!
  if (state.view === "adda") document.title = "KVizzers Adda Wall — KVizzing Arena";
  else if (state.view === "hof") document.title = "Hall of Fame — KVizzing Arena";
  else if (state.view === "profile" && state.viewedProfile) {
    document.title = `@${state.viewedProfile.handle || state.viewedProfile.displayName} — KVizzing Arena`;
  } else if (state.room && !state.room.isSolo) {
    document.title = `Studio ${state.room.code} · ${state.room.packTitle} — KVizzing Arena`;
  } else if (state.playStep === "pick_pack" && state.pickerTab === "exact") {
    document.title = "Play the Show — KVizzing Arena";
  } else {
    document.title = "KVizzing Arena — Live Multiplayer Comedy Quiz Studio";
  }
}

async function applyRouteFromUrl() {
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  const params = new URLSearchParams(window.location.search);

  state.suppressUrlSync = true;
  try {
    // 0. Legal / Google OAuth Branding Pages (/privacy, /terms)
    if (path === "/privacy" || path === "/terms") {
      state.view = path === "/privacy" ? "privacy" : "terms";
      document.querySelectorAll(".hud-tab").forEach((b) => b.classList.remove("active"));
      render();
      return;
    }

    // 1. Profile (/u/:handle or ?user=:handle)
    const uMatch = path.match(/^\/u\/([^/]+)$/);
    const userParam = uMatch ? decodeURIComponent(uMatch[1]) : params.get("user");
    if (userParam) {
      await openProfileView(userParam);
      return;
    }

    // 2. Community Adda (/adda)
    if (path === "/adda") {
      await switchView("adda");
      const clueId = params.get("clue");
      if (clueId) {
        setTimeout(() => {
          document.getElementById(`adda-post-${clueId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 80);
      }
      return;
    }

    // 3. Hall of Fame (/hall-of-fame/*)
    if (path.startsWith("/hall-of-fame")) {
      if (path.endsWith("/editions")) state.hofTab = "tournaments";
      else if (path.endsWith("/trophies")) state.hofTab = "badges";
      else if (path.endsWith("/vault")) state.hofTab = "archive";
      else state.hofTab = "comics";
      await switchView("hof");
      return;
    }

    // 4. Play sub-routes (/warmup, /solo, /host, /episodes, /packs, /room/:code)
    state.view = "play";
    document.querySelectorAll(".hud-tab").forEach((b) => b.classList.remove("active"));
    document.getElementById("nav-play-btn")?.classList.add("active");

    if (path === "/warmup") {
      state.room = null;
      state.playStep = "warmup";
    } else if (path === "/episodes" || path === "/solo/episodes") {
      state.room = null;
      state.playMode = path.startsWith("/solo") ? "solo" : "multi";
      state.playStep = "pick_pack";
      state.pickerTab = "exact";
    } else if (path === "/packs" || path === "/solo/packs") {
      state.room = null;
      state.playMode = path.startsWith("/solo") ? "solo" : "multi";
      state.playStep = "pick_pack";
      state.pickerTab = "community";
    } else if (path.startsWith("/solo")) {
      if (!state.room) {
        state.playMode = "solo";
        state.playStep = "pick_pack";
        state.pickerTab = path.endsWith("/custom") ? "custom" : "quick";
      }
    } else if (path.startsWith("/host")) {
      state.room = null;
      state.playMode = "multi";
      state.playStep = "pick_pack";
      state.pickerTab = path.endsWith("/custom") ? "custom" : "quick";
    } else if (path.startsWith("/room/")) {
      const rCode = path.split("/")[2]?.toUpperCase().slice(0, 4);
      if (state.room?.code !== rCode) {
        state.room = null;
        state.ignoreUrlInvite = false;
        state.playStep = "entry";
      }
    } else {
      if (!extractInviteRoomCode()) state.room = null;
      state.playStep = "entry";
    }
    render();
  } finally {
    state.suppressUrlSync = false;
  }
}

async function apiRequest(path, options = {}) {
  if (state.backendMode === "local-fallback") {
    return handleLocalFallback(path, options);
  }
  const headers = { "content-type": "application/json", ...(options.headers || {}) };
  if (SESSION_TOKEN) headers["authorization"] = `Bearer ${SESSION_TOKEN}`;
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

function applyAuthenticatedUser(token, profile) {
  if (token) {
    SESSION_TOKEN = token;
    localStorage.setItem("kv_auth_jwt", token);
  }
  state.user = profile;
  if (profile) {
    PLAYER_ID = profile.playerId;
    PLAYER_NAME = stripLeadingAvatar(profile.displayName) || profile.handle;
    PLAYER_AVATAR = profile.avatar || PLAYER_AVATAR;
    localStorage.setItem("kv_player_name", PLAYER_NAME);
    localStorage.setItem("kv_player_avatar", PLAYER_AVATAR);
    for (const pid of profile.solvedPostIds || []) {
      if (!state.solvedPostAnswers[pid]) state.solvedPostAnswers[pid] = "Cracked ✓";
    }
    if (profile.completedPacks) {
      const localMap = loadCompletedPacks();
      for (const [pkId, val] of Object.entries(profile.completedPacks)) {
        const cur = localMap[pkId];
        localMap[pkId] = {
          bestScore: cur ? Math.max(cur.bestScore, val.bestScore) : val.bestScore,
          stars: cur ? Math.max(cur.stars, val.stars) : val.stars,
        };
      }
      saveCompletedPacks(localMap);
    }
  }
  syncAuthHudButton();
  syncCareerRankPill();
}

function signOutUser() {
  SESSION_TOKEN = "";
  localStorage.removeItem("kv_auth_jwt");
  state.user = null;
  PLAYER_ID = GUEST_ID;
  syncAuthHudButton();
  syncCareerRankPill();
  switchView("play");
}

function syncAuthHudButton() {
  const btn = document.getElementById("auth-hud-btn");
  if (!btn) return;
  if (state.user) {
    btn.classList.add("signed-in");
    const pic = state.user.pictureUrl
      ? `<img src="${escapeHtml(state.user.pictureUrl)}" alt="" />`
      : `<span>${escapeHtml(state.user.avatar || "🎤")}</span>`;
    btn.innerHTML = `${pic} <span>@${escapeHtml(state.user.handle)}</span>`;
  } else {
    btn.classList.remove("signed-in");
    btn.innerHTML = `&#128273; Sign In`;
  }
}

async function handleGoogleCredential(response) {
  const errEl = document.getElementById("auth-modal-err");
  if (errEl) errEl.textContent = "";
  const localCareer = loadCareer();
  try {
    const res = await apiRequest("/auth/google", {
      method: "POST",
      body: JSON.stringify({
        credential: response.credential,
        guestPlayerId: GUEST_ID,
        guestXp: localCareer.careerPoints,
        guestMatches: localCareer.matchesPlayed,
        guestWins: localCareer.matchesWon,
        guestPounces: localCareer.pounceHits,
        guestBadges: localCareer.unlockedBadges,
      }),
    });
    applyAuthenticatedUser(res.token, res.profile);
    document.getElementById("auth-modal").hidden = true;
    sfx.correct();
    burstConfetti();
    await openProfileView(res.profile.handle);
  } catch (err) {
    if (errEl) errEl.textContent = err.message;
  }
}

function openAuthModal() {
  const modal = document.getElementById("auth-modal");
  const gMount = document.getElementById("google-btn-mount");
  const hint = document.getElementById("auth-setup-hint");
  const devMount = document.getElementById("dev-login-mount");
  const errEl = document.getElementById("auth-modal-err");
  if (!modal) return;

  errEl.textContent = "";
  modal.hidden = false;

  const clientId = state.authConfig?.googleClientId;
  if (clientId) {
    hint.style.display = "none";
    const mountGsi = (attempt = 0) => {
      if (window.google?.accounts?.id) {
        gMount.innerHTML = "";
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: handleGoogleCredential,
        });
        window.google.accounts.id.renderButton(gMount, {
          theme: "filled_black",
          size: "large",
          shape: "pill",
          text: "continue_with",
          width: 280,
        });
      } else if (attempt < 15) {
        gMount.innerHTML = `<div style="font-size:0.85rem; color:#4C3D69;">Loading Google Sign-In...</div>`;
        setTimeout(() => mountGsi(attempt + 1), 200);
      }
    };
    mountGsi();
  } else if (!state.authConfig?.allowDevLogin) {
    gMount.innerHTML = "";
    hint.style.display = "block";
    hint.innerHTML = `
      <strong>&#9881;&#65039; Connect Google OAuth Client ID:</strong>
      <ol style="margin:0.4rem 0 0; padding-left:1.2rem;">
        <li>In Google Cloud Console &rarr; <em>Credentials</em>, create a <strong>Web application</strong> OAuth Client ID with Authorized Origin <code>https://kvizzing.pages.dev</code>.</li>
        <li>Add <code>GOOGLE_CLIENT_ID = "...apps.googleusercontent.com"</code> under <code>[vars]</code> in <code>wrangler.toml</code> and redeploy!</li>
      </ol>
    `;
  } else {
    gMount.innerHTML = "";
    hint.style.display = "none";
  }

  if (state.authConfig?.allowDevLogin) {
    devMount.innerHTML = `
      <div class="ticket-divider" style="margin:0.75rem 0;">LOCAL DEV SANDBOX SSO</div>
      <form id="dev-sso-form" style="display:flex; flex-direction:column; gap:0.55rem;">
        <input id="dev-sso-name" class="game-input" placeholder="Your Name (e.g. Diya Bajaj)" value="${escapeHtml(PLAYER_NAME || "Diya Bajaj")}" required />
        <input id="dev-sso-email" class="game-input" type="email" placeholder="you@gmail.com" value="diya@kvizzing.dev" required />
        ${pushBtn("&#9889; Instant Dev SSO Sign-In", { id: "dev-sso-submit", variant: "teal", type: "submit" })}
      </form>
    `;
    document.getElementById("dev-sso-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const localCareer = loadCareer();
      try {
        const res = await apiRequest("/auth/dev-login", {
          method: "POST",
          body: JSON.stringify({
            name: document.getElementById("dev-sso-name").value.trim(),
            email: document.getElementById("dev-sso-email").value.trim(),
            guestPlayerId: GUEST_ID,
            guestXp: localCareer.careerPoints,
          }),
        });
        applyAuthenticatedUser(res.token, res.profile);
        modal.hidden = true;
        sfx.correct();
        burstConfetti();
        await openProfileView(res.profile.handle);
      } catch (err) {
        errEl.textContent = err.message;
      }
    });
  } else {
    devMount.innerHTML = "";
  }
}

async function openProfileView(idOrHandle) {
  try {
    const target = idOrHandle || state.user?.handle || state.user?.playerId;
    if (!target) return openAuthModal();
    const res = await apiRequest(`/profile/${encodeURIComponent(target)}`);
    state.viewedProfile = res.profile;
    state.editingProfile = false;
    state.view = "profile";
    document.querySelectorAll(".hud-tab").forEach((b) => b.classList.remove("active"));
    render();
  } catch {
    state.view = "play";
    state.playStep = "entry";
    render();
  }
}

async function initBackend() {
  try {
    state.hof = await fetch("/src/data/hall-of-fame.json").then((r) => r.json());
  } catch {
    state.hof = null;
  }

  try {
    const res = await fetch(`${API_BASE}/health`);
    if (!res.ok) throw new Error("No API");
    state.backendMode = "sqlite-api";
    const [pRes, commRes, lbRes, authCfg] = await Promise.all([
      apiRequest("/packs"),
      apiRequest("/community"),
      apiRequest("/leaderboard"),
      apiRequest("/auth/config").catch(() => ({ googleClientId: null, allowDevLogin: false })),
    ]);
    state.packs = pRes.packs;
    state.community = commRes;
    state.dbLeaderboard = lbRes;
    state.authConfig = authCfg;

    if (SESSION_TOKEN) {
      const meRes = await apiRequest("/auth/me").catch(() => null);
      if (meRes?.authenticated && meRes.profile) {
        applyAuthenticatedUser(SESSION_TOKEN, meRes.profile);
      } else {
        SESSION_TOKEN = "";
        localStorage.removeItem("kv_auth_jwt");
      }
    }
  } catch {
    state.backendMode = "local-fallback";
    const seed = await fetch("/src/data/seed-packs.json").then((r) => r.json());
    localFallbackDb.packs = seed;
    state.packs = seed;
  }

  syncCareerRankPill();
  startShotClockTicker();
}

async function syncCareerToBackend() {
  if (state.backendMode !== "sqlite-api") return;
  const profile = loadCareer();
  const cleanName = (PLAYER_NAME || "Kvizzer").trim() || "Kvizzer";
  try {
    await apiRequest("/players/sync", {
      method: "POST",
      body: JSON.stringify({
        playerId: PLAYER_ID,
        displayName: `${PLAYER_AVATAR} ${cleanName}`,
        avatar: PLAYER_AVATAR,
        careerXp: profile.careerPoints,
        matchesPlayed: profile.matchesPlayed,
        matchesWon: profile.matchesWon,
        pounceHits: profile.pounceHits,
        badges: profile.unlockedBadges,
        completedPacks: loadCompletedPacks(),
      }),
    });
  } catch {}
}

function syncCareerRankPill() {
  const btn = document.getElementById("career-rank-pill");
  if (!btn) return;
  const profile = loadCareer();
  const xp = Math.max(profile.careerPoints, state.user?.careerXp || 0);
  const tier = getCurrentTier(xp, state.hof?.rankTiers || []);
  btn.innerHTML = `${tier.badge} ${xp} XP`;
  btn.title = `${tier.rankTitle} (${xp} XP)`;
}

function showBadgeUnlockToast(badgeIds) {
  if (!badgeIds.length || !state.hof?.achievementBadges) return;
  for (const bid of badgeIds) {
    const b = state.hof.achievementBadges.find((x) => x.id === bid);
    if (!b) continue;
    const el = document.createElement("div");
    el.className = "toast-unlock";
    el.innerHTML = `<div class="font-arcade" style="font-size:0.72rem; color:#9A0B34;">🏆 TROPHY PIN UNLOCKED!</div><div style="font-size:1.05rem;">${b.icon} ${escapeHtml(b.title)}</div>`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }
}

function startShotClockTicker() {
  if (state.clockTimer) clearInterval(state.clockTimer);
  state.clockTimer = setInterval(() => {
    const room = state.room;
    const deadline = room?.board?.shotClockDeadline;
    if (!deadline || room?.status !== "playing" || room?.board?.phase === "resolved") return;

    const remMs = Math.max(0, deadline - Date.now());
    const sec = Math.ceil(remMs / 1000);
    const pct = Math.min(100, Math.max(0, (remMs / 25000) * 100));

    const bar = document.getElementById("shot-clock-fill");
    const hud = document.getElementById("shot-clock-hud");
    const secEl = document.getElementById("shot-clock-sec");
    const arcEl = document.getElementById("shot-clock-arc");
    const lblEl = document.getElementById("shot-clock-label");

    if (bar) {
      bar.style.width = `${pct.toFixed(1)}%`;
      bar.style.backgroundColor = sec <= 5 ? "#FF2E63" : sec <= 10 ? "#FFD000" : "#00E5A3";
    }
    if (secEl) secEl.textContent = String(sec);
    if (arcEl) {
      const circ = 113.1; // 2 * pi * 18
      arcEl.style.strokeDashoffset = `${(circ * (1 - pct / 100)).toFixed(1)}`;
      arcEl.style.stroke = sec <= 5 ? "#FF2E63" : sec <= 10 ? "#FFD000" : "#00E5A3";
    }
    if (hud) {
      hud.classList.toggle("clock-panic", sec <= 5 && remMs > 0);
    }
    if (lblEl) {
      lblEl.textContent = sec <= 5 ? "🔥 HURRY UP!" : sec <= 10 ? "⚡ TICKING..." : "⏱️ SHOT CLOCK";
      lblEl.style.color = sec <= 5 ? "#FF7597" : "var(--gold)";
    }

    // Play crisp wooden studio ticks during final 7 seconds!
    const tickKey = `${deadline}:${sec}`;
    if (sec >= 1 && sec <= 7 && state.lastTickPlayed !== tickKey) {
      state.lastTickPlayed = tickKey;
      sfx.tick(sec <= 3);
    }

    if (remMs <= 0 && state.lastExpiredDeadline !== deadline) {
      const isHost = room.players?.find((p) => p.id === PLAYER_ID)?.isHost;
      if (isHost || room.players?.length === 1) {
        state.lastExpiredDeadline = deadline;
        sendAction("timeout_turn");
      }
    }
  }, 200);
}

function handleLocalFallback(path, options) {
  const method = (options.method || "GET").toUpperCase();
  const body = options.body ? JSON.parse(options.body) : null;
  if (path === "/packs" && method === "GET") return { packs: localFallbackDb.packs };
  if (path === "/community" && method === "GET") return { openLobbies: [], posts: localFallbackDb.posts };
  if (path === "/leaderboard" && method === "GET") return { topPlayers: [], recentMatches: [] };
  if (path === "/rooms/mix" && method === "POST") {
    const pack = buildMixAndMatchPack(body);
    const code = "KV" + Math.floor(10 + Math.random() * 89);
    const raw = createInitialRoomState(code, pack, body.hostId, body.hostName, { isSolo: Boolean(body.isSolo) });
    localFallbackDb.rooms.set(code, { state: raw, version: 1 });
    return { code, version: 1, room: sanitizeRoomForClient(raw, body.hostId) };
  }
  if (path === "/rooms" && method === "POST") {
    const pack = localFallbackDb.packs.find((p) => p.id === body.packId);
    const code = "KV" + Math.floor(10 + Math.random() * 89);
    const raw = createInitialRoomState(code, pack, body.hostId, body.hostName, { isSolo: Boolean(body.isSolo) });
    localFallbackDb.rooms.set(code, { state: raw, version: 1 });
    return { code, version: 1, room: sanitizeRoomForClient(raw, body.hostId) };
  }
  const actionMatch = path.match(/^\/rooms\/([A-Z0-9]+)\/action$/);
  if (actionMatch && method === "POST") {
    const entry = localFallbackDb.rooms.get(actionMatch[1]);
    entry.state = applyRoomAction(entry.state, body.playerId, body);
    entry.version += 1;
    return { version: entry.version, room: sanitizeRoomForClient(entry.state, body.playerId) };
  }
  const getMatch = path.match(/^\/rooms\/([A-Z0-9]+)/);
  if (getMatch && method === "GET") {
    const entry = localFallbackDb.rooms.get(getMatch[1]);
    return { unchanged: false, version: entry.version, room: sanitizeRoomForClient(entry.state, PLAYER_ID) };
  }
  return { ok: true };
}

function escapeHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatName(fmt) {
  if (fmt === "buzz_grid") return "⚡ 5×5 BUZZ GRID";
  if (fmt === "pounce_bounce") return "🎙️ POUNCE & BOUNCE";
  if (fmt === "rapid_buzzer") return "🔥 QUICK BUZZER";
  return "🧩 4-CLUE CONNECT";
}

function stripLeadingAvatar(s) {
  let out = String(s || "").trim();
  for (const av of STAGE_AVATARS) {
    while (out.startsWith(av)) out = out.slice(av.length).trim();
  }
  return out;
}

function fullDisplayName(rawName) {
  const clean = stripLeadingAvatar(rawName || PLAYER_NAME) || "Contestant";
  return `${PLAYER_AVATAR} ${clean}`;
}

// ============================================================================
// ROOM ACTIONS & REAL-TIME SYNC
// ============================================================================

async function launchInstantRandomFormat(format, isSolo = false) {
  state.view = "play";
  const nameEl = document.getElementById("host-name-field");
  const raw = stripLeadingAvatar(nameEl?.value || PLAYER_NAME) || (isSolo ? "Player" : "Host");
  PLAYER_NAME = raw;
  localStorage.setItem("kv_player_name", raw);

  const res = await apiRequest("/rooms/mix", {
    method: "POST",
    body: JSON.stringify({
      format,
      difficulty: "mixed",
      categoryIds: [],
      topics: [],
      count: format === "progressive_connect" ? 5 : 8,
      hostId: PLAYER_ID,
      hostName: fullDisplayName(raw),
      isPublic: !isSolo,
      isSolo,
    }),
  });
  sfx.buzz();
  enterRoom(res.room, res.version);
}

async function createMixRoom(isSolo = false) {
  state.view = "play";
  const nameEl = document.getElementById("host-name-field");
  const raw = stripLeadingAvatar(nameEl?.value || PLAYER_NAME) || (isSolo ? "Player" : "Host");
  PLAYER_NAME = raw;
  localStorage.setItem("kv_player_name", raw);

  const res = await apiRequest("/rooms/mix", {
    method: "POST",
    body: JSON.stringify({
      format: state.mixFormat,
      difficulty: state.mixDifficulty,
      categoryIds: state.mixCategories,
      topics: state.mixTopics,
      count: state.mixCount,
      hostId: PLAYER_ID,
      hostName: fullDisplayName(raw),
      isPublic: !isSolo,
      isSolo,
    }),
  });
  sfx.buzz();
  enterRoom(res.room, res.version);
}

async function createRoom(packId, isSolo = false) {
  state.view = "play";
  const nameEl = document.getElementById("host-name-field");
  const raw = stripLeadingAvatar(nameEl?.value || PLAYER_NAME) || (isSolo ? "Player" : "Host");
  PLAYER_NAME = raw;
  localStorage.setItem("kv_player_name", raw);

  const res = await apiRequest("/rooms", {
    method: "POST",
    body: JSON.stringify({
      packId,
      hostId: PLAYER_ID,
      hostName: fullDisplayName(raw),
      isPublic: !isSolo,
      isSolo,
    }),
  });
  sfx.buzz();
  enterRoom(res.room, res.version);
}

async function joinRoomByCode(code, rawName) {
  const cleanCode = code.trim().toUpperCase();
  if (cleanCode.length < 4) return alert("Enter a 4-letter Studio Code!");
  const name = (rawName || PLAYER_NAME || "Player").trim() || "Player";
  PLAYER_NAME = name;
  localStorage.setItem("kv_player_name", name);

  const res = await apiRequest(`/rooms/${cleanCode}/action`, {
    method: "POST",
    body: JSON.stringify({ playerId: PLAYER_ID, type: "join", name: fullDisplayName(name) }),
  });
  sfx.correct();
  enterRoom(res.room, res.version);
}

function enterRoom(roomObj, version) {
  state.view = "play";
  state.room = roomObj;
  state.roomVersion = version;
  state.actingPlayerId = PLAYER_ID;

  if (state.pollTimer) clearInterval(state.pollTimer);
  if (state.backendMode === "sqlite-api" && !roomObj.isSolo) {
    state.pollTimer = setInterval(pollRoomUpdate, 650);
  }
  render();
}

async function pollRoomUpdate() {
  if (!state.room || state.view !== "play") return;
  try {
    const res = await apiRequest(
      `/rooms/${state.room.code}?sinceVersion=${state.roomVersion}&playerId=${PLAYER_ID}`
    );
    if (!res.unchanged && res.room) {
      const prevRoom = state.room;
      state.room = res.room;
      state.roomVersion = res.version;
      trackCareerDiff(prevRoom, res.room);
      if (res.room.lastEvent !== prevRoom.lastEvent) reactToGameEvent(res.room.lastEvent);
      const activeTag = document.activeElement?.tagName;
      if (activeTag !== "INPUT" && activeTag !== "TEXTAREA") {
        render();
      } else {
        const ticker = document.getElementById("live-event-text");
        if (ticker) ticker.textContent = state.room.lastEvent;
      }
    }
  } catch {}
}

async function sendAction(type, extra = {}) {
  if (!state.room) return;
  const isHost = state.room.players.find((p) => p.id === PLAYER_ID)?.isHost;
  const payload = {
    playerId: PLAYER_ID,
    type,
    ...(isHost && state.actingPlayerId !== PLAYER_ID && type !== "chat" && type !== "host_override"
      ? { asPlayerId: state.actingPlayerId }
      : {}),
    ...extra,
  };
  try {
    const prevRoom = state.room;
    const res = await apiRequest(`/rooms/${state.room.code}/action`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    state.room = res.room;
    state.roomVersion = res.version;
    trackCareerDiff(prevRoom, res.room);
    if (res.room.lastEvent !== prevRoom.lastEvent) reactToGameEvent(res.room.lastEvent);
    render();
  } catch (err) {
    alert(err.message);
  }
}

function trackCareerDiff(prevRoom, nextRoom) {
  if (!prevRoom || !nextRoom) return;
  const prevMe = prevRoom.players.find((p) => p.id === PLAYER_ID);
  const nextMe = nextRoom.players.find((p) => p.id === PLAYER_ID);
  if (!prevMe || !nextMe) return;

  const delta = nextMe.score - prevMe.score;
  const highTile = delta >= 40 && nextRoom.format === "buzz_grid";
  const clue1Hit = delta >= 40 && nextRoom.format === "progressive_connect";
  const pounceHit =
    nextRoom.format === "pounce_bounce" &&
    nextRoom.board?.phase === "resolved" &&
    prevRoom.board?.phase !== "resolved" &&
    nextRoom.board?.resolutionLog?.some((l) => l.includes("Pounce HIT") && l.includes(nextMe.name));

  let matchFinished = false;
  let wonMatch = false;
  if (nextRoom.status === "finished" && state.recordedFinishForRoom !== nextRoom.code) {
    state.recordedFinishForRoom = nextRoom.code;
    matchFinished = true;
    const top = Math.max(...nextRoom.players.map((p) => p.score));
    wonMatch = nextMe.score === top && top > 0;
    recordPackCompletion(nextRoom, nextMe.score);
  }

  if (delta > 0 || pounceHit || matchFinished) {
    const { newlyUnlocked } = recordCareerEvent({
      pointsDelta: Math.max(0, delta),
      highTile,
      clue1Hit,
      pounceHit,
      matchFinished,
      wonMatch,
    });
    syncCareerRankPill();
    showBadgeUnlockToast(newlyUnlocked);
    syncCareerToBackend();
  }
}

function reactToGameEvent(ev) {
  if (!ev) return;
  if (ev.includes("🏆")) {
    sfx.victory();
    burstConfetti();
    spawnActionBanner("🏆 EPISODE COMPLETE!", "good");
  } else if (ev.includes("⏰") || ev.includes("Time's up")) {
    sfx.timeout();
    triggerStageShake();
    spawnActionBanner("⏰ TIME'S UP!", "warn");
  } else if (ev.includes("buzzed") || ev.includes("Quick Buzzer")) {
    sfx.buzz();
  } else if (ev.includes("locked a secret Pounce")) {
    sfx.pounceLock();
    spawnActionBanner("🐾 POUNCE LOCKED!", "bounce");
  } else if (ev.includes("↪️") || ev.includes("passed")) {
    sfx.bounce();
    spawnActionBanner("↪️ BOUNCED!", "bounce");
  } else if (ev.includes("✅") || ev.includes("🎯") || ev.includes("🔥") || ev.includes("👍")) {
    sfx.correct();
    burstConfetti();
    const ptsMatch = ev.match(/\(\+\d+\s*(?:pts)?\)/i);
    spawnActionBanner(`🎯 CRACKED IT! ${ptsMatch ? ptsMatch[0] : ""}`.trim(), "good");
  } else if (ev.includes("❌") || ev.includes("💥")) {
    sfx.wrong();
    triggerStageShake();
    spawnActionBanner("💥 OOF! WRONG BUZZ", "bad");
  } else if (ev.includes("unlocked") || ev.includes("hint")) {
    sfx.reveal();
  }
}

// ============================================================================
// NAVIGATION & RENDER ROUTER
// ============================================================================

async function switchView(nextView) {
  state.view = nextView;
  document.querySelectorAll(".hud-tab").forEach((b) => b.classList.remove("active"));
  if (nextView === "play") document.getElementById("nav-play-btn")?.classList.add("active");
  if (nextView === "adda") document.getElementById("nav-adda-btn")?.classList.add("active");
  if (nextView === "hof") document.getElementById("nav-hof-btn")?.classList.add("active");

  if (nextView === "adda" && state.backendMode === "sqlite-api") {
    state.community = await apiRequest("/community").catch(() => state.community);
    const pRes = await apiRequest("/packs").catch(() => null);
    if (pRes?.packs) state.packs = pRes.packs;
  } else if (nextView === "hof" && state.backendMode === "sqlite-api") {
    await syncCareerToBackend();
    state.dbLeaderboard = await apiRequest("/leaderboard").catch(() => state.dbLeaderboard);
    if (!state.corpusResults.length) {
      const cRes = await fetch(`${API_BASE}/corpus`).then((r) => r.json()).catch(() => null);
      if (cRes?.episodes) state.corpusResults = cRes.episodes;
    }
  }
  render();
}

function isExactEpPack(p) {
  return Boolean(
    p?.isExactEpisode ||
      /^(ep-yt-|ep-wc26-|ep-com-|ep-masters-|ep-kviz-|ep-anyone-|ep-members-|ep-eve-)/.test(String(p?.id || ""))
  );
}

function syncHudActiveTab() {
  document.querySelectorAll(".hud-tab").forEach((b) => b.classList.remove("active"));
  if (state.view === "adda") document.getElementById("nav-adda-btn")?.classList.add("active");
  else if (state.view === "hof") document.getElementById("nav-hof-btn")?.classList.add("active");
  else if (
    state.view === "play" &&
    !state.room &&
    state.playStep === "pick_pack" &&
    state.pickerTab === "exact"
  ) {
    document.getElementById("nav-episodes-btn")?.classList.add("active");
  } else if (state.view === "play") {
    document.getElementById("nav-play-btn")?.classList.add("active");
  }
}

function render() {
  syncBrowserUrl();
  syncHudActiveTab();
  document.body.classList.toggle("in-live-game", Boolean(state.view === "play" && state.room && state.room.status === "playing"));
  const root = document.getElementById("app-root");
  if (state.view === "privacy" || state.view === "terms") return renderLegalPage(root, state.view);
  if (state.view === "profile") return renderContestantProfile(root);
  if (state.view === "adda") return renderCommunityAdda(root);
  if (state.view === "hof") return renderHallOfFame(root);

  if (!state.room) {
    if (state.playStep === "pick_pack") return renderEpisodePicker(root);
    if (state.playStep === "warmup") return renderSoloWarmup(root);
    return renderCleanHome(root);
  }
  if (state.room.status === "lobby") return renderGreenRoom(root, state.room);
  return renderLiveShow(root, state.room);
}

// ============================================================================
// SCREEN 1: BROADWAY GAME-SHOW MARQUEE & CONTESTANT PODIUM
// ============================================================================

function renderCleanHome(root) {
  const urlCode = extractInviteRoomCode();
  const isInviteFlow = urlCode.length === 4 && !state.ignoreUrlInvite;
  const bulbs = Array.from({ length: 12 }, () => `<span class="bulb"></span>`).join("");

  root.innerHTML = `
    <div class="home-stage">
      <div class="marquee-sign">
        <div class="bulb-strip">${bulbs}</div>
        <div class="show-ribbon">${isInviteFlow ? `&#127903;&#65039; VIP STUDIO INVITE &middot; CODE ${escapeHtml(urlCode)}` : "&#127916; 101 YOUTUBE EPISODES &middot; 806 CLUES &middot; ZERO LOGIN"}</div>
        <h1 class="marquee-title">KVIZZING <span>ARENA</span></h1>
        <p class="font-show" style="margin:0.45rem 0 0; color:var(--ink-lilac); font-size:0.98rem;">
          ${isInviteFlow ? `Your friends are waiting in Studio ${escapeHtml(urlCode)} — pick your badge &amp; hop in!` : "Host a live multiplayer trivia show with friends—straight from KV's iconic formats!"}
        </p>
        <div class="format-pills-float">
          <span class="mini-show-badge">&#9889; 5&times;5 Buzz Grid</span>
          <span class="mini-show-badge">&#127908; Pounce &amp; Bounce</span>
          <span class="mini-show-badge">&#129513; 4-Clue Connect</span>
        </div>
      </div>

      <div class="podium-desk">
        <div style="text-align:center; font-family:'Bungee',cursive; font-size:0.8rem; color:#6F5E8C; margin-bottom:0.45rem;">
          PICK YOUR CONTESTANT BADGE &amp; NAME
        </div>
        <div class="persona-picker">
          ${STAGE_AVATARS.map(
            (av) => `<button class="persona-chip ${PLAYER_AVATAR === av ? "selected" : ""}" data-av="${av}" type="button">${av}</button>`
          ).join("")}
        </div>

        <div style="margin-bottom:1.1rem;">
          <input id="player-stage-name" class="game-input" placeholder="Enter contestant name (e.g. Varun, Shakya, Diya)..." value="${escapeHtml(PLAYER_NAME)}" />
        </div>

        ${
          isInviteFlow
            ? `
              <form id="invite-join-form">
                <input id="join-code-input" type="hidden" value="${escapeHtml(urlCode)}" />
                ${pushBtn(`&#127916; JOIN STUDIO ${escapeHtml(urlCode)} &rarr;`, { id: "join-room-btn", variant: "gold", size: "xl", type: "submit" })}
              </form>
              <div style="text-align:center; margin-top:0.95rem;">
                <button id="switch-host-mode-btn" class="author-link-btn" type="button" style="font-size:0.84rem; color:#6F5E8C;">
                  Want to host a new game instead? Switch to Host Mode
                </button>
              </div>
            `
            : `
              <div class="entry-cta-grid">
                ${pushBtn("&#127919; PLAY SOLO &rarr;", { id: "go-solo-btn", variant: "teal", size: "xl" })}
                ${pushBtn("&#127916; HOST ROOM &rarr;", { id: "go-host-btn", variant: "gold", size: "xl" })}
              </div>

              <div class="ticket-divider">OR JOIN A FRIEND'S STUDIO</div>

              <form id="quick-join-form" style="display:flex; gap:0.65rem; align-items:center;">
                <input id="join-code-input" class="game-input mono" maxlength="4" placeholder="4-LETTER CODE" value="${escapeHtml(urlCode)}" style="text-transform:uppercase; letter-spacing:0.16em; text-align:center; font-size:1.08rem; flex:1;" />
                ${pushBtn("JOIN!", { id: "join-room-btn", variant: "coral", type: "submit" })}
              </form>
            `
        }
      </div>

      <button id="try-warmup-link" class="mystery-warmup-peek" type="button">
        <span style="font-size:1.35rem;">${getDailyChallenge().solvedToday ? "✅" : "🃏"}</span>
        <span>
          ${
            (() => {
              const dc = getDailyChallenge();
              if (dc.solvedToday) return `Daily KVizzing #${dc.dayNumber} Cracked! · 🔥 ${dc.activeStreak}-Day Streak &rarr;`;
              return `Daily KVizzing #${dc.dayNumber} (+10 XP)${dc.activeStreak > 0 ? ` · 🔥 ${dc.activeStreak}d Streak` : ""} &rarr;`;
            })()
          }
        </span>
      </button>
    </div>

    ${renderFeaturedEpisodesStrip()}
  `;

  root.querySelectorAll("[data-av]").forEach((btn) => {
    btn.addEventListener("click", () => {
      PLAYER_AVATAR = btn.dataset.av;
      localStorage.setItem("kv_player_avatar", PLAYER_AVATAR);
      render();
    });
  });

  document.getElementById("switch-host-mode-btn")?.addEventListener("click", () => {
    state.ignoreUrlInvite = true;
    render();
  });

  document.getElementById("invite-join-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("player-stage-name").value.trim();
    joinRoomByCode(urlCode, name);
  });

  document.getElementById("go-solo-btn")?.addEventListener("click", () => {
    const val = document.getElementById("player-stage-name").value.trim();
    if (val) {
      PLAYER_NAME = val;
      localStorage.setItem("kv_player_name", val);
    }
    state.playMode = "solo";
    state.pickerTab = "quick";
    state.playStep = "pick_pack";
    render();
  });

  document.getElementById("go-host-btn")?.addEventListener("click", () => {
    const val = document.getElementById("player-stage-name").value.trim();
    if (val) {
      PLAYER_NAME = val;
      localStorage.setItem("kv_player_name", val);
    }
    state.playMode = "multi";
    state.pickerTab = "quick";
    state.playStep = "pick_pack";
    render();
  });

  document.getElementById("quick-join-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("player-stage-name").value.trim();
    const code = document.getElementById("join-code-input").value.trim();
    joinRoomByCode(code, name);
  });

  document.getElementById("try-warmup-link").addEventListener("click", () => {
    state.playStep = "warmup";
    render();
  });

  document.getElementById("home-browse-all-eps")?.addEventListener("click", () => {
    state.playMode = "solo";
    state.playStep = "pick_pack";
    state.pickerTab = "exact";
    render();
  });

  root.querySelectorAll("[data-home-solo-ep]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const val = document.getElementById("player-stage-name")?.value.trim();
      if (val) {
        PLAYER_NAME = val;
        localStorage.setItem("kv_player_name", val);
      }
      createRoom(btn.dataset.homeSoloEp, true);
    });
  });

  root.querySelectorAll("[data-home-host-ep]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const val = document.getElementById("player-stage-name")?.value.trim();
      if (val) {
        PLAYER_NAME = val;
        localStorage.setItem("kv_player_name", val);
      }
      createRoom(btn.dataset.homeHostEp, false);
    });
  });
}

function renderFeaturedEpisodesStrip() {
  const SPOTLIGHT_IDS = [
    "ep-yt-buzzing-28",
    "ep-masters-01-dhoni",
    "ep-yt-6th-ed-finale",
    "ep-masters-03-srk",
  ];
  const exactAll = state.packs.filter(isExactEpPack);
  if (!exactAll.length) return "";

  const completedMap = loadCompletedPacks();
  const picks = SPOTLIGHT_IDS.map((id) => exactAll.find((p) => p.id === id)).filter(Boolean);
  const cards = (picks.length >= 4 ? picks : exactAll.slice(0, 4)).slice(0, 4);

  return `
    <section class="featured-showcase">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem; margin-bottom:1rem;">
        <div>
          <span class="show-ribbon" style="margin-bottom:0.3rem; background:var(--gold); color:var(--ink-dark);">&#127916; FROM YOUTUBE TO YOUR BUZZER</span>
          <h2 class="font-arcade" style="margin:0; font-size:1.45rem; text-shadow:0 3px 0 #120629;">STEP INTO REAL KVIZZING EPISODES</h2>
        </div>
        ${pushBtn(`&#127916; Explore the Show Vault (${exactAll.length}) &rarr;`, { id: "home-browse-all-eps", variant: "gold", size: "sm" })}
      </div>

      <div class="featured-ep-grid">
        ${cards
          .map((p) => {
            const comp = completedMap[p.id];
            return `
          <article class="cinema-card">
            ${
              p.videoId
                ? `<div class="cinema-thumb">
                     <img src="https://i.ytimg.com/vi/${escapeHtml(p.videoId)}/hqdefault.jpg" alt="${escapeHtml(p.title)}" />
                     <span class="year-pill">${comp ? `✓ ${"⭐".repeat(comp.stars)} ${comp.bestScore}p` : `${p.question_count} Qs`}</span>
                     <span class="winner-ribbon">${formatName(p.format)}</span>
                   </div>`
                : ""
            }`;
          })
          .map(
            (topHtml, i) => `${topHtml}
            <div style="padding:0.85rem 0.95rem; display:flex; flex-direction:column; justify-content:space-between; flex:1; gap:0.55rem;">
              <div>
                <h3 class="font-show" style="margin:0 0 0.25rem; font-size:1rem; font-weight:700; line-height:1.3;">${escapeHtml(cards[i].title)}</h3>
                ${cards[i].panelists ? `<div style="font-size:0.74rem; color:#6F5E8C; font-weight:800;">ft. ${escapeHtml(cards[i].panelists)}</div>` : ""}
              </div>
              <div style="display:flex; gap:0.4rem; padding-top:0.5rem; border-top:2px dashed #D8C9A3;">
                ${pushBtn("&#127919; Solo", { variant: "teal", size: "sm", attrs: `data-home-solo-ep="${escapeHtml(cards[i].id)}" style="flex:1;"` })}
                ${pushBtn("&#127916; Host", { variant: "gold", size: "sm", attrs: `data-home-host-ep="${escapeHtml(cards[i].id)}" style="flex:1;"` })}
              </div>
            </div>
          </article>`
          )
          .join("")}
      </div>
    </section>
  `;
}

// ============================================================================
// SCREEN 1B: PHYSICAL WARMUP CUE-CARD
// ============================================================================

function renderSoloWarmup(root) {
  const dc = getDailyChallenge();
  const isPractice = Boolean(state.practiceMode);
  const pool = QUESTION_BANK.pounceQuestions;
  const wCard = isPractice
    ? pool[(dc.dayNumber * 41 + 7 + state.warmupIdx * 13) % pool.length]
    : dc.dailyCard;
  const hintText = wCard.fundaHint || wCard.hint || "Think laterally — workable hai!";
  const isSolved = isPractice ? state.warmupSolved : dc.solvedToday;

  if (!state.dailyStartedAt) state.dailyStartedAt = Date.now();

  root.innerHTML = `
    <div style="max-width:620px; margin:1.5rem auto;">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem; margin-bottom:1.1rem;">
        ${pushBtn("&larr; Back to Stage", { id: "back-entry-btn", variant: "plum", size: "sm" })}
        <div style="display:flex; gap:0.5rem; align-items:center;">
          <span class="ticket-xp" style="cursor:default;">&#128293; ${dc.activeStreak}-DAY STREAK</span>
          ${isSolved ? pushBtn("Bonus Practice Clue &#8635;", { id: "next-warmup-btn", variant: "cream", size: "sm" }) : ""}
        </div>
      </div>

      <div class="studio-cue-card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.75rem;">
          <span class="show-ribbon" style="margin:0; background:var(--ink-dark); color:var(--gold);">
            ${isPractice ? `BONUS PRACTICE CLUE #${state.warmupIdx + 1}` : `DAILY KVIZZING #${dc.dayNumber} · ${dc.todayIso}`}
          </span>
          <span class="font-arcade" style="font-size:0.8rem; color:#9A0B34;">${isPractice ? "+5 XP" : "+10 XP"}</span>
        </div>
        <p class="font-show" style="font-size:1.24rem; font-weight:700; line-height:1.5; margin:0 0 1.25rem;">${escapeHtml(wCard.clue)}</p>
        ${state.warmupHint ? `<div style="background:#FFF3B0; border:2px dashed #A66800; padding:0.6rem 0.9rem; border-radius:12px; margin-bottom:1rem; font-weight:800;">&#128161; KV's Hint: ${escapeHtml(hintText)}</div>` : ""}

        ${
          isSolved
            ? `
              <div class="answer-slam-banner" style="margin-bottom:0.9rem;">
                <div>
                  <div class="font-arcade" style="font-size:0.72rem; color:var(--gold);">&#10003; WORKABLE CRACK!</div>
                  <div class="font-arcade" style="font-size:1.35rem; color:#FFF;">${escapeHtml(wCard.answer)}</div>
                </div>
                <span style="font-size:1.7rem;">&#128293;</span>
              </div>
              <div style="display:flex; gap:0.6rem; flex-wrap:wrap; align-items:center;">
                ${!isPractice ? pushBtn("&#128242; Share Daily Result", { id: "share-daily-btn", variant: "teal", size: "sm" }) : ""}
                ${pushBtn("Play Full 8-Clue Episode &rarr;", { id: "daily-go-full-btn", variant: "gold", size: "sm" })}
              </div>
            `
            : `<form id="warmup-form" style="display:flex; gap:0.6rem; flex-wrap:wrap; align-items:center;">
                 <input id="warmup-ans" class="game-input" style="flex:1; min-width:180px;" placeholder="Type your workable guess..." autofocus />
                 ${pushBtn("Crack It!", { variant: "gold", type: "submit" })}
                 ${pushBtn("Hint &#128064;", { id: "warmup-hint-btn", variant: "cream", size: "sm" })}
               </form>`
        }
      </div>
    </div>
  `;

  document.getElementById("back-entry-btn").addEventListener("click", () => {
    state.practiceMode = false;
    state.playStep = "entry";
    render();
  });
  document.getElementById("next-warmup-btn")?.addEventListener("click", () => {
    state.practiceMode = true;
    state.warmupIdx = state.warmupIdx + 1;
    state.warmupSolved = false;
    state.warmupHint = false;
    render();
  });
  document.getElementById("daily-go-full-btn")?.addEventListener("click", () => {
    state.practiceMode = false;
    launchInstantRandomFormat("pounce_bounce", true);
  });
  document.getElementById("share-daily-btn")?.addEventListener("click", async () => {
    const fresh = getDailyChallenge();
    const secs = fresh.saved.solveSecs || 12;
    const hTag = fresh.saved.usedHint ? "💡 1 Hint" : "⚡ No Hints";
    const text = `🎙️ Daily KVizzing #${fresh.dayNumber}\n🟩 Cracked in ${secs}s · ${hTag} (🔥 ${fresh.activeStreak}-Day Streak)\nPlay today's clue: ${window.location.origin}/warmup`;
    try {
      await navigator.clipboard.writeText(text);
      const front = document.querySelector("#share-daily-btn .push-front");
      if (front) front.textContent = "Copied Daily Card ✓";
    } catch {}
  });
  document.getElementById("warmup-hint-btn")?.addEventListener("click", () => {
    state.warmupHint = true;
    render();
  });
  document.getElementById("warmup-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const guess = document.getElementById("warmup-ans").value;
    if (isAnswerMatch(guess, wCard.answer, wCard.aliases)) {
      if (isPractice) {
        state.warmupSolved = true;
      } else {
        const solveSecs = Math.max(2, Math.round((Date.now() - (state.dailyStartedAt || Date.now())) / 1000));
        const nextStreak = dc.saved.lastDate === dc.yesterdayIso ? dc.saved.streak + 1 : 1;
        localStorage.setItem(
          "kv_daily_v1",
          JSON.stringify({
            lastDate: dc.todayIso,
            streak: nextStreak,
            usedHint: Boolean(state.warmupHint),
            solveSecs,
          })
        );
      }
      const { newlyUnlocked } = recordCareerEvent({ pointsDelta: isPractice ? 5 : 10 });
      syncCareerRankPill();
      showBadgeUnlockToast(newlyUnlocked);
      syncCareerToBackend();
      sfx.correct();
      burstConfetti();
      spawnActionBanner(isPractice ? "🎯 +5 XP!" : "🔥 DAILY CRACKED! +10 XP", "good");
      render();
    } else {
      sfx.wrong();
      triggerStageShake();
      spawnActionBanner("💥 NOT QUITE — TRY AGAIN!", "bad");
    }
  });
}

// ============================================================================
// SCREEN 2: MIX & MATCH GAME BUILDER + EXACT YOUTUBE EPISODES + COMMUNITY PACKS
// ============================================================================

function renderEpisodePicker(root) {
  const isSoloPick = state.playMode === "solo";
  const exactPacks = state.packs.filter(isExactEpPack);
  const commPacks = state.packs.filter((p) => !isExactEpPack(p));

  let bodyHtml = "";

  const FMT_CARDS = [
    {
      id: "buzz_grid",
      icon: "⚡",
      name: "5×5 Buzzing Grid",
      badge: "5 RANDOM CATEGORIES · 25 TILES",
      desc: "Classic KV buzzer wall (+10 to +50 pts). Auto-picks 5 fresh categories from our 22-category vault!",
    },
    {
      id: "pounce_bounce",
      icon: "🎙️",
      name: "Pounce & Bounce",
      badge: "8 WORKABLE STORY CLUES",
      desc: "Signature KVizzing w/ the Comedians format! Work out lateral story clues (+10 / -5 secret Pounce in multiplayer).",
    },
    {
      id: "progressive_connect",
      icon: "🧩",
      name: "4-Clue Connect",
      badge: "5 PROGRESSIVE ROUNDS",
      desc: "Crack the hidden connection early! Clue 1 = +40 pts, Clue 2 = +30, Clue 3 = +20, Clue 4 = +10.",
    },
    {
      id: "rapid_buzzer",
      icon: "🔥",
      name: "Quick Buzzer Sprint",
      badge: "8 FASTEST-FINGER CLUES",
      desc: "High-speed open buzzer finale (+10 right / -5 wrong) with a 25-second shot clock!",
    },
  ];

  if (state.pickerTab === "quick") {
    bodyHtml = `
      <p style="margin:0 0 1.15rem; color:var(--ink-lilac); font-size:0.98rem;">
        Pick a format and jump straight in — we auto-shuffle fresh categories &amp; balanced questions for you!
      </p>

      <div class="instant-format-grid">
        ${FMT_CARDS.map(
          (f) => `
          <article class="instant-format-card">
            <div class="cartridge-banner ${f.id}">
              <span>${f.icon} ${escapeHtml(f.name.toUpperCase())}</span>
              <span style="background:rgba(0,0,0,0.28); padding:0.15rem 0.55rem; border-radius:999px;">${f.badge}</span>
            </div>
            <div class="cartridge-body">
              <p style="margin:0; font-size:0.95rem; color:#3B2C59; font-weight:700; line-height:1.45;">${escapeHtml(f.desc)}</p>
              <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; padding-top:0.65rem; border-top:2px dashed #D8C9A3;">
                <button class="author-link-btn" data-customize-fmt="${f.id}" type="button" style="font-size:0.8rem; color:#6F5E8C;">
                  &#9881;&#65039; Choose categories/difficulty
                </button>
                ${pushBtn(isSoloPick ? "&#127919; PLAY NOW &rarr;" : "&#127916; HOST NOW &rarr;", {
                  variant: isSoloPick ? "teal" : "gold",
                  size: "sm",
                  attrs: `data-instant-fmt="${f.id}"`,
                })}
              </div>
            </div>
          </article>`
        ).join("")}
      </div>

      <div style="background:linear-gradient(90deg, #3A1C78, #240F4E); border:3px solid var(--gold); border-radius:18px; padding:0.9rem 1.2rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem;">
        <div>
          <strong class="font-arcade" style="font-size:0.96rem; color:var(--gold);">&#127916; FROM YOUTUBE TO YOUR BUZZER — PLAY THE ACTUAL SHOW!</strong>
          <div style="font-size:0.84rem; color:var(--ink-lilac);">Step into ${exactPacks.length} iconic episodes (Harry Potter, Dhoni, SRK, Buzzing, Comedians &amp; World Cup)!</div>
        </div>
        <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
          ${pushBtn(`&#127916; Play the Show (${exactPacks.length}) &rarr;`, { variant: "gold", size: "sm", attrs: `data-ptab="exact"` })}
          <button class="arcade-pill" data-ptab="custom" type="button">&#127899;&#65039; Custom Mix</button>
          <button class="arcade-pill" data-ptab="community" type="button">&#127775; Community (${commPacks.length})</button>
        </div>
      </div>
    `;
  } else if (state.pickerTab === "custom") {

    const matchingCount = countMatchingPool({
      format: state.mixFormat,
      difficulty: state.mixDifficulty,
      topics: state.mixTopics,
    });

    const customizeHtml =
      state.mixFormat === "buzz_grid"
        ? `
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem; margin-top:1.1rem;">
            <div>
              <strong class="font-arcade" style="font-size:0.9rem;">3. PICK UP TO 5 CATEGORIES (${state.mixCategories.length}/5 CHOSEN)</strong>
              <span style="font-size:0.82rem; color:#5B4B7A; margin-left:0.4rem;">(Unpicked slots auto-fill randomly!)</span>
            </div>
            <div style="display:flex; gap:0.4rem; flex-wrap:wrap;">
              <button class="sticker-pop" id="preset-rand-5" type="button">&#127922; Random 5</button>
              <button class="sticker-pop" id="preset-cinema-5" type="button">&#127916; Movies &amp; Pop</button>
              <button class="sticker-pop" id="preset-desi-5" type="button">&#127470;&#127475; Desi &amp; Cricket</button>
              ${state.mixCategories.length > 0 ? `<button class="sticker-pop" id="preset-clear" type="button">Clear</button>` : ""}
            </div>
          </div>

          <div class="cat-chip-grid">
            ${QUESTION_BANK.gridCategories
              .filter((c) => state.mixDifficulty === "mixed" || c.difficulty === state.mixDifficulty)
              .map((c) => {
                const picked = state.mixCategories.includes(c.id);
                return `
                  <button class="cat-pick-chip ${picked ? "picked" : ""}" data-pick-cat="${escapeHtml(c.id)}" type="button">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.2rem;">
                      <strong style="font-size:0.94rem;">${c.icon} ${escapeHtml(c.title)} ${picked ? "✓" : ""}</strong>
                      <span class="diff-tag ${c.difficulty}">${c.difficulty}</span>
                    </div>
                    <div style="font-size:0.76rem; color:#5B4B7A; line-height:1.3;">${escapeHtml(c.description)}</div>
                  </button>`;
              })
              .join("")}
          </div>
        `
        : `
          <div style="margin-top:1.15rem;">
            <strong class="font-arcade" style="font-size:0.9rem; display:block; margin-bottom:0.55rem;">
              3. CHOOSE TOPICS (${state.mixTopics.length === 0 ? "ALL 5 TOPICS INCLUDED" : `${state.mixTopics.length} SELECTED`})
            </strong>
            <div style="display:flex; gap:0.5rem; flex-wrap:wrap; margin-bottom:1.15rem;">
              <button class="sticker-pop" id="topic-all-btn" style="background:${state.mixTopics.length === 0 ? "var(--gold)" : "#FFF"};" type="button">&#127760; Everything Mix</button>
              ${QUESTION_BANK.topics
                .map((t) => {
                  const on = state.mixTopics.includes(t.id);
                  return `<button class="sticker-pop" data-pick-topic="${t.id}" style="background:${on ? "#D8F8E8" : "#FFF"}; border-color:${on ? "#047857" : "var(--ink-dark)"};" type="button">${t.icon} ${escapeHtml(t.label)} ${on ? "✓" : ""}</button>`;
                })
                .join("")}
            </div>

            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem; margin-bottom:1.25rem;">
              <div style="display:flex; align-items:center; gap:0.45rem; flex-wrap:wrap;">
                <strong class="font-arcade" style="font-size:0.86rem;">LENGTH:</strong>
                ${[5, 8, 12]
                  .map(
                    (n) => `<button class="sticker-pop" data-pick-cnt="${n}" style="background:${state.mixCount === n ? "var(--gold)" : "#FFF"};" type="button">${n} ${state.mixFormat === "progressive_connect" ? "Rounds" : "Clues"}</button>`
                  )
                  .join("")}
              </div>
              <span class="mono" style="font-size:0.8rem; color:#047857; font-weight:900;">&#9889; ${matchingCount} verified clues in pool (shuffled fresh!)</span>
            </div>
          </div>
        `;

    bodyHtml = `
      <div class="font-arcade" style="font-size:0.9rem; color:var(--gold); margin-bottom:0.55rem;">1. PICK YOUR GAME SHOW FORMAT</div>
      <div class="mix-format-grid">
        ${FMT_CARDS.map(
          (f) => `
          <button class="mix-format-tile ${state.mixFormat === f.id ? "selected" : ""}" data-mix-fmt="${f.id}" type="button">
            <div style="font-size:1.75rem; margin-bottom:0.25rem;">${f.icon}</div>
            <div class="font-arcade" style="font-size:0.98rem; margin-bottom:0.2rem;">${f.name}</div>
            <div style="font-size:0.78rem; opacity:0.85; line-height:1.35;">${f.desc}</div>
          </button>`
        ).join("")}
      </div>

      <div class="podium-desk">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.65rem; padding-bottom:0.95rem; border-bottom:2px dashed #D8C9A3;">
          <strong class="font-arcade" style="font-size:0.9rem;">2. DIFFICULTY LEVEL</strong>
          <div style="display:flex; gap:0.45rem; flex-wrap:wrap; align-items:center;">
            ${[
              ["mixed", "🌈 Balanced Mix"],
              ["easy", "🟢 Easy"],
              ["medium", "🟡 Medium"],
              ["hard", "🔴 Hard"],
            ]
              .map(
                ([val, lbl]) =>
                  `<button class="sticker-pop" data-mix-diff="${val}" style="background:${state.mixDifficulty === val ? "var(--gold)" : "#FFF"};" type="button">${lbl}</button>`
              )
              .join("")}
            ${pushBtn(isSoloPick ? "&#127919; Quick Start &rarr;" : "&#127916; Quick Host &rarr;", { id: "launch-mix-top-btn", variant: isSoloPick ? "teal" : "gold", size: "sm" })}
          </div>
        </div>

        ${customizeHtml}

        ${pushBtn(
          isSoloPick
            ? `&#127919; START CUSTOM SOLO SHOW &rarr;`
            : `&#127916; HOST THIS CUSTOM SHOW &rarr;`,
          { id: "launch-mix-btn", variant: isSoloPick ? "teal" : "gold", size: "xl" }
        )}
      </div>
    `;
  } else if (state.pickerTab === "exact") {
    const buzzCnt = exactPacks.filter((p) => p.series === "Buzzing with KVizzing").length;
    const wcCnt = exactPacks.filter((p) => p.series === "KVizzing World Cup 2026").length;
    const comCnt = exactPacks.filter((p) => p.series === "KVizzing w/ the Comedians").length;
    const kvizCnt = exactPacks.filter((p) => p.series === "The KViz Show & Masters").length;
    const eveCnt = exactPacks.filter((p) => p.series === "KVizzing Evenings").length;
    const qLower = state.exactSearch.toLowerCase();
    const filteredExact = exactPacks.filter((p) => {
      const sOk = state.exactSeries === "all" || p.series === state.exactSeries;
      const qOk =
        !qLower ||
        `${p.title} ${p.panelists || ""} ${p.description}`.toLowerCase().includes(qLower);
      return sOk && qOk;
    });

    const completedMap = loadCompletedPacks();
    const conqueredCount = exactPacks.filter((p) => Boolean(completedMap[p.id])).length;
    const conquestPct = exactPacks.length ? Math.round((conqueredCount / exactPacks.length) * 100) : 0;

    bodyHtml = `
      <div style="background:#24114D; border:2.5px solid rgba(255,208,0,0.4); border-radius:16px; padding:0.75rem 1.1rem; margin-bottom:1.1rem; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:0.8rem;">
        <div style="font-size:0.88rem;">
          <strong class="font-arcade" style="color:var(--gold);">&#127942; EPISODE CONQUEST: ${conqueredCount} / ${exactPacks.length}</strong>
          <span style="color:var(--ink-lilac); margin-left:0.5rem;">Complete episodes to earn ⭐⭐⭐ stamps!</span>
        </div>
        <div style="width:220px; max-width:100%;" class="shot-bar">
          <div class="shot-bar-fill" style="width:${conquestPct}%; background:var(--gold);"></div>
        </div>
      </div>

      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem; margin-bottom:1.25rem;">
        <div class="arcade-pills">
          <button class="arcade-pill ${state.exactSeries === "all" ? "active" : ""}" data-eseries="all" type="button">All (${exactPacks.length})</button>
          <button class="arcade-pill ${state.exactSeries === "KVizzing w/ the Comedians" ? "active" : ""}" data-eseries="KVizzing w/ the Comedians" type="button">&#127908; Comedians (${comCnt})</button>
          <button class="arcade-pill ${state.exactSeries === "Buzzing with KVizzing" ? "active" : ""}" data-eseries="Buzzing with KVizzing" type="button">&#9889; Buzzing (${buzzCnt})</button>
          <button class="arcade-pill ${state.exactSeries === "KVizzing World Cup 2026" ? "active" : ""}" data-eseries="KVizzing World Cup 2026" type="button">&#127757; World Cup (${wcCnt})</button>
          <button class="arcade-pill ${state.exactSeries === "The KViz Show & Masters" ? "active" : ""}" data-eseries="The KViz Show & Masters" type="button">&#127919; KViz &amp; Masters (${kvizCnt})</button>
          <button class="arcade-pill ${state.exactSeries === "KVizzing Evenings" ? "active" : ""}" data-eseries="KVizzing Evenings" type="button">&#127769; Evenings (${eveCnt})</button>
        </div>
        <input id="exact-ep-search" class="game-input" style="width:235px; padding:0.46rem 0.85rem; font-size:0.88rem;" placeholder="Search panelist or episode..." value="${escapeHtml(state.exactSearch)}" />
      </div>

      <div class="cinema-grid">
        ${filteredExact
          .map((p) => {
            const comp = completedMap[p.id];
            return `
          <article class="cinema-card" style="${comp ? "border-color:#047857;" : ""}">
            ${
              p.videoId
                ? `<div class="cinema-thumb">
                     <img src="https://i.ytimg.com/vi/${escapeHtml(p.videoId)}/hqdefault.jpg" alt="${escapeHtml(p.title)}" loading="lazy" />
                     <span class="year-pill" style="${comp ? "background:#047857; color:#FFF; font-weight:800;" : ""}">${comp ? `✓ ${"⭐".repeat(comp.stars)} · ${comp.bestScore}p` : `${p.question_count} Qs`}</span>
                     <span class="winner-ribbon">${formatName(p.format)}</span>
                   </div>`
                : ""
            }
            <div style="padding:1rem 1.1rem; display:flex; flex-direction:column; gap:0.55rem; flex:1; justify-content:space-between;">
              <div>
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.25rem;">
                  <span class="diff-tag ${escapeHtml(p.difficulty)}">${escapeHtml(p.difficulty)}</span>
                  ${p.videoId ? `<a href="https://youtu.be/${escapeHtml(p.videoId)}" target="_blank" rel="noopener" style="font-size:0.75rem; color:#9A0B34; font-weight:900; text-decoration:none;">Watch YT &nearr;</a>` : ""}
                </div>
                <h3 class="font-show" style="margin:0 0 0.25rem; font-size:1.12rem; font-weight:700;">${escapeHtml(p.title)}</h3>
                ${p.panelists ? `<div style="font-size:0.78rem; color:#6F5E8C; font-weight:800; margin-bottom:0.35rem;">ft. ${escapeHtml(p.panelists)}</div>` : ""}
                <p style="margin:0; font-size:0.84rem; color:#4C3D69;">${escapeHtml(p.description)}</p>
              </div>
              <div style="padding-top:0.65rem; border-top:2px dashed #D8C9A3; display:flex; gap:0.45rem;">
                ${pushBtn("&#127919; Play Solo", { variant: "teal", size: "sm", attrs: `data-solo-pack="${escapeHtml(p.id)}" style="flex:1;"` })}
                ${pushBtn("&#127916; Host Room", { variant: "gold", size: "sm", attrs: `data-multi-pack="${escapeHtml(p.id)}" style="flex:1;"` })}
              </div>
            </div>
          </article>`;
          })
          .join("")}
      </div>
    `;
  } else {
    bodyHtml = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem; margin-bottom:1.15rem;">
        <span style="color:var(--ink-lilac);">Fan-submitted episodes &amp; live auto-compiled Community Adda clues!</span>
        ${pushBtn("+ Create New Episode (+15 XP)", { id: "open-custom-pack-btn-2", variant: "teal", size: "sm" })}
      </div>
      <div class="cartridge-grid">
        ${commPacks
          .map(
            (p) => `
          <article class="cartridge-card">
            <div class="cartridge-banner ${escapeHtml(p.format)}">
              <span>${formatName(p.format)}</span>
              <span style="background:rgba(0,0,0,0.32); padding:0.15rem 0.55rem; border-radius:999px;">${p.question_count} CLUES</span>
            </div>
            <div class="cartridge-body">
              <div>
                <h3 class="font-show" style="margin:0 0 0.4rem; font-size:1.2rem; font-weight:700;">${escapeHtml(p.thumbnail || "🎬")} ${escapeHtml(p.title)}</h3>
                <p style="margin:0; font-size:0.9rem; color:#4C3D69; font-weight:700;">${escapeHtml(p.description)}</p>
              </div>
              <div style="display:flex; justify-content:space-between; align-items:center; padding-top:0.75rem; border-top:2px dashed #D8C9A3;">
                <span class="mono" style="font-size:0.75rem; color:#6F5E8C; font-weight:800;">By ${escapeHtml(p.source_tag)}</span>
                ${pushBtn(isSoloPick ? "&#127919; PLAY SOLO &rarr;" : "HOST ROOM &rarr;", { variant: isSoloPick ? "teal" : "gold", size: "sm", attrs: `data-host-pack="${escapeHtml(p.id)}"` })}
              </div>
            </div>
          </article>`
          )
          .join("")}
      </div>
    `;
  }

  const isDedicatedEpisodesView = state.pickerTab === "exact";
  root.innerHTML = `
    <div>
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.85rem; margin-bottom:1.15rem;">
        <div style="display:flex; align-items:center; gap:0.85rem; flex-wrap:wrap;">
          ${isDedicatedEpisodesView ? "" : pushBtn("&larr; Back", { id: "back-home-btn", variant: "plum", size: "sm" })}
          <div>
            <h1 class="font-arcade" style="margin:0; font-size:${isDedicatedEpisodesView ? "1.85rem" : "1.55rem"}; text-shadow:0 4px 0 #120629;">
              ${
                isDedicatedEpisodesView
                  ? "&#127916; PLAY THE ACTUAL SHOW"
                  : isSoloPick
                  ? "&#127919; PICK A FORMAT TO PLAY"
                  : "&#127916; PICK A FORMAT TO HOST"
              }
            </h1>
            ${isDedicatedEpisodesView ? `<p style="margin:0.15rem 0 0; font-size:0.92rem; color:var(--ink-lilac);">${exactPacks.length} iconic episodes from <strong>Buzzing, Comedians, Masters &amp; World Cup</strong> — play Solo against the panel or Host with friends!</p>` : ""}
          </div>
        </div>

        <div style="display:flex; align-items:center; gap:0.6rem; flex-wrap:wrap;">
          ${
            isDedicatedEpisodesView
              ? pushBtn("&#9889; Random Format Mix", { id: "ep-to-quick-btn", variant: "plum", size: "sm" })
              : `<div class="arcade-pills">
                   <button class="arcade-pill ${isSoloPick ? "active" : ""}" id="mode-pill-solo" type="button">&#127919; Solo</button>
                   <button class="arcade-pill ${!isSoloPick ? "active" : ""}" id="mode-pill-multi" type="button">&#128101; Multiplayer</button>
                 </div>`
          }
          <input id="host-name-field" class="game-input" style="width:145px; padding:0.48rem 0.8rem; font-size:0.9rem;" placeholder="Your Name" value="${escapeHtml(PLAYER_NAME || (isSoloPick ? "Player" : "Host"))}" />
        </div>
      </div>

      ${
        !isDedicatedEpisodesView && state.pickerTab !== "quick"
          ? `<div class="arcade-pills" style="margin-bottom:1.35rem;">
               <button class="arcade-pill" data-ptab="quick" type="button">&#9889; Instant Play (Auto-Pick)</button>
               <button class="arcade-pill ${state.pickerTab === "custom" ? "active" : ""}" data-ptab="custom" type="button">&#127899;&#65039; Custom Mix &amp; Difficulty</button>
               <button class="arcade-pill ${state.pickerTab === "community" ? "active" : ""}" data-ptab="community" type="button">&#127775; Community &amp; Create${commPacks.length ? ` (${commPacks.length})` : ""}</button>
             </div>`
          : ""
      }

      ${bodyHtml}
    </div>
  `;

  document.getElementById("back-home-btn")?.addEventListener("click", () => {
    state.playStep = "entry";
    render();
  });
  document.getElementById("ep-to-quick-btn")?.addEventListener("click", () => {
    state.pickerTab = "quick";
    render();
  });
  document.getElementById("open-custom-pack-btn")?.addEventListener("click", () => {
    document.getElementById("pack-modal").hidden = false;
  });
  document.getElementById("open-custom-pack-btn-2")?.addEventListener("click", () => {
    document.getElementById("pack-modal").hidden = false;
  });
  document.getElementById("mode-pill-solo")?.addEventListener("click", () => {
    state.playMode = "solo";
    render();
  });
  document.getElementById("mode-pill-multi")?.addEventListener("click", () => {
    state.playMode = "multi";
    render();
  });

  root.querySelectorAll("[data-instant-fmt]").forEach((btn) => {
    btn.addEventListener("click", () => {
      launchInstantRandomFormat(btn.dataset.instantFmt, state.playMode === "solo");
    });
  });
  root.querySelectorAll("[data-customize-fmt]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.mixFormat = btn.dataset.customizeFmt;
      state.pickerTab = "custom";
      render();
    });
  });
  root.querySelectorAll("[data-eseries]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.exactSeries = btn.dataset.eseries;
      render();
    });
  });
  document.getElementById("exact-ep-search")?.addEventListener("input", (e) => {
    state.exactSearch = e.target.value;
    const pos = e.target.selectionStart;
    render();
    const inp = document.getElementById("exact-ep-search");
    if (inp) {
      inp.focus();
      inp.setSelectionRange(pos, pos);
    }
  });
  root.querySelectorAll("[data-ptab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.pickerTab = btn.dataset.ptab;
      render();
    });
  });
  root.querySelectorAll("[data-mix-fmt]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.mixFormat = btn.dataset.mixFmt;
      render();
    });
  });
  root.querySelectorAll("[data-mix-diff]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.mixDifficulty = btn.dataset.mixDiff;
      render();
    });
  });
  root.querySelectorAll("[data-pick-cat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const cid = btn.dataset.pickCat;
      if (state.mixCategories.includes(cid)) {
        state.mixCategories = state.mixCategories.filter((x) => x !== cid);
      } else if (state.mixCategories.length < 5) {
        state.mixCategories = [...state.mixCategories, cid];
      }
      render();
    });
  });

  document.getElementById("preset-rand-5")?.addEventListener("click", () => {
    const pool = QUESTION_BANK.gridCategories.map((c) => c.id).sort(() => Math.random() - 0.5);
    state.mixCategories = pool.slice(0, 5);
    render();
  });
  document.getElementById("preset-cinema-5")?.addEventListener("click", () => {
    state.mixCategories = ["cat-plot-addresses", "cat-screen-icons", "cat-bollywood-cult", "cat-mr-mrs-movies", "cat-roles-turned-down"];
    render();
  });
  document.getElementById("preset-desi-5")?.addEventListener("click", () => {
    state.mixCategories = ["cat-anagram-states", "cat-desi-brands", "cat-desi-food", "cat-cricket-twists", "cat-short-tall-sports"];
    render();
  });
  document.getElementById("preset-clear")?.addEventListener("click", () => {
    state.mixCategories = [];
    render();
  });

  document.getElementById("topic-all-btn")?.addEventListener("click", () => {
    state.mixTopics = [];
    render();
  });
  root.querySelectorAll("[data-pick-topic]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tid = btn.dataset.pickTopic;
      if (state.mixTopics.includes(tid)) state.mixTopics = state.mixTopics.filter((x) => x !== tid);
      else state.mixTopics = [...state.mixTopics, tid];
      render();
    });
  });
  root.querySelectorAll("[data-pick-cnt]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.mixCount = Number(btn.dataset.pickCnt);
      render();
    });
  });

  document.getElementById("launch-mix-btn")?.addEventListener("click", () => {
    createMixRoom(state.playMode === "solo");
  });
  document.getElementById("launch-mix-top-btn")?.addEventListener("click", () => {
    createMixRoom(state.playMode === "solo");
  });
  root.querySelectorAll("[data-solo-pack]").forEach((btn) => {
    btn.addEventListener("click", () => createRoom(btn.dataset.soloPack, true));
  });
  root.querySelectorAll("[data-multi-pack]").forEach((btn) => {
    btn.addEventListener("click", () => createRoom(btn.dataset.multiPack, false));
  });
  root.querySelectorAll("[data-host-pack]").forEach((btn) => {
    btn.addEventListener("click", () => createRoom(btn.dataset.hostPack, state.playMode === "solo"));
  });
}

// ============================================================================
// GREEN ROOM LOBBY & LIVE GAME STAGE
// ============================================================================

function renderGreenRoom(root, room) {
  const me = room.players.find((p) => p.id === PLAYER_ID);
  const isHost = Boolean(me?.isHost);
  const inviteUrl = `${window.location.origin}/room/${room.code}`;

  root.innerHTML = `
    <div style="max-width:650px; margin:1.5rem auto;">
      <div class="podium-desk">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem; margin-bottom:0.75rem;">
          <span class="show-ribbon" style="margin:0;">${formatName(room.format)}</span>
          <span style="font-size:0.82rem; color:#047857; font-weight:900;"><span class="live-dot"></span> LIVE ON ADDA WALL</span>
        </div>

        <h1 class="font-arcade" style="margin:0 0 1.15rem; font-size:1.5rem;">${escapeHtml(room.packTitle)}</h1>

        <div style="background:#1B0D38; color:#FFF; border:3.5px solid var(--ink-dark); border-radius:18px; padding:1.1rem 1.3rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.8rem; margin-bottom:1.35rem;">
          <div>
            <div class="font-arcade" style="font-size:0.72rem; color:var(--ink-muted);">SHARE 4-LETTER STUDIO PASS</div>
            <div class="font-arcade mono" style="font-size:2.3rem; color:var(--gold); letter-spacing:0.16em;">${room.code}</div>
          </div>
          ${pushBtn("&#128279; Copy Invite Link", { id: "copy-invite-btn", variant: "teal", size: "sm" })}
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem; margin-bottom:0.75rem;">
          <span class="font-arcade" style="font-size:0.85rem;">CONTESTANTS IN GREEN ROOM (${room.players.length}/8)</span>
          ${
            isHost
              ? `<form id="couch-add-form" style="display:flex; gap:0.4rem; align-items:center;">
                   <input id="couch-friend-input" class="game-input" style="width:175px; padding:0.4rem 0.7rem; font-size:0.84rem;" placeholder="+ Local couch player" />
                   ${pushBtn("Add", { variant: "cream", size: "sm", type: "submit" })}
                 </form>`
              : ""
          }
        </div>

        <div class="podium-row" style="margin-bottom:1.1rem;">
          ${room.players
            .map(
              (p) => `
            <div class="tv-podium" style="color:#FFF;">
              <strong>${escapeHtml(p.name)} ${p.isHost ? "👑" : ""}</strong>
              <span style="font-size:0.75rem; color:var(--teal);">MIC READY</span>
            </div>`
            )
            .join("")}
        </div>

        <div style="background:#FFF3B0; border:2.5px dashed #A66800; border-radius:14px; padding:0.75rem 1rem; margin-bottom:1.15rem;">
          <div style="font-size:0.82rem; font-weight:800; margin-bottom:0.45rem;">&#127908; ${escapeHtml(room.lastEvent)}</div>
          <div style="display:flex; gap:0.4rem; flex-wrap:wrap; margin-bottom:0.45rem;">
            ${["🔥 Ready to roll!", "⚡ Shakya speed mode!", "👀 No Googling!", "🧠 Workable hai!"]
              .map((h) => `<button class="sticker-pop" data-lobby-hype="${escapeHtml(h)}" type="button" style="font-size:0.76rem; padding:0.2rem 0.6rem;">${escapeHtml(h)}</button>`)
              .join("")}
          </div>
          <div style="font-size:0.76rem; color:#6F5E8C;">${escapeHtml(BACKSTAGE_FACTS[room.code.charCodeAt(0) % BACKSTAGE_FACTS.length])}</div>
        </div>

        ${
          isHost
            ? pushBtn("&#127916; ROLL CAMERAS &amp; START SHOW!", { id: "start-match-btn", variant: "gold", size: "xl" })
            : `<div style="text-align:center; font-weight:800; color:#5B4B7A;">Waiting for Quizmaster to roll cameras...</div>`
        }
      </div>
    </div>
  `;

  root.querySelectorAll("[data-lobby-hype]").forEach((btn) => {
    btn.addEventListener("click", () => sendAction("lobby_hype", { text: btn.dataset.lobbyHype }));
  });

  document.getElementById("copy-invite-btn")?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      const front = document.querySelector("#copy-invite-btn .push-front");
      if (front) front.textContent = "Copied Link ✓";
    } catch {}
  });
  document.getElementById("couch-add-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const inp = document.getElementById("couch-friend-input");
    if (inp.value.trim()) sendAction("add_couch_player", { name: inp.value.trim() });
  });
  document.getElementById("start-match-btn")?.addEventListener("click", () => sendAction("start_game"));
}

function renderLiveShow(root, room) {
  const me = room.players.find((p) => p.id === PLAYER_ID);
  const isHost = Boolean(me?.isHost);
  const hasCouchPlayers = isHost && room.players.some((p) => p.id.startsWith("couch-"));
  const topScore = Math.max(...room.players.map((p) => p.score));

  const scoreboard = `
    <div class="podium-row">
      ${room.players
        .map((p) => {
          const isActing = isHost && hasCouchPlayers && state.actingPlayerId === p.id;
          const isLeader = topScore > 0 && p.score === topScore;
          return `
            <div class="tv-podium ${isActing ? "active-mic" : ""}" data-act-as="${p.id}">
              <span style="font-weight:800; font-size:0.94rem; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                ${isLeader ? "👑 " : ""}${escapeHtml(p.name)}
              </span>
              <span class="led-score">${p.score}</span>
            </div>`;
        })
        .join("")}
    </div>

    <div class="ticker-strip">
      <span id="live-event-text">&#127908; ${escapeHtml(room.lastEvent)}</span>
      <div style="display:flex; align-items:center; gap:0.6rem; flex-wrap:wrap;">
        ${
          room.isSolo
            ? `<span class="mono" style="font-size:0.78rem; color:var(--teal);">&#127919; SOLO CHALLENGE</span>`
            : `<button id="toggle-banter-btn" class="sticker-pop" type="button" style="font-size:0.78rem; padding:0.2rem 0.65rem;">
                 &#128172; Banter (${(room.chat || []).length})
               </button>
               <span class="mono" style="font-size:0.78rem; color:var(--gold);">STUDIO: ${room.code}</span>`
        }
        <button id="leave-studio-btn" class="sticker-pop" type="button" style="font-size:0.76rem; padding:0.18rem 0.55rem;">&#128682; ${room.isSolo ? "Exit Solo" : "Leave"}</button>
      </div>
    </div>
  `;

  if (room.status === "finished") {
    let standings = [...room.players].sort((a, b) => b.score - a.score);
    const medals = ["🥇", "🥈", "🥉"];

    // In Solo Mode, benchmark the player directly against the Episode's Comedian Panelists!
    if (room.isSolo && me) {
      const packMeta = state.packs.find((p) => p.id === room.packId);
      const rawPanel = packMeta?.panelists || "Rohan Joshi, Ashish Shakya & Sahil Shah";
      const comicNames = rawPanel
        .split(/,|&/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 3);
      const qCnt = packMeta?.question_count || 7;
      const unit = room.format === "buzz_grid" ? 35 : room.format === "progressive_connect" ? 25 : 10;
      const ghostRatios = [0.65, 0.45, 0.2];
      const ghosts = comicNames.map((nm, i) => ({
        id: `ghost-${i}`,
        name: `🎙️ ${nm} (Show Benchmark)`,
        score: Math.round(((qCnt * unit * ghostRatios[i]) / 5)) * 5,
        isGhost: true,
      }));
      standings = [{ ...me, name: `${me.name} (YOU)`, isYou: true }, ...ghosts].sort((a, b) => b.score - a.score);
    }

    const myRankIdx = standings.findIndex((x) => x.isYou || x.id === PLAYER_ID);
    const nextPackOptions = state.packs
      .filter((p) => p.id !== room.packId)
      .map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.title)} (${p.question_count} Qs)</option>`)
      .join("");

    root.innerHTML = `
      ${scoreboard}
      <div class="podium-desk" style="max-width:620px; margin:1.6rem auto; text-align:center;">
        <div class="show-ribbon">${room.isSolo ? (myRankIdx === 0 ? "👑 YOU BEAT THE ENTIRE PANEL!" : `SOLO BENCHMARK · #${myRankIdx + 1} ON PANEL`) : "EPISODE CHAMPION"}</div>
        <h2 class="font-arcade" style="font-size:1.9rem; margin:0.4rem 0 0.9rem;">
          &#127942; ${escapeHtml(standings[0]?.name || "Winner")} (${standings[0]?.score ?? 0} PTS)
        </h2>

        <div style="background:#FFF3B0; border:2.5px solid var(--ink-dark); border-radius:14px; padding:0.75rem 1rem; margin-bottom:1.1rem; text-align:left;">
          ${standings
            .map(
              (pl, idx) => `<div style="display:flex; justify-content:space-between; padding:0.32rem 0.5rem; border-radius:8px; font-weight:800; ${pl.isYou ? "background:var(--gold); border:2px solid var(--ink-dark);" : ""}">
                <span>${medals[idx] || `#${idx + 1}`} ${escapeHtml(pl.name)}</span>
                <span class="mono">${pl.score} pts</span>
              </div>`
            )
            .join("")}
        </div>

        <div style="display:flex; justify-content:center; gap:0.65rem; flex-wrap:wrap; margin-bottom:1.15rem;">
          ${pushBtn("&#128242; Copy Match Scorecard", { id: "copy-scorecard-btn", variant: "teal", size: "sm" })}
          ${pushBtn("My Trophy Shelf", { id: "view-badges-btn", variant: "coral", size: "sm" })}
          <button id="back-lobby-btn" class="sticker-pop" type="button">Exit Room</button>
        </div>

        ${
          isHost && nextPackOptions
            ? `<div style="padding-top:1rem; border-top:2.5px dashed #CBB994; text-align:left;">
                 <div class="font-arcade" style="font-size:0.82rem; margin-bottom:0.45rem;">${room.isSolo ? "&#127919; UP NEXT — PICK YOUR NEXT SOLO EPISODE" : `&#128260; KEEP PARTY TOGETHER (STUDIO ${escapeHtml(room.code)})`}</div>
                 <form id="rematch-pack-form" style="display:flex; gap:0.55rem; flex-wrap:wrap; align-items:center;">
                   <select id="rematch-pack-select" class="game-input" style="flex:1; min-width:210px; padding:0.55rem 0.8rem; font-size:0.9rem;">
                     ${nextPackOptions}
                   </select>
                   ${pushBtn("Start Next Episode &rarr;", { variant: "gold", size: "sm", type: "submit" })}
                 </form>
               </div>`
            : `<div style="font-size:0.84rem; color:#6F5E8C;">Host can launch the next episode right inside Studio ${escapeHtml(room.code)}!</div>`
        }
      </div>
    `;
    document.getElementById("leave-studio-btn")?.addEventListener("click", exitRoom);
    document.getElementById("back-lobby-btn")?.addEventListener("click", exitRoom);
    document.getElementById("view-badges-btn")?.addEventListener("click", () => {
      state.hofTab = "badges";
      switchView("hof");
    });
    document.getElementById("copy-scorecard-btn")?.addEventListener("click", async () => {
      const lines = [
        `🎙️ KVizzing Arena — ${room.packTitle}`,
        ...standings.map((pl, idx) => `${medals[idx] || "•"} ${pl.name}: ${pl.score} pts`),
        `Play live: https://kvizzing.pages.dev/`,
      ].join("\n");
      try {
        await navigator.clipboard.writeText(lines);
        const front = document.querySelector("#copy-scorecard-btn .push-front");
        if (front) front.textContent = "Scorecard Copied ✓";
      } catch {}
    });
    document.getElementById("rematch-pack-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const nextPackId = document.getElementById("rematch-pack-select").value;
      const res = await apiRequest(`/rooms/${room.code}/switch-pack`, {
        method: "POST",
        body: JSON.stringify({ playerId: PLAYER_ID, packId: nextPackId }),
      });
      state.recordedFinishForRoom = null;
      state.room = res.room;
      state.roomVersion = res.version;
      sfx.buzz();
      render();
    });
    return;
  }

  const disp = room.board?.lastDisputed;
  const overrideBanner =
    !room.isSolo && isHost && disp
      ? `<div style="background:#FFF3B0; color:var(--ink-dark); border:3px solid var(--ink-dark); border-radius:16px; padding:0.75rem 1.1rem; margin-bottom:1.1rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.6rem; box-shadow:0 6px 0 #110626;">
           <span><strong>${escapeHtml(disp.playerName)}</strong> guessed <em>"${escapeHtml(disp.typedAnswer)}"</em> — workable?</span>
           ${pushBtn(`&#128077; KV: "I'll Give It To You!" (+${disp.awardPoints})`, { id: "host-override-btn", variant: "teal", size: "sm" })}
         </div>`
      : "";

  let stageHtml = "";
  if (room.format === "buzz_grid") stageHtml = renderBuzzGridStage(room, isHost);
  else if (room.format === "pounce_bounce") stageHtml = renderPounceStage(room, isHost);
  else if (room.format === "rapid_buzzer") stageHtml = renderRapidBuzzerStage(room, isHost);
  else stageHtml = renderConnectStage(room, isHost);

  const banterDrawer = state.showBanter
    ? `<div class="sticky-banter-card lavender" style="margin-top:1.25rem; transform:none;">
         <div style="max-height:120px; overflow-y:auto; font-size:0.88rem; margin-bottom:0.65rem; display:flex; flex-direction:column; gap:0.3rem;">
           ${(room.chat || []).map((m) => `<div><strong>${escapeHtml(m.sender)}:</strong> ${escapeHtml(m.text)}</div>`).join("")}
         </div>
         <div style="display:flex; gap:0.4rem; flex-wrap:wrap; margin-bottom:0.6rem;">
           ${QUICK_STICKERS.map((st) => `<button class="sticker-pop" data-sticker="${escapeHtml(st)}" type="button">${escapeHtml(st)}</button>`).join("")}
         </div>
         <form id="chat-form" style="display:flex; gap:0.5rem; align-items:center;">
           <input id="chat-input" class="game-input" style="flex:1; padding:0.48rem 0.8rem; font-size:0.88rem;" placeholder="Drop green-room banter..." />
           ${pushBtn("Send", { variant: "gold", size: "sm", type: "submit" })}
         </form>
       </div>`
    : "";

  root.innerHTML = scoreboard + overrideBanner + stageHtml + banterDrawer;

  document.getElementById("leave-studio-btn")?.addEventListener("click", async () => {
    try {
      await sendAction("leave_room");
    } catch {}
    exitRoom();
  });
  document.getElementById("toggle-banter-btn")?.addEventListener("click", () => {
    state.showBanter = !state.showBanter;
    render();
  });

  if (hasCouchPlayers) {
    root.querySelectorAll("[data-act-as]").forEach((tile) => {
      tile.addEventListener("click", () => {
        state.actingPlayerId = tile.dataset.actAs;
        render();
      });
    });
  }

  bindStageActions();
}

function renderShotClock(board) {
  if (!board?.shotClockDeadline || board.phase === "resolved") return "";
  const remMs = Math.max(0, board.shotClockDeadline - Date.now());
  const sec = Math.ceil(remMs / 1000);
  const pct = Math.min(100, Math.max(0, (remMs / 25000) * 100));
  const circ = 113.1;
  const offset = (circ * (1 - pct / 100)).toFixed(1);
  const stroke = sec <= 5 ? "#FF2E63" : sec <= 10 ? "#FFD000" : "#00E5A3";

  return `
    <div id="shot-clock-hud" class="clock-hud ${sec <= 5 && remMs > 0 ? "clock-panic" : ""}">
      <div class="clock-dial">
        <svg width="44" height="44" viewBox="0 0 44 44">
          <circle cx="22" cy="22" r="18" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="4.5" />
          <circle id="shot-clock-arc" cx="22" cy="22" r="18" fill="none" stroke="${stroke}" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${offset}" />
        </svg>
        <span id="shot-clock-sec" class="clock-sec-num">${sec}</span>
      </div>
      <div class="shot-bar">
        <div id="shot-clock-fill" class="shot-bar-fill" style="width:${pct.toFixed(1)}%; background:${stroke};"></div>
      </div>
      <span id="shot-clock-label" class="font-arcade" style="font-size:0.74rem; color:var(--gold); white-space:nowrap;">
        ${sec <= 5 ? "🔥 HURRY UP!" : "⏱️ SHOT CLOCK"}
      </span>
    </div>
  `;
}

function renderPlayByPlayStack(logs = []) {
  if (!logs || !logs.length) return "";
  const cards = logs
    .map((raw, idx) => {
      const delay = `${idx * 70}ms`;

      // 1. Pounce HIT / Cracked on Direct or Bounce / KV Override
      if (raw.includes("cracked it") || raw.includes("Pounce HIT") || raw.includes("KV Override")) {
        const pts = raw.match(/\(\+(\d+)\)/)?.[1] || "10";
        const isPounce = raw.includes("Pounce HIT");
        const isOverride = raw.includes("KV Override");
        const icon = isPounce ? "🐾" : isOverride ? "👍" : "🎯";
        const cleanText = raw
          .replace(/^(🎯|🐾|👍)\s*/, "")
          .replace(/\s*\(\+\d+\)!?/, "");
        return `
          <div class="pbp-card pbp-win" style="animation-delay:${delay};">
            <div style="display:flex; align-items:center; gap:0.65rem;">
              <span class="pbp-icon">${icon}</span>
              <div>
                <div class="font-arcade" style="font-size:0.7rem; opacity:0.75;">${isPounce ? "SECRET POUNCE BULLSEYE" : isOverride ? "QUIZMASTER OVERRIDE" : "WORKABLE CRACK!"}</div>
                <div style="font-weight:800; font-size:0.92rem;">${escapeHtml(cleanText)}</div>
              </div>
            </div>
            <span class="pbp-pill">+${pts} PTS</span>
          </div>`;
      }

      // 2. Pounce MISS (-5)
      if (raw.includes("Pounce MISS")) {
        const cleanText = raw.replace(/^💥\s*Pounce MISS:\s*/, "").replace(/\s*\(-\d+\)!?/, "");
        return `
          <div class="pbp-card pbp-miss" style="animation-delay:${delay};">
            <div style="display:flex; align-items:center; gap:0.65rem;">
              <span class="pbp-icon">💥</span>
              <div>
                <div class="font-arcade" style="font-size:0.7rem; opacity:0.75;">POUNCE GAMBLE BACKFIRED</div>
                <div style="font-weight:800; font-size:0.92rem;">${escapeHtml(cleanText)}</div>
              </div>
            </div>
            <span class="pbp-pill">-5 PTS</span>
          </div>`;
      }

      // 3. Shot Clock Timeout
      if (raw.includes("timed out")) {
        const who = raw.replace(/^⏰\s*/, "").replace(/\s*timed out.*$/, "");
        return `
          <div class="pbp-card pbp-timeout" style="animation-delay:${delay};">
            <div style="display:flex; align-items:center; gap:0.65rem;">
              <span class="pbp-icon">⏰</span>
              <div>
                <div class="font-arcade" style="font-size:0.7rem; opacity:0.8;">25s SHOT CLOCK EXPIRED</div>
                <div style="font-weight:800; font-size:0.92rem;">${escapeHtml(who)} ran out of time!</div>
              </div>
            </div>
            <span class="pbp-pill">BUZZER HORN</span>
          </div>`;
      }

      // 4. Safe Direct/Bounce Guess or Pass
      const triedMatch = raw.match(/^(.*?)\s+tried\s+"(.*)"\s*\(0 penalty\)/);
      if (triedMatch) {
        return `
          <div class="pbp-card pbp-pass" style="animation-delay:${delay};">
            <div style="display:flex; align-items:center; gap:0.65rem;">
              <span class="pbp-icon">↪️</span>
              <div>
                <div class="font-arcade" style="font-size:0.7rem; opacity:0.75;">SWUNG &amp; BOUNCED NEXT</div>
                <div style="font-weight:800; font-size:0.92rem;">${escapeHtml(triedMatch[1])} guessed <s style="opacity:0.7;">"${escapeHtml(triedMatch[2])}"</s></div>
              </div>
            </div>
            <span class="pbp-pill">SAFE &middot; 0 PENALTY</span>
          </div>`;
      }

      const passWho = raw.replace(/\s*passed.*$/, "");
      return `
        <div class="pbp-card pbp-pass" style="animation-delay:${delay};">
          <div style="display:flex; align-items:center; gap:0.65rem;">
            <span class="pbp-icon">⏭️</span>
            <div style="font-weight:800; font-size:0.92rem;">${escapeHtml(passWho)} passed the mic &rarr;</div>
          </div>
          <span class="pbp-pill">BOUNCED</span>
        </div>`;
    })
    .join("");

  return `<div class="pbp-stack">${cards}</div>`;
}

function renderBuzzGridStage(room, isHost) {
  const b = room.board;
  const actorId = isHost ? state.actingPlayerId : PLAYER_ID;

  let activeCue = "";
  if (b.activeCell) {
    const buzzerPlayer = room.players.find((p) => p.id === b.buzzerPlayerId);
    const alreadyTried = b.attemptedIds.includes(actorId);
    const penalty = Math.round(b.activeCell.points * 0.5);

    activeCue = `
      <div class="studio-cue-card">
        ${renderShotClock(b)}
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.75rem;">
          <span class="show-ribbon" style="margin:0; background:#1E3A8A;">
            ${escapeHtml(b.activeCell.categoryTitle)} &middot; +${b.activeCell.points} / -${penalty}
          </span>
          ${isHost ? `<button id="skip-q-btn" class="sticker-pop" type="button">Skip &amp; Reveal</button>` : ""}
        </div>
        <p class="font-show" style="font-size:1.28rem; font-weight:700; line-height:1.48; margin:0 0 1.1rem;">${escapeHtml(b.activeCell.clue)}</p>

        ${
          !b.buzzerPlayerId
            ? `<div class="arcade-buzzer-wrap">
                 <button id="buzz-btn" class="arcade-dome" type="button" ${alreadyTried ? "disabled" : ""}>
                   <span>${alreadyTried ? "LOCKED" : "BUZZ!"}</span>
                   <span style="font-family:'Fredoka',sans-serif; font-size:0.76rem;">${alreadyTried ? "Steal open" : "SPACEBAR"}</span>
                 </button>
               </div>`
            : b.buzzerPlayerId === actorId
            ? `<form id="answer-form" style="display:flex; gap:0.6rem; flex-wrap:wrap; align-items:center;">
                 <input id="answer-input" class="game-input" style="flex:1; min-width:200px;" placeholder="Type your answer..." autofocus />
                 ${pushBtn("LOCK ANSWER", { variant: "gold", type: "submit" })}
               </form>`
            : `<p class="font-arcade" style="margin:0; color:#9A0B34;">&#128276; ${escapeHtml(buzzerPlayer?.name)} HAS THE FLOOR!</p>`
        }
      </div>
    `;
  }
  const controllerPlayer = room.players.find((p) => p.id === b.boardControllerId) || room.players[0];
  const canPickTile = !b.activeCell && (isHost || !b.boardControllerId || b.boardControllerId === actorId);
  const controlStrip = !b.activeCell
    ? `<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem; margin-bottom:0.65rem; font-size:0.86rem; color:var(--ink-lilac);">
         <span>&#127919; Board Control: <strong style="color:var(--gold);">${escapeHtml(controllerPlayer?.name || "Host")}</strong> ${canPickTile ? "— pick a tile!" : "is choosing the next tile..."}</span>
         ${b.lastVideoUrl && b.revealedAnswer ? `<a href="${escapeHtml(b.lastVideoUrl)}" target="_blank" rel="noopener" class="sticker-pop" style="text-decoration:none; background:var(--gold); font-size:0.78rem;">&#9654; Watch "${escapeHtml(b.revealedAnswer)}" clip &nearr;</a>` : ""}
       </div>`
    : "";

  const headers = b.categories.map((c) => `<div class="tv-cat-box">${escapeHtml(c.title)}</div>`).join("");
  const cells = b.cells
    .flat()
    .map((cell) => {
      if (cell.status === "solved") return `<button class="tv-pt-tile solved" disabled>&#10003; ${escapeHtml(cell.winnerName || "")}</button>`;
      if (cell.status === "skipped") return `<button class="tv-pt-tile skipped" disabled>&mdash;</button>`;
      return `<button class="tv-pt-tile" data-cell="${cell.row},${cell.col}" ${!canPickTile ? "disabled" : ""}>${cell.points}</button>`;
    })
    .join("");

  return `${activeCue}${controlStrip}<div class="tv-wall-scroll"><div class="tv-wall-grid">${headers}${cells}</div></div>`;
}

function renderPounceStage(room, isHost) {
  const b = room.board;
  const actorId = isHost ? state.actingPlayerId : PLAYER_ID;
  const directPlayer = room.players.find((p) => p.id === b.directPlayerId);
  const turnPlayer = room.players[b.bounceTurnIdx % room.players.length];
  const myPounce = b.pounces?.[actorId];
  const activePts = 10 + (b.infibounce ? b.passBonus || 0 : 0);

  let controls = "";
  if (b.phase === "pounce") {
    if (actorId === b.directPlayerId) {
      controls = `
        <div style="background:#FFF3B0; border:2.5px solid var(--ink-dark); padding:0.95rem 1.1rem; border-radius:14px;">
          <strong>Direct is on YOU (${escapeHtml(directPlayer?.name)})!</strong> Rivals are deciding whether to Pounce (+10 / -5)...
          ${isHost ? `<div style="margin-top:0.75rem;">${pushBtn("Close Pounce &rarr; Go Direct", { id: "close-pounce-btn", variant: "gold", size: "sm" })}</div>` : ""}
        </div>`;
    } else if (myPounce) {
      controls = `
        <div style="background:#E0F2FE; border:2.5px solid var(--ink-dark); padding:0.9rem 1.1rem; border-radius:14px;">
          ${myPounce.passed ? "Passed on Pounce — waiting for Bounce!" : `Secret Pounce locked ("${escapeHtml(myPounce.answer)}")!`}
          ${isHost ? `<button id="close-pounce-btn" class="sticker-pop" type="button" style="margin-left:0.6rem;">Close Pounce</button>` : ""}
        </div>`;
    } else {
      controls = `
        <form id="pounce-form" style="display:flex; gap:0.55rem; flex-wrap:wrap; align-items:center;">
          <input id="pounce-input" class="game-input" style="flex:1; min-width:200px;" placeholder="Secret Pounce (+10 right / -5 wrong)..." />
          ${pushBtn("&#128062; Lock Pounce", { variant: "coral", size: "sm", type: "submit" })}
          <button id="pass-pounce-btn" class="sticker-pop" type="button">Pass</button>
        </form>`;
    }
  } else if (b.phase === "direct_bounce") {
    const liveFeed = renderPlayByPlayStack(b.resolutionLog);
    if (turnPlayer?.id === actorId) {
      controls = `
        ${liveFeed}
        <div class="font-arcade" style="font-size:0.84rem; color:#9A0B34; margin-bottom:0.55rem;">
          ON MIC (${turnPlayer.id === b.directPlayerId ? "DIRECT" : "BOUNCE"} &middot; +${activePts} PTS, 0 PENALTY): ${escapeHtml(turnPlayer.name)}
        </div>
        <form id="bounce-form" style="display:flex; gap:0.55rem; flex-wrap:wrap; align-items:center;">
          <input id="bounce-input" class="game-input" style="flex:1; min-width:200px;" placeholder="Work it out aloud..." autofocus />
          ${pushBtn("Submit", { variant: "gold", size: "sm", type: "submit" })}
          <button id="pass-bounce-btn" class="sticker-pop" type="button">Pass &rarr;</button>
        </form>`;
    } else {
      controls = `${liveFeed}<p style="margin:0; font-weight:800; color:#5B4B7A;">Mic is on ${escapeHtml(turnPlayer?.name)} (+${activePts} pts)...</p>`;
    }
  } else {
    controls = `
      <div class="answer-slam-banner">
        <div>
          <div class="font-arcade" style="font-size:0.72rem; color:var(--gold);">&#127942; OFFICIAL KV ANSWER</div>
          <div class="font-arcade" style="font-size:1.45rem; color:#FFF;">${escapeHtml(b.revealedAnswer)}</div>
        </div>
        <span style="font-size:1.8rem;">&#127881;</span>
      </div>
      ${renderPlayByPlayStack(b.resolutionLog)}
      <div style="display:flex; gap:0.7rem; flex-wrap:wrap; align-items:center;">
        ${isHost ? pushBtn("Next Clue &rarr;", { id: "next-q-btn", variant: "gold", size: "sm" }) : ""}
        ${b.videoUrl ? `<a href="${escapeHtml(b.videoUrl)}" target="_blank" rel="noopener" class="sticker-pop" style="text-decoration:none;">&#9654; Watch KV Episode Moment &nearr;</a>` : ""}
      </div>
    `;
  }

  return `
    <div class="studio-cue-card">
      ${renderShotClock(b)}
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.75rem;">
        <span class="show-ribbon" style="margin:0;">CLUE ${b.qIndex + 1} / ${b.totalQuestions} &middot; DIRECT: ${escapeHtml(directPlayer?.name || "")}</span>
        ${isHost && b.fundaHint && !b.hintShown && b.phase !== "resolved" ? `<button id="show-hint-btn" class="sticker-pop" type="button">&#128161; Drop Hint</button>` : ""}
      </div>
      <p class="font-show" style="font-size:1.24rem; font-weight:700; line-height:1.52; margin:0 0 1.2rem;">${escapeHtml(b.clue)}</p>
      ${b.hintShown && b.fundaHint ? `<div style="background:#FFF3B0; border:2px dashed #A66800; padding:0.6rem 0.9rem; border-radius:12px; margin-bottom:1rem;">&#128161; Hint: ${escapeHtml(b.fundaHint)}</div>` : ""}
      ${controls}
    </div>
  `;
}

function renderRapidBuzzerStage(room, isHost) {
  const b = room.board;
  const actorId = isHost ? state.actingPlayerId : PLAYER_ID;
  const buzzerPlayer = room.players.find((p) => p.id === b.buzzerPlayerId);
  const alreadyTried = b.attemptedIds.includes(actorId);

  return `
    <div class="studio-cue-card">
      ${renderShotClock(b)}
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.75rem;">
        <span class="show-ribbon" style="margin:0; background:#EA580C;">QUICK BUZZER ${b.qIndex + 1}/${b.totalQuestions} &middot; +${b.points} / -${b.wrongPenalty}</span>
        ${isHost && b.phase === "active" ? `<button id="skip-q-btn" class="sticker-pop" type="button">Reveal</button>` : ""}
      </div>
      <p class="font-show" style="font-size:1.26rem; font-weight:700; line-height:1.5; margin:0 0 1.15rem;">${escapeHtml(b.clue)}</p>
      ${
        b.phase === "resolved"
          ? `<div class="answer-slam-banner">
               <div>
                 <div class="font-arcade" style="font-size:0.72rem; color:var(--gold);">&#9889; OFFICIAL ANSWER</div>
                 <div class="font-arcade" style="font-size:1.4rem; color:#FFF;">${escapeHtml(b.revealedAnswer)}</div>
               </div>
               <span style="font-size:1.75rem;">&#128293;</span>
             </div>
             <div style="display:flex; gap:0.65rem; align-items:center;">
               ${isHost ? pushBtn("Next &rarr;", { id: "next-q-btn", variant: "gold", size: "sm" }) : ""}
               ${b.videoUrl ? `<a href="${escapeHtml(b.videoUrl)}" target="_blank" rel="noopener" class="sticker-pop" style="text-decoration:none;">&#9654; Watch Clip</a>` : ""}
             </div>`
          : !b.buzzerPlayerId
          ? `<div class="arcade-buzzer-wrap">
               <button id="buzz-btn" class="arcade-dome" type="button" ${alreadyTried ? "disabled" : ""}>
                 <span>${alreadyTried ? "LOCKED" : "BUZZ!"}</span>
                 <span style="font-family:'Fredoka',sans-serif; font-size:0.76rem;">SPACEBAR</span>
               </button>
             </div>`
          : b.buzzerPlayerId === actorId
          ? `<form id="answer-form" style="display:flex; gap:0.55rem; align-items:center;">
               <input id="answer-input" class="game-input" style="flex:1;" placeholder="Your answer..." autofocus />
               ${pushBtn("Submit", { variant: "gold", size: "sm", type: "submit" })}
             </form>`
          : `<p class="font-arcade" style="color:#9A0B34;">&#9889; ${escapeHtml(buzzerPlayer?.name)} BUZZED IN!</p>`
      }
    </div>
  `;
}

function renderConnectStage(room, isHost) {
  const b = room.board;
  const actorId = isHost ? state.actingPlayerId : PLAYER_ID;
  const buzzerPlayer = room.players.find((p) => p.id === b.buzzerPlayerId);
  const alreadyTried = b.attemptedIds.includes(actorId);

  return `
    <div class="studio-cue-card">
      ${renderShotClock(b)}
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.85rem;">
        <span class="show-ribbon" style="margin:0; background:#059669;">CONNECT ${b.roundIdx + 1}/${b.totalRounds} &middot; WORTH +${b.currentPoints} PTS</span>
        <div style="display:flex; gap:0.45rem;">
          ${b.phase === "active" && b.revealedCount < 4 && (!b.buzzerPlayerId || room.players.length === 1) ? `<button id="reveal-clue-btn" class="sticker-pop" style="background:var(--gold);" type="button">Unlock Next Clue &rarr;</button>` : ""}
          ${isHost && b.phase === "active" ? `<button id="skip-q-btn" class="sticker-pop" type="button">Reveal</button>` : ""}
        </div>
      </div>

      ${b.visibleClues.map((c) => `<div style="background:#FFF3B0; border:2.5px solid var(--ink-dark); padding:0.7rem 1rem; border-radius:12px; margin-bottom:0.55rem; font-weight:800;">&#129513; ${escapeHtml(c)}</div>`).join("")}
      <p class="font-arcade" style="margin:0.85rem 0;">${escapeHtml(b.prompt)}</p>

      ${
        b.phase === "resolved"
          ? `<div class="answer-slam-banner">
               <div>
                 <div class="font-arcade" style="font-size:0.72rem; color:var(--gold);">&#129513; THE CONNECTION</div>
                 <div class="font-arcade" style="font-size:1.35rem; color:#FFF;">${escapeHtml(b.revealedAnswer)}</div>
                 ${b.explanation ? `<div style="font-size:0.88rem; color:var(--ink-lilac); margin-top:0.25rem;">${escapeHtml(b.explanation)}</div>` : ""}
               </div>
               <span style="font-size:1.75rem;">&#129504;</span>
             </div>
             ${isHost ? pushBtn("Next Connect &rarr;", { id: "next-q-btn", variant: "gold", size: "sm" }) : ""}`
          : !b.buzzerPlayerId
          ? `<div class="arcade-buzzer-wrap">
               <button id="buzz-btn" class="arcade-dome" type="button" ${alreadyTried ? "disabled" : ""}>
                 <span>+${b.currentPoints}</span>
                 <span style="font-family:'Fredoka',sans-serif; font-size:0.78rem;">BUZZ!</span>
               </button>
             </div>`
          : b.buzzerPlayerId === actorId
          ? `<form id="answer-form" style="display:flex; gap:0.55rem; align-items:center;">
               <input id="answer-input" class="game-input" style="flex:1;" placeholder="What connects them?" autofocus />
               ${pushBtn("Submit", { variant: "gold", size: "sm", type: "submit" })}
             </form>`
          : `<p class="font-arcade" style="color:#9A0B34;">&#128276; ${escapeHtml(buzzerPlayer?.name)} IS CONNECTING...</p>`
      }
    </div>
  `;
}

function bindStageActions() {
  document.querySelectorAll("[data-cell]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const [row, col] = btn.dataset.cell.split(",").map(Number);
      sendAction("select_cell", { row, col });
    });
  });

  document.getElementById("host-override-btn")?.addEventListener("click", () => sendAction("host_override"));
  const buzzBtnEl = document.getElementById("buzz-btn");
  if (buzzBtnEl && !buzzBtnEl.disabled) {
    const clueKey = `${state.room?.code}:${state.roomVersion}`;
    if (state.lastBuzzClueKey !== clueKey) {
      state.lastBuzzClueKey = clueKey;
      state.buzzOpenedAt = Date.now();
    }
    buzzBtnEl.addEventListener("click", () => {
      const reactionMs = state.buzzOpenedAt ? Date.now() - state.buzzOpenedAt : undefined;
      sendAction("buzz", { reactionMs });
    });
  }
  document.getElementById("skip-q-btn")?.addEventListener("click", () => sendAction("skip_question"));
  document.getElementById("reveal-clue-btn")?.addEventListener("click", () => sendAction("reveal_clue"));
  document.getElementById("next-q-btn")?.addEventListener("click", () => sendAction("next_question"));
  document.getElementById("show-hint-btn")?.addEventListener("click", () => sendAction("show_hint"));
  document.getElementById("close-pounce-btn")?.addEventListener("click", () => sendAction("close_pounce"));

  document.getElementById("answer-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const val = document.getElementById("answer-input").value;
    if (val.trim()) sendAction("submit_answer", { answer: val });
  });
  document.getElementById("pounce-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const val = document.getElementById("pounce-input").value;
    if (val.trim()) sendAction("submit_pounce", { answer: val, pass: false });
  });
  document.getElementById("pass-pounce-btn")?.addEventListener("click", () => sendAction("submit_pounce", { pass: true }));
  document.getElementById("bounce-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const val = document.getElementById("bounce-input").value;
    if (val.trim()) sendAction("submit_bounce", { answer: val, pass: false });
  });
  document.getElementById("pass-bounce-btn")?.addEventListener("click", () => sendAction("submit_bounce", { pass: true }));

  document.querySelectorAll("[data-sticker]").forEach((btn) => {
    btn.addEventListener("click", () => sendAction("chat", { text: btn.dataset.sticker }));
  });
  document.getElementById("chat-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const inp = document.getElementById("chat-input");
    if (inp.value.trim()) sendAction("chat", { text: inp.value.trim() });
  });
}

function exitRoom() {
  state.view = "play";
  state.playStep = "entry";
  state.ignoreUrlInvite = true;
  if (state.pollTimer) clearInterval(state.pollTimer);
  state.room = null;
  window.history.pushState({}, "", "/");
  switchView("play");
}

// ============================================================================
// COMMUNITY ADDA — BACKSTAGE GREEN-ROOM PINBOARD, SCRATCH CLUES & LIVE MONITORS!
// ============================================================================

function renderCommunityAdda(root) {
  const profile = loadCareer();
  const tier = getCurrentTier(profile.careerPoints, state.hof?.rankTiers || []);
  const lobbies = state.community.openLobbies || [];
  const posts = state.community.posts || [];
  const stickyPalette = ["", "mint", "lavender"];

  root.innerHTML = `
    <div>
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1rem; margin-bottom:1.5rem;">
        <div>
          <div class="show-ribbon" style="margin-bottom:0.35rem;">&#128204; BACKSTAGE GREEN-ROOM WALL</div>
          <h1 class="font-arcade" style="margin:0; font-size:2rem; text-shadow:0 4px 0 #120629;">KVIZZERS ADDA</h1>
          <p style="margin:0.2rem 0 0; color:var(--ink-lilac);">Crack fan-pinned Funda Cue-Cards (+10 XP) or stick your own note on the wall!</p>
        </div>
        ${pushBtn(state.showComposer ? "&times; Close Card" : "&#128204; PIN A CLUE / NOTE", { id: "toggle-composer-btn", variant: "gold" })}
      </div>

      ${
        lobbies.length > 0
          ? `<div class="on-air-tv">
               <div class="font-arcade" style="font-size:0.84rem; color:var(--teal); margin-bottom:0.65rem;">
                 <span class="live-dot"></span> &nbsp;ON AIR STUDIO LOBBIES (${lobbies.length} OPEN RIGHT NOW!)
               </div>
               <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(260px, 1fr)); gap:0.75rem;">
                 ${lobbies
                   .map(
                     (l) => `
                   <div style="background:rgba(0,0,0,0.35); border:2px solid rgba(255,255,255,0.15); border-radius:14px; padding:0.75rem 1rem; display:flex; justify-content:space-between; align-items:center; gap:0.6rem;">
                     <div>
                       <div class="font-show" style="font-weight:700; font-size:1rem;">${escapeHtml(l.packTitle)}</div>
                       <div class="mono" style="font-size:0.76rem; color:var(--gold);">CODE: ${escapeHtml(l.code)} &middot; ${escapeHtml(l.hostName)} (${l.playerCount}/8)</div>
                     </div>
                     ${pushBtn("HOP IN &rarr;", { variant: "teal", size: "sm", attrs: `data-hop-room="${escapeHtml(l.code)}"` })}
                   </div>`
                   )
                   .join("")}
               </div>
             </div>`
          : ""
      }

      ${
        state.showComposer
          ? `<div class="podium-desk" style="margin-bottom:1.8rem; max-width:680px;">
               <div style="display:flex; gap:0.5rem; margin-bottom:1rem; flex-wrap:wrap;">
                 <button class="sticker-pop" style="background:${state.composerKind === "funda_clue" ? "var(--gold)" : "#FFF"};" data-ckind="funda_clue" type="button">&#127183; Playable Mystery Clue Card</button>
                 <button class="sticker-pop" style="background:${state.composerKind === "discussion" ? "var(--gold)" : "#FFF"};" data-ckind="discussion" type="button">&#128221; Green-Room Sticky Note</button>
               </div>
               <form id="adda-post-form" style="display:flex; flex-direction:column; gap:0.7rem;">
                 <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.6rem;">
                   <input id="post-author" class="game-input" placeholder="Your Stage Name" value="${escapeHtml(PLAYER_NAME || "Kvizzer")}" required />
                   <input id="post-tag" class="game-input" placeholder="#TopicTag" value="#WorkableHai" />
                 </div>
                 <input id="post-title" class="game-input" placeholder="${state.composerKind === "funda_clue" ? "Clue Headline (e.g. 'Filter Kaapi Metro Funda')" : "Sticky Note Headline"}" required />
                 <textarea id="post-body" class="game-input" rows="3" placeholder="${state.composerKind === "funda_clue" ? "Write a story-rich, workable KV-style clue..." : "Share your favourite KVizzing finale moment or inside joke..."}" required></textarea>
                 ${
                   state.composerKind === "funda_clue"
                     ? `<input id="post-hint" class="game-input" placeholder="Optional Hint (hidden behind Peek Hint button)" />
                        <input id="post-answer" class="game-input" placeholder="Secret Answer (auto-added to Community Pack!)" required />`
                     : ""
                 }
                 <div>${pushBtn("&#128204; PIN TO ADDA WALL!", { variant: "coral", type: "submit" })}</div>
               </form>
             </div>`
          : ""
      }

      <div class="pinboard-grid">
        ${posts
          .map((post, idx) => {
            const solvedAns = state.solvedPostAnswers[post.id];
            const showHint = state.hintShownPosts[post.id];
            const isClue = post.kind === "funda_clue";
            const cardClass = isClue
              ? "pinned-clue-card"
              : `sticky-banter-card ${stickyPalette[idx % stickyPalette.length]}`;

            const replyOpen = Boolean(state.openReplyForPost[post.id]);
            const highlightedClue = new URLSearchParams(window.location.search).get("clue") === String(post.id);
            return `
              <article id="adda-post-${post.id}" class="${cardClass}" style="${highlightedClue ? "outline:4px solid var(--gold); box-shadow:0 0 32px rgba(255,208,0,0.45), 0 10px 0 #120629;" : ""}">
                <span class="thumbtack"></span>
                <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; margin-bottom:0.55rem;">
                  <span style="font-size:0.82rem; font-weight:900;">
                    <button class="author-link-btn" data-open-profile="${escapeHtml(post.author_id || "")}" type="button">${escapeHtml(post.author_name)}</button>
                    <span style="opacity:0.65;">&middot; ${escapeHtml(post.author_rank)}</span>
                  </span>
                  <span class="show-ribbon" style="margin:0; font-size:0.66rem; background:${isClue ? "#9A0B34" : "var(--ink-dark)"}; color:${isClue ? "#FFF" : "var(--gold)"};">
                    ${isClue ? "&#129504; MYSTERY CLUE (+10 XP)" : escapeHtml(post.topic_tag)}
                  </span>
                </div>

                <h3 class="font-show" style="margin:0 0 0.45rem; font-size:1.22rem; font-weight:700;">${escapeHtml(post.title)}</h3>
                <p style="margin:0 0 0.95rem; font-size:0.95rem; line-height:1.5;">${escapeHtml(post.body)}</p>

                ${
                  isClue
                    ? solvedAns
                      ? `<div class="rubber-stamp" style="margin-bottom:0.85rem;">&#10003; CRACKED: ${escapeHtml(solvedAns)} (+10 XP)</div>`
                      : `
                        ${post.funda_hint && showHint ? `<div style="background:#FFF3B0; border:2px dashed #A66800; padding:0.45rem 0.75rem; border-radius:10px; margin-bottom:0.65rem; font-size:0.84rem;">&#128161; Hint: ${escapeHtml(post.funda_hint)}</div>` : ""}
                        <form class="solve-clue-form" data-post-id="${post.id}" style="display:flex; gap:0.45rem; flex-wrap:wrap; align-items:center; margin-bottom:0.85rem;">
                          <input class="game-input" style="flex:1; min-width:155px; padding:0.52rem 0.8rem; font-size:0.88rem;" placeholder="Work out the answer..." required />
                          ${pushBtn("Crack!", { variant: "gold", size: "sm", type: "submit" })}
                          ${post.funda_hint && !showHint ? `<button class="sticker-pop" data-peek-hint="${post.id}" type="button">&#128064; Hint</button>` : ""}
                        </form>`
                    : ""
                }

                <div style="display:flex; gap:0.45rem; flex-wrap:wrap; align-items:center;">
                  <button class="sticker-pop" data-react="${post.id}:fire" type="button">&#128293; ${post.fire_count}</button>
                  <button class="sticker-pop" data-react="${post.id}:laugh" type="button">&#128514; ${post.laugh_count}</button>
                  <button class="sticker-pop" data-react="${post.id}:brain" type="button">&#129504; ${post.brain_count}</button>
                  <button class="sticker-pop" data-toggle-reply="${post.id}" type="button">&#128172; Reply (${(post.replies || []).length})</button>
                  <button class="sticker-pop" data-share-post="${post.id}" type="button" title="Copy direct link to this card">&#128279;</button>
                  ${isClue ? `<span class="mono" style="font-size:0.76rem; opacity:0.75; margin-left:auto;">&#9889; ${post.solve_count} cracked</span>` : ""}
                </div>

                ${
                  (post.replies || []).length > 0 || replyOpen
                    ? `<div style="margin-top:0.85rem; padding-top:0.7rem; border-top:2px dashed rgba(30,17,54,0.2); font-size:0.85rem;">
                         ${(post.replies || []).map((r) => `<div style="background:rgba(255,255,255,0.55); padding:0.35rem 0.65rem; border-radius:10px; margin-bottom:0.35rem;"><strong>${escapeHtml(r.author_name)}:</strong> ${escapeHtml(r.body)}</div>`).join("")}
                         ${
                           replyOpen
                             ? `<form class="adda-reply-form" data-post-id="${post.id}" style="display:flex; gap:0.4rem; margin-top:0.45rem; align-items:center;">
                                  <input class="game-input" style="flex:1; padding:0.42rem 0.7rem; font-size:0.84rem;" placeholder="${state.user ? `Reply as @${escapeHtml(state.user.handle)}...` : "Write a reply..."}" required />
                                  ${pushBtn("Post", { variant: "teal", size: "sm", type: "submit" })}
                                </form>`
                             : ""
                         }
                       </div>`
                    : ""
                }
              </article>`;
          })
          .join("")}
      </div>
    </div>
  `;

  document.getElementById("toggle-composer-btn").addEventListener("click", () => {
    state.showComposer = !state.showComposer;
    render();
  });
  root.querySelectorAll("[data-hop-room]").forEach((btn) => {
    btn.addEventListener("click", () => joinRoomByCode(btn.dataset.hopRoom, PLAYER_NAME || "Player"));
  });
  root.querySelectorAll("[data-ckind]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.composerKind = btn.dataset.ckind;
      render();
    });
  });
  root.querySelectorAll("[data-peek-hint]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.hintShownPosts[btn.dataset.peekHint] = true;
      render();
    });
  });
  root.querySelectorAll("[data-open-profile]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.dataset.openProfile) openProfileView(btn.dataset.openProfile);
    });
  });
  root.querySelectorAll("[data-toggle-reply]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.toggleReply;
      state.openReplyForPost[id] = !state.openReplyForPost[id];
      render();
    });
  });
  root.querySelectorAll("[data-share-post]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const shareUrl = `${window.location.origin}/adda?clue=${btn.dataset.sharePost}`;
      try {
        await navigator.clipboard.writeText(shareUrl);
        btn.textContent = "Copied ✓";
      } catch {}
    });
  });
  root.querySelectorAll(".adda-reply-form").forEach((form) => {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const postId = form.dataset.postId;
      const body = form.querySelector("input").value.trim();
      if (!body) return;
      await apiRequest(`/community/posts/${postId}/reply`, {
        method: "POST",
        body: JSON.stringify({
          authorName: state.user ? `@${state.user.handle}` : fullDisplayName(PLAYER_NAME || "Kvizzer"),
          body,
        }),
      });
      sfx.correct();
      await switchView("adda");
    });
  });

  document.getElementById("adda-post-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const author = document.getElementById("post-author").value.trim();
    PLAYER_NAME = author;
    localStorage.setItem("kv_player_name", author);
    await apiRequest("/community/posts", {
      method: "POST",
      body: JSON.stringify({
        kind: state.composerKind,
        authorId: PLAYER_ID,
        authorName: `${PLAYER_AVATAR} ${author}`,
        authorRank: `${tier.badge} ${tier.rankTitle.replace(/^The\s+/, "")}`,
        topicTag: document.getElementById("post-tag").value.trim() || "#WorkableHai",
        title: document.getElementById("post-title").value.trim(),
        body: document.getElementById("post-body").value.trim(),
        fundaHint: document.getElementById("post-hint")?.value.trim() || undefined,
        canonicalAnswer: document.getElementById("post-answer")?.value.trim() || undefined,
      }),
    });
    state.showComposer = false;
    sfx.correct();
    burstConfetti();
    await switchView("adda");
  });

  root.querySelectorAll(".solve-clue-form").forEach((form) => {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const postId = form.dataset.postId;
      const guess = form.querySelector("input").value;
      const res = await apiRequest(`/community/posts/${postId}/solve`, {
        method: "POST",
        body: JSON.stringify({ guess }),
      });
      if (res.correct) {
        state.solvedPostAnswers[postId] = res.answer;
        const { newlyUnlocked } = recordCareerEvent({ pointsDelta: 10 });
        syncCareerRankPill();
        showBadgeUnlockToast(newlyUnlocked);
        syncCareerToBackend();
        sfx.correct();
        burstConfetti();
        await switchView("adda");
      } else {
        sfx.wrong();
        triggerStageShake();
      }
    });
  });

  root.querySelectorAll("[data-react]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const [postId, reaction] = btn.dataset.react.split(":");
      await apiRequest(`/community/posts/${postId}/react`, {
        method: "POST",
        body: JSON.stringify({ reaction, voterId: PLAYER_ID }),
      });
      sfx.reveal();
      await switchView("adda");
    });
  });
}

// ============================================================================
// HALL OF FAME — 3D CHAMPIONSHIP PODIUM, HOLOGRAPHIC TCG CARDS & MOVIE POSTERS!
// ============================================================================

function renderHallOfFame(root) {
  const hof = state.hof;
  if (!hof) return;

  const profile = loadCareer();
  const tier = getCurrentTier(profile.careerPoints, hof.rankTiers);

  let tabBody = "";
  if (state.hofTab === "comics") {
    const sorted = [...hof.comedianLeaderboard].sort((a, b) =>
      state.comicSort === "episodes"
        ? b.episodesPlayed - a.episodesPlayed
        : b.titlesWon - a.titlesWon || b.finalsReached - a.finalsReached || b.episodesPlayed - a.episodesPlayed
    );
    const [first, second, third, ...rest] = sorted;

    tabBody = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.6rem; margin-bottom:0.5rem;">
        <span style="color:var(--ink-lilac);">Verified across 844 @KumarVarunOfficial videos &amp; 21 Championship Editions</span>
        <div class="arcade-pills">
          <button class="arcade-pill ${state.comicSort === "titles" ? "active" : ""}" data-csort="titles" type="button">&#127942; Championship Rank</button>
          <button class="arcade-pill ${state.comicSort === "episodes" ? "active" : ""}" data-csort="episodes" type="button">&#127916; Ironman Appearances</button>
        </div>
      </div>

      <!-- 3D OLYMPIC / GAME-SHOW CHAMPIONSHIP PODIUM -->
      <div class="podium-arena">
        <div class="podium-column rank-2">
          <div class="champ-avatar-ring">
            ${second.photoUrl ? `<img src="${escapeHtml(second.photoUrl)}" alt="${escapeHtml(second.name)}" />` : second.icon}
          </div>
          <div class="pedestal-box">
            <div class="font-arcade" style="font-size:0.78rem; opacity:0.75;">#2 SILVER CHALLENGER</div>
            <h3 class="font-arcade" style="margin:0.2rem 0; font-size:1.22rem;">${escapeHtml(second.name)}</h3>
            <div class="show-ribbon" style="background:var(--ink-dark); color:var(--gold);">&#127942; ${second.titlesWon}x CHAMP &middot; ${second.episodesPlayed} EPS</div>
            <p style="margin:0.5rem 0 0; font-size:0.82rem;">${escapeHtml(second.archetype)}</p>
          </div>
        </div>

        <div class="podium-column rank-1">
          <div class="champ-avatar-ring">
            ${first.photoUrl ? `<img src="${escapeHtml(first.photoUrl)}" alt="${escapeHtml(first.name)}" />` : first.icon}
          </div>
          <div class="pedestal-box">
            <div class="font-arcade" style="font-size:0.82rem; color:#9A0B34;">&#128081; #1 FINAL BOSS OF KVIZZING</div>
            <h2 class="font-arcade" style="margin:0.25rem 0; font-size:1.5rem;">${escapeHtml(first.name)}</h2>
            <div class="show-ribbon" style="background:#9A0B34; color:#FFF; font-size:0.8rem;">&#127942; ${first.titlesWon} TITLES &middot; ${first.finalsReached} FINALS &middot; ${first.episodesPlayed} EPS</div>
            <p style="margin:0.6rem 0 0; font-size:0.86rem;">${escapeHtml(first.archetype)}</p>
          </div>
        </div>

        <div class="podium-column rank-3">
          <div class="champ-avatar-ring">
            ${third.photoUrl ? `<img src="${escapeHtml(third.photoUrl)}" alt="${escapeHtml(third.name)}" />` : third.icon}
          </div>
          <div class="pedestal-box">
            <div class="font-arcade" style="font-size:0.78rem; opacity:0.8;">#3 BRONZE ARCHITECT</div>
            <h3 class="font-arcade" style="margin:0.2rem 0; font-size:1.22rem;">${escapeHtml(third.name)}</h3>
            <div class="show-ribbon" style="background:var(--ink-dark); color:#FFF;">&#127942; ${third.titlesWon}x CHAMP &middot; ${third.episodesPlayed} EPS</div>
            <p style="margin:0.5rem 0 0; font-size:0.82rem;">${escapeHtml(third.archetype)}</p>
          </div>
        </div>
      </div>

      <!-- HOLOGRAPHIC COLLECTIBLE TRADING CARDS (#4 to #24) -->
      <h2 class="font-arcade" style="font-size:1.25rem; margin:0 0 1rem; color:var(--gold);">&#127183; PANELIST TRADING CARDS (#4 &ndash; #24)</h2>
      <div class="tcg-grid">
        ${rest
          .map((c, idx) => {
            const rankNum = idx + 4;
            const rarityClass = c.titlesWon > 0 ? "" : c.finalsReached >= 2 ? "tier-silver" : "tier-bronze";
            const rarityLabel = c.titlesWon > 0 ? "★ CHAMPION FOIL" : c.finalsReached >= 2 ? "◆ GRAND FINALIST" : "● FAN FAVOURITE";
            const epPct = Math.min(100, Math.round((c.episodesPlayed / 50) * 100));
            const finPct = Math.min(100, Math.round((c.finalsReached / 8) * 100));
            return `
              <div class="tcg-card ${rarityClass}">
                <div class="tcg-inner">
                  <div>
                    <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.72rem; margin-bottom:0.45rem;">
                      <span class="font-arcade" style="color:var(--gold);">${rarityLabel}</span>
                      <span class="mono" style="opacity:0.75;">#${rankNum}</span>
                    </div>
                    <div style="display:flex; align-items:center; gap:0.7rem; margin-bottom:0.5rem;">
                      ${
                        c.photoUrl
                          ? `<img src="${escapeHtml(c.photoUrl)}" alt="${escapeHtml(c.name)}" style="width:52px; height:52px; border-radius:14px; object-fit:cover; border:2.5px solid rgba(255,255,255,0.45); flex-shrink:0;" />`
                          : `<span style="font-size:2rem; background:rgba(255,255,255,0.08); width:48px; height:48px; border-radius:14px; display:inline-flex; align-items:center; justify-content:center;">${c.icon}</span>`
                      }
                      <div>
                        <div class="font-show" style="font-size:1.12rem; font-weight:700;">${escapeHtml(c.name)}</div>
                        ${c.titlesWon > 0 ? `<span style="font-size:0.74rem; color:var(--gold);">🏆 ${c.titlesWon}x Title Winner</span>` : `<span style="font-size:0.74rem; color:var(--ink-muted);">${c.finalsReached} Grand Finals</span>`}
                      </div>
                    </div>
                    <p style="margin:0; font-size:0.82rem; color:var(--ink-lilac); line-height:1.4;">${escapeHtml(c.archetype)}</p>
                  </div>

                  <div style="padding-top:0.55rem; border-top:1px solid rgba(255,255,255,0.1); font-size:0.75rem;">
                    <div style="display:flex; justify-content:space-between; margin-bottom:3px;"><span>Episodes</span><span class="mono">${c.episodesPlayed}</span></div>
                    <div class="stat-meter" style="margin-bottom:6px;"><div class="stat-meter-fill" style="width:${epPct}%; background:var(--teal);"></div></div>
                    <div style="display:flex; justify-content:space-between; margin-bottom:3px;"><span>Finals Clutchness</span><span class="mono">${c.finalsReached}</span></div>
                    <div class="stat-meter"><div class="stat-meter-fill" style="width:${Math.max(12, finPct)}%; background:var(--gold);"></div></div>
                  </div>
                </div>
              </div>`;
          })
          .join("")}
      </div>
    `;
  } else if (state.hofTab === "tournaments") {
    tabBody = `
      <div class="cinema-grid">
        ${hof.tournaments
          .map(
            (t) => `
          <a href="https://youtu.be/${escapeHtml(t.videoId)}" target="_blank" rel="noopener" class="cinema-card">
            <div class="cinema-thumb">
              <img src="https://i.ytimg.com/vi/${escapeHtml(t.videoId)}/hqdefault.jpg" alt="${escapeHtml(t.edition)}" loading="lazy" />
              <span class="year-pill">${escapeHtml(t.year)}</span>
              <span class="winner-ribbon">&#127942; ${escapeHtml(t.winner)}</span>
            </div>
            <div style="padding:1rem 1.1rem; display:flex; flex-direction:column; gap:0.45rem; flex:1; justify-content:space-between;">
              <div>
                <div class="font-arcade" style="font-size:0.7rem; color:#9A0B34;">${escapeHtml(t.format)}</div>
                <h3 class="font-show" style="margin:0.15rem 0 0.35rem; font-size:1.1rem; font-weight:700;">${escapeHtml(t.edition)}</h3>
                <p style="margin:0; font-size:0.83rem; color:#4C3D69;">"${escapeHtml(t.note)}"</p>
              </div>
              <div style="font-size:0.76rem; color:#6F5E8C; padding-top:0.55rem; border-top:2px dashed #D8C9A3; display:flex; justify-content:space-between; align-items:center;">
                <span>Finalists: ${escapeHtml(t.finalists.slice(0, 2).join(", "))}+</span>
                <strong style="color:#9A0B34;">&#9654; Watch</strong>
              </div>
            </div>
          </a>`
          )
          .join("")}
      </div>
    `;
  } else if (state.hofTab === "badges") {
    const dbTop = state.dbLeaderboard.topPlayers || [];
    const nextTier = hof.rankTiers.find((r) => r.minPoints > profile.careerPoints);
    const pct = nextTier ? Math.min(100, Math.round((profile.careerPoints / nextTier.minPoints) * 100)) : 100;

    tabBody = `
      <div class="podium-desk" style="margin-bottom:1.75rem;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem;">
          <div>
            <div class="show-ribbon" style="margin-bottom:0.35rem;">YOUR PANELIST RANK CARD</div>
            <h2 class="font-arcade" style="margin:0; font-size:1.7rem;">${tier.badge} ${escapeHtml(tier.rankTitle)}</h2>
            <p style="margin:0.25rem 0 0; color:#4C3D69;">${escapeHtml(tier.perk || "")}</p>
          </div>
          <div style="text-align:right;">
            <div class="font-arcade" style="font-size:2rem; color:#9A0B34;">${profile.careerPoints} XP</div>
            <div style="font-size:0.8rem; color:#6F5E8C;">${nextTier ? `${nextTier.minPoints - profile.careerPoints} XP to ${nextTier.rankTitle}` : "MAX GOAT TIER!"}</div>
          </div>
        </div>
        <div class="shot-bar" style="margin:1rem 0 0; height:12px;"><div class="shot-bar-fill" style="width:${pct}%;"></div></div>
      </div>

      <h3 class="font-arcade" style="font-size:1.2rem; color:var(--gold); margin:0 0 0.9rem;">&#127941; ENAMEL TROPHY PINS</h3>
      <div class="badge-shelf" style="margin-bottom:1.8rem;">
        ${hof.achievementBadges
          .map((b) => {
            const ok = profile.unlockedBadges.includes(b.id);
            return `
              <div class="enamel-pin ${ok ? "unlocked" : ""}">
                <div class="pin-medallion">${ok ? b.icon : "🔒"}</div>
                <div class="font-arcade" style="font-size:0.95rem; color:${ok ? "var(--gold)" : "#FFF"};">${escapeHtml(b.title)}</div>
                <p style="margin:0.3rem 0 0; font-size:0.82rem; color:var(--ink-lilac);">${escapeHtml(b.desc)}</p>
              </div>`;
          })
          .join("")}
      </div>

      ${
        dbTop.length > 0
          ? `<div class="podium-desk">
               <div class="font-arcade" style="font-size:1rem; margin-bottom:0.75rem;">&#127757; LIVE ARENA PLAYER LEADERBOARD</div>
               ${dbTop
                 .slice(0, 10)
                 .map(
                   (pl, idx) => `<div style="display:flex; justify-content:space-between; align-items:center; padding:0.55rem 0; border-bottom:2px dashed #E2D5B5;">
                     <span>
                       <strong class="font-arcade">#${idx + 1}</strong> &nbsp;
                       <button class="author-link-btn" data-open-profile="${escapeHtml(pl.handle || pl.player_id)}" type="button">
                         ${escapeHtml(pl.display_name)} ${pl.handle ? `<span class="mono" style="font-size:0.78rem; color:#047857;">✓ @${escapeHtml(pl.handle)}</span>` : ""}
                       </button>
                     </span>
                     <span class="led-score" style="font-size:0.9rem;">${pl.career_xp} XP</span>
                   </div>`
                 )
                 .join("")}
             </div>`
          : ""
      }
    `;
  } else {
    tabBody = `
      <form id="corpus-search-form" style="display:flex; gap:0.65rem; margin-bottom:1.4rem; max-width:680px;">
        <input id="corpus-q-input" class="game-input" style="flex:1;" placeholder="Search 520 KV episodes (e.g. Movies, BizTech, Rohan, World Cup)..." value="${escapeHtml(state.corpusQuery)}" />
        ${pushBtn("Search Vault", { variant: "gold", type: "submit" })}
      </form>
      <div class="cinema-grid">
        ${state.corpusResults
          .slice(0, 15)
          .map(
            (ep) => `
          <a href="https://youtu.be/${escapeHtml(ep.video_id)}" target="_blank" rel="noopener" class="cinema-card">
            <div class="cinema-thumb">
              <img src="https://i.ytimg.com/vi/${escapeHtml(ep.video_id)}/hqdefault.jpg" alt="${escapeHtml(ep.title)}" loading="lazy" />
              <span class="year-pill">${Math.round((ep.duration_sec || 0) / 60)} min</span>
            </div>
            <div style="padding:0.95rem 1.05rem;">
              <div class="font-arcade" style="font-size:0.68rem; color:#9A0B34;">${escapeHtml(ep.playlist_title)}</div>
              <div class="font-show" style="font-weight:700; font-size:1.02rem; margin:0.2rem 0 0.4rem;">${escapeHtml(ep.title)}</div>
              <div class="mono" style="font-size:0.75rem; color:#6F5E8C;">&#9654; ${(ep.view_count || 0).toLocaleString()} views &nearr;</div>
            </div>
          </a>`
          )
          .join("")}
      </div>
    `;
  }

  root.innerHTML = `
    <div>
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1rem; margin-bottom:1.5rem;">
        <div>
          <div class="show-ribbon" style="margin-bottom:0.35rem;">&#127942; LEGENDS OF KVIZZING MUSEUM</div>
          <h1 class="font-arcade" style="margin:0; font-size:2rem; text-shadow:0 4px 0 #120629;">HALL OF FAME</h1>
        </div>
        <div class="arcade-pills">
          <button class="arcade-pill ${state.hofTab === "comics" ? "active" : ""}" data-htab="comics" type="button">&#128081; Podium &amp; Cards (24)</button>
          <button class="arcade-pill ${state.hofTab === "tournaments" ? "active" : ""}" data-htab="tournaments" type="button">&#127916; 21 Editions</button>
          <button class="arcade-pill ${state.hofTab === "badges" ? "active" : ""}" data-htab="badges" type="button">&#127941; Trophy Shelf</button>
          <button class="arcade-pill ${state.hofTab === "archive" ? "active" : ""}" data-htab="archive" type="button">&#128250; 520-Ep Vault</button>
        </div>
      </div>
      ${tabBody}
    </div>
  `;

  root.querySelectorAll("[data-htab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.hofTab = btn.dataset.htab;
      render();
    });
  });
  root.querySelectorAll("[data-csort]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.comicSort = btn.dataset.csort;
      render();
    });
  });
  root.querySelectorAll("[data-open-profile]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.dataset.openProfile) openProfileView(btn.dataset.openProfile);
    });
  });
  document.getElementById("corpus-search-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    state.corpusQuery = document.getElementById("corpus-q-input").value.trim();
    const res = await fetch(`${API_BASE}/corpus?q=${encodeURIComponent(state.corpusQuery)}`).then((r) => r.json());
    state.corpusResults = res.episodes || [];
    render();
  });
}

// ============================================================================
// CONTESTANT VIP BACKSTAGE PASS & PROFILE CARD VIEW
// ============================================================================

function renderContestantProfile(root) {
  const p = state.viewedProfile || state.user;
  if (!p) {
    openAuthModal();
    return renderCleanHome(root);
  }

  const isMe = Boolean(state.user && state.user.playerId === p.playerId);
  const tier = getCurrentTier(p.careerXp || 0, state.hof?.rankTiers || []);

  root.innerHTML = `
    <div style="max-width:780px; margin:0.5rem auto;">
      <div class="podium-desk" style="position:relative; margin-bottom:1.6rem;">
        <div class="lanyard-slot"></div>
        <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:1rem;">
          <div style="display:flex; align-items:center; gap:1rem;">
            ${
              p.pictureUrl
                ? `<img src="${escapeHtml(p.pictureUrl)}" alt="" style="width:78px; height:78px; border-radius:20px; border:3.5px solid var(--ink-dark); box-shadow:0 5px 0 var(--ink-dark);" />`
                : `<div style="width:78px; height:78px; border-radius:20px; background:var(--gold); border:3.5px solid var(--ink-dark); display:flex; align-items:center; justify-content:center; font-size:2.4rem; box-shadow:0 5px 0 var(--ink-dark);">${escapeHtml(p.avatar || "🎤")}</div>`
            }
            <div>
              <div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">
                <h1 class="font-arcade" style="margin:0; font-size:1.65rem;">${escapeHtml(p.displayName)}</h1>
                ${p.handle ? `<span class="show-ribbon" style="margin:0; background:#047857;">&#10003; @${escapeHtml(p.handle)}</span>` : ""}
              </div>
              <div class="font-show" style="font-weight:700; color:#9A0B34; margin-top:0.2rem;">${tier.badge} ${escapeHtml(tier.rankTitle)}</div>
              <p style="margin:0.25rem 0 0; font-size:0.9rem; color:#4C3D69;">${escapeHtml(p.bio || "")}</p>
            </div>
          </div>

          <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
            ${p.handle ? `<button id="share-profile-btn" class="sticker-pop" type="button">&#128279; Share Pass</button>` : ""}
            ${
              isMe
                ? `${pushBtn(state.editingProfile ? "Cancel" : "&#9998; Edit Pass", { id: "toggle-edit-prof-btn", variant: "cream", size: "sm" })}
                   <button id="signout-btn" class="sticker-pop" type="button">Sign Out</button>`
                : ""
            }
          </div>
        </div>

        ${
          isMe && state.editingProfile
            ? `<form id="edit-profile-form" style="margin-top:1.15rem; padding-top:1rem; border-top:2px dashed #D8C9A3; display:grid; grid-template-columns:1fr 1fr; gap:0.65rem;">
                 <div>
                   <label style="font-size:0.76rem; font-weight:900;">UNIQUE @HANDLE</label>
                   <input id="edit-prof-handle" class="game-input mono" value="${escapeHtml(p.handle || "")}" required />
                 </div>
                 <div>
                   <label style="font-size:0.76rem; font-weight:900;">STAGE NAME</label>
                   <input id="edit-prof-name" class="game-input" value="${escapeHtml(stripLeadingAvatar(p.displayName))}" required />
                 </div>
                 <div style="grid-column:1 / -1;">
                   <label style="font-size:0.76rem; font-weight:900;">CONTESTANT BIO</label>
                   <input id="edit-prof-bio" class="game-input" value="${escapeHtml(p.bio || "")}" maxlength="140" />
                 </div>
                 <div style="grid-column:1 / -1;">${pushBtn("Save Studio Pass", { variant: "gold", size: "sm", type: "submit" })}</div>
               </form>`
            : ""
        }

        <div class="stat-arcade-grid">
          <div class="stat-arcade-box">
            <div class="font-arcade" style="font-size:1.55rem; color:var(--gold);">${p.careerXp}</div>
            <div style="font-size:0.78rem; color:var(--ink-lilac);">CAREER XP</div>
          </div>
          <div class="stat-arcade-box">
            <div class="font-arcade" style="font-size:1.55rem; color:var(--teal);">${p.matchesWon}/${p.matchesPlayed}</div>
            <div style="font-size:0.78rem; color:var(--ink-lilac);">WINS / PLAYED</div>
          </div>
          <div class="stat-arcade-box">
            <div class="font-arcade" style="font-size:1.55rem; color:var(--coral);">${p.pounceHits}</div>
            <div style="font-size:0.78rem; color:var(--ink-lilac);">POUNCE HITS</div>
          </div>
          <div class="stat-arcade-box">
            <div class="font-arcade" style="font-size:1.55rem; color:#38BDF8;">${p.qmKarma}</div>
            <div style="font-size:0.78rem; color:var(--ink-lilac);">QM KARMA</div>
          </div>
        </div>
      </div>

      ${
        (p.authoredPacks || []).length > 0
          ? `<h2 class="font-arcade" style="font-size:1.25rem; color:var(--gold); margin:0 0 0.85rem;">&#127916; AUTHORED EPISODE CARTRIDGES (${p.authoredPacks.length})</h2>
             <div class="cartridge-grid" style="margin-bottom:1.6rem;">
               ${p.authoredPacks
                 .map(
                   (pk) => `
                 <div class="cartridge-card">
                   <div class="cartridge-banner ${escapeHtml(pk.format)}">
                     <span>${formatName(pk.format)}</span>
                     <span>${pk.question_count} CLUES</span>
                   </div>
                   <div class="cartridge-body" style="flex-direction:row; align-items:center;">
                     <strong>${escapeHtml(pk.thumbnail)} ${escapeHtml(pk.title)}</strong>
                     ${pushBtn("Host &rarr;", { variant: "gold", size: "sm", attrs: `data-host-pack="${escapeHtml(pk.id)}"` })}
                   </div>
                 </div>`
                 )
                 .join("")}
             </div>`
          : ""
      }

      <h2 class="font-arcade" style="font-size:1.25rem; color:var(--gold); margin:0 0 0.85rem;">
        &#128204; CONTRIBUTED CLUES &amp; ADDA NOTES (${(p.authoredPosts || []).length})
      </h2>
      ${
        (p.authoredPosts || []).length === 0
          ? `<div class="sticky-banter-card" style="transform:none;">
               <p style="margin:0 0 0.75rem;">No clues pinned under this pass yet—drop a workable Funda clue on Adda Wall to earn +10 QM Karma!</p>
               ${pushBtn("Go to Adda Wall &rarr;", { id: "prof-go-adda-btn", variant: "gold", size: "sm" })}
             </div>`
          : `<div class="pinboard-grid">
               ${p.authoredPosts
                 .map(
                   (post) => `
                 <div class="${post.kind === "funda_clue" ? "pinned-clue-card" : "sticky-banter-card mint"}">
                   <span class="thumbtack"></span>
                   <div class="show-ribbon" style="margin-bottom:0.45rem; font-size:0.66rem;">
                     ${post.kind === "funda_clue" ? `&#9889; ${post.solve_count} CRACKED` : escapeHtml(post.topic_tag)}
                   </div>
                   <h3 class="font-show" style="margin:0 0 0.35rem; font-size:1.12rem;">${escapeHtml(post.title)}</h3>
                   <p style="margin:0 0 0.65rem; font-size:0.88rem;">${escapeHtml(post.body)}</p>
                   <div style="font-size:0.8rem; font-weight:800;">&#128293; ${post.fire_count} &nbsp; &#128514; ${post.laugh_count} &nbsp; &#129504; ${post.brain_count}</div>
                 </div>`
                 )
                 .join("")}
             </div>`
      }
    </div>
  `;

  document.getElementById("share-profile-btn")?.addEventListener("click", async (e) => {
    const shareUrl = `${window.location.origin}/u/${encodeURIComponent(p.handle)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      e.target.textContent = "Link Copied ✓";
    } catch {}
  });
  document.getElementById("toggle-edit-prof-btn")?.addEventListener("click", () => {
    state.editingProfile = !state.editingProfile;
    render();
  });
  document.getElementById("signout-btn")?.addEventListener("click", signOutUser);
  document.getElementById("prof-go-adda-btn")?.addEventListener("click", () => switchView("adda"));
  root.querySelectorAll("[data-host-pack]").forEach((btn) => {
    btn.addEventListener("click", () => createRoom(btn.dataset.hostPack));
  });

  document.getElementById("edit-profile-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest("/profile", {
        method: "PATCH",
        body: JSON.stringify({
          handle: document.getElementById("edit-prof-handle").value.trim().toLowerCase(),
          displayName: document.getElementById("edit-prof-name").value.trim(),
          avatar: PLAYER_AVATAR,
          bio: document.getElementById("edit-prof-bio").value.trim(),
        }),
      });
      applyAuthenticatedUser(res.token, res.profile);
      state.viewedProfile = res.profile;
      state.editingProfile = false;
      sfx.correct();
      render();
    } catch (err) {
      alert(err.message);
    }
  });
}

function renderLegalPage(root, kind) {
  const isPrivacy = kind === "privacy";
  root.innerHTML = `
    <div style="max-width:680px; margin:1.5rem auto;">
      <div class="podium-desk">
        <span class="show-ribbon">${isPrivacy ? "PRIVACY POLICY" : "TERMS OF SERVICE"}</span>
        <h1 class="font-arcade" style="margin:0.5rem 0 1rem; font-size:1.65rem;">
          ${isPrivacy ? "KVizzing Arena · Privacy Policy" : "KVizzing Arena · Terms of Use"}
        </h1>
        ${
          isPrivacy
            ? `<p><strong>1. Zero-Login Play:</strong> You can play Solo and Multiplayer quizzes on KVizzing Arena without creating an account.</p>
               <p><strong>2. Optional Google Sign-In:</strong> If you choose to sign in with Google, we receive only your basic profile identifier, display name, email address, and profile avatar to save your <code>@handle</code>, XP, badges, and Community Adda contributions.</p>
               <p><strong>3. Data Privacy:</strong> Your email address is never displayed publicly, sold, or shared with third parties. No tracking ads or commercial profiling are used.</p>
               <p><strong>4. Deletion:</strong> You may request deletion of your profile data at any time via the support email listed on the Google Sign-In screen.</p>`
            : `<p><strong>1. Non-Commercial Fan Tribute:</strong> KVizzing Arena is a free, unofficial, non-commercial fan project celebrating <em>KVizzing with Kumar Varun</em>. All original show trademarks and episode videos belong to their respective creators, and links point directly to official YouTube uploads.</p>
               <p><strong>2. Community Conduct:</strong> Keep stage names, custom episodes, and Community Adda posts respectful, family-friendly, and free of spam or abuse.</p>
               <p><strong>3. Availability:</strong> Provided "as-is" free of charge for quiz enthusiasts.</p>`
        }
        <div style="margin-top:1.2rem;">
          ${pushBtn("&larr; Back to KVizzing Arena", { id: "legal-back-btn", variant: "gold", size: "sm" })}
        </div>
      </div>
    </div>
  `;
  document.getElementById("legal-back-btn")?.addEventListener("click", () => switchView("play"));
}

// ============================================================================
// CUSTOM JSON TEMPLATE MODAL & BOOTSTRAP
// ============================================================================

const TEMPLATES = {
  pounce_bounce: {
    id: "custom-funda-pack",
    title: "Custom Pounce & Bounce Episode",
    format: "pounce_bounce",
    difficulty: "medium",
    thumbnail: "🎙️",
    description: "Workable lateral KV-style questions with +10/-5 Pounce.",
    source_tag: "Community QM",
    question_count: 2,
    payload: {
      pouncePoints: 10,
      pouncePenalty: -5,
      directPoints: 10,
      infibounce: true,
      questions: [
        { clue: "In 1969, India's first rocket nose-cone in Thumba was carried to the launchpad on what vehicle?", fundaHint: "Iconic ISRO photo", answer: "Bicycle", aliases: ["Cycle"] },
        { clue: "Which Bengaluru institution on Church Street served filter coffee and scrambled eggs for 60+ years?", fundaHint: "Employee cooperative", answer: "Indian Coffee House", aliases: ["ICH"] },
      ],
    },
  },
  rapid_buzzer: {
    id: "custom-rapid-sprint",
    title: "Custom Quick Buzzer Sprint",
    format: "rapid_buzzer",
    difficulty: "medium",
    thumbnail: "🔥",
    description: "Fastest-finger open buzzer round (+10 / -5).",
    source_tag: "Community QM",
    question_count: 2,
    payload: {
      points: 10,
      wrongPenalty: 5,
      questions: [
        { clue: "Which Indian city is nicknamed the City of Joy?", answer: "Kolkata", aliases: ["Calcutta"] },
        { clue: "Who directed the 2001 Bollywood classic Dil Chahta Hai?", answer: "Farhan Akhtar", aliases: [] },
      ],
    },
  },
  buzz_grid: {
    id: "custom-buzz-grid",
    title: "Custom 5x5 Buzzing Grid",
    format: "buzz_grid",
    difficulty: "easy",
    thumbnail: "⚡",
    description: "Custom 5x5 buzzer board.",
    source_tag: "Community QM",
    question_count: 25,
    payload: {
      negativeRatio: 0.5,
      categories: [1, 2, 3, 4, 5].map((c) => ({
        title: `Topic ${c}`,
        description: "Theme",
        specialRule: null,
        questions: [10, 20, 30, 40, 50].map((pts) => ({ points: pts, clue: `${pts}-pt clue`, answer: `Answer ${pts}`, aliases: [] })),
      })),
    },
  },
};

document.addEventListener("DOMContentLoaded", async () => {
  window.addEventListener("pointerdown", (e) => {
    if (e.target?.closest?.("button, .push-btn, .tv-pt-tile, .arcade-pill, .sticker-pop")) {
      sfx.click();
    }
  });

  window.addEventListener("keydown", (e) => {
    if (e.code === "Space" && !["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName || "")) {
      const buzzBtn = document.getElementById("buzz-btn");
      if (buzzBtn && !buzzBtn.disabled) {
        e.preventDefault();
        buzzBtn.click();
      }
    }
  });

  document.getElementById("nav-home-btn").addEventListener("click", exitRoom);
  document.getElementById("nav-play-btn").addEventListener("click", () => {
    state.room = null;
    state.playStep = "entry";
    switchView("play");
  });
  document.getElementById("nav-episodes-btn")?.addEventListener("click", () => {
    if (state.pollTimer) clearInterval(state.pollTimer);
    state.room = null;
    state.view = "play";
    state.playStep = "pick_pack";
    state.pickerTab = "exact";
    render();
  });
  document.getElementById("nav-adda-btn").addEventListener("click", () => switchView("adda"));
  document.getElementById("nav-hof-btn").addEventListener("click", () => switchView("hof"));
  document.getElementById("career-rank-pill").addEventListener("click", () => {
    if (state.user) openProfileView(state.user.handle);
    else {
      state.hofTab = "badges";
      switchView("hof");
    }
  });
  document.getElementById("auth-hud-btn")?.addEventListener("click", () => {
    if (state.user) openProfileView(state.user.handle);
    else openAuthModal();
  });
  document.getElementById("close-auth-btn")?.addEventListener("click", () => {
    document.getElementById("auth-modal").hidden = true;
  });

  const soundBtn = document.getElementById("sound-toggle-btn");
  soundBtn.addEventListener("click", () => {
    sfx.muted = !sfx.muted;
    soundBtn.innerHTML = sfx.muted ? "&#128263;" : "&#128266;";
  });

  const modal = document.getElementById("pack-modal");
  const jsonInput = document.getElementById("pack-json-input");
  const modalMsg = document.getElementById("pack-modal-msg");
  const visualPane = document.getElementById("visual-pack-pane");
  const jsonPane = document.getElementById("json-pack-pane");
  const tabVisualBtn = document.getElementById("tab-visual-pack-btn");
  const tabJsonBtn = document.getElementById("tab-json-pack-btn");
  const vpQuestionsList = document.getElementById("vp-questions-list");

  let visualDraftRows = [
    { clue: "", answer: "", hint: "" },
    { clue: "", answer: "", hint: "" },
    { clue: "", answer: "", hint: "" },
  ];

  function renderVisualRows() {
    if (!vpQuestionsList) return;
    vpQuestionsList.innerHTML = visualDraftRows
      .map(
        (r, i) => `
      <div style="background:#FFF; border:2.5px solid var(--ink-dark); border-radius:14px; padding:0.75rem; display:flex; flex-direction:column; gap:0.45rem;">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <strong class="font-arcade" style="font-size:0.76rem; color:#9A0B34;">CLUE #${i + 1}</strong>
          ${visualDraftRows.length > 2 ? `<button class="sticker-pop" data-del-vp="${i}" type="button" style="font-size:0.72rem; padding:0.15rem 0.45rem;">&times; Remove</button>` : ""}
        </div>
        <textarea class="game-input vp-clue-in" data-idx="${i}" rows="2" style="padding:0.5rem 0.75rem; font-size:0.88rem;" placeholder="Write a workable clue...">${escapeHtml(r.clue)}</textarea>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.45rem;">
          <input class="game-input vp-ans-in" data-idx="${i}" style="padding:0.45rem 0.7rem; font-size:0.86rem;" placeholder="Answer (required)" value="${escapeHtml(r.answer)}" />
          <input class="game-input vp-hint-in" data-idx="${i}" style="padding:0.45rem 0.7rem; font-size:0.86rem;" placeholder="Optional Hint" value="${escapeHtml(r.hint)}" />
        </div>
      </div>`
      )
      .join("");

    vpQuestionsList.querySelectorAll(".vp-clue-in").forEach((el) => {
      el.addEventListener("input", (e) => (visualDraftRows[Number(el.dataset.idx)].clue = e.target.value));
    });
    vpQuestionsList.querySelectorAll(".vp-ans-in").forEach((el) => {
      el.addEventListener("input", (e) => (visualDraftRows[Number(el.dataset.idx)].answer = e.target.value));
    });
    vpQuestionsList.querySelectorAll(".vp-hint-in").forEach((el) => {
      el.addEventListener("input", (e) => (visualDraftRows[Number(el.dataset.idx)].hint = e.target.value));
    });
    vpQuestionsList.querySelectorAll("[data-del-vp]").forEach((btn) => {
      btn.addEventListener("click", () => {
        visualDraftRows.splice(Number(btn.dataset.delVp), 1);
        renderVisualRows();
      });
    });
  }

  renderVisualRows();

  tabVisualBtn?.addEventListener("click", () => {
    visualPane.hidden = false;
    jsonPane.hidden = true;
    tabVisualBtn.style.background = "var(--gold)";
    tabJsonBtn.style.background = "#FFF";
  });
  tabJsonBtn?.addEventListener("click", () => {
    visualPane.hidden = true;
    jsonPane.hidden = false;
    tabJsonBtn.style.background = "var(--gold)";
    tabVisualBtn.style.background = "#FFF";
  });

  document.getElementById("vp-add-q-btn")?.addEventListener("click", () => {
    if (visualDraftRows.length < 20) {
      visualDraftRows.push({ clue: "", answer: "", hint: "" });
      renderVisualRows();
    }
  });

  document.getElementById("vp-publish-btn")?.addEventListener("click", async () => {
    const title = document.getElementById("vp-title").value.trim();
    const format = document.getElementById("vp-format").value;
    const desc = document.getElementById("vp-desc").value.trim() || "Fan-crafted KVizzing episode pack!";
    const validQs = visualDraftRows.filter((r) => r.clue.trim().length >= 5 && r.answer.trim().length >= 1);

    if (title.length < 3) {
      modalMsg.textContent = "Give your episode a title (at least 3 chars)!";
      modalMsg.style.color = "#B91C1C";
      return;
    }
    if (validQs.length < 2) {
      modalMsg.textContent = "Add at least 2 clues with answers!";
      modalMsg.style.color = "#B91C1C";
      return;
    }

    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 36);
    const id = `ep-${slug}-${Math.random().toString(36).slice(2, 6)}`;
    const payload =
      format === "pounce_bounce"
        ? {
            pouncePoints: 10,
            pouncePenalty: -5,
            directPoints: 10,
            infibounce: true,
            questions: validQs.map((q) => ({
              clue: q.clue.trim(),
              fundaHint: q.hint.trim() || undefined,
              answer: q.answer.trim(),
              aliases: [],
            })),
          }
        : {
            points: 10,
            wrongPenalty: 5,
            questions: validQs.map((q) => ({
              clue: q.clue.trim(),
              answer: q.answer.trim(),
              aliases: [],
            })),
          };

    try {
      await apiRequest("/packs", {
        method: "POST",
        body: JSON.stringify({
          id,
          title,
          format,
          difficulty: "medium",
          thumbnail: format === "pounce_bounce" ? "🎙️" : "🔥",
          description: desc,
          source_tag: state.user ? `@${state.user.handle}` : PLAYER_NAME || "Community QM",
          question_count: validQs.length,
          payload,
        }),
      });
      const pRes = await apiRequest("/packs");
      state.packs = pRes.packs;
      // Visual pack appears in the 'community' tab!
      state.pickerTab = "community";
      modalMsg.textContent = "";
      sfx.correct();
      burstConfetti();
      modal.hidden = true;
      render();
    } catch (err) {
      modalMsg.textContent = `Error: ${err.message}`;
      modalMsg.style.color = "#B91C1C";
    }
  });

  document.getElementById("close-modal-btn").addEventListener("click", () => (modal.hidden = true));

  document.querySelectorAll("[data-template]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tpl = { ...TEMPLATES[btn.dataset.template], id: `custom-${Date.now().toString(36)}` };
      jsonInput.value = JSON.stringify(tpl, null, 2);
      modalMsg.textContent = "Template loaded — edit & click Save Cartridge!";
      modalMsg.style.color = "#065F46";
    });
  });

  const filePicker = document.getElementById("pack-file-picker");
  document.getElementById("pick-file-btn").addEventListener("click", () => filePicker.click());
  filePicker.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (file) jsonInput.value = await file.text();
  });

  document.getElementById("save-pack-btn").addEventListener("click", async () => {
    try {
      const parsed = JSON.parse(jsonInput.value);
      await apiRequest("/packs", { method: "POST", body: JSON.stringify(parsed) });
      const pRes = await apiRequest("/packs");
      state.packs = pRes.packs;
      sfx.correct();
      modal.hidden = true;
      render();
    } catch (err) {
      modalMsg.textContent = `Error: ${err.message}`;
      modalMsg.style.color = "#B91C1C";
    }
  });

  window.addEventListener("popstate", () => {
    applyRouteFromUrl();
  });

  await initBackend();
  await applyRouteFromUrl();
});
