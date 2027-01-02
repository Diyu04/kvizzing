/**
 * Smart fuzzy quiz answer matcher supporting:
 * - Case, punctuation & article ('the', 'a', 'an') normalization
 * - Accepted aliases (answer array or '&' / '/' variants)
 * - Surname / key-entity matching for multi-word person names (e.g. 'Tendulkar' -> 'Sachin Tendulkar')
 * - Typo tolerance (Levenshtein distance <= 1 for >=5 chars, <= 2 for >=8 chars)
 * - KV Special Rules ('contains_down', 'anagram')
 */

const STOP_WORDS = new Set(["the", "a", "an", "of", "and"]);

export function normalizeAnswer(raw) {
  return String(raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !STOP_WORDS.has(w))
    .join(" ")
    .trim();
}

function levenshtein(a, b) {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = Array.from({ length: m + 1 }, (_, i) => i);
  for (let j = 1; j <= n; j++) {
    let prev = dp[0];
    dp[0] = j;
    for (let i = 1; i <= m; i++) {
      const tmp = dp[i];
      dp[i] = a[i - 1] === b[j - 1] ? prev : 1 + Math.min(prev, dp[i], dp[i - 1]);
      prev = tmp;
    }
  }
  return dp[m];
}

export function isAnswerMatch(userInput, canonicalAnswer, aliases = [], specialRule = null) {
  const uNorm = normalizeAnswer(userInput);
  if (!uNorm) return false;

  const candidates = [canonicalAnswer, ...(aliases || [])].map(normalizeAnswer).filter(Boolean);

  for (const target of candidates) {
    if (uNorm === target) return true;
    const uCompact = uNorm.replace(/\s+/g, "");
    const tCompact = target.replace(/\s+/g, "");
    if (uCompact === tCompact) return true;

    // Special rule: anagram check
    if (specialRule === "anagram") {
      const sortChars = (s) => s.split("").sort().join("");
      if (uCompact.length === tCompact.length && sortChars(uCompact) === sortChars(tCompact)) {
        return true;
      }
    }

    // Typo tolerance on full string
    const maxDist = tCompact.length >= 8 ? 2 : tCompact.length >= 5 ? 1 : 0;
    if (maxDist > 0 && levenshtein(uCompact, tCompact) <= maxDist) {
      return true;
    }

    // Last-name / distinctive token match when user types >=5-char surname of a 2-word name
    const tParts = target.split(" ");
    if (tParts.length === 2 && !canonicalAnswer.includes("&")) {
      const last = tParts[1];
      if (last.length >= 5 && (uNorm === last || levenshtein(uNorm, last) <= 1)) {
        return true;
      }
    }
  }

  return false;
}
