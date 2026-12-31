/**
 * Shared Pure Game Engine for all 3 Kumar Varun formats:
 *   1. `buzz_grid`           — 5x5 Buzzer Grid (+Points / -Half Points steal)
 *   2. `pounce_bounce`       — Secret Pounce (+10 / -5) + Direct & Clockwise Bounce (+10 / 0)
 *   3. `progressive_connect` — 4-Clue Connect (+40 -> +30 -> +20 -> +10, -10 wrong buzz)
 *
 * Used identically by `backend/routes.ts` (Hono + SQLite/D1) AND static Couch/Solo fallback!
 */
import { isAnswerMatch } from "./matcher.js";

export function createInitialRoomState(code, pack, hostId, hostName) {
  return {
    code,
    packId: pack.id,
    packTitle: pack.title,
    format: pack.format,
    status: "lobby",
    players: [{ id: hostId, name: String(hostName || "Host").trim() || "Host", isHost: true, score: 0 }],
    payload: pack.payload,
    board: null,
    lastEvent: `${hostName} opened room ${code}`,
  };
}

function initBoardForFormat(state) {
  if (state.format === "buzz_grid") {
    const cats = state.payload.categories.slice(0, 5);
    const cells = Array.from({ length: 5 }, (_, r) =>
      cats.map((cat, c) => ({
        row: r,
        col: c,
        points: cat.questions[r]?.points ?? (r + 1) * 10,
        status: "hidden",
        winnerName: null,
      }))
    );
    return {
      categories: cats.map((c) => ({
        title: c.title,
        description: c.description,
        specialRule: c.specialRule || null,
      })),
      cells,
      activeCell: null,
      buzzerPlayerId: null,
      attemptedIds: [],
      revealedAnswer: null,
    };
  }

  if (state.format === "pounce_bounce") {
    return buildPounceQuestionBoard(state, 0, 0);
  }

  return buildConnectRoundBoard(state, 0);
}

function buildPounceQuestionBoard(state, qIndex, directIdx) {
  const q = state.payload.questions[qIndex];
  const n = state.players.length;
  const safeDirect = directIdx % Math.max(1, n);
  return {
    qIndex,
    totalQuestions: state.payload.questions.length,
    clue: q.clue,
    fundaHint: q.fundaHint || null,
    hintShown: false,
    directPlayerId: state.players[safeDirect]?.id ?? state.players[0].id,
    bounceTurnIdx: safeDirect,
    phase: n > 1 ? "pounce" : "direct_bounce",
    pounces: {},
    bounceAttemptedIds: [],
    revealedAnswer: null,
    videoUrl: q.videoUrl || null,
    resolutionLog: [],
  };
}

function buildConnectRoundBoard(state, roundIdx) {
  const r = state.payload.rounds[roundIdx];
  return {
    roundIdx,
    totalRounds: state.payload.rounds.length,
    prompt: r.prompt,
    revealedCount: 1,
    visibleClues: [r.clues[0]],
    currentPoints: state.payload.pointsLadder?.[0] ?? 40,
    buzzerPlayerId: null,
    attemptedIds: [],
    phase: "active",
    revealedAnswer: null,
    explanation: null,
  };
}

export function applyRoomAction(state, playerId, action) {
  const player = state.players.find((p) => p.id === playerId);

  if (action.type === "join") {
    const cleanName = String(action.name || "Player").trim().slice(0, 22) || "Player";
    if (!player) {
      if (state.players.length >= 8) throw new Error("Room is full (max 8 players)");
      state.players.push({ id: playerId, name: cleanName, isHost: false, score: 0 });
      state.lastEvent = `${cleanName} joined the room!`;
    }
    return state;
  }

  if (!player) throw new Error("Join the room first");

  if (action.type === "add_couch_player" && player.isHost) {
    const friendName = String(action.name || "").trim().slice(0, 22);
    if (friendName && state.players.length < 8) {
      const fid = `couch-${Date.now().toString(36)}-${state.players.length}`;
      state.players.push({ id: fid, name: friendName, isHost: false, score: 0 });
      state.lastEvent = `Added ${friendName} to scoreboard`;
    }
    return state;
  }

  if (action.type === "start_game") {
    if (!player.isHost) throw new Error("Only the host can start the game");
    state.status = "playing";
    state.board = initBoardForFormat(state);
    state.lastEvent = `Game on! Playing ${state.packTitle}`;
    return state;
  }

  if (state.status !== "playing" || !state.board) return state;

  const actor =
    player.isHost && action.asPlayerId
      ? state.players.find((p) => p.id === action.asPlayerId) ?? player
      : player;

  // 1. BUZZING WITH KVIZZING (5x5 GRID)
  if (state.format === "buzz_grid") {
    const b = state.board;

    if (action.type === "select_cell") {
      if (b.activeCell) return state;
      const { row, col } = action;
      const cell = b.cells?.[row]?.[col];
      if (!cell || cell.status !== "hidden") return state;

      const cat = state.payload.categories[col];
      const q = cat.questions[row];
      cell.status = "active";
      b.activeCell = {
        row,
        col,
        categoryTitle: cat.title,
        clue: q.clue,
        points: q.points,
        specialRule: cat.specialRule || null,
      };
      b.buzzerPlayerId = state.players.length === 1 ? actor.id : null;
      b.attemptedIds = [];
      b.revealedAnswer = null;
      state.lastEvent = `${actor.name} picked ${cat.title} for ${q.points} pts`;
      return state;
    }

    if (action.type === "buzz" && b.activeCell && !b.buzzerPlayerId) {
      if (b.attemptedIds.includes(actor.id)) return state;
      b.buzzerPlayerId = actor.id;
      state.lastEvent = `🔔 ${actor.name} buzzed in first!`;
      return state;
    }

    if (action.type === "submit_answer" && b.activeCell && b.buzzerPlayerId === actor.id) {
      const { row, col, points, specialRule } = b.activeCell;
      const q = state.payload.categories[col].questions[row];
      const ok = isAnswerMatch(action.answer, q.answer, q.aliases, specialRule);

      if (ok) {
        actor.score += points;
        b.cells[row][col].status = "solved";
        b.cells[row][col].winnerName = actor.name;
        b.revealedAnswer = q.answer;
        b.lastVideoUrl = q.videoUrl || null;
        b.activeCell = null;
        b.buzzerPlayerId = null;
        state.lastEvent = `✅ ${actor.name} nailed "${q.answer}" (+${points} pts)!`;
        checkGridFinished(state);
      } else {
        const penalty = Math.round(points * (state.payload.negativeRatio ?? 0.5));
        actor.score -= penalty;
        b.attemptedIds.push(actor.id);
        b.buzzerPlayerId = null;
        state.lastEvent = `❌ ${actor.name} missed (-${penalty} pts)! Floor open to steal!`;

        if (b.attemptedIds.length >= state.players.length) {
          b.cells[row][col].status = "skipped";
          b.revealedAnswer = q.answer;
          b.activeCell = null;
          state.lastEvent = `Nobody got it! Answer: "${q.answer}"`;
          checkGridFinished(state);
        }
      }
      return state;
    }

    if (action.type === "skip_question" && player.isHost && b.activeCell) {
      const { row, col } = b.activeCell;
      const q = state.payload.categories[col].questions[row];
      b.cells[row][col].status = "skipped";
      b.revealedAnswer = q.answer;
      b.activeCell = null;
      b.buzzerPlayerId = null;
      state.lastEvent = `Question closed — Answer: "${q.answer}"`;
      checkGridFinished(state);
      return state;
    }
  }

  // 2. POUNCE & BOUNCE
  if (state.format === "pounce_bounce") {
    const b = state.board;
    const q = state.payload.questions[b.qIndex];

    if (action.type === "show_hint" && player.isHost) {
      b.hintShown = true;
      state.lastEvent = "KV dropped a workable hint!";
      return state;
    }

    if (action.type === "submit_pounce" && b.phase === "pounce") {
      if (actor.id === b.directPlayerId) return state;
      const passed = Boolean(action.pass);
      b.pounces[actor.id] = { answer: passed ? "" : String(action.answer || ""), passed };
      state.lastEvent = passed ? `${actor.name} passed on Pounce` : `🐾 ${actor.name} locked a secret Pounce!`;

      const nonDirect = state.players.filter((p) => p.id !== b.directPlayerId);
      if (nonDirect.every((p) => b.pounces[p.id] !== undefined)) {
        closePouncePhase(state);
      }
      return state;
    }

    if (action.type === "close_pounce" && player.isHost && b.phase === "pounce") {
      closePouncePhase(state);
      return state;
    }

    if (action.type === "submit_bounce" && b.phase === "direct_bounce") {
      const currentTurnPlayer = state.players[b.bounceTurnIdx % state.players.length];
      if (!currentTurnPlayer || currentTurnPlayer.id !== actor.id) return state;

      const passed = Boolean(action.pass);
      const ok = !passed && isAnswerMatch(action.answer, q.answer, q.aliases);

      if (ok) {
        actor.score += 10;
        b.resolutionLog.push(`🎯 ${actor.name} cracked it on ${actor.id === b.directPlayerId ? "Direct" : "Bounce"} (+10)!`);
        resolvePouncesAndFinishQuestion(state);
      } else {
        b.bounceAttemptedIds.push(actor.id);
        b.resolutionLog.push(`${actor.name} ${passed ? "passed" : `guessed "${action.answer}" (0 penalty on bounce)`}`);
        let nextIdx = -1;
        for (let step = 1; step <= state.players.length; step++) {
          const candIdx = (b.bounceTurnIdx + step) % state.players.length;
          const cand = state.players[candIdx];
          const pounced = b.pounces[cand.id] && !b.pounces[cand.id].passed;
          if (!pounced && !b.bounceAttemptedIds.includes(cand.id)) {
            nextIdx = candIdx;
            break;
          }
        }
        if (nextIdx === -1) {
          resolvePouncesAndFinishQuestion(state);
        } else {
          b.bounceTurnIdx = nextIdx;
          state.lastEvent = `↪️ Bounced clockwise to ${state.players[nextIdx].name}!`;
        }
      }
      return state;
    }

    if (action.type === "next_question" && player.isHost && b.phase === "resolved") {
      if (b.qIndex + 1 >= b.totalQuestions) {
        state.status = "finished";
        state.lastEvent = "🏆 Match complete! Final standings locked.";
      } else {
        const nextDirect = (b.qIndex + 1) % state.players.length;
        state.board = buildPounceQuestionBoard(state, b.qIndex + 1, nextDirect);
        state.lastEvent = `Question ${b.qIndex + 2} — Direct to ${state.players[nextDirect].name}!`;
      }
      return state;
    }
  }

  // 3. 4-CLUE PROGRESSIVE CONNECT
  if (state.format === "progressive_connect") {
    const b = state.board;
    const round = state.payload.rounds[b.roundIdx];
    const ladder = state.payload.pointsLadder ?? [40, 30, 20, 10];

    if (action.type === "reveal_clue" && b.phase === "active" && !b.buzzerPlayerId) {
      if (b.revealedCount < round.clues.length) {
        b.revealedCount += 1;
        b.visibleClues = round.clues.slice(0, b.revealedCount);
        b.currentPoints = ladder[b.revealedCount - 1] ?? 10;
        state.lastEvent = `Clue ${b.revealedCount} unlocked (worth +${b.currentPoints} pts)`;
      }
      return state;
    }

    if (action.type === "buzz" && b.phase === "active" && !b.buzzerPlayerId) {
      if (b.attemptedIds.includes(actor.id)) return state;
      b.buzzerPlayerId = actor.id;
      state.lastEvent = `🔔 ${actor.name} buzzed at +${b.currentPoints} pts!`;
      return state;
    }

    if (action.type === "submit_answer" && b.phase === "active" && b.buzzerPlayerId === actor.id) {
      const ok = isAnswerMatch(action.answer, round.answer, round.aliases);
      if (ok) {
        actor.score += b.currentPoints;
        b.phase = "resolved";
        b.buzzerPlayerId = null;
        b.visibleClues = round.clues;
        b.revealedAnswer = round.answer;
        b.explanation = round.explanation || "";
        state.lastEvent = `🔥 ${actor.name} connected "${round.answer}" on Clue ${b.revealedCount} (+${b.currentPoints} pts)!`;
      } else {
        const pen = Math.abs(state.payload.wrongPenalty ?? -10);
        actor.score -= pen;
        b.attemptedIds.push(actor.id);
        b.buzzerPlayerId = null;
        state.lastEvent = `❌ ${actor.name} missed (-${pen} pts)!`;
        if (b.attemptedIds.length >= state.players.length && b.revealedCount >= round.clues.length) {
          b.phase = "resolved";
          b.visibleClues = round.clues;
          b.revealedAnswer = round.answer;
          b.explanation = round.explanation || "";
        }
      }
      return state;
    }

    if (action.type === "skip_question" && player.isHost && b.phase === "active") {
      b.phase = "resolved";
      b.buzzerPlayerId = null;
      b.visibleClues = round.clues;
      b.revealedAnswer = round.answer;
      b.explanation = round.explanation || "";
      state.lastEvent = `Connect revealed: "${round.answer}"`;
      return state;
    }

    if (action.type === "next_question" && player.isHost && b.phase === "resolved") {
      if (b.roundIdx + 1 >= b.totalRounds) {
        state.status = "finished";
        state.lastEvent = "🏆 Connect Finale complete!";
      } else {
        state.board = buildConnectRoundBoard(state, b.roundIdx + 1);
        state.lastEvent = `Connect Round ${b.roundIdx + 2} — Clue 1 (+40 pts) live!`;
      }
      return state;
    }
  }

  return state;
}

function checkGridFinished(state) {
  const allDone = state.board.cells.every((row) =>
    row.every((c) => c.status === "solved" || c.status === "skipped")
  );
  if (allDone) {
    state.status = "finished";
    state.lastEvent = "🏆 All 25 grid cells cleared! Match complete!";
  }
}

function closePouncePhase(state) {
  const b = state.board;
  b.phase = "direct_bounce";
  const directPlayer = state.players.find((p) => p.id === b.directPlayerId);
  state.lastEvent = `Pounce window closed! Direct question to ${directPlayer?.name ?? "Direct Team"}.`;
}

function resolvePouncesAndFinishQuestion(state) {
  const b = state.board;
  const q = state.payload.questions[b.qIndex];
  for (const [pid, entry] of Object.entries(b.pounces)) {
    if (entry.passed) continue;
    const p = state.players.find((x) => x.id === pid);
    if (!p) continue;
    const ok = isAnswerMatch(entry.answer, q.answer, q.aliases);
    entry.correct = ok;
    entry.delta = ok ? 10 : -5;
    p.score += entry.delta;
    b.resolutionLog.unshift(
      ok
        ? `🐾 Pounce HIT: ${p.name} wrote "${entry.answer}" (+10)!`
        : `💥 Pounce MISS: ${p.name} wrote "${entry.answer}" (-5)!`
    );
  }
  b.phase = "resolved";
  b.revealedAnswer = q.answer;
  state.lastEvent = `Answer: "${q.answer}"`;
}

export function sanitizeRoomForClient(state, viewerId) {
  const { payload, ...publicPart } = state;
  if (!publicPart.board) return publicPart;

  const boardCopy = JSON.parse(JSON.stringify(publicPart.board));
  if (state.format === "pounce_bounce" && boardCopy.phase !== "resolved") {
    const masked = {};
    for (const [pid, pData] of Object.entries(boardCopy.pounces || {})) {
      masked[pid] = {
        submitted: !pData.passed,
        passed: pData.passed,
        answer: pid === viewerId ? pData.answer : undefined,
      };
    }
    boardCopy.pounces = masked;
  }
  return { ...publicPart, board: boardCopy };
}
