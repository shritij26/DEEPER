'use client';

import { motion } from 'framer-motion';
import PixelRelic from './PixelRelic';
import { UNDERGROUND_LAYERS } from '@/lib/undergroundTiers';

/**
 * Interactive Descent Layer Progression legend (Surface -> Layer 07 Earth's Core)
 * Pairs the vertical shaft cross-section artwork with the glowing timeline & thumbnails.
 */
export default function LayerProgressionPanel({ activeDepthMeters = 0, onSelectLayer }) {
  return (
    <div className="pixel-panel p-5 sm:p-6 space-y-4 text-left">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div>
          <p className="font-silk text-xs tracking-[0.18em] uppercase text-sunGold">
            The Descent &middot; Layer Progression
          </p>
          <p className="font-mono text-xs text-dusk mt-0.5">
            Click any layer to preview its underground depth below.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
        {/* Vertical Elevator Shaft Cross-Section Art */}
        <div className="md:col-span-4 relative overflow-hidden border-2 border-sunGold/40 bg-[#0b0f18]">
          <img
            src="/layers/descent-shaft.jpg"
            alt="Underground elevator shaft descending through all seven layers"
            className="w-full h-auto block pixel-art-img"
          />
          <motion.div
            animate={{ top: `${Math.min(84, 8 + (activeDepthMeters / 700) * 76)}%` }}
            transition={{ type: 'spring', stiffness: 75, damping: 16 }}
            className="absolute inset-x-0 h-[2px] bg-sunGold shadow-[0_0_14px_#f7c948]"
          />
        </div>

        {/* Glowing Layer Progression Timeline */}
        <div className="md:col-span-8 relative space-y-2 pl-6">
          <div
            className="absolute left-[7px] top-3 bottom-3 w-[2px]"
            style={{
              background:
                'linear-gradient(180deg, #6aa4db 0%, #f5a623 18%, #4be1f2 34%, #a78bfa 50%, #4ade80 65%, #fb7141 78%, #c084fc 89%, #f7c948 100%)',
            }}
          />

          {UNDERGROUND_LAYERS.map((layer) => {
            const isCurrent =
              activeDepthMeters >= layer.depth &&
              (layer.index === UNDERGROUND_LAYERS.length - 1 ||
                activeDepthMeters < UNDERGROUND_LAYERS[layer.index + 1].depth);
            const Tag = onSelectLayer ? 'button' : 'div';
            return (
              <Tag
                key={layer.id}
                {...(onSelectLayer ? { type: 'button', onClick: () => onSelectLayer(layer) } : {})}
                className={`relative w-full text-left flex items-center gap-3 p-1.5 sm:p-2 transition border ${
                  isCurrent
                    ? 'bg-white/[0.1] border-sunGold/65'
                    : 'border-transparent hover:bg-white/[0.05] hover:border-white/15'
                }`}
              >
                <motion.span
                  animate={isCurrent ? { scale: [1, 1.35, 1] } : { scale: 1 }}
                  transition={{ duration: 1.5, repeat: isCurrent ? Infinity : 0 }}
                  className="absolute -left-[22px] w-3 h-3 rounded-full border-2 border-[#0d1320]"
                  style={{
                    backgroundColor: layer.color,
                    boxShadow: isCurrent ? `0 0 12px ${layer.color}` : 'none',
                  }}
                />

                <div
                  className="w-16 h-9 shrink-0 overflow-hidden border border-white/15 bg-[#0b101a]"
                  style={{ borderColor: isCurrent ? layer.color : undefined }}
                >
                  <img
                    src={layer.image}
                    alt={layer.name}
                    className="w-full h-full object-cover pixel-art-img"
                  />
                </div>

                <div className="shrink-0">
                  <PixelRelic type={layer.icon} color={layer.color} size={18} />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p
                      className="font-mono text-[11px] font-bold truncate"
                      style={{ color: isCurrent ? layer.color : '#f4f7fb' }}
                    >
                      {layer.code} &middot; {layer.name}
                    </p>
                    <span
                      className="font-mono text-[10px] shrink-0 px-1.5 py-0.5 bg-black/50 border border-white/10"
                      style={{ color: layer.color }}
                    >
                      {layer.depth === 0 ? '0 m' : `-${layer.depth} m`}
                    </span>
                  </div>
                  <p className="font-mono text-[10px] text-dusk truncate mt-0.5">
                    {layer.description}
                  </p>
                </div>
              </Tag>
            );
          })}
        </div>
      </div>
    </div>
  );
}
