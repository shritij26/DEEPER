export const API_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export const SOCKET_URL =
  process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:5000';

export const AVATAR_MAP = {
  'orbit-violet': { label: 'Orbit Violet', color: '#7c3aed', ring: '#c4b5fd', glow: 'rgba(124,58,237,0.35)' },
  'cyan-pulsar': { label: 'Cyan Pulsar', color: '#0891b2', ring: '#67e8f9', glow: 'rgba(34,211,238,0.35)' },
  'indigo-void': { label: 'Indigo Void', color: '#4338ca', ring: '#a5b4fc', glow: 'rgba(99,102,241,0.35)' },
  'eclipse-rose': { label: 'Eclipse Rose', color: '#9d174d', ring: '#f9a8d4', glow: 'rgba(244,114,182,0.35)' },
  'nova-amber': { label: 'Nova Amber', color: '#b45309', ring: '#fcd34d', glow: 'rgba(251,191,36,0.32)' },
  'deep-emerald': { label: 'Deep Emerald', color: '#047857', ring: '#6ee7b7', glow: 'rgba(52,211,153,0.32)' },
  'midnight-slate': { label: 'Midnight Slate', color: '#334155', ring: '#cbd5e1', glow: 'rgba(148,163,184,0.3)' },
  'aurora-blue': { label: 'Aurora Blue', color: '#1d4ed8', ring: '#93c5fd', glow: 'rgba(59,130,246,0.35)' },
};

export const QUESTION_CATEGORIES = [
  'Animals',
  'Geography',
  'Science',
  'Technology',
  'History',
  'Entertainment',
  'Sports',
  'Food',
  'Nature',
  'General Knowledge',
];

export const COSMIC_REGIONS = [
  { id: 'launch-zone', index: 1, name: 'The Launch Zone', minXp: 0, accent: '#8b9dff' },
  { id: 'lunar-frontier', index: 2, name: 'Lunar Frontier', minXp: 500, accent: '#a78bfa' },
  { id: 'nebula-fields', index: 3, name: 'Nebula Fields', minXp: 1500, accent: '#7c3aed' },
  { id: 'dark-expanse', index: 4, name: 'The Dark Expanse', minXp: 3500, accent: '#38bdf8' },
  { id: 'event-horizon', index: 5, name: 'Event Horizon', minXp: 7000, accent: '#c084fc' },
  { id: 'the-unknown', index: 6, name: 'The Unknown', minXp: 12000, accent: '#22d3ee' },
];

