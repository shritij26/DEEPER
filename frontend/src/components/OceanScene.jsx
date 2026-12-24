'use client';

import UndergroundScene from './UndergroundScene';

/**
 * Compatibility wrapper: renders the Underground Expedition scene everywhere
 * so every route shares the exact same animated pixel-art world.
 */
export default function OceanScene({
  depthFraction = 0,
  showRuler = false,
  diverMode = 'surface',
  diverDepthMeters,
  bubbleBurst = false,
}) {
  const meters =
    typeof diverDepthMeters === 'number'
      ? Math.min(700, Math.round(diverDepthMeters))
      : Math.round(Math.max(0, Math.min(1, depthFraction)) * 700);
  const botMode = diverMode === 'diving' ? 'elevator' : diverMode === 'hidden' ? 'hidden' : 'surface';

  return (
    <UndergroundScene
      depthMeters={meters}
      showRuler={showRuler}
      botMode={botMode}
      descending={bubbleBurst}
      isLanding={meters === 0}
      dimOverlay={0.36}
    />
  );
}
