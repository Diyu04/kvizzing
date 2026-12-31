import { sfx } from "./core/audio.js";
import { burstConfetti, triggerStageShake } from "./core/confetti.js";
import { isAnswerMatch } from "./core/matcher.js";
import {
  getCurrentTier,
  loadCareer,
  recordCareerEvent,
} from "./core/career.js";
import {
  applyRoomAction,
  createInitialRoomState,
  sanitizeRoomForClient,
} from "./core/game-engine.js";

const AVATARS = ["🎤", "🤓", "🎲", "☕", "🏏", "🎬", "🦊", "🌶️"];

const WARMUP_CARDS = [
  {
    tag: "WARMUP FUNDA #01 · WORKABLE HAI!",
    clue: "Before winning two Oscars, this composer played keyboard jingles for Leo Coffee and MRF Tyres in Chennai under his birth name Dileep Kumar—until Mani Ratnam handed him 'Roja' in 1992.",
    hint: "Mozart of Madras!",
    answer: "A. R. Rahman",
    aliases: ["AR Rahman", "Rahman"],
  },
  {
    tag: "WARMUP FUNDA #02 · WORLD CUP 2026 FINALE CLUE!",
    clue: "NASA officially named the last phase of this spacecraft's mission its 'Grand Finale'. In 2017, after 22 daring dives between Saturn and its rings, it plunged into the planet so it could never contaminate its moons.",
    hint: "KP buzzed in 0.8 seconds to win World Cup 2026 on this!",
    answer: "Cassini",
    aliases: ["Cassini Huygens"],
  },
  {
    tag: "WARMUP FUNDA #03 · 1-CLUE CONNECT",
    clue: "Blue Ribbon Sports (1964), BackRub (1996), and Cadabra (1994) were the original birth names of which three everyday giants?",
    hint: "Swoosh, Search, Prime!",
    answer: "Nike Google Amazon",
    aliases: ["Nike, Google, Amazon", "Original company names"],
  },
];

const PLAYER_ID = (() => {
  let id = sessionStorage.getItem("kv_player_id");
  if (!id) {
    id = "p-" + Math.random().toString(36).slice(2, 10);
    sessionStorage.setItem("kv_player_id", id);
  }
  return id;
})();

let PLAYER_NAME = localStorage.getItem("kv_player_name") || "";
let PLAYER_AVATAR = localStorage.getItem("kv_player_avatar") || "🎤";

const state = {
  view: "play", // 'play' | 'hof'
  backendMode: "checking",
  packs: [],
  hof: null,
  comicSort: "titles", // 'titles' | 'episodes' | 'finals'
  corpusQuery: "",
  corpusResults: [],
  formatFilter: "all",
  warmupIdx: 0,
  warmupSolved: false,
  warmupHint: false,
  room: null,
  roomVersion: 0,
  actingPlayerId: PLAYER_ID,
  pollTimer: null,
  recordedFinishForRoom: null,
};

const localFallbackDb = { packs: [], rooms: new Map() };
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
  const pill = document.getElementById("db-status-pill");
  try {
    state.hof = await fetch("./src/data/hall-of-fame.json").then((r) => r.json());
  } catch {
    state.hof = null;
  }

  try {
    const res = await fetch(`${API_BASE}/health`);
    if (!res.ok) throw new Error("No API");
    const info = await res.json();
    state.backendMode = "sqlite-api";
    const pRes = await apiRequest("/packs");
    state.packs = pRes.packs;
    pill.textContent = `ON AIR · ${info.packsInDb} PACKS · 759 TRANSCRIPTS`;
    // Preload top corpus episodes for the Archive search
    const cRes = await fetch(`${API_BASE}/corpus`).then((r) => r.json()).catch(() => null);
    if (cRes?.episodes) state.corpusResults = cRes.episodes;
  } catch {
    state.backendMode = "local-fallback";
    const seed = await fetch("./src/data/seed-packs.json").then((r) => r.json());
    const custom = JSON.parse(localStorage.getItem("kv_custom_packs") || "[]");
    localFallbackDb.packs = [...seed, ...custom];
    state.packs = localFallbackDb.packs;
    pill.textContent = `STUDIO · ${state.packs.length} PACKS · 759 TRANSCRIPTS`;
  }
  syncCareerRankPill();
}

function syncCareerRankPill() {
  const btn = document.getElementById("career-rank-pill");
  if (!btn) return;
  const profile = loadCareer();
  const tier = getCurrentTier(profile.careerPoints, state.hof?.rankTiers || []);
  btn.innerHTML = `${tier.badge} ${escapeHtml(tier.rankTitle.replace(/^The\s+/, ""))} &middot; ${profile.careerPoints} XP`;
}

function showBadgeUnlockToast(badgeIds) {
  if (!badgeIds.length || !state.hof?.achievementBadges) return;
  for (const bid of badgeIds) {
    const b = state.hof.achievementBadges.find((x) => x.id === bid);
    if (!b) continue;
    const el = document.createElement("div");
    el.className = "toast-unlock";
    el.innerHTML = `<div style="font-size:0.74rem; color:var(--coral);">NEW KVIZZING BADGE UNLOCKED!</div><div style="font-size:1.05rem;">${b.icon} ${escapeHtml(b.title)}</div>`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3800);
  }
}

function handleLocalFallback(path, options) {
  const method = (options.method || "GET").toUpperCase();
  const body = options.body ? JSON.parse(options.body) : null;

  if (path === "/packs" && method === "GET") return { packs: localFallbackDb.packs };
  if (path === "/packs" && method === "POST") {
    const idx = localFallbackDb.packs.findIndex((p) => p.id === body.id);
    if (idx >= 0) localFallbackDb.packs[idx] = body;
    else localFallbackDb.packs.push(body);
    const custom = JSON.parse(localStorage.getItem("kv_custom_packs") || "[]");
    custom.push(body);
    localStorage.setItem("kv_custom_packs", JSON.stringify(custom));
    return { ok: true, id: body.id };
  }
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
    if (!entry) throw new Error("Room not found");
    entry.state = applyRoomAction(entry.state, body.playerId, body);
    entry.version += 1;
    return { version: entry.version, room: sanitizeRoomForClient(entry.state, body.playerId) };
  }
  const getMatch = path.match(/^\/rooms\/([A-Z0-9]+)/);
  if (getMatch && method === "GET") {
    const entry = localFallbackDb.rooms.get(getMatch[1]);
    if (!entry) throw new Error("Room not found");
    return { unchanged: false, version: entry.version, room: sanitizeRoomForClient(entry.state, PLAYER_ID) };
  }
  throw new Error("Unsupported fallback route");
}

function escapeHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatName(fmt) {
  if (fmt === "buzz_grid") return "Buzzing 5×5 Grid";
  if (fmt === "pounce_bounce") return "Pounce & Bounce QF";
  return "4-Clue Connect";
}

function decoratedName(rawName) {
  const clean = String(rawName || "Kvizzer").replace(/^[^\p{L}\p{N}]+\s*/u, "").trim() || "Kvizzer";
  return `${PLAYER_AVATAR} ${clean}`;
}

// ============================================================================
// ROOM ACTIONS, CAREER PROGRESSION & SYNC
// ============================================================================

async function createRoom(packId) {
  state.view = "play";
  const nameEl = document.getElementById("player-stage-name");
  const raw = (nameEl?.value || PLAYER_NAME || "Varun").trim();
  PLAYER_NAME = raw;
  localStorage.setItem("kv_player_name", raw);

  const res = await apiRequest("/rooms", {
    method: "POST",
    body: JSON.stringify({ packId, hostId: PLAYER_ID, hostName: decoratedName(raw) }),
  });
  sfx.buzz();
  enterRoom(res.room, res.version);
}

async function joinRoomByCode(code, rawName) {
  const cleanCode = code.trim().toUpperCase();
  if (cleanCode.length < 4) return alert("Enter all 4 characters of the Room Code!");
  const name = (rawName || PLAYER_NAME || "Panelist").trim();
  PLAYER_NAME = name;
  localStorage.setItem("kv_player_name", name);

  const res = await apiRequest(`/rooms/${cleanCode}/action`, {
    method: "POST",
    body: JSON.stringify({ playerId: PLAYER_ID, type: "join", name: decoratedName(name) }),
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
    ...(isHost && state.actingPlayerId !== PLAYER_ID ? { asPlayerId: state.actingPlayerId } : {}),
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
  const evText = nextRoom.lastEvent || "";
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
  }
}

function reactToGameEvent(ev) {
  if (!ev) return;
  if (ev.includes("buzzed")) {
    sfx.buzz();
  } else if (ev.includes("✅") || ev.includes("🎯") || ev.includes("🔥") || ev.includes("🏆")) {
    sfx.correct();
    burstConfetti();
  } else if (ev.includes("❌") || ev.includes("💥")) {
    sfx.wrong();
    triggerStageShake();
  } else if (ev.includes("unlocked") || ev.includes("hint")) {
    sfx.reveal();
  }
}

// ============================================================================
// VIEW ROUTER
// ============================================================================

function render() {
  const root = document.getElementById("app-root");
  const hofBtn = document.getElementById("nav-hof-btn");
  if (hofBtn) {
    hofBtn.innerHTML =
      state.view === "hof" ? "&#127916; Back to Quiz Stage" : "&#127942; Hall of Fame &amp; Badges";
  }

  if (state.view === "hof") {
    renderHallOfFame(root);
    return;
  }
  if (!state.room) {
    renderLandingStage(root);
  } else if (state.room.status === "lobby") {
    renderGreenRoom(root, state.room);
  } else {
    renderLiveShow(root, state.room);
  }
}

// ============================================================================
// HALL OF FAME, COMEDIAN LEADERBOARD, CAREER BADGES & 759-VIDEO SEARCH
// ============================================================================

function renderHallOfFame(root) {
  const hof = state.hof;
  if (!hof) {
    root.innerHTML = `<div class="cue-card"><p>Loading KVizzing Hall of Fame...</p></div>`;
    return;
  }

  const profile = loadCareer();
  const tier = getCurrentTier(profile.careerPoints, hof.rankTiers);
  const nextPts = tier.nextTier ? tier.nextTier.minPoints : tier.minPoints;
  const prevPts = tier.minPoints;
  const pct = tier.nextTier
    ? Math.min(100, Math.round(((profile.careerPoints - prevPts) / (nextPts - prevPts)) * 100))
    : 100;

  const sortedComics = [...hof.comedianLeaderboard].sort((a, b) => {
    if (state.comicSort === "episodes") return b.episodesPlayed - a.episodesPlayed || b.titlesWon - a.titlesWon;
    if (state.comicSort === "finals") return b.finalsReached - a.finalsReached || b.episodesPlayed - a.episodesPlayed;
    return b.titlesWon - a.titlesWon || b.finalsReached - a.finalsReached || b.episodesPlayed - a.episodesPlayed;
  });

  const top3 = sortedComics.slice(0, 3);
  const restComics = sortedComics.slice(3);
  const maxEps = Math.max(...hof.comedianLeaderboard.map((c) => c.episodesPlayed));

  root.innerHTML = `
    <section class="marquee-banner">
      <div class="kv-tagline">&#127942; MINED FROM ALL ${hof.corpusStats.totalChannelVideosIndexed} CHANNEL VIDEOS &amp; ${hof.corpusStats.publicTranscriptsHarvested} FULL TRANSCRIPTS</div>
      <h1 class="marquee-h1">KVIZZING HALL OF FAME<br/>&amp; COMEDIAN RANKS</h1>
      <p class="marquee-sub">
        Every tournament Kumar Varun ran, who lifted the trophy, which comics showed up the most, and your own journey up the Comedian Rank Ladder!
      </p>
    </section>

    <!-- Corpus Stats Strip -->
    <div class="hof-stats-strip">
      <div class="hof-stat-tile">
        <div class="hof-stat-num">${hof.corpusStats.totalChannelVideosIndexed}</div>
        <div style="font-weight:800; font-size:0.84rem;">Channel Videos Indexed</div>
      </div>
      <div class="hof-stat-tile">
        <div class="hof-stat-num" style="color:#057A55;">${hof.corpusStats.publicTranscriptsHarvested}</div>
        <div style="font-weight:800; font-size:0.84rem;">Full Transcripts Harvested</div>
      </div>
      <div class="hof-stat-tile">
        <div class="hof-stat-num" style="color:#6D28D9;">${(hof.corpusStats.totalTimestampedSegments / 1000).toFixed(1)}K</div>
        <div style="font-weight:800; font-size:0.84rem;">Timestamped Caption Lines</div>
      </div>
      <div class="hof-stat-tile">
        <div class="hof-stat-num" style="color:#C99700;">${hof.tournaments.length}</div>
        <div style="font-weight:800; font-size:0.84rem;">Major Editions Crowned</div>
      </div>
    </div>

    <!-- SECTION 1: PLAYER'S COMEDIAN CAREER RANK & ENAMEL BADGES -->
    <section class="cue-card" style="margin-bottom:2.5rem;">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:1rem;">
        <div>
          <span class="tape-strip" style="background:var(--gold); color:var(--ink-dark);">YOUR PANELIST CAREER CARD</span>
          <h2 class="bungee" style="margin:0; font-size:1.6rem;">${tier.badge} ${escapeHtml(tier.rankTitle)}</h2>
          <div style="font-size:0.9rem; font-weight:700; color:var(--ink-muted); margin-top:0.2rem;">
            Inspired by: <strong>${escapeHtml(tier.inspiredBy || "")}</strong> &mdash; ${escapeHtml(tier.perk || "")}
          </div>
        </div>
        <div style="text-align:right;">
          <div class="bungee" style="font-size:1.85rem; color:var(--coral);">${profile.careerPoints} XP</div>
          <div class="mono" style="font-size:0.76rem; color:var(--ink-muted);">
            ${profile.matchesPlayed} Matches &middot; ${profile.matchesWon} Wins &middot; ${profile.pounceHits} Pounces
          </div>
        </div>
      </div>

      <div class="xp-track">
        <div class="xp-fill" style="width:${pct}%;"></div>
      </div>
      <div style="display:flex; justify-content:space-between; font-size:0.78rem; font-weight:800; color:var(--ink-muted);">
        <span>Current Tier (${tier.minPoints} XP)</span>
        <span>${tier.nextTier ? `Next Rank: ${tier.nextTier.badge} ${tier.nextTier.rankTitle} at ${tier.nextTier.minPoints} XP` : "MAX RANK UNLOCKED — YOU ARE MOJOROJO! 👑"}</span>
      </div>

      <!-- All 6 Rank Ladder Steps -->
      <div style="display:flex; flex-wrap:wrap; gap:0.45rem; margin-top:0.95rem;">
        ${hof.rankTiers
          .map(
            (rt) => `
          <span style="padding:0.3rem 0.65rem; border-radius:999px; border:2px solid var(--ink-dark); font-size:0.76rem; font-weight:800; background:${profile.careerPoints >= rt.minPoints ? "var(--gold)" : "#EFE9D8"}; opacity:${profile.careerPoints >= rt.minPoints ? "1" : "0.6"};">
            ${rt.badge} ${escapeHtml(rt.rankTitle.replace(/^The\s+/, ""))} (${rt.minPoints}+)
          </span>`
          )
          .join("")}
      </div>

      <h3 class="bungee" style="font-size:1rem; margin:1.35rem 0 0.2rem;">Collectible Show Badges (${profile.unlockedBadges.length}/${hof.achievementBadges.length} Unlocked)</h3>
      <div class="badges-shelf">
        ${hof.achievementBadges
          .map((b) => {
            const isUn = profile.unlockedBadges.includes(b.id);
            return `
              <div class="enamel-pin ${isUn ? "unlocked" : "locked"}">
                <div style="font-size:1.8rem;">${b.icon}</div>
                <div>
                  <div style="font-weight:800; font-size:0.88rem;">${escapeHtml(b.title)} ${isUn ? "✓" : "🔒"}</div>
                  <div style="font-size:0.76rem; color:var(--ink-muted);">${escapeHtml(b.desc)}</div>
                </div>
              </div>`;
          })
          .join("")}
      </div>
    </section>

    <!-- SECTION 2: COMEDIAN POWER RANKINGS -->
    <section style="margin-bottom:2.75rem;">
      <div class="show-shelf-head">
        <div>
          <div class="mono" style="font-size:0.76rem; color:var(--gold); font-weight:800;">WHO DOMINATES KVIZZING?</div>
          <h2 class="bungee" style="margin:0.2rem 0 0; font-size:1.7rem;">Comedian Leaderboard (24 Regulars)</h2>
        </div>
        <div class="show-tabs">
          <button class="show-tab ${state.comicSort === "titles" ? "active" : ""}" data-csort="titles" type="button">&#127942; Most Titles</button>
          <button class="show-tab ${state.comicSort === "episodes" ? "active" : ""}" data-csort="episodes" type="button">&#127897;&#65039; Most Appearances</button>
          <button class="show-tab ${state.comicSort === "finals" ? "active" : ""}" data-csort="finals" type="button">&#127919; Most Finals</button>
        </div>
      </div>

      <div class="legends-podium-grid">
        ${top3
          .map(
            (c, i) => `
          <article class="legend-card">
            <div class="legend-head" style="background:${i === 0 ? "var(--gold)" : i === 1 ? "var(--cyan)" : "#FF9EBB"};">
              <span class="bungee" style="font-size:1rem;">#${i + 1} ${c.icon} ${escapeHtml(c.name)}</span>
              <span class="mono" style="font-weight:800; font-size:0.78rem;">${c.titlesWon}x CHAMP</span>
            </div>
            <div style="padding:1.15rem; display:flex; flex-direction:column; gap:0.65rem; flex:1;">
              <div style="display:flex; justify-content:space-between; font-family:'JetBrains Mono',monospace; font-size:0.8rem; font-weight:800; background:var(--cue-warm); padding:0.5rem 0.7rem; border-radius:10px; border:2px solid var(--ink-dark);">
                <span>&#127942; ${c.titlesWon} Titles</span>
                <span>&#127919; ${c.finalsReached} Finals</span>
                <span>&#127897;&#65039; ${c.episodesPlayed} Eps</span>
              </div>
              <p style="margin:0; font-size:0.86rem; color:var(--ink-muted); font-weight:600;">${escapeHtml(c.archetype)}</p>
            </div>
          </article>`
          )
          .join("")}
      </div>

      <div class="comics-table-grid">
        ${restComics
          .map((c, i) => {
            const barW = Math.max(8, Math.round((c.episodesPlayed / maxEps) * 100));
            return `
              <div class="comic-row-card">
                <div style="flex:1; min-width:0;">
                  <div style="font-weight:800; font-size:0.98rem;">
                    #${i + 4} ${c.icon} ${escapeHtml(c.name)}
                    ${c.titlesWon > 0 ? `<span style="background:var(--gold); padding:0.1rem 0.45rem; border-radius:6px; border:1.5px solid var(--ink-dark); font-size:0.72rem; margin-left:0.3rem;">🏆 ${c.titlesWon}x Champ</span>` : ""}
                  </div>
                  <div style="font-size:0.78rem; color:var(--ink-muted); margin:0.15rem 0 0.4rem;">${escapeHtml(c.archetype)}</div>
                  <div style="height:7px; background:#E6DEC8; border-radius:999px; overflow:hidden;">
                    <div style="height:100%; width:${barW}%; background:var(--stage-mid);"></div>
                  </div>
                </div>
                <div style="text-align:right; font-family:'JetBrains Mono',monospace; flex-shrink:0;">
                  <div style="font-size:1.05rem; font-weight:800;">${c.episodesPlayed} Eps</div>
                  <div style="font-size:0.74rem; color:var(--ink-muted);">${c.finalsReached} Finals</div>
                </div>
              </div>`;
          })
          .join("")}
      </div>
    </section>

    <!-- SECTION 3: ALL 16 TOURNAMENTS & VERIFIED CHAMPIONS -->
    <section style="margin-bottom:2.75rem;">
      <div style="margin-bottom:1.1rem;">
        <div class="mono" style="font-size:0.76rem; color:var(--gold); font-weight:800;">CHAMPIONSHIP ROLL OF HONOUR (2020–2026)</div>
        <h2 class="bungee" style="margin:0.2rem 0 0; font-size:1.7rem;">Every Major KVizzing Competition &amp; Winner</h2>
      </div>

      <div class="tournaments-grid">
        ${hof.tournaments
          .map(
            (t) => `
          <article class="tourney-card">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem;">
              <span class="tape-strip" style="margin:0; background:var(--stage-mid);">${escapeHtml(t.year)} &middot; ${escapeHtml(t.format)}</span>
              <a href="https://youtu.be/${escapeHtml(t.videoId)}" target="_blank" rel="noopener" class="mono" style="font-size:0.75rem; font-weight:800; color:var(--coral); text-decoration:none;">&#9654; Watch Finale &nearr;</a>
            </div>
            <h3 class="fredoka" style="margin:0.2rem 0 0; font-size:1.18rem;">${escapeHtml(t.edition)}</h3>
            <div style="background:var(--gold); border:2px solid var(--ink-dark); border-radius:10px; padding:0.45rem 0.75rem; font-weight:800; font-size:0.92rem;">
              &#127942; Champion: ${escapeHtml(t.winner)}
            </div>
            <div style="font-size:0.8rem; color:var(--ink-muted);">
              <strong>Other Finalists:</strong> ${escapeHtml(t.finalists.join(", "))}
            </div>
            <div style="font-size:0.82rem; font-style:italic; color:#3D3152;">"${escapeHtml(t.note)}"</div>
          </article>`
          )
          .join("")}
      </div>
    </section>

    <!-- SECTION 4: SEARCH ALL 759 HARVESTED CHANNEL TRANSCRIPTS -->
    ${
      state.backendMode === "sqlite-api"
        ? `<section class="cue-card">
             <span class="tape-strip" style="background:var(--cyan); color:var(--ink-dark);">FULL-TEXT TRANSCRIPT SEARCH (759 VIDEOS)</span>
             <h2 class="bungee" style="margin:0 0 0.4rem; font-size:1.4rem;">Search Every Episode Spoken on KV's Channel</h2>
             <form id="corpus-search-form" style="display:flex; gap:0.55rem; flex-wrap:wrap; margin-bottom:1.1rem;">
               <input id="corpus-q-input" class="stage-input" style="flex:1; min-width:220px;" placeholder="Search transcripts (e.g. Wasseypur, Hogwarts, Tendulkar, Cassini, Sholay)..." value="${escapeHtml(state.corpusQuery)}" />
               <button class="arcade-btn btn-coral" type="submit">&#128269; Search 759 Transcripts</button>
             </form>
             <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(280px, 1fr)); gap:0.8rem;">
               ${state.corpusResults
                 .slice(0, 12)
                 .map(
                   (ep) => `
                 <a href="https://youtu.be/${escapeHtml(ep.video_id)}" target="_blank" rel="noopener" style="text-decoration:none; color:inherit; background:var(--cue-warm); border:2px solid var(--ink-dark); border-radius:12px; padding:0.8rem; display:block;">
                   <div class="mono" style="font-size:0.7rem; color:var(--coral); font-weight:800;">${escapeHtml(ep.playlist_title || "Episode")} &middot; ${Math.round((ep.duration_sec || 0) / 60)}m</div>
                   <div style="font-weight:800; font-size:0.9rem; margin:0.2rem 0;">${escapeHtml(ep.title)}</div>
                   <div style="font-size:0.76rem; color:var(--ink-muted);">${(ep.view_count || 0).toLocaleString()} views &middot; &#9654; Watch on YouTube</div>
                 </a>`
                 )
                 .join("")}
             </div>
           </section>`
        : ""
    }
  `;

  root.querySelectorAll("[data-csort]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.comicSort = btn.dataset.csort;
      render();
    });
  });

  document.getElementById("corpus-search-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const q = document.getElementById("corpus-q-input").value.trim();
    state.corpusQuery = q;
    const res = await fetch(`${API_BASE}/corpus?q=${encodeURIComponent(q)}`).then((r) => r.json());
    state.corpusResults = res.episodes || [];
    render();
  });
}

// ============================================================================
// LANDING STAGE, GREEN ROOM & LIVE SHOW VIEWS
// ============================================================================

function renderLandingStage(root) {
  const urlCode = (new URLSearchParams(window.location.search).get("room") || "").toUpperCase().slice(0, 4);
  const codeChars = [0, 1, 2, 3].map((i) => urlCode[i] || "");
  const wCard = WARMUP_CARDS[state.warmupIdx % WARMUP_CARDS.length];
  const visiblePacks = state.packs.filter(
    (p) => state.formatFilter === "all" || p.format === state.formatFilter
  );

  root.innerHTML = `
    <section class="marquee-banner">
      <div class="kv-tagline">&#127897;&#65039; "Workable Hai! Work Out Karo!" &mdash; 759 Channel Transcripts Indexed!</div>
      <h1 class="marquee-h1">GRAB YOUR BUZZER.<br/>POUNCE ON YOUR FRIENDS.</h1>
      <p class="marquee-sub">
        Play <strong>Buzzing w/ KVizzing (5&times;5 Grids)</strong>, <strong>Comedians Quarterfinal Pounce &amp; Bounce</strong>, and <strong>World Cup / KViz Show Transcript Packs</strong> live from your phones. Earn XP to rank up from Open-Mic to <strong>Rohan "Mojorojo" Tier</strong>!
      </p>
    </section>

    <section class="stage-entry-grid">
      <div class="cue-card">
        <span class="tape-strip">&#127903;&#65039; GREEN ROOM CHECK-IN</span>
        <h2 class="bungee" style="font-size:1.45rem; margin:0 0 0.4rem;">Pick Your Panelist Seat</h2>

        <label style="font-size:0.78rem; font-weight:800; color:var(--ink-muted); display:block;">1. YOUR STAGE NAME &amp; COMIC AVATAR</label>
        <div class="avatar-picker" id="avatar-picker">
          ${AVATARS.map(
            (av) => `<button type="button" class="avatar-chip ${PLAYER_AVATAR === av ? "selected" : ""}" data-av="${av}">${av}</button>`
          ).join("")}
        </div>
        <input id="player-stage-name" class="stage-input" placeholder="Your Name (e.g. Shakya / Urooj / Diya)" value="${escapeHtml(PLAYER_NAME)}" style="margin-bottom:1.1rem;" />

        <label style="font-size:0.78rem; font-weight:800; color:var(--ink-muted); display:block;">2. GOT A 4-LETTER ROOM CODE FROM THE QUIZMASTER?</label>
        <div class="code-boxes" id="code-boxes">
          ${codeChars
            .map(
              (ch, idx) => `<input class="code-slot" data-slot="${idx}" maxlength="1" value="${escapeHtml(ch)}" placeholder="&bull;" aria-label="Room code character ${idx + 1}" />`
            )
            .join("")}
        </div>
        <input id="join-code-input" type="hidden" value="${escapeHtml(urlCode)}" />
        <button id="join-room-btn" class="arcade-btn btn-lime" type="button" style="width:100%; padding:0.8rem; font-size:1.05rem;">
          &#127908; ENTER STUDIO ROOM &rarr;
        </button>
      </div>

      <div class="warmup-card">
        <div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; flex-wrap:wrap;">
            <span class="tape-strip" style="background:var(--gold); color:var(--ink-dark); margin:0;">&#9889; LIVE SOUNDCHECK (+5 XP)</span>
            <button id="next-warmup-btn" class="arcade-btn" type="button" style="padding:0.3rem 0.7rem; font-size:0.78rem;">Shuffle Cue-Card &#8635;</button>
          </div>

          <div class="warmup-q-box">
            <div class="mono" style="font-size:0.72rem; font-weight:800; color:var(--coral); margin-bottom:0.35rem;">${escapeHtml(wCard.tag)}</div>
            <p style="margin:0; font-size:0.98rem; font-weight:700; line-height:1.5;">${escapeHtml(wCard.clue)}</p>
            ${state.warmupHint ? `<div style="margin-top:0.6rem; padding-top:0.5rem; border-top:2px dashed #E2D9C5; font-size:0.84rem; color:#9A3412; font-weight:700;">&#128483;&#65039; KV Nudge: "${escapeHtml(wCard.hint)}"</div>` : ""}
          </div>
        </div>

        ${
          state.warmupSolved
            ? `<div style="background:var(--lime); color:var(--ink-dark); border:3px solid var(--ink-dark); border-radius:14px; padding:0.9rem; text-align:center; font-weight:800;">
                 &#127881; +5 CAREER XP! Answer: ${escapeHtml(wCard.answer)} — Pick an episode below to host!
               </div>`
            : `<form id="warmup-form" style="display:flex; gap:0.5rem; flex-wrap:wrap;">
                 <input id="warmup-ans" class="stage-input" style="flex:1; min-width:160px;" placeholder="Crack this funda right here..." />
                 <button class="arcade-btn btn-coral" type="submit">&#128276; Buzz!</button>
                 <button id="warmup-hint-btn" class="arcade-btn btn-gold" type="button">Hint</button>
               </form>`
        }
      </div>
    </section>

    <section>
      <div class="show-shelf-head">
        <div>
          <div class="mono" style="font-size:0.76rem; color:var(--gold); font-weight:800;">CHOOSE AN EPISODE TAPE TO HOST</div>
          <h2 class="bungee" style="margin:0.2rem 0 0; font-size:1.7rem;">Studio Episode Vault (${state.packs.length})</h2>
        </div>
        <div class="show-tabs">
          <button class="show-tab ${state.formatFilter === "all" ? "active" : ""}" data-fmt="all" type="button">All Shows (${state.packs.length})</button>
          <button class="show-tab ${state.formatFilter === "buzz_grid" ? "active" : ""}" data-fmt="buzz_grid" type="button">&#9889; Buzzing 5&times;5</button>
          <button class="show-tab ${state.formatFilter === "pounce_bounce" ? "active" : ""}" data-fmt="pounce_bounce" type="button">&#127897;&#65039; Pounce &amp; Bounce</button>
          <button class="show-tab ${state.formatFilter === "progressive_connect" ? "active" : ""}" data-fmt="progressive_connect" type="button">&#129513; 4-Clue Connect</button>
        </div>
      </div>

      <div class="episodes-grid">
        ${visiblePacks.map((p) => renderEpisodePoster(p)).join("")}
      </div>
    </section>
  `;

  root.querySelectorAll("[data-av]").forEach((btn) => {
    btn.addEventListener("click", () => {
      PLAYER_AVATAR = btn.dataset.av;
      localStorage.setItem("kv_player_avatar", PLAYER_AVATAR);
      render();
    });
  });

  const slots = Array.from(root.querySelectorAll(".code-slot"));
  const syncHiddenCode = () => {
    const code = slots.map((s) => s.value.trim().toUpperCase()).join("");
    document.getElementById("join-code-input").value = code;
    return code;
  };
  slots.forEach((slot, idx) => {
    slot.addEventListener("input", (e) => {
      const v = e.target.value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
      e.target.value = v.slice(-1);
      syncHiddenCode();
      if (v && idx < slots.length - 1) slots[idx + 1].focus();
    });
    slot.addEventListener("keydown", (e) => {
      if (e.key === "Backspace" && !slot.value && idx > 0) slots[idx - 1].focus();
    });
    slot.addEventListener("paste", (e) => {
      e.preventDefault();
      const pasted = (e.clipboardData.getData("text") || "").replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 4);
      pasted.split("").forEach((ch, i) => {
        if (slots[i]) slots[i].value = ch;
      });
      syncHiddenCode();
    });
  });

  document.getElementById("join-room-btn")?.addEventListener("click", () => {
    const code = syncHiddenCode();
    const name = document.getElementById("player-stage-name").value;
    joinRoomByCode(code, name);
  });

  document.getElementById("warmup-hint-btn")?.addEventListener("click", () => {
    state.warmupHint = true;
    sfx.reveal();
    render();
  });
  document.getElementById("next-warmup-btn")?.addEventListener("click", () => {
    state.warmupIdx = (state.warmupIdx + 1) % WARMUP_CARDS.length;
    state.warmupSolved = false;
    state.warmupHint = false;
    sfx.reveal();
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
      sfx.correct();
      burstConfetti();
      render();
    } else {
      sfx.wrong();
      triggerStageShake();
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

function renderEpisodePoster(p) {
  let diagramHtml = "";
  if (p.format === "buzz_grid") {
    diagramHtml = `
      <div class="format-mini-diagram">
        <div class="mini-5x5">${"<span></span>".repeat(25)}</div>
        <span>5 Categories &times; 10..50 pts &middot; Wrong Buzz = -50%</span>
      </div>`;
  } else if (p.format === "pounce_bounce") {
    diagramHtml = `
      <div class="format-mini-diagram">
        <span>&#128062; Secret Pounce (+10 / -5) &rarr; &#8618;&#65039; Clockwise Bounce (+10 / 0)</span>
      </div>`;
  } else {
    diagramHtml = `
      <div class="format-mini-diagram">
        <span>&#129692; Clue 1 (+40) &rarr; Clue 2 (+30) &rarr; Clue 3 (+20) &rarr; Clue 4 (+10)</span>
      </div>`;
  }

  return `
    <article class="episode-poster">
      <div class="poster-banner poster-${p.format}">
        <span class="bungee" style="font-size:0.84rem;">${escapeHtml(p.thumbnail || "🎬")} ${formatName(p.format)}</span>
        <span class="mono" style="font-size:0.74rem; font-weight:800; background:rgba(255,255,255,0.55); padding:0.15rem 0.5rem; border-radius:999px;">
          ${p.question_count} Qs &middot; ${escapeHtml(p.difficulty.toUpperCase())}
        </span>
      </div>
      <div class="poster-body">
        <h3 class="fredoka" style="margin:0; font-size:1.3rem; line-height:1.22;">${escapeHtml(p.title)}</h3>
        <p style="margin:0; font-size:0.9rem; color:var(--ink-muted); flex:1;">${escapeHtml(p.description)}</p>
        ${diagramHtml}
        <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; padding-top:0.4rem;">
          <span class="mono" style="font-size:0.73rem; color:var(--ink-muted);">${escapeHtml(p.source_tag)}</span>
          <button class="arcade-btn btn-coral" data-host-pack="${escapeHtml(p.id)}" type="button">
            &#127916; Host Episode &rarr;
          </button>
        </div>
      </div>
    </article>
  `;
}

function renderGreenRoom(root, room) {
  const me = room.players.find((p) => p.id === PLAYER_ID);
  const isHost = Boolean(me?.isHost);
  const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${room.code}`;

  root.innerHTML = `
    <div class="cue-card" style="max-width:720px; margin:0 auto;">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem; margin-bottom:0.8rem;">
        <span class="tape-strip" style="margin:0;">&#127916; GREEN ROOM LOBBY &middot; ${formatName(room.format)}</span>
        <span class="mono" style="font-size:0.78rem; font-weight:800; color:var(--ink-muted);">Rule #1: No Googling! &#128064;</span>
      </div>

      <h1 class="fredoka" style="margin:0 0 0.9rem; font-size:1.75rem;">${escapeHtml(room.packTitle)}</h1>

      <div style="background:var(--stage-deep); color:var(--gold); border:3px solid var(--ink-dark); border-radius:16px; padding:1.1rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1rem; margin-bottom:1.25rem;">
        <div>
          <div class="mono" style="font-size:0.72rem; color:#D8B4FE;">SHARE THIS 4-LETTER CODE ON WHATSAPP / ZOOM</div>
          <div class="bungee" style="font-size:2.4rem; letter-spacing:0.14em; line-height:1.1;">${room.code}</div>
        </div>
        <button id="copy-invite-btn" class="arcade-btn btn-gold" type="button">&#128279; Copy Invite Link</button>
      </div>

      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem; margin-bottom:0.65rem;">
        <strong class="bungee" style="font-size:0.9rem;">Panelists on the Couch (${room.players.length}/8)</strong>
        ${
          isHost
            ? `<div style="display:flex; gap:0.4rem;">
                 <input id="couch-friend-input" class="stage-input" style="width:195px; padding:0.42rem 0.7rem; font-size:0.84rem;" placeholder="+ Add Zoom/Couch friend" />
                 <button id="add-couch-btn" class="arcade-btn btn-cyan" type="button" style="padding:0.42rem 0.75rem;">Add</button>
               </div>`
            : ""
        }
      </div>

      <div class="comedian-desk" style="margin-bottom:1.4rem;">
        ${room.players
          .map(
            (p) => `
          <div class="contestant-podium" style="background:var(--cue-warm);">
            <strong>${escapeHtml(p.name)} ${p.isHost ? "👑" : ""}</strong>
            <span class="mono" style="font-size:0.74rem; color:#057A55; font-weight:800;">MIC ON</span>
          </div>`
          )
          .join("")}
      </div>

      ${
        isHost
          ? `<button id="start-match-btn" class="arcade-btn btn-lime" type="button" style="width:100%; padding:0.95rem; font-size:1.15rem;">
               &#127916; ROLL CAMERAS &amp; START QUIZ! &rarr;
             </button>`
          : `<div class="mono" style="text-align:center; padding:0.8rem; background:var(--cue-warm); border-radius:12px; font-weight:800;">
               Waiting for Quizmaster to roll Episode 1...
             </div>`
      }
    </div>
  `;

  document.getElementById("copy-invite-btn")?.addEventListener("click", async (e) => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      e.target.textContent = "Invite Link Copied! ✓";
    } catch {}
  });
  document.getElementById("add-couch-btn")?.addEventListener("click", () => {
    const inp = document.getElementById("couch-friend-input");
    if (inp.value.trim()) sendAction("add_couch_player", { name: `🎙️ ${inp.value.trim()}` });
  });
  document.getElementById("start-match-btn")?.addEventListener("click", () => sendAction("start_game"));
}

function renderLiveShow(root, room) {
  const me = room.players.find((p) => p.id === PLAYER_ID);
  const isHost = Boolean(me?.isHost);
  const hasCouchPlayers = isHost && room.players.some((p) => p.id.startsWith("couch-"));
  const topScore = Math.max(...room.players.map((p) => p.score));

  const deskHtml = `
    <div class="comedian-desk">
      ${room.players
        .map((p) => {
          const isActing = isHost && hasCouchPlayers && state.actingPlayerId === p.id;
          const isLeader = topScore > 0 && p.score === topScore;
          return `
            <div class="contestant-podium ${isActing ? "hot-seat" : ""}" data-act-as="${p.id}">
              <div style="min-width:0;">
                <div style="font-weight:800; font-size:0.92rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                  ${isLeader ? "👑 " : ""}${escapeHtml(p.name)}
                </div>
                ${isActing ? `<div class="mono" style="font-size:0.66rem; font-weight:800;">ACTIVE MIC</div>` : ""}
              </div>
              <span class="score-badge">${p.score}</span>
            </div>`;
        })
        .join("")}
    </div>

    <div class="kv-ticker">
      <span id="live-event-text">&#127897;&#65039; ${escapeHtml(room.lastEvent)}</span>
      <span class="mono" style="font-size:0.78rem; color:var(--gold);">CODE: ${room.code}</span>
    </div>
  `;

  if (room.status === "finished") {
    const sorted = [...room.players].sort((a, b) => b.score - a.score);
    const medals = ["🥇", "🥈", "🥉"];
    const profile = loadCareer();
    const tier = getCurrentTier(profile.careerPoints, state.hof?.rankTiers || []);

    root.innerHTML = `
      ${deskHtml}
      <div class="cue-card" style="text-align:center;">
        <span class="tape-strip">EPISODE WRAP!</span>
        <h2 class="bungee" style="font-size:2.1rem; margin:0.3rem 0 0.5rem;">CHAMPION: ${escapeHtml(sorted[0]?.name || "Kvizzer")}!</h2>
        <div class="podium-row">
          ${sorted
            .slice(0, 3)
            .map(
              (p, i) => `
            <div class="podium-block" style="background:${i === 0 ? "var(--gold)" : i === 1 ? "var(--cyan)" : "#FF9EBB"};">
              <div style="font-size:2rem;">${medals[i]}</div>
              <div class="fredoka" style="font-weight:700; font-size:1.05rem;">${escapeHtml(p.name)}</div>
              <div class="bungee" style="font-size:1.4rem;">${p.score} PTS</div>
            </div>`
            )
            .join("")}
        </div>
        <p style="font-weight:700; color:var(--ink-muted); margin-bottom:1.1rem;">
          Your Current KVizzing Rank: <strong>${tier.badge} ${escapeHtml(tier.rankTitle)} (${profile.careerPoints} XP)</strong>
        </p>
        <div style="display:flex; justify-content:center; gap:0.65rem; flex-wrap:wrap;">
          <button id="back-lobby-btn" class="arcade-btn btn-coral" type="button">&#127916; Pick Another Episode</button>
          <button id="view-badges-btn" class="arcade-btn btn-gold" type="button">&#127942; View My Comedian Rank &amp; Badges</button>
        </div>
      </div>
    `;
    document.getElementById("back-lobby-btn")?.addEventListener("click", exitRoom);
    document.getElementById("view-badges-btn")?.addEventListener("click", () => {
      state.view = "hof";
      render();
    });
    return;
  }

  let stageHtml = "";
  if (room.format === "buzz_grid") stageHtml = renderBuzzGridStage(room, isHost);
  else if (room.format === "pounce_bounce") stageHtml = renderPounceStage(room, isHost);
  else stageHtml = renderConnectStage(room, isHost);

  root.innerHTML = deskHtml + stageHtml;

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

function renderBuzzGridStage(room, isHost) {
  const b = room.board;
  const actorId = isHost ? state.actingPlayerId : PLAYER_ID;

  let activeCue = "";
  if (b.activeCell) {
    const buzzerPlayer = room.players.find((p) => p.id === b.buzzerPlayerId);
    const alreadyTried = b.attemptedIds.includes(actorId);
    const penalty = Math.round(b.activeCell.points * 0.5);

    activeCue = `
      <div class="cue-card" style="margin-bottom:1.4rem;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem;">
          <span class="tape-strip" style="margin:0;">${escapeHtml(b.activeCell.categoryTitle)} &middot; +${b.activeCell.points} / -${penalty} PTS</span>
          ${isHost ? `<button id="skip-q-btn" class="arcade-btn" type="button" style="font-size:0.8rem;">Pass &amp; Reveal Answer</button>` : ""}
        </div>
        <p class="fredoka" style="font-size:clamp(1.15rem, 2.3vw, 1.45rem); font-weight:600; margin:0.9rem 0 1.2rem;">
          ${escapeHtml(b.activeCell.clue)}
        </p>

        ${
          !b.buzzerPlayerId
            ? `<button id="buzz-btn" class="dome-buzzer" type="button" ${alreadyTried ? "disabled" : ""}>
                 <span>${alreadyTried ? "LOCKED" : "BUZZ!"}</span>
                 <span style="font-size:0.75rem; font-family:'Space Grotesk',sans-serif; opacity:0.9;">${alreadyTried ? "Wait for steal" : "[Hit Spacebar]"}</span>
               </button>`
            : b.buzzerPlayerId === actorId
            ? `<form id="answer-form" style="display:flex; gap:0.6rem; flex-wrap:wrap;">
                 <input id="answer-input" class="stage-input" style="flex:1; min-width:210px;" placeholder="What's your crack?!" autofocus />
                 <button class="arcade-btn btn-lime" type="submit">Lock Final Answer &rarr;</button>
               </form>`
            : `<div style="background:var(--gold); border:2.5px solid var(--ink-dark); border-radius:12px; padding:0.85rem; text-align:center; font-weight:800;">
                 &#128276; ${escapeHtml(buzzerPlayer?.name || "Panelist")} hit the buzzer first!
               </div>`
        }
      </div>
    `;
  } else if (b.lastVideoUrl && b.revealedAnswer) {
    activeCue = `
      <div style="margin-bottom:1rem; text-align:right;">
        <a href="${escapeHtml(b.lastVideoUrl)}" target="_blank" rel="noopener" class="arcade-btn btn-gold" style="text-decoration:none; font-size:0.82rem;">
          &#9654; Watch "${escapeHtml(b.revealedAnswer)}" Moment on KV's YouTube &nearr;
        </a>
      </div>`;
  }

  const headers = b.categories
    .map((c) => `<div class="tv-cat-box" title="${escapeHtml(c.description)}">${escapeHtml(c.title)}</div>`)
    .join("");

  const cells = b.cells
    .flat()
    .map((cell) => {
      if (cell.status === "solved") {
        return `<button class="tv-tile solved" disabled>&#10003; ${escapeHtml(cell.winnerName || "")}</button>`;
      }
      if (cell.status === "skipped") {
        return `<button class="tv-tile skipped" disabled>&mdash;</button>`;
      }
      return `<button class="tv-tile" data-cell="${cell.row},${cell.col}" ${b.activeCell ? "disabled" : ""}>${cell.points}</button>`;
    })
    .join("");

  return `
    ${activeCue}
    <div class="tv-wall-scroll">
      <div class="tv-wall">
        ${headers}
        ${cells}
      </div>
    </div>
  `;
}

function renderPounceStage(room, isHost) {
  const b = room.board;
  const actorId = isHost ? state.actingPlayerId : PLAYER_ID;
  const directPlayer = room.players.find((p) => p.id === b.directPlayerId);
  const turnPlayer = room.players[b.bounceTurnIdx % room.players.length];
  const myPounce = b.pounces?.[actorId];

  const pounceEnvelopes = room.players
    .filter((p) => p.id !== b.directPlayerId)
    .map((p) => {
      const pInfo = b.pounces?.[p.id];
      const statusTxt = !pInfo ? "🤔 Thinking..." : pInfo.passed ? "⏭️ Passed" : "✉️ Pounce Locked!";
      return `<span class="pounce-envelope">${escapeHtml(p.name)}: ${statusTxt}</span>`;
    })
    .join("");

  let controls = "";
  if (b.phase === "pounce") {
    if (actorId === b.directPlayerId) {
      controls = `
        <div style="background:var(--cue-warm); border:2.5px solid var(--ink-dark); border-radius:14px; padding:1rem;">
          <strong>&#127919; Direct Question is yours (${escapeHtml(directPlayer?.name)})!</strong> Hold tight while the rest of the panel decides whether to Pounce (+10 / -5)...
          ${isHost ? `<div style="margin-top:0.75rem;"><button id="close-pounce-btn" class="arcade-btn btn-coral" type="button">Pounce Band! Go Direct &rarr;</button></div>` : ""}
        </div>`;
    } else if (myPounce) {
      controls = `
        <div style="background:var(--cue-warm); border:2px solid var(--ink-dark); border-radius:12px; padding:0.85rem; font-weight:700;">
          ${myPounce.passed ? "You passed on Pounce — get ready in case it bounces!" : `✉️ Your secret Pounce ("${escapeHtml(myPounce.answer)}") is sealed!`}
          ${isHost ? `<div style="margin-top:0.65rem;"><button id="close-pounce-btn" class="arcade-btn" type="button">Close Pounce Window</button></div>` : ""}
        </div>`;
    } else {
      controls = `
        <form id="pounce-form" style="display:flex; gap:0.55rem; flex-wrap:wrap;">
          <input id="pounce-input" class="stage-input" style="flex:1; min-width:210px;" placeholder="Write secret Pounce (+10 right / -5 wrong)..." />
          <button class="arcade-btn btn-coral" type="submit">&#128062; Lock Pounce</button>
          <button id="pass-pounce-btn" class="arcade-btn" type="button">Pass Pounce</button>
        </form>`;
    }
  } else if (b.phase === "direct_bounce") {
    if (turnPlayer?.id === actorId) {
      controls = `
        <div style="margin-bottom:0.65rem; font-weight:800; color:var(--coral);">
          &#8618;&#65039; ON THE MIC (${turnPlayer.id === b.directPlayerId ? "DIRECT" : "CLOCKWISE BOUNCE"} &middot; +10 PTS, ZERO NEGATIVES!): ${escapeHtml(turnPlayer.name)}
        </div>
        <form id="bounce-form" style="display:flex; gap:0.55rem; flex-wrap:wrap;">
          <input id="bounce-input" class="stage-input" style="flex:1; min-width:210px;" placeholder="Work it out! Zero negatives on bounce..." autofocus />
          <button class="arcade-btn btn-lime" type="submit">Lock Answer &rarr;</button>
          <button id="pass-bounce-btn" class="arcade-btn" type="button">Pass Clockwise &#8618;</button>
        </form>`;
    } else {
      controls = `<div style="padding:0.85rem; background:var(--cue-warm); border-radius:12px; font-weight:800;">&#127908; Spotlight is on ${escapeHtml(turnPlayer?.name)} (${turnPlayer?.id === b.directPlayerId ? "Direct" : "Bounce"})...</div>`;
    }
  } else {
    controls = `
      <div style="background:var(--lime); border:3px solid var(--ink-dark); border-radius:15px; padding:1.1rem; margin-bottom:1rem;">
        <div class="mono" style="font-size:0.75rem; font-weight:800;">KV REVEALS THE ANSWER</div>
        <div class="bungee" style="font-size:1.5rem; margin:0.2rem 0 0.55rem;">${escapeHtml(b.revealedAnswer)}</div>
        ${b.resolutionLog.map((l) => `<div style="font-size:0.88rem; font-weight:700;">&bull; ${escapeHtml(l)}</div>`).join("")}
      </div>
      <div style="display:flex; gap:0.6rem; flex-wrap:wrap;">
        ${isHost ? `<button id="next-q-btn" class="arcade-btn btn-gold" type="button">Roll Next Question &rarr;</button>` : ""}
        ${b.videoUrl ? `<a href="${escapeHtml(b.videoUrl)}" target="_blank" rel="noopener" class="arcade-btn" style="text-decoration:none;">&#9654; Watch Moment on KV's YouTube &nearr;</a>` : ""}
      </div>
    `;
  }

  return `
    <div class="cue-card">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem;">
        <span class="tape-strip" style="background:#FF6B9D; color:var(--ink-dark); margin:0;">
          QUESTION ${b.qIndex + 1} OF ${b.totalQuestions} &middot; DIRECT: ${escapeHtml(directPlayer?.name || "")}
        </span>
        ${
          isHost && b.fundaHint && !b.hintShown && b.phase !== "resolved"
            ? `<button id="show-hint-btn" class="arcade-btn btn-gold" type="button" style="font-size:0.82rem;">&#128483;&#65039; KV, Hint De Do! ("Workable hai!")</button>`
            : ""
        }
      </div>

      <p class="fredoka" style="font-size:clamp(1.12rem, 2.2vw, 1.38rem); font-weight:600; line-height:1.55; margin:0.95rem 0;">
        ${escapeHtml(b.clue)}
      </p>

      ${
        b.hintShown && b.fundaHint
          ? `<div style="background:var(--cue-warm); border:2px dashed var(--gold-dark); border-radius:11px; padding:0.65rem 0.9rem; margin-bottom:0.95rem; font-weight:700; color:#9A3412;">
               &#128483;&#65039; KV's Nudge: "${escapeHtml(b.fundaHint)}"
             </div>`
          : ""
      }

      ${pounceEnvelopes ? `<div class="pounce-slips-row">${pounceEnvelopes}</div>` : ""}
      ${controls}
    </div>
  `;
}

function renderConnectStage(room, isHost) {
  const b = room.board;
  const actorId = isHost ? state.actingPlayerId : PLAYER_ID;
  const buzzerPlayer = room.players.find((p) => p.id === b.buzzerPlayerId);
  const alreadyTried = b.attemptedIds.includes(actorId);

  return `
    <div class="cue-card">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem; margin-bottom:0.95rem;">
        <span class="tape-strip" style="background:var(--cyan); color:var(--ink-dark); margin:0;">
          CONNECT ROUND ${b.roundIdx + 1}/${b.totalRounds} &middot; CURRENT VALUE: +${b.currentPoints} PTS
        </span>
        <div style="display:flex; gap:0.45rem; flex-wrap:wrap;">
          ${b.phase === "active" && b.revealedCount < 4 && !b.buzzerPlayerId ? `<button id="reveal-clue-btn" class="arcade-btn btn-gold" type="button">Open Clue ${b.revealedCount + 1} &rarr;</button>` : ""}
          ${isHost && b.phase === "active" ? `<button id="skip-q-btn" class="arcade-btn" type="button">Reveal Connect</button>` : ""}
        </div>
      </div>

      ${b.visibleClues.map((c) => `<div class="connect-rung">${escapeHtml(c)}</div>`).join("")}
      <p class="bungee" style="font-size:1.05rem; margin:0.95rem 0;">${escapeHtml(b.prompt)}</p>

      ${
        b.phase === "resolved"
          ? `<div style="background:var(--lime); border:3px solid var(--ink-dark); border-radius:15px; padding:1.1rem; margin-bottom:1rem;">
               <div class="bungee" style="font-size:1.45rem;">CONNECT: ${escapeHtml(b.revealedAnswer)}</div>
               ${b.explanation ? `<p style="margin:0.35rem 0 0; font-weight:700;">${escapeHtml(b.explanation)}</p>` : ""}
             </div>
             ${isHost ? `<button id="next-q-btn" class="arcade-btn btn-gold" type="button">Next Connect Round &rarr;</button>` : ""}`
          : !b.buzzerPlayerId
          ? `<button id="buzz-btn" class="dome-buzzer" type="button" ${alreadyTried ? "disabled" : ""}>
               <span>${alreadyTried ? "LOCKED" : `+${b.currentPoints} PTS`}</span>
               <span style="font-size:0.78rem; font-family:'Space Grotesk',sans-serif;">${alreadyTried ? "Already guessed" : "BUZZ TO CONNECT!"}</span>
             </button>`
          : b.buzzerPlayerId === actorId
          ? `<form id="answer-form" style="display:flex; gap:0.55rem; flex-wrap:wrap;">
               <input id="answer-input" class="stage-input" style="flex:1; min-width:200px;" placeholder="What connects them?!" autofocus />
               <button class="arcade-btn btn-lime" type="submit">Lock Connect &rarr;</button>
             </form>`
          : `<div style="background:var(--gold); border:2.5px solid var(--ink-dark); border-radius:12px; padding:0.85rem; text-align:center; font-weight:800;">
               &#128276; ${escapeHtml(buzzerPlayer?.name)} buzzed in at +${b.currentPoints} pts!
             </div>`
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
  document.getElementById("pass-pounce-btn")?.addEventListener("click", () => {
    sendAction("submit_pounce", { pass: true });
  });

  document.getElementById("bounce-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const val = document.getElementById("bounce-input").value;
    if (val.trim()) sendAction("submit_bounce", { answer: val, pass: false });
  });
  document.getElementById("pass-bounce-btn")?.addEventListener("click", () => {
    sendAction("submit_bounce", { pass: true });
  });
}

function exitRoom() {
  state.view = "play";
  if (state.pollTimer) clearInterval(state.pollTimer);
  state.room = null;
  const url = new URL(window.location.href);
  url.searchParams.delete("room");
  window.history.replaceState({}, "", url);
  render();
}

const TEMPLATES = {
  pounce_bounce: {
    id: "custom-funda-pack",
    title: "Custom Pounce & Bounce Episode",
    format: "pounce_bounce",
    difficulty: "medium",
    thumbnail: "🎙️",
    description: "Workable lateral KV-style questions with +10/-5 Pounce.",
    source_tag: "Custom Pack",
    question_count: 2,
    payload: {
      pouncePoints: 10,
      pouncePenalty: -5,
      directPoints: 10,
      questions: [
        {
          clue: "In 1969, India's first rocket nose-cone in Thumba was carried to the launchpad on what two-wheeled vehicle?",
          fundaHint: "Iconic Henri Cartier-Bresson / ISRO archival photograph",
          answer: "Bicycle",
          aliases: ["Cycle"],
        },
        {
          clue: "Which Bengaluru institution on Church Street (formerly MG Road) served filter coffee and scrambled eggs for 60+ years?",
          fundaHint: "Run by an employee cooperative",
          answer: "Indian Coffee House",
          aliases: ["ICH"],
        },
      ],
    },
  },
  progressive_connect: {
    id: "custom-connect-pack",
    title: "Custom 4-Clue Connect Round",
    format: "progressive_connect",
    difficulty: "medium",
    thumbnail: "🧩",
    description: "4 progressive clues (+40 -> +30 -> +20 -> +10).",
    source_tag: "Custom Pack",
    question_count: 1,
    payload: {
      pointsLadder: [40, 30, 20, 10],
      wrongPenalty: -10,
      rounds: [
        {
          clues: [
            "Clue 1 (+40): 'Jerry and David's Guide to the World Wide Web'",
            "Clue 2 (+30): 'BackRub'",
            "Clue 3 (+20): 'Blue Ribbon Sports'",
            "Clue 4 (+10): 'Cadabra' (renamed to Amazon)",
          ],
          prompt: "What connects all four?",
          answer: "Original company names",
          aliases: ["Old company names"],
          explanation: "Yahoo, Google, Nike, and Amazon's original names!",
        },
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
    source_tag: "Custom Pack",
    question_count: 25,
    payload: {
      negativeRatio: 0.5,
      categories: [1, 2, 3, 4, 5].map((c) => ({
        title: `Topic ${c}`,
        description: "Category theme",
        specialRule: null,
        questions: [10, 20, 30, 40, 50].map((pts) => ({
          points: pts,
          clue: `Sample ${pts}-pt clue for Topic ${c}`,
          answer: `Answer ${pts}`,
          aliases: [],
        })),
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
  document.getElementById("nav-hof-btn").addEventListener("click", () => {
    state.view = state.view === "hof" ? "play" : "hof";
    render();
  });
  document.getElementById("career-rank-pill").addEventListener("click", () => {
    state.view = "hof";
    render();
  });

  const soundBtn = document.getElementById("sound-toggle-btn");
  soundBtn.addEventListener("click", () => {
    sfx.muted = !sfx.muted;
    soundBtn.innerHTML = sfx.muted ? "&#128263;" : "&#128266;";
  });

  const modal = document.getElementById("pack-modal");
  const jsonInput = document.getElementById("pack-json-input");
  const modalMsg = document.getElementById("pack-modal-msg");

  document.getElementById("open-upload-btn").addEventListener("click", () => {
    modal.hidden = false;
    modalMsg.textContent = "";
  });
  document.getElementById("close-modal-btn").addEventListener("click", () => {
    modal.hidden = true;
  });

  document.querySelectorAll("[data-template]").forEach((btn) => {
    btn.addEventListener("click", () => {
      jsonInput.value = JSON.stringify(TEMPLATES[btn.dataset.template], null, 2);
      modalMsg.textContent = "Template loaded — edit clues & save straight to SQLite!";
      modalMsg.style.color = "var(--ink-muted)";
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
      modalMsg.textContent = `Saved "${parsed.title}" into SQLite DB!`;
      modalMsg.style.color = "#057A55";
      setTimeout(() => {
        modal.hidden = true;
        render();
      }, 650);
    } catch (err) {
      modalMsg.textContent = `Error: ${err.message}`;
      modalMsg.style.color = "#DC2626";
    }
  });

  await initBackend();
  render();
});
