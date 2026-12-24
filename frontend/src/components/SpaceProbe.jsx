'use client';

import ScubaDiver from './ScubaDiver';

/**
 * Compatibility wrapper: renders our animated pixel Scuba Diver instead of a space probe
 * so Multiplayer Arena & other references stay 100% ocean-themed!
 */
export default function SpaceProbe({ size = 76, diving = true, accentColor, className = '' }) {
  return <ScubaDiver size={size} diving={diving} deep={accentColor === '#fde047'} className={className} />;
}
