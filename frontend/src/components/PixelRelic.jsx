export default function PixelRelic({ type = 'pickaxe', color = '#f7c948', size = 22 }) {
  const props = {
    width: size,
    height: size,
    viewBox: '0 0 16 16',
    fill: 'none',
    style: { imageRendering: 'pixelated' },
    'aria-hidden': true,
  };

  if (type === 'surface') {
    return (
      <svg {...props}>
        <rect x="2" y="11" width="12" height="3" fill="#4d7c3f" />
        <rect x="7" y="3" width="2" height="8" fill="#cbd5e1" />
        <rect x="9" y="3" width="5" height="3" fill="#f97316" />
      </svg>
    );
  }
  if (type === 'crystal') {
    return (
      <svg {...props}>
        <rect x="7" y="2" width="2" height="12" fill={color} />
        <rect x="5" y="5" width="6" height="7" fill={color} />
        <rect x="3" y="8" width="2" height="5" fill={color} fillOpacity="0.7" />
        <rect x="11" y="7" width="2" height="6" fill={color} fillOpacity="0.7" />
        <rect x="6" y="4" width="2" height="3" fill="#fff" fillOpacity="0.8" />
      </svg>
    );
  }
  if (type === 'ruin') {
    return (
      <svg {...props}>
        <rect x="2" y="3" width="12" height="2" fill={color} />
        <rect x="3" y="5" width="2" height="7" fill={color} fillOpacity="0.85" />
        <rect x="7" y="5" width="2" height="7" fill={color} fillOpacity="0.85" />
        <rect x="11" y="5" width="2" height="7" fill={color} fillOpacity="0.85" />
        <rect x="2" y="12" width="12" height="2" fill={color} />
      </svg>
    );
  }
  if (type === 'mushroom') {
    return (
      <svg {...props}>
        <rect x="5" y="3" width="6" height="2" fill={color} />
        <rect x="3" y="5" width="10" height="3" fill={color} />
        <rect x="5" y="5" width="2" height="2" fill="#dcfce7" />
        <rect x="10" y="6" width="1" height="1" fill="#dcfce7" />
        <rect x="6" y="8" width="4" height="5" fill="#bbf7d0" />
      </svg>
    );
  }
  if (type === 'flame') {
    return (
      <svg {...props}>
        <rect x="7" y="1" width="2" height="3" fill="#fde047" />
        <rect x="5" y="4" width="6" height="4" fill={color} />
        <rect x="3" y="7" width="10" height="5" fill={color} />
        <rect x="5" y="12" width="6" height="2" fill={color} />
        <rect x="6" y="8" width="4" height="4" fill="#fde047" />
      </svg>
    );
  }
  if (type === 'void') {
    return (
      <svg {...props}>
        <circle cx="8" cy="8" r="5.5" fill="#0d0618" stroke={color} strokeWidth="2" />
        <circle cx="8" cy="8" r="2.2" fill={color} fillOpacity="0.45" />
        <rect x="1" y="7" width="2" height="2" fill={color} />
        <rect x="13" y="7" width="2" height="2" fill={color} />
      </svg>
    );
  }
  if (type === 'core') {
    return (
      <svg {...props}>
        <rect x="7" y="1" width="2" height="14" fill={color} fillOpacity="0.4" />
        <rect x="1" y="7" width="14" height="2" fill={color} fillOpacity="0.4" />
        <rect x="5" y="4" width="6" height="8" fill={color} />
        <rect x="4" y="6" width="8" height="4" fill={color} />
        <rect x="6" y="5" width="3" height="3" fill="#fffbeb" />
      </svg>
    );
  }
  // default pickaxe
  return (
    <svg {...props}>
      <rect x="3" y="3" width="8" height="2" fill={color} />
      <rect x="9" y="5" width="3" height="2" fill={color} />
      <rect x="11" y="7" width="2" height="2" fill={color} />
      <rect x="7" y="5" width="2" height="2" fill="#92400e" />
      <rect x="5" y="7" width="2" height="2" fill="#92400e" />
      <rect x="3" y="9" width="2" height="4" fill="#b45309" />
    </svg>
  );
}

