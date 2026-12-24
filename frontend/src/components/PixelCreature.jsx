export default function PixelCreature({ type = 'fish', color = '#4be1f2', size = 24 }) {
  const props = {
    width: size,
    height: size,
    viewBox: '0 0 16 16',
    fill: 'none',
    style: { imageRendering: 'pixelated' },
    'aria-hidden': true,
  };

  if (type === 'clam' || type === 'bubble') {
    return (
      <svg {...props}>
        <circle cx="8" cy="8" r="5" fill={color} fillOpacity="0.28" stroke={color} strokeWidth="1.5" />
        <rect x="6" y="5" width="2" height="2" fill="#fff" />
      </svg>
    );
  }
  if (type === 'turtle') {
    return (
      <svg {...props}>
        <rect x="4" y="5" width="8" height="6" fill={color} />
        <rect x="6" y="6" width="4" height="4" fill="#0d2638" fillOpacity="0.5" />
        <rect x="12" y="6" width="3" height="3" fill={color} />
        <rect x="2" y="6" width="2" height="2" fill={color} />
        <rect x="4" y="11" width="2" height="2" fill={color} />
        <rect x="10" y="11" width="2" height="2" fill={color} />
      </svg>
    );
  }
  if (type === 'jelly') {
    return (
      <svg {...props}>
        <rect x="4" y="3" width="8" height="5" fill={color} />
        <rect x="5" y="4" width="2" height="2" fill="#fff" fillOpacity="0.7" />
        <rect x="4" y="8" width="2" height="5" fill={color} />
        <rect x="7" y="8" width="2" height="6" fill={color} />
        <rect x="10" y="8" width="2" height="5" fill={color} />
      </svg>
    );
  }
  if (type === 'angler') {
    return (
      <svg {...props}>
        <rect x="3" y="6" width="9" height="6" fill={color} />
        <rect x="1" y="7" width="2" height="4" fill={color} />
        <rect x="9" y="7" width="2" height="2" fill="#081726" />
        <rect x="10" y="3" width="1" height="3" fill="#e2e8f0" />
        <rect x="11" y="2" width="3" height="3" fill="#f7d560" />
        <rect x="11" y="10" width="2" height="2" fill="#fff" />
      </svg>
    );
  }
  if (type === 'pearl') {
    return (
      <svg {...props}>
        <rect x="6" y="1" width="4" height="14" fill={color} fillOpacity="0.35" />
        <rect x="1" y="6" width="14" height="4" fill={color} fillOpacity="0.35" />
        <rect x="4" y="4" width="8" height="8" fill={color} />
        <rect x="6" y="5" width="3" height="3" fill="#fff" />
      </svg>
    );
  }
  // default fish
  return (
    <svg {...props}>
      <rect x="4" y="5" width="8" height="6" fill={color} />
      <rect x="1" y="4" width="3" height="8" fill={color} />
      <rect x="10" y="7" width="2" height="2" fill="#081726" />
      <rect x="12" y="7" width="2" height="2" fill={color} />
    </svg>
  );
}

