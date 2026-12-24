'use client';

/**
 * Crisp high-resolution SVG pixel-art Toxic Depths (-320m) cavern background.
 * Removes the stretched 60px crop strip so giant glowing emerald/violet mushrooms,
 * hanging vines, cavern rock strata, and toxic mist look razor-sharp on any display.
 */
export default function ToxicDepthsArt() {
  return (
    <div
      className="absolute inset-0 overflow-hidden"
      style={{
        background:
          'linear-gradient(180deg, #050f0c 0%, #092017 34%, #0c2e20 66%, #05140e 100%)',
      }}
    >
      {/* Distant misty cavern pillars */}
      <svg
        viewBox="0 0 1200 500"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full opacity-55 pixel-art-img"
      >
        <rect x="110" y="0" width="46" height="500" fill="#071913" />
        <rect x="330" y="0" width="32" height="500" fill="#071b15" />
        <rect x="820" y="0" width="38" height="500" fill="#071b15" />
        <rect x="1030" y="0" width="54" height="500" fill="#071913" />
      </svg>

      {/* Distant soft bioluminescent fog pools */}
      <div
        className="anim-aura absolute left-[8%] bottom-[20%] w-80 h-44 rounded-full blur-3xl opacity-45"
        style={{ background: 'radial-gradient(circle, #22c55e 0%, transparent 70%)' }}
      />
      <div
        className="anim-aura absolute right-[10%] bottom-[24%] w-96 h-48 rounded-full blur-3xl opacity-40"
        style={{ background: 'radial-gradient(circle, #14b8a6 0%, transparent 70%)', animationDelay: '-1.5s' }}
      />

      {/* Crisp ceiling stalactites & hanging glowing vines */}
      <svg
        viewBox="0 0 1200 220"
        preserveAspectRatio="none"
        className="absolute inset-x-0 top-0 w-full h-[30%] pixel-art-img"
      >
        <polygon points="0,0 1200,0 1200,48 1110,104 1030,44 915,92 780,36 635,72 490,32 340,88 205,40 90,108 0,62" fill="#030a08" />
        {[140, 265, 420, 775, 920, 1055].map((vx, i) => (
          <g key={vx}>
            <rect x={vx} y="30" width="4" height={78 + (i % 3) * 32} fill="#22c55e" fillOpacity="0.65" />
            <circle cx={vx + 2} cy={110 + (i % 3) * 32} r="4.5" fill="#86efac" className="anim-lantern" />
          </g>
        ))}
      </svg>

      {/* Crisp layered giant pixel mushrooms framing left & right */}
      <svg
        viewBox="0 0 1200 340"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-x-0 bottom-0 w-full h-[66%] pixel-art-img"
      >
        {/* Distant small background mushrooms */}
        <rect x="370" y="250" width="10" height="58" fill="#5eead4" fillOpacity="0.35" />
        <ellipse cx="375" cy="248" rx="28" ry="12" fill="#0d9488" fillOpacity="0.65" />
        <rect x="815" y="242" width="12" height="66" fill="#6ee7b7" fillOpacity="0.38" />
        <ellipse cx="821" cy="238" rx="34" ry="14" fill="#10b981" fillOpacity="0.6" />

        {/* Left giant emerald mushroom */}
        <rect x="132" y="160" width="40" height="160" fill="#34d399" fillOpacity="0.6" />
        <rect x="148" y="160" width="14" height="160" fill="#bbf7d0" fillOpacity="0.42" />
        <ellipse cx="152" cy="156" rx="112" ry="42" fill="#059669" />
        <ellipse cx="152" cy="146" rx="96" ry="28" fill="#34d399" />
        <rect x="100" y="138" width="16" height="10" fill="#dcfce7" fillOpacity="0.82" />
        <rect x="166" y="128" width="20" height="12" fill="#dcfce7" fillOpacity="0.82" />
        <rect x="206" y="146" width="12" height="8" fill="#dcfce7" fillOpacity="0.72" />

        {/* Left vivid purple toadstool */}
        <rect x="268" y="236" width="18" height="84" fill="#d8b4fe" fillOpacity="0.7" />
        <ellipse cx="277" cy="232" rx="46" ry="20" fill="#9333ea" />
        <ellipse cx="277" cy="226" rx="36" ry="12" fill="#c084fc" />
        <rect x="256" y="220" width="9" height="6" fill="#f3e8ff" fillOpacity="0.85" />
        <rect x="286" y="224" width="7" height="5" fill="#f3e8ff" fillOpacity="0.8" />

        {/* Right giant cyan-emerald mushroom */}
        <rect x="984" y="144" width="46" height="176" fill="#2dd4bf" fillOpacity="0.58" />
        <rect x="1002" y="144" width="16" height="176" fill="#ccfbf1" fillOpacity="0.4" />
        <ellipse cx="1007" cy="138" rx="124" ry="46" fill="#047857" />
        <ellipse cx="1007" cy="128" rx="106" ry="30" fill="#2dd4bf" />
        <rect x="940" y="120" width="18" height="11" fill="#ccfbf1" fillOpacity="0.84" />
        <rect x="1020" y="112" width="22" height="12" fill="#ccfbf1" fillOpacity="0.82" />
        <rect x="1068" y="132" width="14" height="9" fill="#ccfbf1" fillOpacity="0.72" />

        {/* Rocky mossy ledges & glowing floor pools */}
        <rect x="0" y="294" width="1200" height="46" fill="#04100b" />
        <rect x="60" y="286" width="210" height="10" fill="#0b3022" />
        <rect x="910" y="286" width="230" height="10" fill="#0b3022" />
        <rect x="280" y="296" width="160" height="6" fill="#4ade80" fillOpacity="0.55" className="anim-lantern" />
        <rect x="740" y="296" width="150" height="6" fill="#2dd4bf" fillOpacity="0.55" className="anim-lantern" />
      </svg>

      {/* Luminous pooling green toxic mist along bottom */}
      <div
        className="anim-aura absolute inset-x-0 bottom-0 h-40"
        style={{
          background:
            'linear-gradient(0deg, rgba(74,222,128,0.34) 0%, rgba(16,185,129,0.12) 45%, transparent 100%)',
        }}
      />
    </div>
  );
}
