const { RARITY_VERSION, RARITY_TIERS, RARITY_WEIGHTS, SCORING } = require('../config/constants');

/**
 * Deterministic Intrinsic Rarity Scoring Engine (v2-intrinsic)
 *
 * FUNDAMENTAL RULE:
 *   Player submission frequency NEVER influences an answer's rarity score or tier.
 *   "Dog" remains Common even if 0 players have submitted it.
 *   "Saola" remains Legendary even if 1,000 players submit it.
 *
 * Tier Mapping:
 *   0–19   -> COMMON     (10 intrinsic pts)
 *   20–39  -> UNCOMMON   (25 intrinsic pts)
 *   40–59  -> RARE       (50 intrinsic pts)
 *   60–74  -> VERY_RARE  (70 intrinsic pts)
 *   75–89  -> DEEP_CUT   (85 intrinsic pts)
 *   90–100 -> LEGENDARY  (100 intrinsic pts)
 *
 * Backward-Compatibility Note:
 *   The untouched frontend converts `pointsEarned / 300` onto `0–100` display points
 *   and `0–100m` depth. So we persist `intrinsicPoints` (10..100) AND return
 *   `pointsEarned = intrinsicPoints * 3` (30..300) so the UI displays the exact
 *   intended 10, 25, 50, 70, 85, 100 points and meters!
 */

const clampScore = (val) => Math.round(Math.max(0, Math.min(100, Number(val) || 0)) * 10) / 10;

/**
 * Computes an intrinsic rarity score (0–100) from curated factor scores.
 * All input factors are on a 0–100 scale.
 */
const computeIntrinsicRarityFromFactors = ({
  familiarity = 50,
  prevalence = 50,
  specificity = 50,
  geographicRestriction = 30,
  obscurity = 50,
}) => {
  const raw =
    RARITY_WEIGHTS.FAMILIARITY * (100 - Math.max(0, Math.min(100, Number(familiarity)))) +
    RARITY_WEIGHTS.PREVALENCE * (100 - Math.max(0, Math.min(100, Number(prevalence)))) +
    RARITY_WEIGHTS.SPECIFICITY * Math.max(0, Math.min(100, Number(specificity))) +
    RARITY_WEIGHTS.GEOGRAPHIC * Math.max(0, Math.min(100, Number(geographicRestriction))) +
    RARITY_WEIGHTS.OBSCURITY * Math.max(0, Math.min(100, Number(obscurity)));

  return clampScore(raw);
};

/**
 * Maps an intrinsic rarity score (0–100) to its exact configurable tier.
 */
const getRarityTier = (rarityScore) => {
  const r = Math.max(0, Math.min(100, Number(rarityScore) || 0));
  for (let i = RARITY_TIERS.length - 1; i >= 0; i -= 1) {
    const t = RARITY_TIERS[i];
    if (r >= t.min) {
      return {
        tier: t.id,
        label: t.label,
        points: t.points,
        color: t.color,
        min: t.min,
        max: t.max,
      };
    }
  }
  const first = RARITY_TIERS[0];
  return {
    tier: first.id,
    label: first.label,
    points: first.points,
    color: first.color,
    min: first.min,
    max: first.max,
  };
};

/**
 * Deterministic scoring helper for a validated answer entry.
 * Never takes player frequency or pool size as an input.
 */
const scoreIntrinsicAnswer = ({ isValid, isSkipped, intrinsicRarityScore = 10, pointValue = null }) => {
  if (!isValid || isSkipped) {
    return {
      rarityScore: 0,
      rarityTier: null,
      tierLabel: 'Miss',
      intrinsicPoints: 0,
      pointsEarned: 0,
      rarityVersion: RARITY_VERSION,
      tier: { tier: 'MISS', label: 'Miss', points: 0, color: '#94c5e8' },
    };
  }

  const safeRarity = clampScore(intrinsicRarityScore);
  const tierInfo = getRarityTier(safeRarity);
  const intrinsicPoints =
    typeof pointValue === 'number' && pointValue > 0 && pointValue <= SCORING.MAX_INTRINSIC_POINTS
      ? Math.round(pointValue)
      : tierInfo.points;

  const pointsEarned = Math.min(
    SCORING.MAX_POINTS,
    intrinsicPoints * SCORING.FRONTEND_COMPAT_SCALE
  );

  return {
    rarityScore: safeRarity,
    rarityTier: tierInfo.tier,
    tierLabel: tierInfo.label,
    intrinsicPoints,
    pointsEarned,
    rarityVersion: RARITY_VERSION,
    tier: tierInfo,
  };
};

/**
 * Scores a collection of submissions deterministically using each submission's
 * intrinsic rarity classification — ignoring submission counts completely!
 */
const scoreSubmissionPool = (submissions = []) => {
  return submissions.map((sub) => {
    const scored = scoreIntrinsicAnswer({
      isValid: Boolean(sub.isValid),
      isSkipped: Boolean(sub.isSkipped),
      intrinsicRarityScore:
        typeof sub.intrinsicRarityScore === 'number'
          ? sub.intrinsicRarityScore
          : typeof sub.rarityScore === 'number'
            ? sub.rarityScore
            : 10,
      pointValue: typeof sub.pointValue === 'number' ? sub.pointValue : null,
    });

    return {
      id: sub.id,
      ...scored,
    };
  });
};

module.exports = {
  RARITY_VERSION,
  RARITY_TIERS,
  computeIntrinsicRarityFromFactors,
  getRarityTier,
  scoreIntrinsicAnswer,
  scoreSubmissionPool,
};
