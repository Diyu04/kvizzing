/**
 * Shared Pure Game Engine for all 4 Authentic Kumar Varun Formats:
 *   1. `buzz_grid`           — 5x5 Buzzing Grid (+Points / -Half Points steal)
 *   2. `pounce_bounce`       — Secret Pounce (+10 / -5) + Direct & Clockwise Bounce (+10, or +11/+12/+13 InfiBounce!)
 *   3. `progressive_connect` — 4-Clue Connect (+40 -> +30 -> +20 -> +10, -10 wrong buzz)
 *   4. `rapid_buzzer`        — Open-to-All Quick Buzzer Finale (+10 / -5, 25s Shot Clock!)
 *
 * Also supports Quizmaster `host_override` ("KV: Close enough, I'll give it to you!")
 * and `shotClockDeadline` (25s turn timer).
 */
import { isAnswerMatch } from "./matcher.js";

const SHOT_CLOCK_MS = 25_000;

export function createInitialRoomState(code, pack, hostId, hostName, options = {}) {
  const isSolo = Boolean(options?.isSolo);
  const state = {
    code,
    isSolo,
    packId: pack.id,
    packTitle: pack.title,
    format: pack.format,
    status: isSolo ? "playing" : "lobby",
    players: [{ id: hostId, name: String(hostName || "Host").trim() || "Host", isHost: true, score: 0 }],
    chat: [
      {
        sender: "🎙️ KV Bot",
        text: "Welcome to the panel! Remember: No Googling — KV sab dekh raha hai 👀",
        ts: Date.now(),
      },
    ],
    payload: pack.payload,
    board: null,
    lastEvent: isSolo ? `🎯 Solo Run started: ${pack.title}` : `${hostName} opened room ${code}`,
  };
  if (isSolo) {
    state.board = initBoardForFormat(state);
  }
  return state;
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
      boardControllerId: state.players[0]?.id || null,
      activeCell: null,
      buzzerPlayerId: null,
      shotClockDeadline: null,
      attemptedIds: [],
      lastDisputed: null,
      revealedAnswer: null,
      lastVideoUrl: null,
    };
  }

  if (state.format === "pounce_bounce") {
    return buildPounceQuestionBoard(state, 0, 0);
  }

  if (state.format === "rapid_buzzer") {
    return buildRapidQuestionBoard(state, 0);
  }

  return buildConnectRoundBoard(state, 0);
}

function buildPounceQuestionBoard(state, qIndex, directIdx) {
  const q = state.payload.questions[qIndex];
  const n = state.players.length;
  const safeDirect = directIdx % Math.max(1, n);
  const isInfi = Boolean(state.payload.infibounce);
  return {
    qIndex,
    totalQuestions: state.payload.questions.length,
    clue: q.clue,
    fundaHint: q.fundaHint || null,
    videoUrl: q.videoUrl || null,
    hintShown: false,
    infibounce: isInfi,
    passBonus: 0, // Escalates +0 -> +1 -> +2 -> +3 on InfiBounce passes!
    directPlayerId: state.players[safeDirect]?.id ?? state.players[0].id,
    bounceTurnIdx: safeDirect,
    phase: n > 1 ? "pounce" : "direct_bounce",
    shotClockDeadline: Date.now() + SHOT_CLOCK_MS,
    pounces: {},
    bounceAttemptedIds: [],
    lastDisputed: null,
    revealedAnswer: null,
    resolutionLog: [],
  };
}

function buildRapidQuestionBoard(state, qIndex) {
  const q = state.payload.questions[qIndex];
  return {
    qIndex,
    totalQuestions: state.payload.questions.length,
    clue: q.clue,
    fundaHint: q.fundaHint || null,
    videoUrl: q.videoUrl || null,
    points: state.payload.points ?? 10,
    wrongPenalty: Math.abs(state.payload.wrongPenalty ?? 5),
    buzzerPlayerId: state.players.length === 1 ? state.players[0].id : null,
    shotClockDeadline: Date.now() + SHOT_CLOCK_MS,
    attemptedIds: [],
    lastDisputed: null,
    phase: "active", // 'active' | 'resolved'
    revealedAnswer: null,
  };
}

function buildConnectRoundBoard(state, roundIdx) {
  const r = state.payload.rounds[roundIdx];
  const isSolo = state.players.length === 1;
  return {
    roundIdx,
    totalRounds: state.payload.rounds.length,
    prompt: r.prompt,
    revealedCount: 1,
    visibleClues: [r.clues[0]],
    currentPoints: state.payload.pointsLadder?.[0] ?? 40,
    buzzerPlayerId: isSolo ? state.players[0].id : null,
    shotClockDeadline: isSolo ? Date.now() + SHOT_CLOCK_MS : null,
    attemptedIds: [],
    lastDisputed: null,
    phase: "active",
    revealedAnswer: null,
    explanation: null,
  };
}

function formatReactionTag(ms) {
  const n = Number(ms);
  if (!Number.isFinite(n) || n < 60 || n > 25000) return "";
  return ` in ${(n / 1000).toFixed(2)}s`;
}

export function applyRoomAction(state, playerId, action) {
  const player = state.players.find((p) => p.id === playerId);

  if (action.type === "join") {
    const cleanName = String(action.name || "Player").trim().slice(0, 24) || "Player";
    if (!player) {
      if (state.players.length >= 8) throw new Error("Room is full (max 8 players)");
      state.players.push({ id: playerId, name: cleanName, isHost: false, score: 0 });
      state.lastEvent = `${cleanName} joined the panel!`;
    }
    return state;
  }

  if (!player) throw new Error("Join the room first");

  if (action.type === "chat") {
    const msg = String(action.text || "").trim().slice(0, 180);
    if (msg) {
      state.chat = state.chat || [];
      state.chat.push({ sender: player.name, text: msg, ts: Date.now() });
      if (state.chat.length > 35) state.chat = state.chat.slice(-35);
    }
    return state;
  }

  if (action.type === "add_couch_player" && player.isHost) {
    const friendName = String(action.name || "").trim().slice(0, 24);
    if (friendName && state.players.length < 8) {
      const fid = `couch-${Date.now().toString(36)}-${state.players.length}`;
      state.players.push({ id: fid, name: friendName, isHost: false, score: 0 });
      state.lastEvent = `Added ${friendName} to the couch`;
    }
    return state;
  }

  if (action.type === "leave_room") {
    if (state.players.length > 1) {
      const wasHost = player.isHost;
      state.players = state.players.filter((p) => p.id !== playerId);
      if (wasHost && state.players[0]) state.players[0].isHost = true;
      if (state.board?.boardControllerId === playerId) {
        state.board.boardControllerId = state.players[0]?.id || null;
      }
      state.lastEvent = `${player.name} left the studio.`;
    }
    return state;
  }

  if (action.type === "lobby_hype" && state.status === "lobby") {
    const label = String(action.text || "🔥 Ready to roll!").trim().slice(0, 60);
    state.lastEvent = `${player.name}: ${label}`;
    state.chat = state.chat || [];
    state.chat.push({ sender: player.name, text: label, ts: Date.now() });
    if (state.chat.length > 35) state.chat = state.chat.slice(-35);
    return state;
  }

  if (action.type === "start_game") {
    if (!player.isHost) throw new Error("Only the Quizmaster can start the episode");
    state.status = "playing";
    state.board = initBoardForFormat(state);
    state.lastEvent = `Cameras rolling! Playing ${state.packTitle}`;
    return state;
  }

  if (state.status !== "playing" || !state.board) return state;

  // ==========================================================================
  // QUIZMASTER OVERRIDE: "KV Says Close Enough — I'll Give It To You!"
  // ==========================================================================
  if (action.type === "host_override" && player.isHost && state.board.lastDisputed) {
    const disp = state.board.lastDisputed;
    const beneficiary = state.players.find((p) => p.id === disp.playerId);
    if (beneficiary) {
      beneficiary.score += disp.refundPenalty + disp.awardPoints;
      state.board.lastDisputed = null;

      if (state.format === "buzz_grid" && disp.cell) {
        const { row, col } = disp.cell;
        state.board.cells[row][col].status = "solved";
        state.board.cells[row][col].winnerName = beneficiary.name;
        state.board.boardControllerId = beneficiary.id;
        state.board.revealedAnswer = disp.canonicalAnswer;
        state.board.lastVideoUrl = disp.videoUrl || null;
        state.board.activeCell = null;
        state.board.buzzerPlayerId = null;
        checkGridFinished(state);
      } else if (state.format === "pounce_bounce") {
        state.board.resolutionLog.push(
          `👍 KV Override: Gave "${disp.typedAnswer}" to ${beneficiary.name} (+${disp.awardPoints})!`
        );
        resolvePouncesAndFinishQuestion(state);
      } else if (state.format === "rapid_buzzer") {
        state.board.phase = "resolved";
        state.board.buzzerPlayerId = null;
        state.board.revealedAnswer = disp.canonicalAnswer;
      } else if (state.format === "progressive_connect") {
        const round = state.payload.rounds[state.board.roundIdx];
        state.board.phase = "resolved";
        state.board.buzzerPlayerId = null;
        state.board.visibleClues = round.clues;
        state.board.revealedAnswer = round.answer;
        state.board.explanation = round.explanation || "";
      }

      state.lastEvent = `👍 KV: "I'll give '${disp.typedAnswer}' to ${beneficiary.name}!" (+${disp.awardPoints} pts)`;
    }
    return state;
  }

  const actor =
    player.isHost && action.asPlayerId
      ? state.players.find((p) => p.id === action.asPlayerId) ?? player
      : player;

  // ==========================================================================
  // ENFORCED 25-SECOND SHOT CLOCK AUTO-EXPIRY
  // ==========================================================================
  if (action.type === "timeout_turn") {
    const b = state.board;
    if (!b.shotClockDeadline || Date.now() < b.shotClockDeadline - 800) {
      return state;
    }

    if (state.format === "buzz_grid" && b.activeCell) {
      const { row, col, points } = b.activeCell;
      const q = state.payload.categories[col].questions[row];
      if (b.buzzerPlayerId) {
        const offender = state.players.find((p) => p.id === b.buzzerPlayerId);
        const pen = Math.round(points * (state.payload.negativeRatio ?? 0.5));
        if (offender) offender.score -= pen;
        b.attemptedIds.push(b.buzzerPlayerId);
        b.buzzerPlayerId = null;
        if (b.attemptedIds.length >= state.players.length) {
          b.cells[row][col].status = "skipped";
          b.revealedAnswer = q.answer;
          b.lastVideoUrl = q.videoUrl || null;
          b.activeCell = null;
          b.shotClockDeadline = null;
          state.lastEvent = `⏰ Shot clock expired — Answer: "${q.answer}"`;
          checkGridFinished(state);
        } else {
          b.shotClockDeadline = Date.now() + SHOT_CLOCK_MS;
          state.lastEvent = `⏰ ${offender?.name || "Player"} ran out of time (-${pen} pts)! Steal open!`;
        }
      } else {
        b.cells[row][col].status = "skipped";
        b.revealedAnswer = q.answer;
        b.lastVideoUrl = q.videoUrl || null;
        b.activeCell = null;
        b.shotClockDeadline = null;
        state.lastEvent = `⏰ Time's up! Answer: "${q.answer}"`;
        checkGridFinished(state);
      }
      return state;
    }

    if (state.format === "pounce_bounce") {
      if (b.phase === "pounce") {
        closePouncePhase(state);
      } else if (b.phase === "direct_bounce") {
        const curPlayer = state.players[b.bounceTurnIdx % state.players.length];
        if (curPlayer) b.bounceAttemptedIds.push(curPlayer.id);
        if (b.infibounce) b.passBonus = Math.min(3, b.passBonus + 1);
        b.resolutionLog.push(`⏰ ${curPlayer?.name || "Player"} timed out on clock`);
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
          b.shotClockDeadline = null;
          resolvePouncesAndFinishQuestion(state);
        } else {
          b.bounceTurnIdx = nextIdx;
          b.shotClockDeadline = Date.now() + SHOT_CLOCK_MS;
          state.lastEvent = `⏰ Clock expired! Bounced to ${state.players[nextIdx].name}!`;
        }
      }
      return state;
    }

    if ((state.format === "rapid_buzzer" || state.format === "progressive_connect") && b.phase === "active") {
      if (b.buzzerPlayerId) {
        const offender = state.players.find((p) => p.id === b.buzzerPlayerId);
        const pen = state.format === "rapid_buzzer" ? b.wrongPenalty : Math.abs(state.payload.wrongPenalty ?? 10);
        if (offender) offender.score -= pen;
        b.attemptedIds.push(b.buzzerPlayerId);
        b.buzzerPlayerId = null;
        b.shotClockDeadline = Date.now() + SHOT_CLOCK_MS;
        state.lastEvent = `⏰ ${offender?.name || "Player"} timed out (-${pen} pts)!`;
      } else if (state.format === "rapid_buzzer") {
        const q = state.payload.questions[b.qIndex];
        b.phase = "resolved";
        b.shotClockDeadline = null;
        b.revealedAnswer = q.answer;
        state.lastEvent = `⏰ Time's up! Answer: "${q.answer}"`;
      }
      return state;
    }
  }

  // ==========================================================================
  // FORMAT 1: BUZZING WITH KVIZZING (5x5 GRID)
  // ==========================================================================
  if (state.format === "buzz_grid") {
    const b = state.board;

    if (action.type === "select_cell") {
      if (b.activeCell) return state;
      if (b.boardControllerId && actor.id !== b.boardControllerId && !player.isHost) {
        throw new Error("Wait for the current board controller to pick a tile!");
      }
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
      b.shotClockDeadline = Date.now() + SHOT_CLOCK_MS;
      b.attemptedIds = [];
      b.lastDisputed = null;
      b.revealedAnswer = null;
      state.lastEvent = `${actor.name} picked ${cat.title} for ${q.points} pts`;
      return state;
    }

    if (action.type === "buzz" && b.activeCell && !b.buzzerPlayerId) {
      if (b.attemptedIds.includes(actor.id)) return state;
      b.buzzerPlayerId = actor.id;
      b.shotClockDeadline = Date.now() + SHOT_CLOCK_MS;
      state.lastEvent = `🔔 ${actor.name} buzzed${formatReactionTag(action.reactionMs)}!`;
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
        b.boardControllerId = actor.id;
        b.revealedAnswer = q.answer;
        b.lastVideoUrl = q.videoUrl || null;
        b.activeCell = null;
        b.buzzerPlayerId = null;
        b.shotClockDeadline = null;
        b.lastDisputed = null;
        state.lastEvent = `✅ ${actor.name} nailed "${q.answer}" (+${points} pts) — ${actor.name} has the board!`;
        checkGridFinished(state);
      } else {
        const penalty = Math.round(points * (state.payload.negativeRatio ?? 0.5));
        actor.score -= penalty;
        b.attemptedIds.push(actor.id);
        b.buzzerPlayerId = null;
        b.shotClockDeadline = Date.now() + SHOT_CLOCK_MS;
        b.lastDisputed = {
          playerId: actor.id,
          playerName: actor.name,
          typedAnswer: String(action.answer || ""),
          awardPoints: points,
          refundPenalty: penalty,
          canonicalAnswer: q.answer,
          videoUrl: q.videoUrl || null,
          cell: { row, col },
        };
        state.lastEvent = `❌ ${actor.name} guessed "${action.answer}" (-${penalty} pts)! Steal floor open!`;

        if (b.attemptedIds.length >= state.players.length) {
          b.cells[row][col].status = "skipped";
          b.revealedAnswer = q.answer;
          b.lastVideoUrl = q.videoUrl || null;
          b.activeCell = null;
          state.lastEvent = `Out of buzzes — Answer: "${q.answer}"`;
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
      b.lastVideoUrl = q.videoUrl || null;
      b.activeCell = null;
      b.buzzerPlayerId = null;
      state.lastEvent = `Cell closed — Answer: "${q.answer}"`;
      checkGridFinished(state);
      return state;
    }
  }

  // ==========================================================================
  // FORMAT 2: POUNCE & BOUNCE (+ ESCALATING INFIBOUNCE +10/+11/+12/+13)
  // ==========================================================================
  if (state.format === "pounce_bounce") {
    const b = state.board;
    const q = state.payload.questions[b.qIndex];

    if (action.type === "show_hint" && player.isHost) {
      b.hintShown = true;
      state.lastEvent = "🗣️ KV dropped a workable hint!";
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
      const pts = 10 + (b.infibounce ? b.passBonus : 0);

      if (ok) {
        actor.score += pts;
        b.lastDisputed = null;
        b.resolutionLog.push(
          `🎯 ${actor.name} cracked it on ${actor.id === b.directPlayerId ? "Direct" : "Bounce"} (+${pts})!`
        );
        resolvePouncesAndFinishQuestion(state);
      } else {
        b.bounceAttemptedIds.push(actor.id);
        if (!passed && action.answer) {
          b.lastDisputed = {
            playerId: actor.id,
            playerName: actor.name,
            typedAnswer: String(action.answer),
            awardPoints: pts,
            refundPenalty: 0,
            canonicalAnswer: q.answer,
          };
        }
        if (b.infibounce) b.passBonus = Math.min(3, b.passBonus + 1);
        b.resolutionLog.push(
          `${actor.name} ${passed ? "passed" : `tried "${action.answer}" (0 penalty)`}`
        );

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
          b.shotClockDeadline = Date.now() + SHOT_CLOCK_MS;
          const nextPts = 10 + (b.infibounce ? b.passBonus : 0);
          state.lastEvent = `↪️ Bounced clockwise to ${state.players[nextIdx].name} (worth +${nextPts} pts)!`;
        }
      }
      return state;
    }

    if (action.type === "next_question" && player.isHost && b.phase === "resolved") {
      if (b.qIndex + 1 >= b.totalQuestions) {
        state.status = "finished";
        state.lastEvent = "🏆 Episode Wrap! Final standings locked.";
      } else {
        const nextDirect = (b.qIndex + 1) % state.players.length;
        state.board = buildPounceQuestionBoard(state, b.qIndex + 1, nextDirect);
        state.lastEvent = `Question ${b.qIndex + 2} — Direct to ${state.players[nextDirect].name}!`;
      }
      return state;
    }
  }

  // ==========================================================================
  // FORMAT 3: 4-CLUE PROGRESSIVE CONNECT (+40 / +30 / +20 / +10)
  // ==========================================================================
  if (state.format === "progressive_connect") {
    const b = state.board;
    const round = state.payload.rounds[b.roundIdx];
    const ladder = state.payload.pointsLadder ?? [40, 30, 20, 10];

    if (
      action.type === "reveal_clue" &&
      b.phase === "active" &&
      (!b.buzzerPlayerId || state.players.length === 1)
    ) {
      if (b.revealedCount < round.clues.length) {
        b.revealedCount += 1;
        b.visibleClues = round.clues.slice(0, b.revealedCount);
        b.currentPoints = ladder[b.revealedCount - 1] ?? 10;
        if (state.players.length === 1) {
          b.attemptedIds = [];
          b.buzzerPlayerId = actor.id;
          b.shotClockDeadline = Date.now() + SHOT_CLOCK_MS;
        }
        state.lastEvent = `Clue ${b.revealedCount} unlocked (worth +${b.currentPoints} pts)`;
      }
      return state;
    }

    if (action.type === "buzz" && b.phase === "active" && !b.buzzerPlayerId) {
      if (b.attemptedIds.includes(actor.id)) return state;
      b.buzzerPlayerId = actor.id;
      b.shotClockDeadline = Date.now() + SHOT_CLOCK_MS;
      state.lastEvent = `🔔 ${actor.name} buzzed${formatReactionTag(action.reactionMs)} at +${b.currentPoints} pts!`;
      return state;
    }

    if (action.type === "submit_answer" && b.phase === "active" && b.buzzerPlayerId === actor.id) {
      const ok = isAnswerMatch(action.answer, round.answer, round.aliases);
      if (ok) {
        actor.score += b.currentPoints;
        b.phase = "resolved";
        b.buzzerPlayerId = null;
        b.lastDisputed = null;
        b.visibleClues = round.clues;
        b.revealedAnswer = round.answer;
        b.explanation = round.explanation || "";
        state.lastEvent = `🔥 ${actor.name} connected "${round.answer}" on Clue ${b.revealedCount} (+${b.currentPoints} pts)!`;
      } else {
        const pen = Math.abs(state.payload.wrongPenalty ?? -10);
        actor.score -= pen;
        b.attemptedIds.push(actor.id);
        b.buzzerPlayerId = null;
        b.lastDisputed = {
          playerId: actor.id,
          playerName: actor.name,
          typedAnswer: String(action.answer || ""),
          awardPoints: b.currentPoints,
          refundPenalty: pen,
          canonicalAnswer: round.answer,
        };
        state.lastEvent = `❌ ${actor.name} missed "${action.answer}" (-${pen} pts)!`;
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

  // ==========================================================================
  // FORMAT 4: RAPID THEME BUZZER (EVENING STREAMS / QUICK BUZZER FINALE)
  // ==========================================================================
  if (state.format === "rapid_buzzer") {
    const b = state.board;
    const q = state.payload.questions[b.qIndex];

    if (action.type === "buzz" && b.phase === "active" && !b.buzzerPlayerId) {
      if (b.attemptedIds.includes(actor.id)) return state;
      b.buzzerPlayerId = actor.id;
      b.shotClockDeadline = Date.now() + SHOT_CLOCK_MS;
      state.lastEvent = `⚡ ${actor.name} hit the Quick Buzzer${formatReactionTag(action.reactionMs)}!`;
      return state;
    }

    if (action.type === "submit_answer" && b.phase === "active" && b.buzzerPlayerId === actor.id) {
      const ok = isAnswerMatch(action.answer, q.answer, q.aliases);
      if (ok) {
        actor.score += b.points;
        b.phase = "resolved";
        b.buzzerPlayerId = null;
        b.lastDisputed = null;
        b.revealedAnswer = q.answer;
        state.lastEvent = `🔥 ${actor.name} cracked "${q.answer}" (+${b.points} pts)!`;
      } else {
        actor.score -= b.wrongPenalty;
        b.attemptedIds.push(actor.id);
        b.buzzerPlayerId = null;
        b.shotClockDeadline = Date.now() + SHOT_CLOCK_MS;
        b.lastDisputed = {
          playerId: actor.id,
          playerName: actor.name,
          typedAnswer: String(action.answer || ""),
          awardPoints: b.points,
          refundPenalty: b.wrongPenalty,
          canonicalAnswer: q.answer,
        };
        state.lastEvent = `❌ ${actor.name} guessed "${action.answer}" (-${b.wrongPenalty} pts)! Open to steal!`;
        if (b.attemptedIds.length >= state.players.length) {
          b.phase = "resolved";
          b.revealedAnswer = q.answer;
          state.lastEvent = `Time's up — Answer: "${q.answer}"`;
        }
      }
      return state;
    }

    if (action.type === "skip_question" && player.isHost && b.phase === "active") {
      b.phase = "resolved";
      b.buzzerPlayerId = null;
      b.revealedAnswer = q.answer;
      state.lastEvent = `Answer revealed: "${q.answer}"`;
      return state;
    }

    if (action.type === "next_question" && player.isHost && b.phase === "resolved") {
      if (b.qIndex + 1 >= b.totalQuestions) {
        state.status = "finished";
        state.lastEvent = "🏆 Rapid Buzzer Sprint complete!";
      } else {
        state.board = buildRapidQuestionBoard(state, b.qIndex + 1);
        state.lastEvent = `Rapid Buzzer #${b.qIndex + 2} live!`;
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
  b.shotClockDeadline = Date.now() + SHOT_CLOCK_MS;
  const directPlayer = state.players.find((p) => p.id === b.directPlayerId);
  state.lastEvent = `Pounce बंद! Direct question to ${directPlayer?.name ?? "Direct Team"}.`;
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
  // Never leak canonicalAnswer inside lastDisputed before question resolves!
  if (boardCopy.lastDisputed) {
    const { canonicalAnswer, ...safeDisp } = boardCopy.lastDisputed;
    boardCopy.lastDisputed = safeDisp;
  }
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

export function switchRoomPack(state, nextPack) {
  state.packId = nextPack.id;
  state.packTitle = nextPack.title;
  state.format = nextPack.format;
  state.payload = nextPack.payload;
  for (const p of state.players) p.score = 0;
  state.status = "playing";
  state.board = initBoardForFormat(state);
  state.lastEvent = `🔄 New Episode Loaded: ${nextPack.title}! Scores reset — cameras rolling!`;
  return state;
}
