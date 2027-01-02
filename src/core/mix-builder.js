import { QUESTION_BANK } from "../data/question-bank.js";

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function selectByDifficulty(pool, difficulty, count) {
  if (!pool.length) return [];
  if (!difficulty || difficulty === "mixed") {
    const easy = shuffle(pool.filter((x) => x.difficulty === "easy"));
    const med = shuffle(pool.filter((x) => x.difficulty === "medium"));
    const hard = shuffle(pool.filter((x) => x.difficulty === "hard"));
    const nEasy = Math.max(1, Math.round(count * 0.35));
    const nHard = Math.max(1, Math.floor(count * 0.2));
    const nMed = Math.max(1, count - nEasy - nHard);
    const picked = [
      ...easy.slice(0, nEasy),
      ...med.slice(0, nMed),
      ...hard.slice(0, nHard),
    ];
    if (picked.length < count) {
      const rest = shuffle(pool.filter((x) => !picked.includes(x)));
      picked.push(...rest.slice(0, count - picked.length));
    }
    return picked.slice(0, count);
  }

  const exact = shuffle(pool.filter((x) => x.difficulty === difficulty));
  if (exact.length >= count) return exact.slice(0, count);
  const fallback = shuffle(pool.filter((x) => x.difficulty !== difficulty));
  return [...exact, ...fallback].slice(0, count);
}

export function countMatchingPool({ format, difficulty = "mixed", topics = [] }) {
  const topicSet = new Set(topics.filter(Boolean));
  const filterTopic = (arr) =>
    topicSet.size === 0 ? arr : arr.filter((x) => topicSet.has(x.topic));
  const filterDiff = (arr) =>
    !difficulty || difficulty === "mixed"
      ? arr
      : arr.filter((x) => x.difficulty === difficulty);

  if (format === "buzz_grid") {
    return filterDiff(filterTopic(QUESTION_BANK.gridCategories)).length;
  }
  if (format === "pounce_bounce") {
    return filterDiff(filterTopic(QUESTION_BANK.pounceQuestions)).length;
  }
  if (format === "progressive_connect") {
    return filterDiff(filterTopic(QUESTION_BANK.connectRounds)).length;
  }
  return filterDiff(filterTopic(QUESTION_BANK.rapidQuestions)).length;
}

/** @param {any} [opts] */
export function buildMixAndMatchPack({
  format = "buzz_grid",
  difficulty = "mixed",
  categoryIds = [],
  topics = [],
  count = 8,
} = {}) {
  const topicSet = new Set((topics || []).filter(Boolean));
  const diffLabel =
    difficulty === "easy"
      ? "Easy"
      : difficulty === "medium"
      ? "Medium"
      : difficulty === "hard"
      ? "Hard"
      : "Balanced Mix";

  if (format === "buzz_grid") {
    const allCats = QUESTION_BANK.gridCategories;
    const chosen = [];
    for (const cid of categoryIds || []) {
      const found = allCats.find((c) => c.id === cid);
      if (found && !chosen.includes(found) && chosen.length < 5) {
        chosen.push(found);
      }
    }
    if (chosen.length < 5) {
      let candidates = allCats.filter((c) => !chosen.includes(c));
      if (topicSet.size > 0) {
        const topicMatches = candidates.filter((c) => topicSet.has(c.topic));
        if (topicMatches.length >= 5 - chosen.length) candidates = topicMatches;
      }
      const extras = selectByDifficulty(candidates, difficulty, 5 - chosen.length);
      chosen.push(...extras);
    }

    const previewNames = chosen.slice(0, 2).map((c) => c.title).join(", ");
    return {
      id: "mix-and-match",
      title: `Custom 5×5 Grid · ${previewNames} + 3 More (${diffLabel})`,
      format: "buzz_grid",
      difficulty: difficulty === "mixed" ? "medium" : difficulty,
      question_count: 25,
      payload: {
        negativeRatio: 0.5,
        categories: chosen.slice(0, 5),
      },
    };
  }

  if (format === "pounce_bounce") {
    const safeCount = Math.min(15, Math.max(3, Number(count) || 8));
    let pool = QUESTION_BANK.pounceQuestions;
    if (topicSet.size > 0) {
      const filtered = pool.filter((q) => topicSet.has(q.topic));
      if (filtered.length >= 3) pool = filtered;
    }
    const questions = selectByDifficulty(pool, difficulty, safeCount);
    return {
      id: "mix-and-match",
      title: `Mix & Match · Pounce & Bounce (${questions.length} Qs · ${diffLabel})`,
      format: "pounce_bounce",
      difficulty: difficulty === "mixed" ? "medium" : difficulty,
      question_count: questions.length,
      payload: {
        pouncePoints: 10,
        pouncePenalty: -5,
        directPoints: 10,
        infibounce: true,
        questions,
      },
    };
  }

  if (format === "progressive_connect") {
    const safeCount = Math.min(10, Math.max(3, Number(count) || 5));
    let pool = QUESTION_BANK.connectRounds;
    if (topicSet.size > 0) {
      const filtered = pool.filter((r) => topicSet.has(r.topic));
      if (filtered.length >= 2) pool = filtered;
    }
    const rounds = selectByDifficulty(pool, difficulty, safeCount);
    return {
      id: "mix-and-match",
      title: `Mix & Match · 4-Clue Connect (${rounds.length} Rounds · ${diffLabel})`,
      format: "progressive_connect",
      difficulty: difficulty === "mixed" ? "medium" : difficulty,
      question_count: rounds.length,
      payload: {
        pointsLadder: [40, 30, 20, 10],
        wrongPenalty: -10,
        rounds,
      },
    };
  }

  const safeCount = Math.min(18, Math.max(4, Number(count) || 8));
  let pool = QUESTION_BANK.rapidQuestions;
  if (topicSet.size > 0) {
    const filtered = pool.filter((q) => topicSet.has(q.topic));
    if (filtered.length >= 3) pool = filtered;
  }
  const questions = selectByDifficulty(pool, difficulty, safeCount);
  return {
    id: "mix-and-match",
    title: `Mix & Match · Quick Buzzer (${questions.length} Qs · ${diffLabel})`,
    format: "rapid_buzzer",
    difficulty: difficulty === "mixed" ? "medium" : difficulty,
    question_count: questions.length,
    payload: {
      points: 10,
      wrongPenalty: 5,
      questions,
    },
  };
}
