/**
 * DEEPER — Underground Expedition Layers & Rarity Tiers
 * Exact 1:1 mapping of the Surface + 7 underground depth layers:
 *   Surface (0m) -> The Outpost
 *   L1 (-100m)   -> The Shallows
 *   L2 (-200m)   -> Crystal Caverns
 *   L3 (-300m)   -> The Forgotten City
 *   L4 (-400m)   -> Toxic Depths
 *   L5 (-500m)   -> The Magma Zone
 *   L6 (-600m)   -> The Void
 *   L7 (-700m)   -> Earth's Core
 *
 * Backend points (0–300/round, 0–2100 for 7 rounds) map smoothly to
 * 0–100m per round (0–700m max expedition depth) and 0–100 display pts (700 max).
 */

export const UNDERGROUND_LAYERS = [
  {
    id: 'OUTPOST',
    index: 0,
    code: 'SURFACE',
    name: 'THE OUTPOST',
    shortName: 'Surface',
    depth: 0,
    minRarity: -1,
    color: '#f7c948',
    bg: 'rgba(247, 201, 72, 0.14)',
    border: 'rgba(247, 201, 72, 0.45)',
    icon: 'surface',
    image: '/layers/surface-outpost.jpg',
    tagline: 'Base camp. Missed the shaft entrance.',
    description: 'Base camp. Prepare for the descent.',
    emoji: '⛺',
    topGrad: '#6aa4db',
    midGrad: '#2d3f54',
    botGrad: '#141a24',
    particle: '#fff6c2',
    particleKind: 'firefly',
    glowColor: 'rgba(247, 201, 72, 0.25)',
  },
  {
    id: 'SHALLOWS',
    index: 1,
    code: 'LAYER 01',
    name: 'THE SHALLOWS',
    shortName: 'Shallows',
    depth: 50,
    minRarity: 0,
    color: '#f5a623',
    bg: 'rgba(245, 166, 35, 0.16)',
    border: 'rgba(245, 166, 35, 0.5)',
    icon: 'pickaxe',
    image: '/layers/layer-01-shallows.jpg',
    tagline: 'Old mining tunnels. Plenty of rock left below.',
    description: 'Old mining tunnels and early caverns.',
    emoji: '⛏️',
    topGrad: '#3b2412',
    midGrad: '#1f140c',
    botGrad: '#0e0906',
    particle: '#ffd27a',
    particleKind: 'lantern',
    glowColor: 'rgba(245, 166, 35, 0.28)',
  },
  {
    id: 'CRYSTAL',
    index: 2,
    code: 'LAYER 02',
    name: 'CRYSTAL CAVERNS',
    shortName: 'Crystals',
    depth: 130,
    minRarity: 20,
    color: '#4be1f2',
    bg: 'rgba(75, 225, 242, 0.15)',
    border: 'rgba(75, 225, 242, 0.5)',
    icon: 'crystal',
    image: '/layers/layer-02-crystal.jpg',
    tagline: 'Glowing minerals and sharp echoes.',
    description: 'Glowing crystals and rare minerals.',
    emoji: '💎',
    topGrad: '#10294a',
    midGrad: '#0c1630',
    botGrad: '#070b18',
    particle: '#67e8f9',
    particleKind: 'sparkle',
    glowColor: 'rgba(75, 225, 242, 0.28)',
  },
  {
    id: 'FORGOTTEN',
    index: 3,
    code: 'LAYER 03',
    name: 'THE FORGOTTEN CITY',
    shortName: 'Ruins',
    depth: 220,
    minRarity: 40,
    color: '#a78bfa',
    bg: 'rgba(167, 139, 250, 0.16)',
    border: 'rgba(167, 139, 250, 0.5)',
    icon: 'ruin',
    image: '/layers/layer-03-forgotten.jpg',
    tagline: 'Ancient arches buried deep below the surface.',
    description: 'Ruins of an ancient underground civilization.',
    emoji: '🏛️',
    topGrad: '#251e42',
    midGrad: '#141129',
    botGrad: '#0a0814',
    particle: '#c4b5fd',
    particleKind: 'glyph',
    glowColor: 'rgba(167, 139, 250, 0.26)',
  },
  {
    id: 'TOXIC',
    index: 4,
    code: 'LAYER 04',
    name: 'TOXIC DEPTHS',
    shortName: 'Spore Zone',
    depth: 320,
    minRarity: 60,
    color: '#4ade80',
    bg: 'rgba(74, 222, 128, 0.15)',
    border: 'rgba(74, 222, 128, 0.5)',
    icon: 'mushroom',
    image: '/layers/layer-04-toxic.jpg',
    tagline: 'A glowing bio-zone few explorers dare enter.',
    description: 'A hazardous bio-zone with toxic flora.',
    emoji: '🍄',
    topGrad: '#0e2c22',
    midGrad: '#091a16',
    botGrad: '#040c0a',
    particle: '#4ade80',
    particleKind: 'spore',
    glowColor: 'rgba(74, 222, 128, 0.28)',
  },
  {
    id: 'MAGMA',
    index: 5,
    code: 'LAYER 05',
    name: 'THE MAGMA ZONE',
    shortName: 'Magma',
    depth: 420,
    minRarity: 75,
    color: '#fb7141',
    bg: 'rgba(251, 113, 65, 0.17)',
    border: 'rgba(251, 113, 65, 0.52)',
    icon: 'flame',
    image: '/layers/layer-05-magma.jpg',
    tagline: 'Volcanic caverns and rivers of molten rock.',
    description: 'Volcanic caverns, lava rivers and extreme heat.',
    emoji: '🔥',
    topGrad: '#3b150e',
    midGrad: '#1f0b09',
    botGrad: '#0f0504',
    particle: '#fb923c',
    particleKind: 'ember',
    glowColor: 'rgba(251, 113, 65, 0.34)',
  },
  {
    id: 'VOID',
    index: 6,
    code: 'LAYER 06',
    name: 'THE VOID',
    shortName: 'Void',
    depth: 520,
    minRarity: 85,
    color: '#c084fc',
    bg: 'rgba(192, 132, 252, 0.17)',
    border: 'rgba(192, 132, 252, 0.55)',
    icon: 'void',
    image: '/layers/layer-06-void.jpg',
    tagline: 'An otherworldly rift beneath the crust.',
    description: 'A mysterious, otherworldly region.',
    emoji: '🌀',
    topGrad: '#24103a',
    midGrad: '#120822',
    botGrad: '#07030e',
    particle: '#e9d5ff',
    particleKind: 'orb',
    glowColor: 'rgba(192, 132, 252, 0.32)',
  },
  {
    id: 'CORE',
    index: 7,
    code: 'LAYER 07',
    name: "EARTH'S CORE",
    shortName: 'Core',
    depth: 610,
    minRarity: 92,
    color: '#f7c948',
    bg: 'rgba(247, 201, 72, 0.19)',
    border: 'rgba(247, 201, 72, 0.6)',
    icon: 'core',
    image: '/layers/layer-07-core.jpg',
    tagline: 'The final depth. A radiant, legendary pull.',
    description: 'The final depth. A powerful, unknown energy source.',
    emoji: '🌟',
    topGrad: '#4a3109',
    midGrad: '#241706',
    botGrad: '#100a03',
    particle: '#fef08a',
    particleKind: 'ray',
    glowColor: 'rgba(253, 224, 71, 0.38)',
  },
];

export const DROP_CHECKPOINTS = [
  { label: 'SHALLOWS', meters: 10, color: '#f5a623' },
  { label: 'CRYSTALS', meters: 25, color: '#4be1f2' },
  { label: 'FORGOTTEN', meters: 45, color: '#a78bfa' },
  { label: 'TOXIC', meters: 60, color: '#4ade80' },
  { label: 'MAGMA', meters: 75, color: '#fb7141' },
  { label: 'THE VOID', meters: 85, color: '#c084fc' },
  { label: "EARTH'S CORE", meters: 92, color: '#f7c948' },
];

export const BEARING_BRACKETS = [
  { range: '0 – 150', min: 0, max: 150, icon: 'pickaxe', color: '#f5a623', text: 'The Shallows. Old mining tunnels — dig deeper.' },
  { range: '151 – 250', min: 151, max: 250, icon: 'crystal', color: '#4be1f2', text: 'Crystal Caverns. Glowing minerals. Solid cut.' },
  { range: '251 – 350', min: 251, max: 350, icon: 'ruin', color: '#a78bfa', text: 'The Forgotten City. Unearthed rare relics.' },
  { range: '351 – 500', min: 351, max: 500, icon: 'flame', color: '#fb7141', text: 'The Magma Zone. Serious heat. Deep knowledge.' },
  { range: '501 – 700', min: 501, max: 700, icon: 'core', color: '#f7c948', text: "Earth's Core. Uncharted depths. Legendary." },
];

export function getLayerTier(rarityScore = 0, isValid = true, isSkipped = false) {
  if (!isValid || isSkipped) return UNDERGROUND_LAYERS[0];
  const r = Number(rarityScore) || 0;
  for (let i = UNDERGROUND_LAYERS.length - 1; i >= 1; i -= 1) {
    if (r >= UNDERGROUND_LAYERS[i].minRarity) return UNDERGROUND_LAYERS[i];
  }
  return UNDERGROUND_LAYERS[1];
}

export function getLayerForDepth(meters = 0) {
  const safe = Math.max(0, Number(meters) || 0);
  let current = UNDERGROUND_LAYERS[0];
  for (const layer of UNDERGROUND_LAYERS) {
    if (safe >= layer.depth) current = layer;
  }
  return current;
}

// Backend 0–300 pts -> 0–100 display pts (700 max) and 0–100m/round (700m max expedition!)
export function pointsToDivePoints(points = 0) {
  return Math.round((Math.max(0, Number(points) || 0) / 300) * 100);
}

export function pointsToMeters(points = 0) {
  return Math.round((Math.max(0, Number(points) || 0) / 300) * 100);
}

export function buildExpeditionShareText({ dateKey, divePoints, totalMeters, rounds = [] }) {
  const layer = getLayerForDepth(totalMeters);
  const emojis = rounds
    .map((r) => getLayerTier(r.rarityScore, r.isValid, r.isSkipped).emoji)
    .join('');
  return [
    `DEEPER · Underground Expedition (${dateKey || ''})`,
    `⛏️ ${divePoints} pts · -${totalMeters}m`,
    `📍 ${layer.name}`,
    emojis,
    `rarer answers sink deeper → deeper.game`,
  ].join('\n');
}
