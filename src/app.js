import { sfx } from "./core/audio.js";
import { burstConfetti, triggerStageShake } from "./core/confetti.js";
import { isAnswerMatch } from "./core/matcher.js";
import { getCurrentTier, loadCareer, recordCareerEvent } from "./core/career.js";
import {
  applyRoomAction,
  createInitialRoomState,
  sanitizeRoomForClient,
} from "./core/game-engine.js";

const QUICK_STICKERS = [
  "Workable hai! 🧠",
  "Shakya was faster! ⚡",
  "Pounce khula hai! 🐾",
  "No Googling! 👀",
];

const WARMUP_CARDS = [
  {
    clue: "Before winning two Oscars, this composer played keyboard jingles for Leo Coffee and MRF Tyres in Chennai under his birth name Dileep Kumar—until Mani Ratnam handed him 'Roja' in 1992.",
    hint: "Mozart of Madras",
    answer: "A. R. Rahman",
    aliases: ["AR Rahman", "Rahman"],
  },
  {
    clue: "NASA named the final phase of this spacecraft's mission its 'Grand Finale'—22 dives between Saturn and its rings before plunging into the planet in 2017.",
    hint: "KP's World Cup 2026 winning buzzer",
    answer: "Cassini",
    aliases: ["Cassini Huygens"],
  },
];

const PLAYER_ID = (() => {
  let id = localStorage.getItem("kv_player_uid");
  if (!id) {
    id = "p-" + Math.random().toString(36).slice(2, 10);
    localStorage.setItem("kv_player_uid", id);
  }
  return id;
})();

let PLAYER_NAME = localStorage.getItem("kv_player_name") || "";

const state = {
  view: "play",        // 'play' | 'adda' | 'hof'
  playStep: "entry",   // 'entry' | 'pick_pack' | 'warmup'
  hofTab: "comics",    // 'comics' | 'tournaments' | 'badges' | 'archive'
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
const API_BASE = window.KV_API_BASE || "./api";

async function apiRequest(path, options = {}) {
  if (state.backendMode === "local-fallback") {
    return handleLocalFallback(path, options);
  }
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "content-type": "application/json" },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

async function initBackend() {
  try {
    state.hof = await fetch("./src/data/hall-of-fame.json").then((r) => r.json());
  } catch {
    state.hof = null;
  }

  try {
    const res = await fetch(`${API_BASE}/health`);
    if (!res.ok) throw new Error("No API");
    state.backendMode = "sqlite-api";
    const [pRes, commRes, lbRes] = await Promise.all([
      apiRequest("/packs"),
      apiRequest("/community"),
      apiRequest("/leaderboard"),
    ]);
    state.packs = pRes.packs;
    state.community = commRes;
    state.dbLeaderboard = lbRes;
  } catch {
    state.backendMode = "local-fallback";
    const seed = await fetch("./src/data/seed-packs.json").then((r) => r.json());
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
        displayName: cleanName,
        avatar: "🎤",
        careerXp: profile.careerPoints,
        matchesPlayed: profile.matchesPlayed,
        matchesWon: profile.matchesWon,
        pounceHits: profile.pounceHits,
        badges: profile.unlockedBadges,
      }),
    });
  } catch {}
}

function syncCareerRankPill() {
  const btn = document.getElementById("career-rank-pill");
  if (!btn) return;
  const profile = loadCareer();
  const tier = getCurrentTier(profile.careerPoints, state.hof?.rankTiers || []);
  btn.innerHTML = `${tier.badge} ${profile.careerPoints} XP`;
  btn.title = `${tier.rankTitle} (${profile.careerPoints} XP)`;
}

function showBadgeUnlockToast(badgeIds) {
  if (!badgeIds.length || !state.hof?.achievementBadges) return;
  for (const bid of badgeIds) {
    const b = state.hof.achievementBadges.find((x) => x.id === bid);
    if (!b) continue;
    const el = document.createElement("div");
    el.className = "toast-unlock";
    el.innerHTML = `<div style="font-size:0.72rem; opacity:0.8;">BADGE UNLOCKED</div><div>${b.icon} ${escapeHtml(b.title)}</div>`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }
}

function startShotClockTicker() {
  if (state.clockTimer) clearInterval(state.clockTimer);
  state.clockTimer = setInterval(() => {
    const bar = document.getElementById("shot-clock-fill");
    const deadline = state.room?.board?.shotClockDeadline;
    if (!bar || !deadline) return;
    const remMs = Math.max(0, deadline - Date.now());
    bar.style.width = `${Math.min(100, (remMs / 25000) * 100).toFixed(1)}%`;
  }, 250);
}

function handleLocalFallback(path, options) {
  const method = (options.method || "GET").toUpperCase();
  const body = options.body ? JSON.parse(options.body) : null;
  if (path === "/packs" && method === "GET") return { packs: localFallbackDb.packs };
  if (path === "/community" && method === "GET") return { openLobbies: [], posts: localFallbackDb.posts };
  if (path === "/leaderboard" && method === "GET") return { topPlayers: [], recentMatches: [] };
  if (path === "/rooms" && method === "POST") {
    const pack = localFallbackDb.packs.find((p) => p.id === body.packId);
    const code = "KV" + Math.floor(10 + Math.random() * 89);
    const raw = createInitialRoomState(code, pack, body.hostId, body.hostName);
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
  if (fmt === "buzz_grid") return "5×5 Buzz Grid";
  if (fmt === "pounce_bounce") return "Pounce & Bounce";
  if (fmt === "rapid_buzzer") return "Quick Buzzer";
  return "4-Clue Connect";
}

// ============================================================================
// ROOM ACTIONS & REAL-TIME SYNC
// ============================================================================

async function createRoom(packId) {
  state.view = "play";
  const nameEl = document.getElementById("host-name-field");
  const raw = (nameEl?.value || PLAYER_NAME || "Host").trim() || "Host";
  PLAYER_NAME = raw;
  localStorage.setItem("kv_player_name", raw);

  const res = await apiRequest("/rooms", {
    method: "POST",
    body: JSON.stringify({ packId, hostId: PLAYER_ID, hostName: raw, isPublic: true }),
  });
  sfx.buzz();
  enterRoom(res.room, res.version);
}

async function joinRoomByCode(code, rawName) {
  const cleanCode = code.trim().toUpperCase();
  if (cleanCode.length < 4) return alert("Enter a 4-letter Room Code!");
  const name = (rawName || PLAYER_NAME || "Player").trim() || "Player";
  PLAYER_NAME = name;
  localStorage.setItem("kv_player_name", name);

  const res = await apiRequest(`/rooms/${cleanCode}/action`, {
    method: "POST",
    body: JSON.stringify({ playerId: PLAYER_ID, type: "join", name }),
  });
  sfx.correct();
  enterRoom(res.room, res.version);
}

function enterRoom(roomObj, version) {
  state.view = "play";
  state.room = roomObj;
  state.roomVersion = version;
  state.actingPlayerId = PLAYER_ID;
  const url = new URL(window.location.href);
  url.searchParams.set("room", roomObj.code);
  window.history.replaceState({}, "", url);

  if (state.pollTimer) clearInterval(state.pollTimer);
  if (state.backendMode === "sqlite-api") {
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
  if (ev.includes("buzzed") || ev.includes("Quick Buzzer")) sfx.buzz();
  else if (ev.includes("✅") || ev.includes("🎯") || ev.includes("🔥") || ev.includes("🏆") || ev.includes("👍")) {
    sfx.correct();
    burstConfetti();
  } else if (ev.includes("❌") || ev.includes("💥")) {
    sfx.wrong();
    triggerStageShake();
  } else if (ev.includes("unlocked") || ev.includes("hint")) sfx.reveal();
}

// ============================================================================
// NAVIGATION & RENDER ROUTER
// ============================================================================

async function switchView(nextView) {
  state.view = nextView;
  document.querySelectorAll(".seg-btn").forEach((b) => b.classList.remove("active"));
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

function render() {
  const root = document.getElementById("app-root");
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
// SCREEN 1: CALM, SINGLE-FOCUS HOME SCREEN
// ============================================================================

function renderCleanHome(root) {
  const urlCode = (new URLSearchParams(window.location.search).get("room") || "").toUpperCase().slice(0, 4);

  root.innerHTML = `
    <div class="home-center fade-in">
      <div class="kicker">KVizzing with Kumar Varun &middot; Fan Studio</div>
      <h1 class="home-title">Play live quizzes <span class="serif">with friends.</span></h1>
      <p class="home-sub">Buzzing grids, Pounce &amp; Bounce, and workable clues. Zero login.</p>

      <div class="entry-card">
        <div style="margin-bottom:1rem;">
          <label for="player-stage-name" style="display:block; font-size:0.78rem; font-weight:600; color:var(--ink-secondary); margin-bottom:0.35rem;">
            Your Name
          </label>
          <input id="player-stage-name" class="field" placeholder="e.g. Varun, Shakya, Diya..." value="${escapeHtml(PLAYER_NAME)}" />
        </div>

        <button id="go-host-btn" class="btn btn-gold" type="button" style="width:100%; padding:0.9rem; font-size:1rem;">
          Host a New Game &rarr;
        </button>

        <div class="divider-or">or join a room</div>

        <form id="quick-join-form" style="display:flex; gap:0.55rem;">
          <input id="join-code-input" class="field mono" maxlength="4" placeholder="4-LETTER CODE" value="${escapeHtml(urlCode)}" style="text-transform:uppercase; letter-spacing:0.12em; font-weight:700; text-align:center;" />
          <button id="join-room-btn" class="btn" type="submit" style="min-width:105px;">Join</button>
        </form>
      </div>

      <button id="try-warmup-link" class="subtle-link" type="button">
        Playing solo? Try a quick 30-second warmup clue &rarr;
      </button>
    </div>
  `;

  document.getElementById("go-host-btn").addEventListener("click", () => {
    const val = document.getElementById("player-stage-name").value.trim();
    if (val) {
      PLAYER_NAME = val;
      localStorage.setItem("kv_player_name", val);
    }
    state.playStep = "pick_pack";
    render();
  });

  document.getElementById("quick-join-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("player-stage-name").value.trim();
    const code = document.getElementById("join-code-input").value.trim();
    joinRoomByCode(code, name);
  });

  document.getElementById("try-warmup-link").addEventListener("click", () => {
    state.playStep = "warmup";
    render();
  });
}

// ============================================================================
// SCREEN 1B: FOCUSED SOLO WARMUP CARD
// ============================================================================

function renderSoloWarmup(root) {
  const wCard = WARMUP_CARDS[state.warmupIdx % WARMUP_CARDS.length];
  root.innerHTML = `
    <div style="max-width:560px; margin:3vh auto;" class="fade-in">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1rem;">
        <button id="back-entry-btn" class="btn" type="button" style="padding:0.42rem 0.8rem; font-size:0.84rem;">&larr; Back</button>
        <button id="next-warmup-btn" class="btn" type="button" style="padding:0.42rem 0.8rem; font-size:0.84rem;">Next Clue &#8635;</button>
      </div>

      <div class="question-stage">
        <div class="mono" style="font-size:0.74rem; font-weight:700; color:#8A6500; margin-bottom:0.5rem;">WARMUP FUNDA &middot; WORKABLE HAI!</div>
        <p style="font-size:1.15rem; font-weight:600; line-height:1.55; margin:0 0 1.2rem;">${escapeHtml(wCard.clue)}</p>
        ${state.warmupHint ? `<p style="font-size:0.88rem; color:#8A6500; font-weight:600; margin:0 0 1rem;">Hint: ${escapeHtml(wCard.hint)}</p>` : ""}

        ${
          state.warmupSolved
            ? `<div style="background:#DCFCE7; color:#14532D; padding:0.85rem 1rem; border-radius:11px; font-weight:700;">
                 &#10003; Spot on! Answer: ${escapeHtml(wCard.answer)} (+5 XP)
               </div>`
            : `<form id="warmup-form" style="display:flex; gap:0.5rem; flex-wrap:wrap;">
                 <input id="warmup-ans" class="field" style="flex:1; min-width:170px;" placeholder="Type your guess..." autofocus />
                 <button class="btn btn-gold" type="submit">Check</button>
                 <button id="warmup-hint-btn" class="btn" type="button" style="color:var(--cue-ink); background:#EFECE4;">Hint</button>
               </form>`
        }
      </div>
    </div>
  `;

  document.getElementById("back-entry-btn").addEventListener("click", () => {
    state.playStep = "entry";
    render();
  });
  document.getElementById("next-warmup-btn").addEventListener("click", () => {
    state.warmupIdx = (state.warmupIdx + 1) % WARMUP_CARDS.length;
    state.warmupSolved = false;
    state.warmupHint = false;
    render();
  });
  document.getElementById("warmup-hint-btn")?.addEventListener("click", () => {
    state.warmupHint = true;
    render();
  });
  document.getElementById("warmup-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const guess = document.getElementById("warmup-ans").value;
    if (isAnswerMatch(guess, wCard.answer, wCard.aliases)) {
      state.warmupSolved = true;
      const { newlyUnlocked } = recordCareerEvent({ pointsDelta: 5 });
      syncCareerRankPill();
      showBadgeUnlockToast(newlyUnlocked);
      syncCareerToBackend();
      sfx.correct();
      burstConfetti();
      render();
    } else {
      sfx.wrong();
      triggerStageShake();
    }
  });
}

// ============================================================================
// SCREEN 2: EPISODE PICKER (Revealed Only When Hosting!)
// ============================================================================

function renderEpisodePicker(root) {
  const qFilter = state.packSearch.toLowerCase();
  const visiblePacks = state.packs.filter((p) => {
    const fmtOk = state.formatFilter === "all" || p.format === state.formatFilter;
    const qOk = !qFilter || `${p.title} ${p.description}`.toLowerCase().includes(qFilter);
    return fmtOk && qOk;
  });

  root.innerHTML = `
    <div class="fade-in">
      <div class="section-bar">
        <div style="display:flex; align-items:center; gap:0.75rem; flex-wrap:wrap;">
          <button id="back-home-btn" class="btn" type="button" style="padding:0.45rem 0.85rem; font-size:0.84rem;">&larr; Back</button>
          <h1 class="display" style="margin:0; font-size:1.5rem;">Choose an Episode (${visiblePacks.length})</h1>
        </div>

        <div style="display:flex; align-items:center; gap:0.55rem; flex-wrap:wrap;">
          <input id="host-name-field" class="field" style="width:165px; padding:0.45rem 0.75rem; font-size:0.85rem;" placeholder="Host Name" value="${escapeHtml(PLAYER_NAME || "Host")}" />
          <button id="open-custom-pack-btn" class="btn" type="button" style="padding:0.45rem 0.85rem; font-size:0.84rem;">+ Import JSON</button>
        </div>
      </div>

      <div class="section-bar" style="margin-bottom:1.15rem;">
        <div class="pill-row">
          <button class="filter-pill ${state.formatFilter === "all" ? "active" : ""}" data-fmt="all" type="button">All (${state.packs.length})</button>
          <button class="filter-pill ${state.formatFilter === "buzz_grid" ? "active" : ""}" data-fmt="buzz_grid" type="button">5&times;5 Grid</button>
          <button class="filter-pill ${state.formatFilter === "pounce_bounce" ? "active" : ""}" data-fmt="pounce_bounce" type="button">Pounce &amp; Bounce</button>
          <button class="filter-pill ${state.formatFilter === "rapid_buzzer" ? "active" : ""}" data-fmt="rapid_buzzer" type="button">Quick Buzzer</button>
          <button class="filter-pill ${state.formatFilter === "progressive_connect" ? "active" : ""}" data-fmt="progressive_connect" type="button">4-Clue Connect</button>
        </div>
        <input id="pack-search-input" class="field" style="width:210px; padding:0.42rem 0.75rem; font-size:0.84rem;" placeholder="Search episodes..." value="${escapeHtml(state.packSearch)}" />
      </div>

      <div class="packs-list">
        ${visiblePacks
          .map(
            (p) => `
          <article class="pack-item">
            <div>
              <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; margin-bottom:0.45rem;">
                <span class="fmt-tag">${escapeHtml(p.thumbnail || "🎙️")} ${formatName(p.format)}</span>
                <span class="mono" style="font-size:0.74rem; color:var(--ink-muted);">${p.question_count} Qs</span>
              </div>
              <h3 class="display" style="margin:0 0 0.35rem; font-size:1.08rem;">${escapeHtml(p.title)}</h3>
              <p style="margin:0; font-size:0.85rem; color:var(--ink-secondary);">${escapeHtml(p.description)}</p>
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; padding-top:0.65rem; border-top:1px solid var(--border);">
              <span style="font-size:0.76rem; color:var(--ink-muted);">${escapeHtml(p.source_tag)}</span>
              <button class="btn btn-gold" data-host-pack="${escapeHtml(p.id)}" type="button" style="padding:0.48rem 0.95rem; font-size:0.85rem;">
                Start Room &rarr;
              </button>
            </div>
          </article>`
          )
          .join("")}
      </div>
    </div>
  `;

  document.getElementById("back-home-btn").addEventListener("click", () => {
    state.playStep = "entry";
    render();
  });
  document.getElementById("open-custom-pack-btn").addEventListener("click", () => {
    document.getElementById("pack-modal").hidden = false;
  });
  document.getElementById("pack-search-input")?.addEventListener("input", (e) => {
    state.packSearch = e.target.value;
    const pos = e.target.selectionStart;
    render();
    const inp = document.getElementById("pack-search-input");
    if (inp) {
      inp.focus();
      inp.setSelectionRange(pos, pos);
    }
  });
  root.querySelectorAll("[data-fmt]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.formatFilter = btn.dataset.fmt;
      render();
    });
  });
  root.querySelectorAll("[data-host-pack]").forEach((btn) => {
    btn.addEventListener("click", () => createRoom(btn.dataset.hostPack));
  });
}

// ============================================================================
// GREEN ROOM LOBBY & LIVE GAME STAGE
// ============================================================================

function renderGreenRoom(root, room) {
  const me = room.players.find((p) => p.id === PLAYER_ID);
  const isHost = Boolean(me?.isHost);
  const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${room.code}`;

  root.innerHTML = `
    <div style="max-width:620px; margin:2vh auto;" class="fade-in">
      <div class="entry-card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.6rem;">
          <span class="fmt-tag">${formatName(room.format)}</span>
          <span style="font-size:0.78rem; color:var(--green); font-weight:600;">&#9679; Open in Community Adda</span>
        </div>

        <h1 class="display" style="margin:0 0 1.1rem; font-size:1.45rem;">${escapeHtml(room.packTitle)}</h1>

        <div style="background:var(--bg); border:1px solid var(--border-strong); border-radius:14px; padding:1rem 1.2rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.8rem; margin-bottom:1.25rem;">
          <div>
            <div style="font-size:0.74rem; color:var(--ink-muted); text-transform:uppercase; letter-spacing:0.05em;">Room Code</div>
            <div class="display mono" style="font-size:2rem; font-weight:700; color:var(--gold); letter-spacing:0.15em;">${room.code}</div>
          </div>
          <button id="copy-invite-btn" class="btn" type="button">Copy Invite Link</button>
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem; margin-bottom:0.65rem;">
          <span style="font-size:0.84rem; font-weight:600; color:var(--ink-secondary);">Players (${room.players.length}/8)</span>
          ${
            isHost
              ? `<form id="couch-add-form" style="display:flex; gap:0.4rem;">
                   <input id="couch-friend-input" class="field" style="width:175px; padding:0.38rem 0.65rem; font-size:0.82rem;" placeholder="+ Add local friend" />
                   <button class="btn" type="submit" style="padding:0.38rem 0.7rem; font-size:0.82rem;">Add</button>
                 </form>`
              : ""
          }
        </div>

        <div class="players-strip" style="margin-bottom:1.35rem;">
          ${room.players
            .map(
              (p) => `
            <div class="player-chip">
              <strong style="font-size:0.9rem;">${escapeHtml(p.name)} ${p.isHost ? "👑" : ""}</strong>
              <span style="font-size:0.75rem; color:var(--green);">Ready</span>
            </div>`
            )
            .join("")}
        </div>

        ${
          isHost
            ? `<button id="start-match-btn" class="btn btn-gold" type="button" style="width:100%; padding:0.9rem; font-size:1rem;">Start Game &rarr;</button>`
            : `<p style="text-align:center; color:var(--ink-muted); margin:0; font-size:0.9rem;">Waiting for host to start...</p>`
        }
      </div>
    </div>
  `;

  document.getElementById("copy-invite-btn")?.addEventListener("click", async (e) => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      e.target.textContent = "Copied ✓";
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
    <div class="players-strip">
      ${room.players
        .map((p) => {
          const isActing = isHost && hasCouchPlayers && state.actingPlayerId === p.id;
          const isLeader = topScore > 0 && p.score === topScore;
          return `
            <div class="player-chip ${isActing ? "active-mic" : ""}" data-act-as="${p.id}">
              <span style="font-weight:600; font-size:0.9rem; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                ${isLeader ? "👑 " : ""}${escapeHtml(p.name)}
              </span>
              <span class="score-pill">${p.score}</span>
            </div>`;
        })
        .join("")}
    </div>

    <div class="status-bar">
      <span id="live-event-text">${escapeHtml(room.lastEvent)}</span>
      <div style="display:flex; align-items:center; gap:0.65rem;">
        <button id="toggle-banter-btn" class="subtle-link" type="button" style="margin:0; padding:0; font-size:0.8rem;">
          &#128172; Room Chat (${(room.chat || []).length})
        </button>
        <span class="mono" style="font-size:0.76rem; color:var(--ink-muted);">Code: ${room.code}</span>
      </div>
    </div>
  `;

  if (room.status === "finished") {
    const sorted = [...room.players].sort((a, b) => b.score - a.score);
    root.innerHTML = `
      ${scoreboard}
      <div class="entry-card" style="max-width:540px; margin:2rem auto; text-align:center;">
        <div class="kicker">Episode Complete</div>
        <h2 class="display" style="font-size:1.9rem; margin:0 0 1rem;">&#127942; ${escapeHtml(sorted[0]?.name || "Winner")} (${sorted[0]?.score ?? 0} pts)</h2>
        <div style="display:flex; justify-content:center; gap:0.6rem; flex-wrap:wrap;">
          <button id="back-lobby-btn" class="btn btn-gold" type="button">Play Another Episode</button>
          <button id="view-badges-btn" class="btn" type="button">View My Rank</button>
        </div>
      </div>
    `;
    document.getElementById("back-lobby-btn")?.addEventListener("click", exitRoom);
    document.getElementById("view-badges-btn")?.addEventListener("click", () => {
      state.hofTab = "badges";
      switchView("hof");
    });
    return;
  }

  const disp = room.board?.lastDisputed;
  const overrideBanner =
    isHost && disp
      ? `<div style="background:var(--gold-soft); border:1px solid var(--gold); border-radius:12px; padding:0.65rem 1rem; margin-bottom:1rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem; font-size:0.88rem;">
           <span>${escapeHtml(disp.playerName)} answered <strong>"${escapeHtml(disp.typedAnswer)}"</strong> — close enough?</span>
           <button id="host-override-btn" class="btn btn-gold" type="button" style="padding:0.38rem 0.8rem; font-size:0.82rem;">
             &#128077; KV: "I'll Give It To You!" (+${disp.awardPoints})
           </button>
         </div>`
      : "";

  let stageHtml = "";
  if (room.format === "buzz_grid") stageHtml = renderBuzzGridStage(room, isHost);
  else if (room.format === "pounce_bounce") stageHtml = renderPounceStage(room, isHost);
  else if (room.format === "rapid_buzzer") stageHtml = renderRapidBuzzerStage(room, isHost);
  else stageHtml = renderConnectStage(room, isHost);

  const banterDrawer = state.showBanter
    ? `<div class="panel-card" style="margin-top:1rem;">
         <div style="max-height:120px; overflow-y:auto; font-size:0.84rem; margin-bottom:0.6rem; display:flex; flex-direction:column; gap:0.3rem;">
           ${(room.chat || []).map((m) => `<div><strong style="color:var(--gold);">${escapeHtml(m.sender)}:</strong> ${escapeHtml(m.text)}</div>`).join("")}
         </div>
         <div style="display:flex; gap:0.35rem; flex-wrap:wrap; margin-bottom:0.5rem;">
           ${QUICK_STICKERS.map((st) => `<button class="filter-pill" data-sticker="${escapeHtml(st)}" type="button" style="font-size:0.75rem; padding:0.25rem 0.6rem;">${escapeHtml(st)}</button>`).join("")}
         </div>
         <form id="chat-form" style="display:flex; gap:0.45rem;">
           <input id="chat-input" class="field" style="flex:1; padding:0.45rem 0.75rem; font-size:0.85rem;" placeholder="Send message..." />
           <button class="btn" type="submit" style="padding:0.45rem 0.85rem;">Send</button>
         </form>
       </div>`
    : "";

  root.innerHTML = scoreboard + overrideBanner + stageHtml + banterDrawer;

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
  return `<div class="shot-clock"><div id="shot-clock-fill" class="shot-clock-fill" style="width:100%;"></div></div>`;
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
      <div class="question-stage">
        ${renderShotClock(b)}
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.7rem;">
          <span class="mono" style="font-size:0.76rem; font-weight:700; color:#8A6500;">
            ${escapeHtml(b.activeCell.categoryTitle)} &middot; +${b.activeCell.points} / -${penalty} pts
          </span>
          ${isHost ? `<button id="skip-q-btn" class="btn" type="button" style="padding:0.32rem 0.7rem; font-size:0.78rem; background:#EFECE4; color:#161321;">Skip &amp; Reveal</button>` : ""}
        </div>
        <p style="font-size:1.22rem; font-weight:600; line-height:1.5; margin:0 0 1.2rem;">${escapeHtml(b.activeCell.clue)}</p>

        ${
          !b.buzzerPlayerId
            ? `<button id="buzz-btn" class="buzzer-circle" type="button" ${alreadyTried ? "disabled" : ""}>
                 <span>${alreadyTried ? "Locked" : "BUZZ"}</span>
                 <span style="font-size:0.72rem; font-weight:500; opacity:0.85;">${alreadyTried ? "Wait for steal" : "Spacebar"}</span>
               </button>`
            : b.buzzerPlayerId === actorId
            ? `<form id="answer-form" style="display:flex; gap:0.55rem; flex-wrap:wrap;">
                 <input id="answer-input" class="field" style="flex:1; min-width:200px;" placeholder="Your answer..." autofocus />
                 <button class="btn btn-gold" type="submit">Submit</button>
               </form>`
            : `<p style="margin:0; font-weight:700; color:#8A6500;">&#128276; ${escapeHtml(buzzerPlayer?.name)} buzzed in!</p>`
        }
      </div>
    `;
  } else if (b.lastVideoUrl && b.revealedAnswer) {
    activeCue = `
      <div style="margin-bottom:0.85rem; text-align:right;">
        <a href="${escapeHtml(b.lastVideoUrl)}" target="_blank" rel="noopener" style="color:var(--gold); font-size:0.82rem; font-weight:600; text-decoration:none;">
          &#9654; Watch "${escapeHtml(b.revealedAnswer)}" clip on KV's YouTube &nearr;
        </a>
      </div>`;
  }

  const headers = b.categories.map((c) => `<div class="cat-cell">${escapeHtml(c.title)}</div>`).join("");
  const cells = b.cells
    .flat()
    .map((cell) => {
      if (cell.status === "solved") return `<button class="pt-cell solved" disabled>&#10003; ${escapeHtml(cell.winnerName || "")}</button>`;
      if (cell.status === "skipped") return `<button class="pt-cell skipped" disabled>&mdash;</button>`;
      return `<button class="pt-cell" data-cell="${cell.row},${cell.col}" ${b.activeCell ? "disabled" : ""}>${cell.points}</button>`;
    })
    .join("");

  return `${activeCue}<div class="grid-wrap"><div class="jeopardy-grid">${headers}${cells}</div></div>`;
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
        <div style="background:#F3EFE4; padding:0.9rem 1rem; border-radius:11px; font-size:0.92rem;">
          <strong>Direct is on you (${escapeHtml(directPlayer?.name)}).</strong> Other players are deciding whether to Pounce (+10 / -5)...
          ${isHost ? `<div style="margin-top:0.65rem;"><button id="close-pounce-btn" class="btn btn-gold" type="button">Close Pounce &rarr; Go Direct</button></div>` : ""}
        </div>`;
    } else if (myPounce) {
      controls = `
        <div style="background:#F3EFE4; padding:0.85rem 1rem; border-radius:11px; font-size:0.9rem;">
          ${myPounce.passed ? "Passed on Pounce." : `Secret Pounce locked ("${escapeHtml(myPounce.answer)}").`}
          ${isHost ? `<button id="close-pounce-btn" class="btn" type="button" style="margin-left:0.6rem; background:#FFF; color:#161321;">Close Pounce</button>` : ""}
        </div>`;
    } else {
      controls = `
        <form id="pounce-form" style="display:flex; gap:0.5rem; flex-wrap:wrap;">
          <input id="pounce-input" class="field" style="flex:1; min-width:200px;" placeholder="Secret Pounce (+10 right / -5 wrong)..." />
          <button class="btn btn-gold" type="submit">Lock Pounce</button>
          <button id="pass-pounce-btn" class="btn" type="button" style="background:#EFECE4; color:#161321;">Pass</button>
        </form>`;
    }
  } else if (b.phase === "direct_bounce") {
    if (turnPlayer?.id === actorId) {
      controls = `
        <div style="font-size:0.85rem; font-weight:700; color:#8A6500; margin-bottom:0.5rem;">
          On Mic (${turnPlayer.id === b.directPlayerId ? "Direct" : "Bounce"} &middot; +${activePts} pts, 0 penalty): ${escapeHtml(turnPlayer.name)}
        </div>
        <form id="bounce-form" style="display:flex; gap:0.5rem; flex-wrap:wrap;">
          <input id="bounce-input" class="field" style="flex:1; min-width:200px;" placeholder="Type your answer..." autofocus />
          <button class="btn btn-gold" type="submit">Submit</button>
          <button id="pass-bounce-btn" class="btn" type="button" style="background:#EFECE4; color:#161321;">Pass &rarr;</button>
        </form>`;
    } else {
      controls = `<p style="margin:0; font-weight:600; color:#57534E;">Waiting for ${escapeHtml(turnPlayer?.name)} (+${activePts} pts)...</p>`;
    }
  } else {
    controls = `
      <div style="background:#DCFCE7; color:#14532D; padding:1rem; border-radius:12px; margin-bottom:0.9rem;">
        <div style="font-size:1.25rem; font-weight:800; margin-bottom:0.35rem;">Answer: ${escapeHtml(b.revealedAnswer)}</div>
        ${b.resolutionLog.map((l) => `<div style="font-size:0.84rem;">&bull; ${escapeHtml(l)}</div>`).join("")}
      </div>
      <div style="display:flex; gap:0.6rem; flex-wrap:wrap;">
        ${isHost ? `<button id="next-q-btn" class="btn btn-gold" type="button">Next Question &rarr;</button>` : ""}
        ${b.videoUrl ? `<a href="${escapeHtml(b.videoUrl)}" target="_blank" rel="noopener" class="btn" style="text-decoration:none; background:#EFECE4; color:#161321;">&#9654; Watch on YouTube</a>` : ""}
      </div>
    `;
  }

  return `
    <div class="question-stage">
      ${renderShotClock(b)}
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.65rem;">
        <span class="mono" style="font-size:0.75rem; font-weight:700; color:#8A6500;">
          Question ${b.qIndex + 1} of ${b.totalQuestions} &middot; Direct: ${escapeHtml(directPlayer?.name || "")}
        </span>
        ${isHost && b.fundaHint && !b.hintShown && b.phase !== "resolved" ? `<button id="show-hint-btn" class="btn" type="button" style="padding:0.3rem 0.7rem; font-size:0.78rem; background:#EFECE4; color:#161321;">Show Hint</button>` : ""}
      </div>
      <p style="font-size:1.18rem; font-weight:600; line-height:1.55; margin:0 0 1.15rem;">${escapeHtml(b.clue)}</p>
      ${b.hintShown && b.fundaHint ? `<p style="font-size:0.86rem; color:#8A6500; font-weight:600; margin:0 0 1rem;">Hint: ${escapeHtml(b.fundaHint)}</p>` : ""}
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
    <div class="question-stage">
      ${renderShotClock(b)}
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.65rem;">
        <span class="mono" style="font-size:0.75rem; font-weight:700; color:#8A6500;">
          Quick Buzzer ${b.qIndex + 1}/${b.totalQuestions} &middot; +${b.points} / -${b.wrongPenalty} pts
        </span>
        ${isHost && b.phase === "active" ? `<button id="skip-q-btn" class="btn" type="button" style="padding:0.3rem 0.7rem; font-size:0.78rem; background:#EFECE4; color:#161321;">Reveal</button>` : ""}
      </div>
      <p style="font-size:1.2rem; font-weight:600; line-height:1.52; margin:0 0 1.15rem;">${escapeHtml(b.clue)}</p>
      ${
        b.phase === "resolved"
          ? `<div style="background:#DCFCE7; color:#14532D; padding:1rem; border-radius:12px; margin-bottom:0.9rem; font-size:1.2rem; font-weight:800;">
               Answer: ${escapeHtml(b.revealedAnswer)}
             </div>
             <div style="display:flex; gap:0.6rem;">
               ${isHost ? `<button id="next-q-btn" class="btn btn-gold" type="button">Next &rarr;</button>` : ""}
               ${b.videoUrl ? `<a href="${escapeHtml(b.videoUrl)}" target="_blank" rel="noopener" class="btn" style="text-decoration:none; background:#EFECE4; color:#161321;">&#9654; Watch Clip</a>` : ""}
             </div>`
          : !b.buzzerPlayerId
          ? `<button id="buzz-btn" class="buzzer-circle" type="button" ${alreadyTried ? "disabled" : ""}>
               <span>${alreadyTried ? "Locked" : "BUZZ"}</span>
               <span style="font-size:0.72rem; font-weight:500;">Spacebar</span>
             </button>`
          : b.buzzerPlayerId === actorId
          ? `<form id="answer-form" style="display:flex; gap:0.5rem;">
               <input id="answer-input" class="field" style="flex:1;" placeholder="Your answer..." autofocus />
               <button class="btn btn-gold" type="submit">Submit</button>
             </form>`
          : `<p style="font-weight:700; color:#8A6500;">&#9889; ${escapeHtml(buzzerPlayer?.name)} buzzed in!</p>`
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
    <div class="question-stage">
      ${renderShotClock(b)}
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.8rem;">
        <span class="mono" style="font-size:0.75rem; font-weight:700; color:#8A6500;">
          Connect ${b.roundIdx + 1}/${b.totalRounds} &middot; Worth +${b.currentPoints} pts
        </span>
        <div style="display:flex; gap:0.4rem;">
          ${b.phase === "active" && b.revealedCount < 4 && !b.buzzerPlayerId ? `<button id="reveal-clue-btn" class="btn btn-gold" type="button" style="padding:0.32rem 0.75rem; font-size:0.8rem;">Next Clue &rarr;</button>` : ""}
          ${isHost && b.phase === "active" ? `<button id="skip-q-btn" class="btn" type="button" style="padding:0.32rem 0.7rem; font-size:0.8rem; background:#EFECE4; color:#161321;">Reveal</button>` : ""}
        </div>
      </div>

      ${b.visibleClues.map((c) => `<div style="background:#F3EFE4; padding:0.7rem 0.95rem; border-radius:10px; margin-bottom:0.5rem; font-weight:600;">${escapeHtml(c)}</div>`).join("")}
      <p style="font-weight:700; margin:0.8rem 0;">${escapeHtml(b.prompt)}</p>

      ${
        b.phase === "resolved"
          ? `<div style="background:#DCFCE7; color:#14532D; padding:1rem; border-radius:12px; margin-bottom:0.9rem;">
               <div style="font-size:1.2rem; font-weight:800;">Connection: ${escapeHtml(b.revealedAnswer)}</div>
               ${b.explanation ? `<div style="font-size:0.86rem; margin-top:0.25rem;">${escapeHtml(b.explanation)}</div>` : ""}
             </div>
             ${isHost ? `<button id="next-q-btn" class="btn btn-gold" type="button">Next Connect &rarr;</button>` : ""}`
          : !b.buzzerPlayerId
          ? `<button id="buzz-btn" class="buzzer-circle" type="button" ${alreadyTried ? "disabled" : ""}>
               <span>+${b.currentPoints}</span>
               <span style="font-size:0.72rem;">BUZZ</span>
             </button>`
          : b.buzzerPlayerId === actorId
          ? `<form id="answer-form" style="display:flex; gap:0.5rem;">
               <input id="answer-input" class="field" style="flex:1;" placeholder="What connects them?" autofocus />
               <button class="btn btn-gold" type="submit">Submit</button>
             </form>`
          : `<p style="font-weight:700; color:#8A6500;">&#128276; ${escapeHtml(buzzerPlayer?.name)} is answering...</p>`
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
  document.getElementById("buzz-btn")?.addEventListener("click", () => sendAction("buzz"));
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
  if (state.pollTimer) clearInterval(state.pollTimer);
  state.room = null;
  const url = new URL(window.location.href);
  url.searchParams.delete("room");
  window.history.replaceState({}, "", url);
  switchView("play");
}

// ============================================================================
// COMMUNITY ADDA (Clean Feed + Collapsible Composer)
// ============================================================================

function renderCommunityAdda(root) {
  const profile = loadCareer();
  const tier = getCurrentTier(profile.careerPoints, state.hof?.rankTiers || []);
  const lobbies = state.community.openLobbies || [];
  const posts = state.community.posts || [];

  root.innerHTML = `
    <div style="max-width:680px; margin:0 auto;" class="fade-in">
      <div class="section-bar">
        <div>
          <h1 class="display" style="margin:0; font-size:1.6rem;">KVizzers Adda</h1>
          <p style="margin:0.15rem 0 0; font-size:0.88rem; color:var(--ink-secondary);">Solve fan clues (+10 XP) or drop your own workable question.</p>
        </div>
        <button id="toggle-composer-btn" class="btn btn-gold" type="button">
          ${state.showComposer ? "Close" : "+ Drop a Clue / Post"}
        </button>
      </div>

      ${
        lobbies.length > 0
          ? `<div class="panel-card" style="border-color:var(--gold); margin-bottom:1.25rem;">
               <div style="font-size:0.76rem; font-weight:700; color:var(--gold); text-transform:uppercase; margin-bottom:0.5rem;">Live Open Rooms (${lobbies.length})</div>
               ${lobbies
                 .map(
                   (l) => `
                 <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; padding:0.4rem 0;">
                   <div>
                     <strong>${escapeHtml(l.packTitle)}</strong>
                     <span style="font-size:0.8rem; color:var(--ink-muted); display:block;">Room ${escapeHtml(l.code)} &middot; Host: ${escapeHtml(l.hostName)} (${l.playerCount}/8)</span>
                   </div>
                   <button class="btn btn-green" data-hop-room="${escapeHtml(l.code)}" type="button" style="padding:0.42rem 0.85rem; font-size:0.84rem;">Join &rarr;</button>
                 </div>`
                 )
                 .join("")}
             </div>`
          : ""
      }

      ${
        state.showComposer
          ? `<div class="entry-card" style="margin-bottom:1.35rem;">
               <div class="pill-row" style="margin-bottom:0.9rem;">
                 <button class="filter-pill ${state.composerKind === "funda_clue" ? "active" : ""}" data-ckind="funda_clue" type="button">Playable Funda Clue</button>
                 <button class="filter-pill ${state.composerKind === "discussion" ? "active" : ""}" data-ckind="discussion" type="button">Discussion</button>
               </div>
               <form id="adda-post-form" style="display:flex; flex-direction:column; gap:0.65rem;">
                 <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.5rem;">
                   <input id="post-author" class="field" placeholder="Your Name" value="${escapeHtml(PLAYER_NAME || "Kvizzer")}" required />
                   <input id="post-tag" class="field" placeholder="#Topic" value="#WorkableHai" />
                 </div>
                 <input id="post-title" class="field" placeholder="${state.composerKind === "funda_clue" ? "Clue Title" : "Discussion Title"}" required />
                 <textarea id="post-body" class="field" rows="3" placeholder="${state.composerKind === "funda_clue" ? "Write your workable clue..." : "Share a favourite episode moment..."}" required></textarea>
                 ${
                   state.composerKind === "funda_clue"
                     ? `<input id="post-hint" class="field" placeholder="Optional Hint" />
                        <input id="post-answer" class="field" placeholder="Answer (hidden on server & added to Community Pack)" required />`
                     : ""
                 }
                 <button class="btn btn-gold" type="submit">Publish</button>
               </form>
             </div>`
          : ""
      }

      ${posts
        .map((post) => {
          const solvedAns = state.solvedPostAnswers[post.id];
          return `
            <article class="panel-card">
              <div style="display:flex; justify-content:space-between; font-size:0.8rem; color:var(--ink-muted); margin-bottom:0.4rem;">
                <span><strong style="color:var(--ink);">${escapeHtml(post.author_name)}</strong> &middot; ${escapeHtml(post.author_rank)}</span>
                <span style="color:var(--gold);">${escapeHtml(post.topic_tag)}</span>
              </div>
              <h3 class="display" style="margin:0 0 0.4rem; font-size:1.12rem;">${escapeHtml(post.title)}</h3>
              <p style="margin:0 0 0.85rem; color:var(--ink-secondary); font-size:0.94rem;">${escapeHtml(post.body)}</p>

              ${
                post.kind === "funda_clue"
                  ? solvedAns
                    ? `<div style="background:var(--green-soft); color:var(--green); padding:0.65rem 0.9rem; border-radius:10px; font-weight:700; margin-bottom:0.75rem;">
                         &#10003; Cracked: ${escapeHtml(solvedAns)} (+10 XP)
                       </div>`
                    : `<form class="solve-clue-form" data-post-id="${post.id}" style="display:flex; gap:0.45rem; margin-bottom:0.75rem;">
                         <input class="field" style="flex:1; padding:0.5rem 0.75rem; font-size:0.86rem;" placeholder="${post.funda_hint ? "Hint: " + escapeHtml(post.funda_hint) : "Guess the answer (+10 XP)..."}" required />
                         <button class="btn btn-gold" type="submit" style="padding:0.5rem 0.9rem; font-size:0.84rem;">Check</button>
                       </form>`
                  : ""
              }

              <div style="display:flex; gap:0.4rem; flex-wrap:wrap; font-size:0.8rem;">
                <button class="filter-pill" data-react="${post.id}:fire" type="button">&#128293; ${post.fire_count}</button>
                <button class="filter-pill" data-react="${post.id}:laugh" type="button">&#128514; ${post.laugh_count}</button>
                <button class="filter-pill" data-react="${post.id}:brain" type="button">&#129504; ${post.brain_count}</button>
                ${post.kind === "funda_clue" ? `<span style="color:var(--ink-muted); align-self:center; margin-left:0.3rem; font-size:0.78rem;">${post.solve_count} solved</span>` : ""}
              </div>

              ${
                (post.replies || []).length > 0
                  ? `<div style="margin-top:0.75rem; padding-top:0.65rem; border-top:1px solid var(--border); font-size:0.83rem; color:var(--ink-secondary);">
                       ${post.replies.map((r) => `<div style="margin-bottom:0.25rem;"><strong style="color:var(--ink);">${escapeHtml(r.author_name)}:</strong> ${escapeHtml(r.body)}</div>`).join("")}
                     </div>`
                  : ""
              }
            </article>`;
        })
        .join("")}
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
        authorName: author,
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
        body: JSON.stringify({ reaction }),
      });
      await switchView("adda");
    });
  });
}

// ============================================================================
// HALL OF FAME (Clean Sub-Tabs Instead of a 9,000px Wall!)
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
    tabBody = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1rem; flex-wrap:wrap; gap:0.5rem;">
        <span style="color:var(--ink-secondary); font-size:0.9rem;">Mined across 844 channel videos &amp; 21 editions</span>
        <div class="pill-row">
          <button class="filter-pill ${state.comicSort === "titles" ? "active" : ""}" data-csort="titles" type="button">Most Titles</button>
          <button class="filter-pill ${state.comicSort === "episodes" ? "active" : ""}" data-csort="episodes" type="button">Most Appearances</button>
        </div>
      </div>
      <div class="packs-list">
        ${sorted
          .map(
            (c, i) => `
          <div class="panel-card" style="margin:0; display:flex; justify-content:space-between; align-items:center; gap:0.75rem;">
            <div>
              <div style="font-weight:700; font-size:0.98rem;">
                #${i + 1} ${c.icon} ${escapeHtml(c.name)}
                ${c.titlesWon > 0 ? `<span class="fmt-tag" style="margin-left:0.35rem;">🏆 ${c.titlesWon}x</span>` : ""}
              </div>
              <div style="font-size:0.8rem; color:var(--ink-muted); margin-top:0.2rem;">${escapeHtml(c.archetype)}</div>
            </div>
            <div style="text-align:right; flex-shrink:0;" class="mono">
              <div style="font-weight:700; color:var(--gold);">${c.episodesPlayed} Eps</div>
              <div style="font-size:0.74rem; color:var(--ink-muted);">${c.finalsReached} Finals</div>
            </div>
          </div>`
          )
          .join("")}
      </div>
    `;
  } else if (state.hofTab === "tournaments") {
    tabBody = `
      <div class="packs-list">
        ${hof.tournaments
          .map(
            (t) => `
          <div class="panel-card" style="margin:0;">
            <div style="display:flex; justify-content:space-between; font-size:0.76rem; color:var(--ink-muted); margin-bottom:0.3rem;">
              <span>${escapeHtml(t.year)} &middot; ${escapeHtml(t.format)}</span>
              <a href="https://youtu.be/${escapeHtml(t.videoId)}" target="_blank" rel="noopener" style="color:var(--gold); text-decoration:none; font-weight:600;">Watch &nearr;</a>
            </div>
            <div class="display" style="font-weight:700; font-size:1.05rem; margin-bottom:0.4rem;">${escapeHtml(t.edition)}</div>
            <div style="color:var(--gold); font-weight:700; font-size:0.9rem; margin-bottom:0.3rem;">&#127942; ${escapeHtml(t.winner)}</div>
            <div style="font-size:0.8rem; color:var(--ink-secondary);">Finalists: ${escapeHtml(t.finalists.join(", "))}</div>
          </div>`
          )
          .join("")}
      </div>
    `;
  } else if (state.hofTab === "badges") {
    const dbTop = state.dbLeaderboard.topPlayers || [];
    tabBody = `
      <div class="entry-card" style="margin-bottom:1.25rem;">
        <div class="kicker">Your Panelist Rank</div>
        <h2 class="display" style="margin:0 0 0.3rem; font-size:1.6rem;">${tier.badge} ${escapeHtml(tier.rankTitle)} (${profile.careerPoints} XP)</h2>
        <p style="margin:0 0 1rem; color:var(--ink-secondary); font-size:0.9rem;">${escapeHtml(tier.perk || "")}</p>
        <div class="packs-list">
          ${hof.achievementBadges
            .map((b) => {
              const ok = profile.unlockedBadges.includes(b.id);
              return `<div style="padding:0.75rem; border-radius:11px; border:1px solid var(--border); opacity:${ok ? "1" : "0.45"}; display:flex; gap:0.65rem; align-items:center;">
                <span style="font-size:1.5rem;">${b.icon}</span>
                <div>
                  <div style="font-weight:700; font-size:0.88rem;">${escapeHtml(b.title)} ${ok ? "✓" : ""}</div>
                  <div style="font-size:0.76rem; color:var(--ink-muted);">${escapeHtml(b.desc)}</div>
                </div>
              </div>`;
            })
            .join("")}
        </div>
      </div>
      ${
        dbTop.length > 0
          ? `<div class="panel-card">
               <div class="kicker" style="margin-bottom:0.6rem;">LIVE COMMUNITY KVIZZERS STANDINGS</div>
               ${dbTop
                 .slice(0, 10)
                 .map(
                   (pl, idx) => `<div style="display:flex; justify-content:space-between; padding:0.4rem 0; border-bottom:1px solid var(--border); font-size:0.88rem;">
                     <span>#${idx + 1} <strong>${escapeHtml(pl.display_name)}</strong></span>
                     <span class="mono" style="color:var(--gold);">${pl.career_xp} XP</span>
                   </div>`
                 )
                 .join("")}
             </div>`
          : ""
      }
    `;
  } else {
    tabBody = `
      <form id="corpus-search-form" style="display:flex; gap:0.5rem; margin-bottom:1.1rem;">
        <input id="corpus-q-input" class="field" style="flex:1;" placeholder="Search 520 episodes (e.g. Movies, BizTech, Rohan, World Cup)..." value="${escapeHtml(state.corpusQuery)}" />
        <button class="btn btn-gold" type="submit">Search</button>
      </form>
      <div class="packs-list">
        ${state.corpusResults
          .slice(0, 14)
          .map(
            (ep) => `
          <a href="https://youtu.be/${escapeHtml(ep.video_id)}" target="_blank" rel="noopener" class="panel-card" style="margin:0; text-decoration:none; color:inherit; display:block;">
            <div style="font-size:0.74rem; color:var(--gold); font-weight:600;">${escapeHtml(ep.playlist_title)} &middot; ${Math.round((ep.duration_sec || 0) / 60)}m</div>
            <div style="font-weight:700; margin:0.2rem 0;">${escapeHtml(ep.title)}</div>
            <div style="font-size:0.78rem; color:var(--ink-muted);">${(ep.view_count || 0).toLocaleString()} views &nearr;</div>
          </a>`
          )
          .join("")}
      </div>
    `;
  }

  root.innerHTML = `
    <div class="fade-in">
      <div class="section-bar">
        <h1 class="display" style="margin:0; font-size:1.6rem;">Hall of Fame</h1>
        <div class="pill-row">
          <button class="filter-pill ${state.hofTab === "comics" ? "active" : ""}" data-htab="comics" type="button">Comedians (24)</button>
          <button class="filter-pill ${state.hofTab === "tournaments" ? "active" : ""}" data-htab="tournaments" type="button">Tournaments (${hof.tournaments.length})</button>
          <button class="filter-pill ${state.hofTab === "badges" ? "active" : ""}" data-htab="badges" type="button">My Rank &amp; Badges</button>
          <button class="filter-pill ${state.hofTab === "archive" ? "active" : ""}" data-htab="archive" type="button">Episode Archive</button>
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
  document.getElementById("corpus-search-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    state.corpusQuery = document.getElementById("corpus-q-input").value.trim();
    const res = await fetch(`${API_BASE}/corpus?q=${encodeURIComponent(state.corpusQuery)}`).then((r) => r.json());
    state.corpusResults = res.episodes || [];
    render();
  });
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
  document.getElementById("nav-play-btn").addEventListener("click", () => switchView("play"));
  document.getElementById("nav-adda-btn").addEventListener("click", () => switchView("adda"));
  document.getElementById("nav-hof-btn").addEventListener("click", () => switchView("hof"));
  document.getElementById("career-rank-pill").addEventListener("click", () => {
    state.hofTab = "badges";
    switchView("hof");
  });

  const soundBtn = document.getElementById("sound-toggle-btn");
  soundBtn.addEventListener("click", () => {
    sfx.muted = !sfx.muted;
    soundBtn.innerHTML = sfx.muted ? "&#128263;" : "&#128266;";
  });

  const modal = document.getElementById("pack-modal");
  const jsonInput = document.getElementById("pack-json-input");
  const modalMsg = document.getElementById("pack-modal-msg");
  document.getElementById("close-modal-btn").addEventListener("click", () => (modal.hidden = true));

  document.querySelectorAll("[data-template]").forEach((btn) => {
    btn.addEventListener("click", () => {
      jsonInput.value = JSON.stringify(TEMPLATES[btn.dataset.template], null, 2);
      modalMsg.textContent = "Template loaded — edit & click Save Episode.";
      modalMsg.style.color = "var(--ink-secondary)";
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
      modalMsg.style.color = "var(--red)";
    }
  });

  await initBackend();
  render();
});
