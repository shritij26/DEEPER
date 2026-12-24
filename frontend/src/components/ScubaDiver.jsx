'use client';

import ExplorerBot from './ExplorerBot';

/**
 * Compatibility wrapper: renders the pixel ExplorerBot everywhere.
 */
export default function ScubaDiver({ size = 56, diving = false, deep = false, className = '' }) {
  return (
    <ExplorerBot
      size={Math.min(62, size)}
      inElevator={diving}
      accentColor={deep ? '#f7c948' : '#4be1f2'}
      className={className}
    />
  );
}
