/**
 * DEEPER Ocean Rarity Tiers & Depth Mapping
 * Mirrors the classic sunlit-to-abyss dive scoring ladder with original copy & creatures.
 *
 * Maps current backend points (0–300 per round, 0–2100 for 7 rounds) cleanly
 * to ocean meters (0–1,000m per round, 0–7,000m total dive).
 */

export const OCEAN_TIERS = [
  {
    id: 'MISS',
    name: 'DRIFT OUT',
    tagline: 'Slipped past the reef. Nothing logged.',
    minRarity: -1,
    color: '#ff5d82',
    bg: 'rgba(255, 93, 130, 0.14)',
    border: 'rgba(255, 93, 130, 0.45)',
    creature: 'bubble',
    emoji: '⬜',
    ptsLabel: 0,
    metersLabel: 0,
  },
  {
    id: 'SURFACE',
    name: 'TIDEPOOL',
    tagline: 'Plenty of ocean left down there.',
    minRarity: 0,
    color: '#9fd8ec',
    bg: 'rgba(159, 216, 236, 0.14)',
    border: 'rgba(159, 216, 236, 0.42)',
    creature: 'clam',
    emoji: '🫧',
    ptsLabel: 10,
    metersLabel: 100,
  },
  {
    id: 'SHOAL',
    name: 'REEF SKIMMER',
    tagline: 'Predictable tide — easy to spot.',
    minRarity: 20,
    color: '#4be1f2',
    bg: 'rgba(75, 225, 242, 0.14)',
    border: 'rgba(75, 225, 242, 0.45)',
    creature: 'fish',
    emoji: '🐟',
    ptsLabel: 15,
    metersLabel: 150,
  },
  {
    id: 'SCHOOLER',
    name: 'SCHOOLER',
    tagline: 'Swimming with the school. Solid dive.',
    minRarity: 40,
    color: '#2dd4bf',
    bg: 'rgba(45, 212, 191, 0.15)',
    border: 'rgba(45, 212, 191, 0.45)',
    creature: 'turtle',
    emoji: '🐠',
    ptsLabel: 30,
    metersLabel: 300,
  },
  {
    id: 'RARE',
    name: 'RARE',
    tagline: 'Below the thermocline. Nice pull.',
    minRarity: 60,
    color: '#fb923c',
    bg: 'rgba(251, 146, 60, 0.16)',
    border: 'rgba(251, 146, 60, 0.48)',
    creature: 'jelly',
    emoji: '🪼',
    ptsLabel: 60,
    metersLabel: 600,
  },
  {
    id: 'DEEP_CUT',
    name: 'DEEP CUT',
    tagline: 'True obscurity. Few go this deep.',
    minRarity: 78,
    color: '#c084fc',
    bg: 'rgba(192, 132, 252, 0.16)',
    border: 'rgba(192, 132, 252, 0.48)',
    creature: 'angler',
    emoji: '🦑',
    ptsLabel: 85,
    metersLabel: 850,
  },
  {
    id: 'ABYSSAL',
    name: 'ABYSSAL GEM',
    tagline: 'Trench floor legend. One of a kind.',
    minRarity: 90,
    color: '#f7d560',
    bg: 'rgba(247, 213, 96, 0.16)',
    border: 'rgba(247, 213, 96, 0.5)',
    creature: 'pearl',
    emoji: '🌟',
    ptsLabel: 100,
    metersLabel: 1000,
  },
];

export const BEARING_BRACKETS = [
  { range: '0 – 150', min: 0, max: 150, creature: 'clam', color: '#9fd8ec', text: 'Tidepool. Plenty of ocean left down there.' },
  { range: '151 – 250', min: 151, max: 250, creature: 'fish', color: '#4be1f2', text: 'Schooler. Swimming with the school.' },
  { range: '251 – 350', min: 251, max: 350, creature: 'jelly', color: '#ff5d82', text: 'Rare. Below the thermocline. Nice.' },
  { range: '351 – 500', min: 351, max: 500, creature: 'angler', color: '#c084fc', text: 'Deep Cut. Past the sunlight. Impressive.' },
  { range: '501 – 700', min: 501, max: 700, creature: 'pearl', color: '#f7d560', text: 'Abyssal Diver. Charting the trench floor.' },
];

export const OCEAN_ZONES = [
  { name: 'Sunlit Shallows', depth: 0, color: '#4be1f2' },
  { name: 'Coral Shelf', depth: 1000, color: '#2dd4bf' },
  { name: 'Twilight Zone', depth: 2000, color: '#38bdf8' },
  { name: 'Midnight Zone', depth: 3500, color: '#a78bfa' },
  { name: 'Abyssal Plain', depth: 5000, color: '#ff5d82' },
  { name: 'Hadal Trench', depth: 6300, color: '#f7d560' },
];

export function getOceanTier(rarityScore = 0, isValid = true, isSkipped = false) {
  if (!isValid || isSkipped) return OCEAN_TIERS[0];
  const r = Number(rarityScore) || 0;
  for (let i = OCEAN_TIERS.length - 1; i >= 1; i -= 1) {
    if (r >= OCEAN_TIERS[i].minRarity) return OCEAN_TIERS[i];
  }
  return OCEAN_TIERS[1];
}

// Converts backend 0–300 points -> 0–100 display points (700 max) and 0–1,000m (7,000m max)
export function pointsToDivePoints(points = 0) {
  return Math.round((Math.max(0, Number(points) || 0) / 300) * 100);
}

export function pointsToMeters(points = 0) {
  return Math.round((Math.max(0, Number(points) || 0) / 300) * 1000);
}

export function getOceanZone(meters = 0) {
  let current = OCEAN_ZONES[0];
  for (const z of OCEAN_ZONES) {
    if (meters >= z.depth) current = z;
  }
  return current;
}

export function buildDiveShareText({ dateKey, divePoints, totalMeters, rounds = [] }) {
  const zone = getOceanZone(totalMeters);
  const emojis = rounds
    .map((r) => getOceanTier(r.rarityScore, r.isValid, r.isSkipped).emoji)
    .join('');
  return [
    `DEEPER · the daily dive (${dateKey || ''})`,
    `🤿 ${divePoints} pts · -${totalMeters.toLocaleString()}m`,
    `🌊 ${zone.name}`,
    emojis,
    `rarer answers sink deeper → deeper.game`,
  ].join('\n');
}

