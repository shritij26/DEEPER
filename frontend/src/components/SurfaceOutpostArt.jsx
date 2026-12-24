'use client';

import { motion } from 'framer-motion';
import ExplorerBot from './ExplorerBot';

const CLOUDS = [
  { top: '6%', width: 145, dur: '64s', delay: '-8s', op: 0.96 },
  { top: '15%', width: 190, dur: '88s', delay: '-40s', op: 0.88 },
  { top: '10%', width: 108, dur: '74s', delay: '-24s', op: 0.9 },
  { top: '24%', width: 130, dur: '96s', delay: '-62s', op: 0.78 },
];

const BIRDS = [
  { top: '19%', dur: '22s', delay: '-3s', size: 14 },
  { top: '22%', dur: '22s', delay: '-4.2s', size: 10 },
  { top: '14%', dur: '30s', delay: '-15s', size: 11 },
];

const FIREFLIES = [
  { left: '8%', top: '44%', s: 4, d: '0s', t: '4.6s', c: '#fde047' },
  { left: '22%', top: '53%', s: 3, d: '1.1s', t: '5.4s', c: '#fef08a' },
  { left: '34%', top: '48%', s: 3, d: '2.3s', t: '4.8s', c: '#ffffff' },
  { left: '52%', top: '50%', s: 3, d: '0.6s', t: '6.0s', c: '#fef08a' },
  { left: '68%', top: '46%', s: 4, d: '1.8s', t: '5.1s', c: '#fde047' },
  { left: '81%', top: '52%', s: 3, d: '2.9s', t: '4.4s', c: '#fbbf24' },
  { left: '92%', top: '47%', s: 4, d: '1.4s', t: '5.7s', c: '#fde047' },
];

function PixelCloud({ width = 140 }) {
  return (
    <svg width={width} height={width * 0.3} viewBox="0 0 110 32" className="pixel-art-img" aria-hidden="true">
      <rect x="24" y="4" width="26" height="8" fill="#ffffff" />
      <rect x="48" y="8" width="30" height="8" fill="#ffffff" />
      <rect x="10" y="12" width="88" height="11" fill="#f3f9ff" />
      <rect x="4" y="18" width="100" height="8" fill="#e5f2fb" />
      <rect x="12" y="25" width="84" height="4" fill="#c7e0f2" />
    </svg>
  );
}

function PixelBird({ size = 12 }) {
  return (
    <motion.svg
      width={size}
      height={size * 0.55}
      viewBox="0 0 12 6"
      className="pixel-art-img"
      animate={{ scaleY: [1, 0.3, 1] }}
      transition={{ duration: 0.52, repeat: Infinity, ease: 'easeInOut' }}
    >
      <rect x="0" y="1" width="4" height="2" fill="#233750" />
      <rect x="4" y="3" width="4" height="2" fill="#233750" />
      <rect x="8" y="1" width="4" height="2" fill="#233750" />
    </motion.svg>
  );
}

/**
 * High-detail, animation-filled Pixel-Art Surface Outpost scene.
 * Matches the user's attached Home Screen (Surface) composition closely:
 *   - Sunlit azure pixel sky with drifting clouds, birds, soft sunbeams
 *   - Layered jagged mountains & pine foothills
 *   - Left: wooden watchtower + rotating dish + fluttering orange flag + outpost cabin + smoke + tent
 *   - Right: rocky mound + timber mine shaft entrance + flickering lanterns + rails + minecart + DEPTH 0 m sign
 *   - Bottom: lush pixel green grass ridge + detailed dark charcoal rocky cliff face (great button contrast)
 *   - Cute animated ExplorerBot patrolling on the left ridge
 */
export default function SurfaceOutpostArt({
  showBot = true,
  showSign = true,
  compact = false,
}) {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none select-none">
      {/* Upper sky gradient (azure top -> sunlit pale cyan horizon) */}
      <div
        className="absolute inset-x-0 top-0 bottom-[32%]"
        style={{
          background:
            'linear-gradient(180deg, #5c9cd9 0%, #86bce9 42%, #b5dcf5 78%, #d9effc 100%)',
        }}
      />

      {/* Soft diagonal sunlit sky beams */}
      <div
        className="absolute inset-x-0 top-0 bottom-[34%] opacity-25"
        style={{
          background:
            'linear-gradient(125deg, rgba(255,250,210,0.65) 0%, rgba(255,250,210,0) 36%, rgba(255,255,255,0.22) 56%, rgba(255,255,255,0) 76%)',
        }}
      />

      {/* Pixel sun glow in top-right */}
      <motion.div
        animate={{ scale: [1, 1.07, 1], opacity: [0.82, 1, 0.82] }}
        transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute top-[5%] right-[12%] w-24 h-24 sm:w-32 sm:h-32"
      >
        <div
          className="absolute -inset-6 rounded-full blur-2xl"
          style={{ background: 'rgba(255, 243, 176, 0.55)' }}
        />
        <svg viewBox="0 0 20 20" className="w-full h-full relative pixel-art-img">
          <rect x="6" y="2" width="8" height="16" fill="#ffe680" />
          <rect x="2" y="6" width="16" height="8" fill="#ffe680" />
          <rect x="4" y="4" width="12" height="12" fill="#fff0a6" />
          <rect x="6" y="6" width="8" height="8" fill="#fffbe0" />
        </svg>
      </motion.div>

      {/* Drifting pixel clouds */}
      {CLOUDS.map((c, idx) => (
        <div
          key={idx}
          className="anim-cloud absolute left-0"
          style={{
            top: c.top,
            opacity: c.op,
            animationDuration: c.dur,
            animationDelay: c.delay,
          }}
        >
          <PixelCloud width={c.width} />
        </div>
      ))}

      {/* Flying pixel bird flock */}
      {BIRDS.map((b, idx) => (
        <div
          key={idx}
          className="anim-bird absolute left-0"
          style={{ top: b.top, animationDuration: b.dur, animationDelay: b.delay }}
        >
          <PixelBird size={b.size} />
        </div>
      ))}

      {/* Distant pixel mountain skyline & pine foothills anchored to top of cliff ridge */}
      <svg
        viewBox="0 0 1440 280"
        preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-[32%] w-full h-[38%] sm:h-[42%] pixel-art-img"
      >
        {/* Far pale-blue mountain peaks */}
        <polygon
          points="0,280 90,145 160,185 265,75 380,165 495,95 605,155 720,62 840,142 965,82 1085,152 1210,72 1345,155 1440,115 1440,280"
          fill="#6d9ec8"
        />
        {/* Sunlit snow/highlight facets on peaks */}
        <polygon points="265,75 310,115 265,120 225,118" fill="#b4d5ef" />
        <polygon points="720,62 768,108 722,112 680,108" fill="#b4d5ef" />
        <polygon points="1210,72 1258,118 1210,122 1170,116" fill="#b4d5ef" />
        {/* Mid slate-blue peaks */}
        <polygon
          points="0,280 120,175 245,212 375,148 510,204 655,158 795,212 945,148 1095,204 1265,154 1440,192 1440,280"
          fill="#4a7496"
        />
        {/* Rolling pine foothills */}
        <polygon
          points="0,280 140,218 320,236 520,206 720,236 930,208 1140,234 1320,214 1440,228 1440,280"
          fill="#3f7354"
        />
        {/* Distant pixel pine silhouettes */}
        {[60, 110, 190, 340, 410, 560, 620, 820, 880, 990, 1120, 1240, 1360].map((x, i) => {
          const h = 24 + (i % 3) * 10;
          return (
            <g key={x}>
              <polygon points={`${x},${252} ${x + 14},${252 - h} ${x + 28},${252}`} fill="#2d5a3d" />
              <polygon points={`${x + 3},${246} ${x + 14},${246 - h * 0.72} ${x + 25},${246}`} fill="#3b7746" />
            </g>
          );
        })}
        {/* Bright sunlit meadow band */}
        <rect x="0" y="248" width="1440" height="32" fill="#4f9940" />
        <rect x="0" y="242" width="1440" height="8" fill="#70b949" />
      </svg>

      {/* ==================== LEFT OUTPOST: WATCHTOWER + CABIN + TENT + CRATES ==================== */}
      <div className="hidden sm:block absolute bottom-[32%] left-[2%] md:left-[4.5%] z-10">
        <div className="relative">
          {/* Rising cozy cabin chimney smoke */}
          <div className="absolute left-[138px] top-[34px]">
            {[0, 1.4, 2.8].map((delay) => (
              <span
                key={delay}
                className="anim-smoke absolute w-3.5 h-3.5 bg-white/75"
                style={{ animationDelay: `${delay}s` }}
              />
            ))}
          </div>

          {/* Warm flickering lantern aura over cabin */}
          <div
            className="anim-lantern absolute left-[105px] top-[62px] w-28 h-24 rounded-full blur-2xl"
            style={{ background: 'radial-gradient(circle, rgba(253,224,71,0.5) 0%, rgba(245,158,11,0.18) 50%, transparent 72%)' }}
          />

          {/* Fluttering orange expedition flag */}
          <div className="anim-flag absolute left-[84px] top-[20px] w-8 h-4 bg-[#f97316] border border-[#7c2d12]" />

          {/* Rotating mini radar/satellite dish atop watchtower */}
          <motion.div
            animate={{ rotate: [-18, 12, -18] }}
            transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: 'center bottom' }}
            className="absolute left-[26px] top-[6px]"
          >
            <svg width="26" height="22" viewBox="0 0 13 11" className="pixel-art-img">
              <path d="M2 2 H11 L8 8 H4 Z" fill="#cbd5e1" />
              <rect x="4" y="3" width="5" height="3" fill="#64748b" />
              <rect x="6" y="1" width="1" height="4" fill="#ef4444" />
              <rect x="6" y="8" width="1" height="3" fill="#475569" />
            </svg>
          </motion.div>

          <svg width="256" height="148" viewBox="0 0 128 74" className="pixel-art-img">
            {/* Pine trees behind outpost */}
            <polygon points="0,74 10,44 20,74" fill="#295932" />
            <polygon points="2,62 10,36 18,62" fill="#3a7a42" />
            <polygon points="108,74 118,46 128,74" fill="#295932" />
            <polygon points="110,64 118,38 126,64" fill="#3f8746" />

            {/* Wooden watchtower */}
            <rect x="14" y="22" width="3" height="52" fill="#5c3a1e" />
            <rect x="34" y="22" width="3" height="52" fill="#5c3a1e" />
            <line x1="15" y1="36" x2="36" y2="54" stroke="#6f4624" strokeWidth="2" />
            <line x1="36" y1="36" x2="15" y2="54" stroke="#6f4624" strokeWidth="2" />
            <rect x="14" y="35" width="23" height="2.5" fill="#8b5a2b" />
            <rect x="14" y="54" width="23" height="2.5" fill="#8b5a2b" />
            <rect x="10" y="18" width="31" height="5" fill="#7c4f2b" />
            <rect x="12" y="13" width="27" height="5" fill="#3b4d63" />
            <rect x="17" y="15" width="5" height="3" fill="#fde047" className="anim-lantern" />
            <rect x="28" y="15" width="5" height="3" fill="#fde047" className="anim-lantern" />

            {/* Flag pole */}
            <rect x="41" y="9" width="2" height="65" fill="#cbd5e1" />

            {/* Outpost Cabin */}
            <rect x="49" y="42" width="46" height="32" fill="#6b4423" />
            <rect x="49" y="48" width="46" height="2" fill="#543318" />
            <rect x="49" y="56" width="46" height="2" fill="#543318" />
            {/* Sloped metal roof */}
            <rect x="45" y="37" width="54" height="6" fill="#334155" />
            <rect x="51" y="32" width="42" height="6" fill="#475569" />
            <rect x="58" y="29" width="28" height="4" fill="#64748b" />
            {/* Brick chimney */}
            <rect x="68" y="23" width="6" height="10" fill="#7c2d12" />
            {/* Glowing warm windows */}
            <rect x="54" y="48" width="8" height="7" fill="#fde047" className="anim-lantern" />
            <rect x="57" y="48" width="1.5" height="7" fill="#5c3a1e" />
            <rect x="81" y="48" width="8" height="7" fill="#fde047" className="anim-lantern" />
            <rect x="84" y="48" width="1.5" height="7" fill="#5c3a1e" />
            {/* Cabin door + porch lantern */}
            <rect x="67" y="55" width="9" height="19" fill="#36200f" />
            <rect x="64" y="52" width="3" height="4" fill="#fde047" className="anim-lantern" />
            <rect x="77" y="52" width="3" height="4" fill="#fde047" className="anim-lantern" />

            {/* Expedition wooden crates */}
            <rect x="97" y="63" width="10" height="11" fill="#b45309" />
            <rect x="98" y="64" width="8" height="9" fill="#d97706" />
            <rect x="108" y="67" width="8" height="7" fill="#92400e" />
          </svg>
        </div>
      </div>

      {/* ==================== RIGHT MINE SHAFT ENTRANCE + LANTERNS + RAILS ==================== */}
      <div className="hidden sm:block absolute bottom-[31.5%] right-[3%] md:right-[5.5%] z-10">
        <div className="relative">
          {/* Warm pulsing glow inside the dark mine entrance */}
          <div
            className="anim-lantern absolute left-[52px] top-[58px] w-36 h-28 rounded-full blur-2xl"
            style={{ background: 'radial-gradient(circle, rgba(253,224,71,0.58) 0%, rgba(245,158,11,0.28) 42%, transparent 72%)' }}
          />

          {/* Floating DEPTH 0 m sign right above the entrance (matches reference!) */}
          {showSign && (
            <motion.div
              animate={{ y: [0, -2, 0] }}
              transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute left-[72px] -top-[22px] flex flex-col items-center z-20"
            >
              <div className="bg-[#121928]/94 border-2 border-[#7b93b0] px-3.5 py-1.5 text-center shadow-[0_6px_18px_rgba(0,0,0,0.6)]">
                <p className="font-mono text-[8px] tracking-[0.22em] text-[#a6bad0] uppercase leading-none">
                  Depth
                </p>
                <p className="font-silk text-xs sm:text-sm text-white leading-tight mt-0.5">0 m</p>
              </div>
              <div className="w-1 h-4 bg-[#5e3b1f]" />
            </motion.div>
          )}

          <svg width="224" height="132" viewBox="0 0 112 66" className="pixel-art-img">
            {/* Rocky mossy mound */}
            <rect x="8" y="22" width="96" height="44" fill="#334155" />
            <rect x="16" y="12" width="80" height="12" fill="#475569" />
            <rect x="26" y="6" width="60" height="8" fill="#475569" />
            {/* Rocky facets */}
            <rect x="10" y="34" width="14" height="16" fill="#243040" />
            <rect x="88" y="30" width="16" height="22" fill="#243040" />
            {/* Grass cap over top of mine mound */}
            <rect x="6" y="18" width="100" height="5" fill="#5aa83f" />
            <rect x="14" y="10" width="84" height="5" fill="#6cc44a" />
            <rect x="24" y="4" width="64" height="4" fill="#7bd356" />
            {/* Small pine tree on right slope */}
            <polygon points="94,20 101,4 108,20" fill="#2d6636" />

            {/* Heavy timber mine arch */}
            <rect x="28" y="24" width="6" height="42" fill="#7c4f2b" />
            <rect x="78" y="24" width="6" height="42" fill="#7c4f2b" />
            <rect x="24" y="20" width="64" height="6" fill="#925e34" />
            <rect x="26" y="22" width="60" height="2" fill="#b87842" />

            {/* Dark mine interior & receding warm glow */}
            <rect x="34" y="26" width="44" height="40" fill="#090c14" />
            <rect x="38" y="30" width="36" height="32" fill="#f59e0b" fillOpacity="0.14" />
            <rect x="44" y="36" width="24" height="24" fill="#f59e0b" fillOpacity="0.2" />

            {/* Hanging flickering lanterns on posts */}
            <rect x="35" y="28" width="5" height="6" fill="#fde047" className="anim-lantern" />
            <rect x="72" y="28" width="5" height="6" fill="#fde047" className="anim-lantern" />

            {/* Wooden sleepers & steel minecart rails emerging out */}
            {[46, 51, 56, 61].map((ry) => (
              <rect key={ry} x="30" y={ry} width="52" height="2" fill="#5c3a1e" />
            ))}
            <line x1="43" y1="45" x2="31" y2="66" stroke="#cbd5e1" strokeWidth="2" />
            <line x1="69" y1="45" x2="81" y2="66" stroke="#cbd5e1" strokeWidth="2" />

            {/* Tiny minecart parked on right rail */}
            <rect x="47" y="45" width="18" height="10" fill="#475569" />
            <rect x="49" y="47" width="14" height="6" fill="#64748b" />
            <rect x="50" y="55" width="4" height="4" fill="#1e293b" />
            <rect x="58" y="55" width="4" height="4" fill="#1e293b" />
          </svg>
        </div>
      </div>

      {/* Cute patrolling ExplorerBot standing on the left grassy ridge */}
      {showBot && (
        <motion.div
          animate={{ x: [0, 26, 0] }}
          transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute bottom-[31.8%] left-[12%] sm:left-[24%] md:left-[26%] z-20"
        >
          <div className="relative">
            <div className="w-10 h-2 bg-black/35 rounded-full blur-[2px] absolute -bottom-1 left-1/2 -translate-x-1/2" />
            <ExplorerBot size={compact ? 44 : 56} accentColor="#4be1f2" />
          </div>
        </motion.div>
      )}

      {/* Floating sunlit dust motes & fireflies */}
      {FIREFLIES.map((f, i) => (
        <span
          key={i}
          className="anim-sparkle absolute z-10"
          style={{
            left: f.left,
            top: f.top,
            width: `${f.s}px`,
            height: `${f.s}px`,
            background: f.c,
            boxShadow: `0 0 10px ${f.c}`,
            animationDuration: f.t,
            animationDelay: f.d,
          }}
        />
      ))}

      {/* ==================== FOREGROUND: GRASSY LEDGE + ROCKY CLIFF FACE ==================== */}
      <div className="absolute inset-x-0 bottom-0 h-[33%] flex flex-col">
        {/* Vibrant pixel grass lip */}
        <div className="h-3.5 w-full bg-[#7bd14e] border-b-[4px] border-[#448a34]" />
        <div
          className="h-3 w-full"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, #4b8f38 0px, #4b8f38 24px, #3b6f2b 24px, #3b6f2b 42px, #594433 42px, #594433 56px)',
          }}
        />
        {/* Thick jagged dark slate rocky cliff face descending cleanly to bottom */}
        <div
          className="relative flex-1 w-full overflow-hidden"
          style={{
            background:
              'linear-gradient(180deg, #3a404f 0%, #242936 32%, #151923 72%, #0d1018 100%)',
          }}
        >
          {/* Blocky pixel rock strata texture */}
          <div
            className="absolute inset-0 opacity-45"
            style={{
              backgroundImage:
                'linear-gradient(90deg, rgba(10,12,20,0.45) 0px, rgba(10,12,20,0.45) 4px, transparent 4px, transparent 92px),' +
                'linear-gradient(180deg, rgba(255,255,255,0.06) 0px, rgba(255,255,255,0.06) 6px, transparent 6px, transparent 48px)',
              backgroundSize: '96px 52px',
            }}
          />
          {/* Subtle sparkling embedded crystal / gold ore specks */}
          {[
            { l: '8%', t: '38%', c: '#4be1f2' },
            { l: '19%', t: '62%', c: '#f7c948' },
            { l: '77%', t: '44%', c: '#f7c948' },
            { l: '89%', t: '68%', c: '#4be1f2' },
          ].map((ore, idx) => (
            <span
              key={idx}
              className="anim-sparkle absolute w-1.5 h-1.5"
              style={{
                left: ore.l,
                top: ore.t,
                background: ore.c,
                boxShadow: `0 0 8px ${ore.c}`,
                animationDelay: `${idx * 0.9}s`,
              }}
            />
          ))}
          {/* Dark vignette across bottom center so buttons pop with razor contrast */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(65% 85% at 50% 45%, rgba(8,10,16,0.22) 0%, rgba(5,7,12,0.72) 100%)',
            }}
          />
        </div>
      </div>
    </div>
  );
}

