'use client';

import { forwardRef } from 'react';

const Input = forwardRef(function Input(
  { label, error, hint, className = '', id, ...props },
  ref
) {
  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label htmlFor={id} className="block text-xs font-medium tracking-[0.08em] uppercase text-dusk">
          {label}
        </label>
      )}
      <input
        ref={ref}
        id={id}
        className={`w-full rounded-lg bg-white/[0.03] border px-4 py-3 text-sm text-warmWhite placeholder:text-mutedSpace transition-colors focus:outline-none focus:bg-white/[0.05] ${
          error
            ? 'border-rose-500/60 focus:border-rose-400'
            : 'border-violetGlow/20 focus:border-violetGlow/60'
        } ${className}`}
        {...props}
      />
      {error && <p className="text-xs text-rose-300">{error}</p>}
      {!error && hint && <p className="text-xs text-mutedSpace">{hint}</p>}
    </div>
  );
});

export default Input;

