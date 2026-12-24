import { Compass } from 'lucide-react';

export default function EmptyState({ icon: Icon = Compass, title, description, action }) {
  return (
    <div className="panel-surface rounded-xl px-6 py-12 text-center flex flex-col items-center gap-3">
      <div className="w-11 h-11 rounded-full bg-white/[0.04] border border-violetGlow/20 flex items-center justify-center text-violetGlow">
        <Icon className="w-5 h-5" />
      </div>
      <h3 className="font-display text-base font-medium text-warmWhite">{title}</h3>
      {description && <p className="text-sm text-dusk max-w-md">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

