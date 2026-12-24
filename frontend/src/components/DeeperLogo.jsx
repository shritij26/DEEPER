export default function DeeperLogo({ size = 'md', className = '' }) {
  if (size === 'hero') {
    return (
      <div className={`relative inline-flex flex-col items-center select-none ${className}`}>
        {/* Pixel mountain peak silhouette behind logo (just like reference) */}
        <svg
          viewBox="0 0 220 56"
          className="w-48 sm:w-64 -mb-4 opacity-95"
          style={{ imageRendering: 'pixelated' }}
          aria-hidden="true"
        >
          <polygon points="10,56 75,14 108,34 142,8 210,56" fill="#2d394f" />
          <polygon points="75,14 90,26 60,26" fill="#526582" />
          <polygon points="142,8 164,28 122,28" fill="#637a9c" />
          <rect x="0" y="48" width="220" height="8" fill="#212b3d" />
        </svg>
        <span className="font-pixel pixel-wordmark leading-none text-4xl sm:text-6xl md:text-7xl relative z-10">
          DEEPER
        </span>
      </div>
    );
  }

  const textSize = size === 'sm' ? 'text-sm sm:text-base' : size === 'lg' ? 'text-2xl sm:text-3xl' : 'text-lg';
  return (
    <span className={`font-pixel pixel-wordmark-sm select-none inline-block ${textSize} ${className}`}>
      DEEPER
    </span>
  );
}
