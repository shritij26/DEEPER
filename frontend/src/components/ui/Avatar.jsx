import { AVATAR_MAP } from '@/lib/constants';

export default function Avatar({ avatarId = 'orbit-violet', name = '?', size = 'md', className = '' }) {
  const cfg = AVATAR_MAP[avatarId] || AVATAR_MAP['orbit-violet'];
  const dim =
    size === 'xs'
      ? 'w-6 h-6 text-[10px]'
      : size === 'sm'
        ? 'w-8 h-8 text-xs'
        : size === 'lg'
          ? 'w-14 h-14 text-lg'
          : size === 'xl'
            ? 'w-20 h-20 text-2xl'
            : 'w-10 h-10 text-sm';

  const initials = String(name || '?')
    .trim()
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      className={`relative inline-flex items-center justify-center rounded-full font-display font-semibold text-warmWhite shrink-0 select-none ${dim} ${className}`}
      style={{
        background: `radial-gradient(circle at 30% 25%, ${cfg.ring}66 0%, ${cfg.color} 55%, #090817 100%)`,
        boxShadow: `0 0 0 1px ${cfg.ring}55, 0 0 18px ${cfg.glow}`,
      }}
      title={name}
    >
      {initials}
    </div>
  );
}

