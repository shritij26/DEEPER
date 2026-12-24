const RARITY_VERSION = 'v2-intrinsic';

/**
 * Configurable Intrinsic Rarity Tiers (0–100 score -> tier & point value).
 * Every valid canonical answer belongs to exactly one tier for a question.
 * Zero dependency on live player submission frequency.
 */
const RARITY_TIERS = Object.freeze([
  { id: 'COMMON', label: 'Common', min: 0, max: 19, points: 10, color: '#f5a623' },
  { id: 'UNCOMMON', label: 'Uncommon', min: 20, max: 39, points: 25, color: '#4be1f2' },
  { id: 'RARE', label: 'Rare', min: 40, max: 59, points: 50, color: '#a78bfa' },
  { id: 'VERY_RARE', label: 'Very Rare', min: 60, max: 74, points: 70, color: '#4ade80' },
  { id: 'DEEP_CUT', label: 'Deep Cut', min: 75, max: 89, points: 85, color: '#fb7141' },
  { id: 'LEGENDARY', label: 'Legendary', min: 90, max: 100, points: 100, color: '#f7c948' },
]);

/**
 * Weighted Intrinsic Rarity Model (factors on 0–100 scale):
 *   familiarity:           how widely known (inverted: 100 - familiarity)
 *   prevalence:            how common within category (inverted: 100 - prevalence)
 *   specificity:           how specialized/narrowly defined
 *   geographicRestriction: how regionally restricted
 *   obscurity:             how hard to recall under timed trivia
 */
const RARITY_WEIGHTS = Object.freeze({
  FAMILIARITY: 0.30,
  PREVALENCE: 0.20,
  SPECIFICITY: 0.20,
  GEOGRAPHIC: 0.15,
  OBSCURITY: 0.15,
});

const SCORING = Object.freeze({
  BASE_POINTS: 0,
  RARITY_MULTIPLIER: 1,
  MAX_INTRINSIC_POINTS: 100,
  // Legacy scale factor so the untouched frontend maps pointsEarned/300 -> exact 10,25,50,70,85,100 pts & meters!
  FRONTEND_COMPAT_SCALE: 3,
  MAX_POINTS: 300,
  DEFAULT_DAILY_ROUNDS: 7,
  DEFAULT_DAILY_DURATION_SEC: 25,
  MIN_ROOM_PLAYERS: 2,
  MAX_ROOM_PLAYERS: 5,
  ALLOWED_ROOM_ROUNDS: [5, 7],
  ALLOWED_ROOM_DURATIONS: [20, 25],
});

const XP_CONFIG = Object.freeze({
  DAILY_COMPLETION_BONUS: 80,
  MULTIPLAYER_COMPLETION_BONUS: 60,
  MULTIPLAYER_WIN_BONUS: 120,
  SCORE_XP_DIVISOR: 10,
  HIGH_RARITY_THRESHOLD: 75,
  HIGH_RARITY_BONUS: 25,
  STREAK_BONUS_PER_DAY: 10,
  MAX_STREAK_BONUS: 100,
  XP_PER_LEVEL: 500,
});

const COSMIC_REGIONS = Object.freeze([
  {
    id: 'launch-zone',
    index: 1,
    name: 'The Shallows',
    minXp: 0,
    maxXp: 499,
    subtitle: 'Old mining tunnels and first transmissions.',
    accent: '#f5a623',
  },
  {
    id: 'lunar-frontier',
    index: 2,
    name: 'Crystal Caverns',
    minXp: 500,
    maxXp: 1499,
    subtitle: 'Glowing minerals where obvious answers fade.',
    accent: '#4be1f2',
  },
  {
    id: 'nebula-fields',
    index: 3,
    name: 'The Forgotten City',
    minXp: 1500,
    maxXp: 3499,
    subtitle: 'Ancient underground arches and rare relics.',
    accent: '#a78bfa',
  },
  {
    id: 'dark-expanse',
    index: 4,
    name: 'Toxic Depths',
    minXp: 3500,
    maxXp: 6999,
    subtitle: 'Hazardous bio-zone where few explorers venture.',
    accent: '#4ade80',
  },
  {
    id: 'event-horizon',
    index: 5,
    name: 'The Magma Zone',
    minXp: 7000,
    maxXp: 11999,
    subtitle: 'Volcanic caverns and extreme heat.',
    accent: '#fb7141',
  },
  {
    id: 'the-unknown',
    index: 6,
    name: "Earth's Core",
    minXp: 12000,
    maxXp: null,
    subtitle: 'Uncharted core reserved for extraordinary minds.',
    accent: '#f7c948',
  },
]);

const QUESTION_CATEGORIES = Object.freeze([
  'Animals',
  'Nature',
  'Geography',
  'Science',
  'Technology',
  'History',
  'Entertainment',
  'Sports',
  'Food',
  'Culture',
  'Mythology',
  'Literature',
  'Architecture',
  'Brands',
  'General Knowledge',
]);

const AVATAR_OPTIONS = Object.freeze([
  { id: 'orbit-violet', label: 'Orbit Violet', color: '#7c3aed', ring: '#c4b5fd' },
  { id: 'cyan-pulsar', label: 'Cyan Pulsar', color: '#0891b2', ring: '#67e8f9' },
  { id: 'indigo-void', label: 'Indigo Void', color: '#4338ca', ring: '#a5b4fc' },
  { id: 'eclipse-rose', label: 'Eclipse Rose', color: '#9d174d', ring: '#f9a8d4' },
  { id: 'nova-amber', label: 'Nova Amber', color: '#b45309', ring: '#fcd34d' },
  { id: 'deep-emerald', label: 'Deep Emerald', color: '#047857', ring: '#6ee7b7' },
  { id: 'midnight-slate', label: 'Midnight Slate', color: '#334155', ring: '#cbd5e1' },
  { id: 'aurora-blue', label: 'Aurora Blue', color: '#1d4ed8', ring: '#93c5fd' },
]);

const getRegionForXp = (xp = 0) => {
  const safeXp = Math.max(0, Number(xp) || 0);
  let current = COSMIC_REGIONS[0];
  for (const region of COSMIC_REGIONS) {
    if (safeXp >= region.minXp) {
      current = region;
    }
  }
  const next = COSMIC_REGIONS.find((r) => r.index === current.index + 1) || null;
  const progress = next
    ? Math.min(100, Math.round(((safeXp - current.minXp) / (next.minXp - current.minXp)) * 100))
    : 100;

  return {
    ...current,
    nextRegion: next,
    progressPercent: progress,
    xpToNext: next ? Math.max(0, next.minXp - safeXp) : 0,
  };
};

const getLevelForXp = (xp = 0) => {
  const safeXp = Math.max(0, Number(xp) || 0);
  return Math.floor(safeXp / XP_CONFIG.XP_PER_LEVEL) + 1;
};

module.exports = {
  RARITY_VERSION,
  RARITY_TIERS,
  RARITY_WEIGHTS,
  SCORING,
  XP_CONFIG,
  COSMIC_REGIONS,
  QUESTION_CATEGORIES,
  AVATAR_OPTIONS,
  getRegionForXp,
  getLevelForXp,
};
