import { sfx } from "./core/audio.js";
import {
  applyRoomAction,
  createInitialRoomState,
  sanitizeRoomForClient,
} from "./core/game-engine.js";

// Persistent anonymous player identity (zero login!)
const PLAYER_ID = (() => {
  let id = sessionStorage.getItem("kv_player_id");
  if (!id) {
    id = "p-" + Math.random().toString(36).slice(2, 10);
    sessionStorage.setItem("kv_player_id", id);
  }
  return id;
})();

let PLAYER_NAME = localStorage.getItem("kv_player_name") || "";

const state = {
  backendMode: "checking", // 'sqlite-api' | 'local-fallback'
  packs: [],
  formatFilter: "all",
  room: null,
  roomVersion: 0,
  actingPlayerId: PLAYER_ID, // Allows Host in Couch/Zoom mode to act for any local friend!
  pollTimer: null,
};

// Local fallback memory store when opened on static GitHub Pages without an API server
const localFallbackDb = {
  packs: [],
  rooms: new Map(),
};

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
    const res = await fetch(`${API_BASE}/health`);
    if (!res.ok) throw new Error("No API");
    const info = await res.json();
    state.backendMode = "sqlite-api";
    const pRes = await apiRequest("/packs");
    state.packs = pRes.packs;
    pill.textContent = `SQLite DB · ${info.packsInDb} Packs`;
  } catch {
    state.backendMode = "local-fallback";
    const seed = await fetch("./src/data/seed-packs.json").then((r) => r.json());
    const custom = JSON.parse(localStorage.getItem("kv_custom_packs") || "[]");
    localFallbackDb.packs = [...seed, ...custom];
    state.packs = localFallbackDb.packs;
    pill.textContent = `Browser Store · ${state.packs.length} Packs`;
  }
}

function handleLocalFallback(path, options) {
  const method = (options.method || "GET").toUpperCase();
  const body = options.body ? JSON.parse(options.body) : null;

  if (path === "/packs" && method === "GET") {
    return { packs: localFallbackDb.packs };
  }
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

function formatLabel(fmt) {
  if (fmt === "buzz_grid") return "5×5 Buzz Grid";
  if (fmt === "pounce_bounce") return "Pounce & Bounce";
  return "4-Clue Connect";
}

function escapeHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ============================================================================
// ROOM ACTIONS & REAL-TIME SYNC
// ============================================================================

async function createRoom(packId) {
  const nameInput = document.getElementById("host-name-input");
  const hostName = (nameInput?.value || PLAYER_NAME || "Quizmaster").trim();
  PLAYER_NAME = hostName;
  localStorage.setItem("kv_player_name", hostName);

  const res = await apiRequest("/rooms", {
    method: "POST",
    body: JSON.stringify({ packId, hostId: PLAYER_ID, hostName }),
  });
  enterRoom(res.room, res.version);
}

async function joinRoomByCode(code, rawName) {
  const cleanCode = code.trim().toUpperCase();
  const cleanName = (rawName || PLAYER_NAME || "Player").trim();
  if (!cleanCode) return alert("Enter a 4-character Room Code!");
  PLAYER_NAME = cleanName;
  localStorage.setItem("kv_player_name", cleanName);

  const res = await apiRequest(`/rooms/${cleanCode}/action`, {
    method: "POST",
    body: JSON.stringify({ playerId: PLAYER_ID, type: "join", name: cleanName }),
  });
  enterRoom(res.room, res.version);
}

function enterRoom(roomObj, version) {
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
  if (!state.room) return;
  try {
    const res = await apiRequest(
      `/rooms/${state.room.code}?sinceVersion=${state.roomVersion}&playerId=${PLAYER_ID}`
    );
    if (!res.unchanged && res.room) {
      const prevEvent = state.room.lastEvent;
      state.room = res.room;
      state.roomVersion = res.version;
      if (res.room.lastEvent !== prevEvent) playEventSound(res.room.lastEvent);
      // Do not clobber an actively focused text input while typing an answer!
      const activeTag = document.activeElement?.tagName;
      if (activeTag !== "INPUT" && activeTag !== "TEXTAREA") {
        render();
      } else {
        updateScoreboardOnly();
      }
    }
  } catch {
    // Ignore transient poll errors
  }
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
    const res = await apiRequest(`/rooms/${state.room.code}/action`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    const prevEvent = state.room.lastEvent;
    state.room = res.room;
    state.roomVersion = res.version;
    if (res.room.lastEvent !== prevEvent) playEventSound(res.room.lastEvent);
    render();
  } catch (err) {
    alert(err.message);
  }
}

function playEventSound(ev) {
  if (!ev) return;
  if (ev.includes("buzzed")) sfx.buzz();
  else if (ev.includes("✅") || ev.includes("🎯") || ev.includes("🔥")) sfx.correct();
  else if (ev.includes("❌") || ev.includes("💥")) sfx.wrong();
  else if (ev.includes("unlocked")) sfx.reveal();
}

function updateScoreboardOnly() {
  const banner = document.getElementById("live-event-text");
  if (banner && state.room) banner.textContent = state.room.lastEvent;
}

// ============================================================================
// DECLARATIVE UI RENDERING
// ============================================================================

function render() {
  const root = document.getElementById("app-root");
  if (!state.room) {
    renderHome(root);
  } else if (state.room.status === "lobby") {
    renderLobby(root, state.room);
  } else {
    renderGame(root, state.room);
  }
}

function renderHome(root) {
  const urlRoom = new URLSearchParams(window.location.search).get("room") || "";
  const visiblePacks = state.packs.filter(
    (p) => state.formatFilter === "all" || p.format === state.formatFilter
  );

  root.innerHTML = `
    <section class="hero-split">
      <div class="hero-card">
        <span class="eyebrow">Inspired by KVizzing with Kumar Varun &middot; Zero Login</span>
        <h1 class="hero-title display-font">Host a Live Quiz Night With Friends in 10 Seconds.</h1>
        <p style="color:var(--muted); margin:0 0 1.1rem; font-size:0.95rem;">
          Pick a format&mdash;<strong>5&times;5 Buzzing Grid</strong>, <strong>Comedians Pounce &amp; Bounce</strong>, or <strong>4-Clue Progressive Connect</strong>. Questions stream from our SQLite / Cloudflare D1 database, and friends join from their phones with a 4-letter code.
        </p>
        <div style="max-width:320px;">
          <label style="font-size:0.76rem; font-weight:700; color:var(--muted); display:block; margin-bottom:0.3rem;">YOUR DISPLAY NAME</label>
          <input id="host-name-input" class="input-field" placeholder="e.g. Varun / Diya" value="${escapeHtml(PLAYER_NAME || "Quizmaster")}" />
        </div>
      </div>

      <div class="join-card">
        <span class="eyebrow">Join a Friend's Room</span>
        <h2 style="margin:0 0 0.75rem; font-size:1.22rem;">Have a 4-Letter Room Code?</h2>
        <div style="display:flex; flex-direction:column; gap:0.65rem;">
          <input id="join-code-input" class="input-field mono" maxlength="6" placeholder="ROOM CODE (e.g. KV42)" value="${escapeHtml(urlRoom)}" style="text-transform:uppercase; font-weight:700;" />
          <input id="join-name-input" class="input-field" placeholder="Your Nickname" value="${escapeHtml(PLAYER_NAME)}" />
          <button id="join-room-btn" class="btn btn-emerald" type="button" style="padding:0.7rem;">Join Live Room &rarr;</button>
        </div>
      </div>
    </section>

    <section>
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem; margin-bottom:0.85rem;">
        <div class="filter-tabs" style="margin-bottom:0;">
          <button class="tab-chip ${state.formatFilter === "all" ? "active" : ""}" data-fmt="all" type="button">All Packs (${state.packs.length})</button>
          <button class="tab-chip ${state.formatFilter === "buzz_grid" ? "active" : ""}" data-fmt="buzz_grid" type="button">&#9889; 5&times;5 Buzz Grid</button>
          <button class="tab-chip ${state.formatFilter === "pounce_bounce" ? "active" : ""}" data-fmt="pounce_bounce" type="button">&#127897;&#65039; Pounce &amp; Bounce</button>
          <button class="tab-chip ${state.formatFilter === "progressive_connect" ? "active" : ""}" data-fmt="progressive_connect" type="button">&#129513; 4-Clue Connect</button>
        </div>
      </div>

      <div class="packs-grid">
        ${visiblePacks
          .map(
            (p) => `
          <article class="pack-card">
            <div class="pack-meta">
              <span class="fmt-badge fmt-${p.format}">${escapeHtml(p.thumbnail || "🎙️")} ${formatLabel(p.format)}</span>
              <span class="mono" style="font-size:0.75rem; color:var(--muted);">${p.question_count} Qs &middot; ${escapeHtml(p.difficulty.toUpperCase())}</span>
            </div>
            <h3 style="margin:0; font-size:1.15rem;">${escapeHtml(p.title)}</h3>
            <p style="margin:0; font-size:0.88rem; color:var(--muted); flex:1;">${escapeHtml(p.description)}</p>
            <div style="display:flex; justify-content:space-between; align-items:center; padding-top:0.65rem; border-top:1px solid var(--border);">
              <span class="mono" style="font-size:0.73rem; color:var(--muted);">${escapeHtml(p.source_tag)}</span>
              <button class="btn btn-primary" data-host-pack="${escapeHtml(p.id)}" type="button">Create Room &rarr;</button>
            </div>
          </article>`
          )
          .join("")}
      </div>
    </section>
  `;

  root.querySelectorAll("[data-fmt]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.formatFilter = btn.dataset.fmt;
      render();
    });
  });

  root.querySelectorAll("[data-host-pack]").forEach((btn) => {
    btn.addEventListener("click", () => createRoom(btn.dataset.hostPack));
  });

  document.getElementById("join-room-btn")?.addEventListener("click", () => {
    const code = document.getElementById("join-code-input").value;
    const name = document.getElementById("join-name-input").value;
    joinRoomByCode(code, name);
  });
}

function renderLobby(root, room) {
  const me = room.players.find((p) => p.id === PLAYER_ID);
  const isHost = Boolean(me?.isHost);
  const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${room.code}`;

  root.innerHTML = `
    <div class="stage-card" style="max-width:680px; margin:0 auto;">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem; margin-bottom:1rem;">
        <span class="fmt-badge fmt-${room.format}">${formatLabel(room.format)}</span>
        <span class="mono" style="font-size:0.82rem; color:var(--muted);">Zero-Login Lobby</span>
      </div>

      <h1 class="display-font" style="margin:0 0 0.4rem; font-size:1.75rem;">${escapeHtml(room.packTitle)}</h1>
      <p style="color:var(--muted); font-size:0.9rem; margin:0 0 1.25rem;">
        Share Room Code <strong class="mono" style="color:var(--amber); font-size:1.15rem;">${room.code}</strong> with friends on their phones, OR add local friends below for Zoom / Couch screen-share!
      </p>

      <div style="display:flex; gap:0.55rem; flex-wrap:wrap; margin-bottom:1.35rem;">
        <button id="copy-invite-btn" class="btn" type="button">&#128279; Copy Invite Link (${room.code})</button>
        ${
          isHost
            ? `<div style="display:flex; gap:0.4rem; flex:1; min-width:220px;">
                 <input id="couch-friend-input" class="input-field" placeholder="Add Couch/Zoom friend name..." />
                 <button id="add-couch-btn" class="btn" type="button">+ Add</button>
               </div>`
            : ""
        }
      </div>

      <h3 style="font-size:0.82rem; text-transform:uppercase; letter-spacing:0.05em; color:var(--muted); margin:0 0 0.6rem;">
        Players in Room (${room.players.length})
      </h3>
      <div class="scoreboard" style="margin-bottom:1.5rem;">
        ${room.players
          .map(
            (p) => `
          <div class="player-tile">
            <strong>${escapeHtml(p.name)} ${p.isHost ? "👑" : ""}</strong>
            <span class="mono" style="font-size:0.75rem; color:var(--emerald);">Ready</span>
          </div>`
          )
          .join("")}
      </div>

      ${
        isHost
          ? `<button id="start-match-btn" class="btn btn-primary" type="button" style="width:100%; padding:0.85rem; font-size:1rem;">Start Quiz Show &rarr;</button>`
          : `<p class="mono" style="text-align:center; color:var(--amber);">Waiting for host to start the match...</p>`
      }
    </div>
  `;

  document.getElementById("copy-invite-btn")?.addEventListener("click", async (e) => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      e.target.textContent = "Copied Invite Link ✓";
    } catch {}
  });

  document.getElementById("add-couch-btn")?.addEventListener("click", () => {
    const inp = document.getElementById("couch-friend-input");
    if (inp.value.trim()) sendAction("add_couch_player", { name: inp.value.trim() });
  });

  document.getElementById("start-match-btn")?.addEventListener("click", () => {
    sendAction("start_game");
  });
}

function renderGame(root, room) {
  const me = room.players.find((p) => p.id === PLAYER_ID);
  const isHost = Boolean(me?.isHost);
  const hasCouchPlayers = isHost && room.players.some((p) => p.id.startsWith("couch-"));

  const scoreboardHtml = `
    <div class="scoreboard">
      ${room.players
        .map((p) => {
          const isActing = isHost && hasCouchPlayers && state.actingPlayerId === p.id;
          return `
            <div class="player-tile ${isActing ? "active-turn" : ""}" data-act-as="${p.id}" title="${hasCouchPlayers ? "Click to buzz/answer as " + escapeHtml(p.name) : ""}">
              <div>
                <div style="font-weight:700; font-size:0.9rem;">${escapeHtml(p.name)} ${p.id === PLAYER_ID ? "(You)" : ""}</div>
                ${isActing ? `<div class="mono" style="font-size:0.68rem; color:var(--amber);">Controlling</div>` : ""}
              </div>
              <span class="player-score">${p.score}</span>
            </div>`;
        })
        .join("")}
    </div>

    <div class="event-banner">
      <span id="live-event-text">${escapeHtml(room.lastEvent)}</span>
      <span class="mono" style="font-size:0.76rem; color:var(--muted);">Room: <strong>${room.code}</strong></span>
    </div>
  `;

  if (room.status === "finished") {
    const sorted = [...room.players].sort((a, b) => b.score - a.score);
    root.innerHTML = `
      ${scoreboardHtml}
      <div class="stage-card" style="text-align:center;">
        <span class="eyebrow">Final Standings</span>
        <h2 class="display-font" style="font-size:2rem; margin:0.3rem 0 1rem;">&#127942; Winner: ${escapeHtml(sorted[0]?.name || "Player")} (${sorted[0]?.score ?? 0} pts)</h2>
        <button id="back-lobby-btn" class="btn btn-primary" type="button">Back to All Packs</button>
      </div>
    `;
    document.getElementById("back-lobby-btn")?.addEventListener("click", exitRoom);
    return;
  }

  let bodyHtml = "";
  if (room.format === "buzz_grid") {
    bodyHtml = renderBuzzGrid(room, isHost);
  } else if (room.format === "pounce_bounce") {
    bodyHtml = renderPounceBounce(room, isHost);
  } else {
    bodyHtml = renderProgressiveConnect(room, isHost);
  }

  root.innerHTML = scoreboardHtml + bodyHtml;

  if (hasCouchPlayers) {
    root.querySelectorAll("[data-act-as]").forEach((tile) => {
      tile.addEventListener("click", () => {
        state.actingPlayerId = tile.dataset.actAs;
        render();
      });
    });
  }

  bindFormatEvents(room, isHost);
}

function renderBuzzGrid(room, isHost) {
  const b = room.board;
  const actorId = isHost ? state.actingPlayerId : PLAYER_ID;

  let modalStage = "";
  if (b.activeCell) {
    const buzzerPlayer = room.players.find((p) => p.id === b.buzzerPlayerId);
    const alreadyTried = b.attemptedIds.includes(actorId);
    const penalty = Math.round(b.activeCell.points * 0.5);

    modalStage = `
      <div class="stage-card">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem;">
          <span class="fmt-badge fmt-buzz_grid">${escapeHtml(b.activeCell.categoryTitle)} &middot; +${b.activeCell.points} / -${penalty} pts</span>
          ${isHost ? `<button id="skip-q-btn" class="btn btn-danger" type="button">Reveal &amp; Close Cell</button>` : ""}
        </div>
        <p class="clue-text">${escapeHtml(b.activeCell.clue)}</p>

        ${
          !b.buzzerPlayerId
            ? `<button id="buzz-btn" class="buzzer-btn" type="button" ${alreadyTried ? "disabled" : ""}>
                 ${alreadyTried ? "Already Attempted" : "🔔 BUZZ IN! (Spacebar)"}
               </button>`
            : b.buzzerPlayerId === actorId
            ? `<form id="answer-form" style="display:flex; gap:0.55rem; flex-wrap:wrap;">
                 <input id="answer-input" class="input-field" style="flex:1; min-width:200px;" placeholder="Type your answer..." autofocus />
                 <button class="btn btn-emerald" type="submit">Lock Answer &rarr;</button>
               </form>`
            : `<p class="mono" style="color:var(--amber); font-weight:700;">🔔 ${escapeHtml(buzzerPlayer?.name || "Player")} has the buzzer!</p>`
        }
      </div>
    `;
  }

  const headers = b.categories
    .map((c) => `<div class="cat-header" title="${escapeHtml(c.description)}">${escapeHtml(c.title)}</div>`)
    .join("");

  const cells = b.cells
    .flat()
    .map((cell) => {
      if (cell.status === "solved") {
        return `<button class="grid-cell solved" disabled>✓ ${escapeHtml(cell.winnerName || "")}</button>`;
      }
      if (cell.status === "skipped") {
        return `<button class="grid-cell skipped" disabled>&mdash;</button>`;
      }
      return `<button class="grid-cell" data-cell="${cell.row},${cell.col}" ${b.activeCell ? "disabled" : ""}>${cell.points}</button>`;
    })
    .join("");

  return `
    ${modalStage}
    <div class="grid-scroll">
      <div class="buzz-board">
        ${headers}
        ${cells}
      </div>
    </div>
  `;
}

function renderPounceBounce(room, isHost) {
  const b = room.board;
  const actorId = isHost ? state.actingPlayerId : PLAYER_ID;
  const directPlayer = room.players.find((p) => p.id === b.directPlayerId);
  const turnPlayer = room.players[b.bounceTurnIdx % room.players.length];
  const myPounce = b.pounces?.[actorId];

  let actionArea = "";
  if (b.phase === "pounce") {
    if (actorId === b.directPlayerId) {
      actionArea = `
        <div style="padding:0.9rem; border-radius:11px; background:var(--bg-elev); border:1px solid var(--border);">
          <strong>You (${escapeHtml(directPlayer?.name)}) are on Direct!</strong> Wait while other players decide whether to Pounce (+10 / -5)...
          ${isHost ? `<div style="margin-top:0.7rem;"><button id="close-pounce-btn" class="btn btn-primary" type="button">Close Pounce Window &rarr; Go to Direct</button></div>` : ""}
        </div>`;
    } else if (myPounce) {
      actionArea = `
        <p class="mono" style="color:var(--emerald);">
          ${myPounce.passed ? "✓ Passed on Pounce." : `🐾 Pounce locked ("${escapeHtml(myPounce.answer)}")! Waiting for Direct...`}
        </p>
        ${isHost ? `<button id="close-pounce-btn" class="btn" type="button">Force Close Pounce Window</button>` : ""}`;
    } else {
      actionArea = `
        <form id="pounce-form" style="display:flex; gap:0.55rem; flex-wrap:wrap;">
          <input id="pounce-input" class="input-field" style="flex:1; min-width:210px;" placeholder="Secret Pounce (+10 right / -5 wrong)..." />
          <button class="btn btn-primary" type="submit">🐾 Lock Pounce</button>
          <button id="pass-pounce-btn" class="btn" type="button">Pass Pounce</button>
        </form>`;
    }
  } else if (b.phase === "direct_bounce") {
    if (turnPlayer?.id === actorId) {
      actionArea = `
        <div style="margin-bottom:0.6rem; font-size:0.86rem; color:var(--amber); font-weight:700;">
          &#127919; On the Clock (${turnPlayer.id === b.directPlayerId ? "Direct" : "Bounce"} &middot; +10 pts, 0 negative): ${escapeHtml(turnPlayer.name)}
        </div>
        <form id="bounce-form" style="display:flex; gap:0.55rem; flex-wrap:wrap;">
          <input id="bounce-input" class="input-field" style="flex:1; min-width:210px;" placeholder="Type Direct/Bounce answer..." autofocus />
          <button class="btn btn-emerald" type="submit">Submit Answer</button>
          <button id="pass-bounce-btn" class="btn" type="button">Pass Clockwise &rarr;</button>
        </form>`;
    } else {
      actionArea = `<p class="mono" style="color:var(--amber);">Waiting for <strong>${escapeHtml(turnPlayer?.name)}</strong> on ${turnPlayer?.id === b.directPlayerId ? "Direct" : "Bounce"}...</p>`;
    }
  } else {
    actionArea = `
      <div style="background:var(--emerald-soft); border:1px solid var(--emerald); border-radius:12px; padding:1rem; margin-bottom:1rem;">
        <div class="mono" style="font-size:0.76rem; color:var(--emerald); font-weight:800;">CANONICAL ANSWER</div>
        <div style="font-size:1.3rem; font-weight:800; margin:0.2rem 0 0.6rem;">${escapeHtml(b.revealedAnswer)}</div>
        ${b.resolutionLog.map((l) => `<div style="font-size:0.85rem;">&bull; ${escapeHtml(l)}</div>`).join("")}
      </div>
      ${isHost ? `<button id="next-q-btn" class="btn btn-primary" type="button">Next Question &rarr;</button>` : ""}
    `;
  }

  return `
    <div class="stage-card">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem;">
        <span class="fmt-badge fmt-pounce_bounce">Question ${b.qIndex + 1} of ${b.totalQuestions} &middot; Direct: ${escapeHtml(directPlayer?.name || "")}</span>
        ${isHost && b.fundaHint && !b.hintShown && b.phase !== "resolved" ? `<button id="show-hint-btn" class="btn" type="button">&#128161; Drop KV Hint</button>` : ""}
      </div>
      <p class="clue-text">${escapeHtml(b.clue)}</p>
      ${b.hintShown && b.fundaHint ? `<p style="font-size:0.88rem; color:var(--amber); margin-top:-0.5rem; margin-bottom:1rem;">&#128161; Hint: ${escapeHtml(b.fundaHint)}</p>` : ""}
      ${actionArea}
    </div>
  `;
}

function renderProgressiveConnect(room, isHost) {
  const b = room.board;
  const actorId = isHost ? state.actingPlayerId : PLAYER_ID;
  const buzzerPlayer = room.players.find((p) => p.id === b.buzzerPlayerId);
  const alreadyTried = b.attemptedIds.includes(actorId);

  return `
    <div class="stage-card">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem; margin-bottom:0.9rem;">
        <span class="fmt-badge fmt-progressive_connect">Connect ${b.roundIdx + 1}/${b.totalRounds} &middot; Worth +${b.currentPoints} pts (-10 wrong)</span>
        <div style="display:flex; gap:0.45rem;">
          ${b.phase === "active" && b.revealedCount < 4 && !b.buzzerPlayerId ? `<button id="reveal-clue-btn" class="btn" type="button">Unlock Clue ${b.revealedCount + 1}</button>` : ""}
          ${isHost && b.phase === "active" ? `<button id="skip-q-btn" class="btn btn-danger" type="button">Reveal Connect</button>` : ""}
        </div>
      </div>

      ${b.visibleClues.map((c) => `<div class="clue-step">${escapeHtml(c)}</div>`).join("")}
      <p style="font-weight:700; margin:0.9rem 0;">${escapeHtml(b.prompt)}</p>

      ${
        b.phase === "resolved"
          ? `<div style="background:var(--emerald-soft); border:1px solid var(--emerald); border-radius:12px; padding:1rem; margin-bottom:1rem;">
               <div style="font-size:1.25rem; font-weight:800;">Connection: ${escapeHtml(b.revealedAnswer)}</div>
               ${b.explanation ? `<p style="margin:0.35rem 0 0; font-size:0.88rem;">${escapeHtml(b.explanation)}</p>` : ""}
             </div>
             ${isHost ? `<button id="next-q-btn" class="btn btn-primary" type="button">Next Connect Round &rarr;</button>` : ""}`
          : !b.buzzerPlayerId
          ? `<button id="buzz-btn" class="buzzer-btn" type="button" ${alreadyTried ? "disabled" : ""}>
               ${alreadyTried ? "Locked Out This Round" : `🔔 BUZZ FOR +${b.currentPoints} PTS`}
             </button>`
          : b.buzzerPlayerId === actorId
          ? `<form id="answer-form" style="display:flex; gap:0.55rem; flex-wrap:wrap;">
               <input id="answer-input" class="input-field" style="flex:1; min-width:200px;" placeholder="What connects them?" autofocus />
               <button class="btn btn-emerald" type="submit">Submit Connect &rarr;</button>
             </form>`
          : `<p class="mono" style="color:var(--amber); font-weight:700;">🔔 ${escapeHtml(buzzerPlayer?.name)} is answering...</p>`
      }
    </div>
  `;
}

function bindFormatEvents() {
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
  if (state.pollTimer) clearInterval(state.pollTimer);
  state.room = null;
  const url = new URL(window.location.href);
  url.searchParams.delete("room");
  window.history.replaceState({}, "", url);
  render();
}

// ============================================================================
// PACK UPLOAD / TEMPLATE GENERATOR MODAL & TOPBAR CONTROLS
// ============================================================================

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
  // Spacebar shortcut for buzzing in when not typing in an input!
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

  const themeBtn = document.getElementById("theme-toggle-btn");
  themeBtn.addEventListener("click", () => {
    const next = document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", next);
    themeBtn.innerHTML = next === "light" ? "&#127769; Dark" : "&#9728;&#65039; Light";
  });

  const soundBtn = document.getElementById("sound-toggle-btn");
  soundBtn.addEventListener("click", () => {
    sfx.muted = !sfx.muted;
    soundBtn.innerHTML = sfx.muted ? "&#128263; Muted" : "&#128266; SFX";
  });

  // Pack Upload / Scaffold Modal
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
      modalMsg.textContent = "Template loaded — edit any clue/answer and click Save Pack to DB!";
      modalMsg.style.color = "var(--muted)";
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
      modalMsg.textContent = `Saved "${parsed.title}" to database!`;
      modalMsg.style.color = "var(--emerald)";
      setTimeout(() => {
        modal.hidden = true;
        render();
      }, 650);
    } catch (err) {
      modalMsg.textContent = `Error: ${err.message}`;
      modalMsg.style.color = "var(--crimson)";
    }
  });

  await initBackend();
  render();
});
