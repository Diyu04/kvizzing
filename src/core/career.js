/**
 * Player Career XP, Comedian Tier Rank & Achievement Badge Engine
 * Persists across sessions in localStorage so players climb from
 * 'Open-Mic Wildcard' up to 'The Rohan Mojorojo Final Boss'!
 */

const STORAGE_KEY = "kv_career_profile_v1";

const DEFAULT_PROFILE = {
  careerPoints: 0,
  matchesPlayed: 0,
  matchesWon: 0,
  pounceHits: 0,
  highTileHits: 0,
  clue1Hits: 0,
  unlockedBadges: [],
};

export function loadCareer() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (!raw) return { ...DEFAULT_PROFILE };
    return {
      ...DEFAULT_PROFILE,
      ...raw,
      unlockedBadges: Array.isArray(raw.unlockedBadges) ? raw.unlockedBadges : [],
    };
  } catch {
    return { ...DEFAULT_PROFILE };
  }
}

export function saveCareer(profile) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
}

export function getCurrentTier(careerPoints, rankTiers = []) {
  if (!rankTiers.length) {
    return { rankTitle: "Open-Mic Wildcard", badge: "🎟️", minPoints: 0, nextTier: null };
  }
  let current = rankTiers[0];
  let nextTier = null;
  for (let i = 0; i < rankTiers.length; i++) {
    if (careerPoints >= rankTiers[i].minPoints) {
      current = rankTiers[i];
      nextTier = rankTiers[i + 1] || null;
    }
  }
  return { ...current, nextTier };
}

export function recordCareerEvent(event) {
  const p = loadCareer();
  const newlyUnlocked = [];

  const unlock = (badgeId) => {
    if (!p.unlockedBadges.includes(badgeId)) {
      p.unlockedBadges.push(badgeId);
      newlyUnlocked.push(badgeId);
    }
  };

  if (event.pointsDelta && event.pointsDelta > 0) {
    p.careerPoints += event.pointsDelta;
    unlock("first_crack");
  }
  if (event.highTile) {
    p.highTileHits += 1;
    unlock("shakya_reflex");
  }
  if (event.clue1Hit) {
    p.clue1Hits += 1;
    unlock("clue1_psychic");
  }
  if (event.pounceHit) {
    p.pounceHits += 1;
    if (p.pounceHits >= 2) unlock("pounce_assassin");
  }
  if (event.matchFinished) {
    p.matchesPlayed += 1;
    if (p.matchesPlayed >= 5) unlock("workable_veteran");
    if (event.wonMatch) {
      p.matchesWon += 1;
      unlock("mojorojo_crown");
    }
  }

  saveCareer(p);
  return { profile: p, newlyUnlocked };
}
