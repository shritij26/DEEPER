import { Rocket, Sparkles, Orbit, Compass, Trophy, Flame, Telescope, Zap, Award } from 'lucide-react';

const ICONS = {
  Rocket,
  Sparkles,
  Orbit,
  Compass,
  Trophy,
  Flame,
  Telescope,
  Zap,
};

export default function AchievementBadge({ achievement, unlocked = true }) {
  const Icon = ICONS[achievement?.icon] || Award;
  return (
    <div
      className={`rounded-lg border p-3.5 flex items-start gap-3 transition ${
        unlocked
          ? 'bg-violetGlow/[0.06] border-violetGlow/25'
          : 'bg-white/[0.02] border-white/[0.06] opacity-50'
      }`}
    >
      <div
        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
          unlocked ? 'bg-electric/25 text-cyan-300' : 'bg-white/[0.05] text-mutedSpace'
        }`}
      >
        <Icon className="w-4 h-4" />
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium text-warmWhite truncate">{achievement.name}</p>
          <span className="font-mono text-[10px] text-violetGlow shrink-0">
            +{achievement.xpReward} XP
          </span>
        </div>
        <p className="text-xs text-dusk leading-relaxed mt-0.5">{achievement.description}</p>
      </div>
    </div>
  );
}

