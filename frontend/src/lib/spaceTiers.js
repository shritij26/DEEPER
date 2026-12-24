/**
 * DEEPER Space Depth & Rarity Tier System
 * Translates Krillion's ocean depth/tier joy into deep-space light-year descent.
 *
 * Right now backend scores valid answers 100–300 pts (rarity 0–100).
 * We map points linearly into light-years (10 ly per 10 pts -> up to 2,100 ly per 7-round run,
 * or scaled to 7,000 ly when backend switches to 0–700). Display uses consistent `ly` units.
 */

export const SPACE_TIERS = [
  {
    id: 'LOST',
    name: 'Lost Signal',
    tagline: 'Drifted into static. No lock on target.',
    minRarity: -1,
    color: '#fb7185',
    bg: 'rgba(251, 113, 133, 0.14)',
    border: 'rgba(251, 113, 133, 0.35)',
    emoji: '⬛',
    samplePoints: 0,
    sampleDepth: 0,
  },
  {
    id: 'DUST',
    name: 'Surface Dust',
    tagline: 'Still hugging the launchpad.',
    minRarity: 0,
    color: '#94a3b8',
    bg: 'rgba(148, 163, 184, 0.14)',
    border: 'rgba(148, 163, 184, 0.3)',
    emoji: '⚪',
    samplePoints: 10,
    sampleDepth: 100,
  },
  {
    id: 'ORBIT',
    name: 'Low Orbit',
    tagline: 'Predictable trajectory — nice try.',
    minRarity: 20,
    color: '#60a5fa',
    bg: 'rgba(96, 165, 250, 0.14)',
    border: 'rgba(96, 165, 250, 0.32)',
    emoji: '🔵',
    samplePoints: 15,
    sampleDepth: 150,
  },
  {
    id: 'DRIFTER',
    name: 'Star Drifter',
    tagline: 'Clean burn past the obvious.',
    minRarity: 40,
    color: '#818cf8',
    bg: 'rgba(129, 140, 248, 0.15)',
    border: 'rgba(129, 140, 248, 0.38)',
    emoji: '🟣',
    samplePoints: 30,
    sampleDepth: 300,
  },
  {
    id: 'SIGNAL',
    name: 'Deep Signal',
    tagline: 'Past the noise. Now we’re talking.',
    minRarity: 60,
    color: '#c084fc',
    bg: 'rgba(192, 132, 252, 0.16)',
    border: 'rgba(192, 132, 252, 0.42)',
    emoji: '🔮',
    samplePoints: 60,
    sampleDepth: 600,
  },
  {
    id: 'VOID_CUT',
    name: 'Void Cut',
    tagline: 'Few explorers ever chart this far.',
    minRarity: 78,
    color: '#22d3ee',
    bg: 'rgba(34, 211, 238, 0.16)',
    border: 'rgba(34, 211, 238, 0.45)',
    emoji: '💠',
    samplePoints: 85,
    sampleDepth: 850,
  },
  {
    id: 'SUPERNOVA',
    name: 'Supernova Find',
    tagline: 'Uncharted space. Truly rare.',
    minRarity: 90,
    color: '#fde047',
    bg: 'rgba(253, 224, 71, 0.16)',
    border: 'rgba(253, 224, 71, 0.48)',
    emoji: '✨',
    samplePoints: 100,
    sampleDepth: 1000,
  },
];

export const DEPTH_ZONES = [
  { name: 'Launch Zone', depth: 0, maxDepth: 999, color: '#60a5fa' },
  { name: 'Lunar Frontier', depth: 1000, maxDepth: 1999, color: '#818cf8' },
  { name: 'Nebula Fields', depth: 2000, maxDepth: 3499, color: '#a78bfa' },
  { name: 'Dark Expanse', depth: 3500, maxDepth: 4999, color: '#c084fc' },
  { name: 'Event Horizon', depth: 5000, maxDepth: 6299, color: '#22d3ee' },
  { name: 'The Unknown', depth: 6300, maxDepth: 7000, color: '#fde047' },
];

export function getSpaceTier(rarityScore = 0, isValid = true, isSkipped = false) {
  if (!isValid || isSkipped) return SPACE_TIERS[0];
  const r = Number(rarityScore) || 0;
  for (let i = SPACE_TIERS.length - 1; i >= 1; i -= 1) {
    if (r >= SPACE_TIERS[i].minRarity) return SPACE_TIERS[i];
  }
  return SPACE_TIERS[1];
}

/**
 * Maps current backend points (0–300 per round, 0–2100 total for 7 rounds)
 * smoothly onto the dramatic 0–1,000 ly/round (0–7,000 ly total) cosmic depth scale.
 */
export function pointsToLightYears(points = 0) {
  const safe = Math.max(0, Number(points) || 0);
  return Math.round((safe / 300) * 1000);
}

export function getZoneForDepth(depthLy = 0) {
  let current = DEPTH_ZONES[0];
  for (const z of DEPTH_ZONES) {
    if (depthLy >= z.depth) current = z;
  }
  return current;
}

export function buildShareSummary({ dateKey, totalScore, totalLightYears, rounds = [] }) {
  const zone = getZoneForDepth(totalLightYears);
  const grid = rounds
    .map((r) => getSpaceTier(r.rarityScore, r.isValid, r.isSkipped).emoji)
    .join('');

  return [
    `DEEPER · Daily Dive ${dateKey || ''}`.trim(),
    `🚀 ${totalLightYears.toLocaleString()} ly · ${zone.name}`,
    `⚡ ${totalScore.toLocaleString()} pts`,
    grid,
    `Explore beyond the obvious → deeper.game`,
  ].join('\n');
}

