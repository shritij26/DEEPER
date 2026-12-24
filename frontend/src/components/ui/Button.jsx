'use client';

import { forwardRef } from 'react';
import { Loader2 } from 'lucide-react';

const VARIANTS = {
  primary:
    'bg-sunGold text-[#181104] hover:brightness-110 font-bold border-2 border-[#fde68a] shadow-[0_0_18px_rgba(247,201,72,0.28)]',
  violet:
    'bg-[#e59318] text-[#161004] hover:brightness-110 font-bold border-2 border-[#fde047] shadow-[0_0_18px_rgba(247,201,72,0.28)]',
  secondary:
    'bg-[#111726]/90 text-warmWhite border-2 border-seaCyan/40 hover:border-seaCyan hover:bg-[#172336]',
  ghost:
    'text-starlight hover:text-white hover:bg-white/[0.06]',
  danger:
    'bg-[#fb7141]/15 text-[#fb7141] border-2 border-[#fb7141]/50 hover:bg-[#fb7141]/25',
  cyan:
    'bg-seaCyan/15 text-seaCyan border-2 border-seaCyan/60 hover:bg-seaCyan/25',
};

const SIZES = {
  sm: 'px-3.5 py-2 text-xs rounded-md',
  md: 'px-5 py-2.5 text-sm rounded-lg',
  lg: 'px-7 py-3.5 text-sm tracking-[0.06em] rounded-lg',
};

const Button = forwardRef(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    disabled = false,
    className = '',
    children,
    type = 'button',
    ...props
  },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-violetGlow/50 disabled:opacity-50 disabled:cursor-not-allowed ${VARIANTS[variant] || VARIANTS.primary} ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin" />}
      {children}
    </button>
  );
});

export default Button;

