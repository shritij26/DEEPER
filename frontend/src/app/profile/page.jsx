'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Settings, Trophy, Flame, Sparkles, Lock } from 'lucide-react';
import AppNav from '@/components/layout/AppNav';
import OceanScene from '@/components/OceanScene';
import ProtectedRoute from '@/components/ui/ProtectedRoute';
import Avatar from '@/components/ui/Avatar';
import AchievementBadge from '@/components/ui/AchievementBadge';
import LoadingSkeleton from '@/components/ui/LoadingSkeleton';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';

function ProfileContent() {
  const { user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [achievements, setAchievements] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.username) return;
    Promise.all([
      apiFetch(`/users/${user.username}`),
      apiFetch('/achievements'),
    ])
      .then(([profRes, achRes]) => {
        setProfile(profRes.profile);
        setAchievements(achRes.achievements || []);
      })
      .finally(() => setLoading(false));
  }, [user?.username]);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-6 py-12">
        <LoadingSkeleton rows={5} />
      </div>
    );
  }

  if (!profile) return null;

  return (
    <main className="max-w-5xl mx-auto px-6 py-12 space-y-10 relative">
      <OceanScene skyHeight="26vh" depthFraction={0.18} showRuler={false} diverMode="surface" showJelly />
      <section className="panel-elevated rounded-2xl p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <Avatar avatarId={profile.avatarId} name={profile.displayName} size="xl" />
          <div>
            <p className="font-mono text-xs tracking-[0.2em] uppercase text-pulsar">
              {profile.region.name}
            </p>
            <h1 className="font-display text-3xl font-medium text-warmWhite mt-0.5">
              {profile.displayName}
            </h1>
            <p className="font-mono text-xs text-dusk mt-1">
              @{profile.username} &middot; Level {profile.level} &middot; Rank #{profile.globalRank}
            </p>
          </div>
        </div>
        <Link
          href="/settings"
          className="inline-flex items-center justify-center gap-2 border border-violetGlow/30 hover:border-violetGlow/55 rounded-lg px-4 py-2.5 text-sm text-warmWhite transition"
        >
          <Settings className="w-4 h-4" />
          Edit Profile
        </Link>
      </section>

      <section className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Total XP', value: profile.xp.toLocaleString(), icon: Sparkles },
          { label: 'Streak', value: `${profile.currentStreak}d`, icon: Flame },
          { label: 'Arena Wins', value: profile.totalWins, icon: Trophy },
          { label: 'Avg Rarity', value: `${profile.averageRarity.toFixed(1)}%`, icon: Sparkles },
          { label: 'Highest Score', value: profile.highestScore.toLocaleString() },
          { label: 'Peak Rarity', value: `${profile.highestRarity.toFixed(1)}%` },
          { label: 'Total Games', value: profile.totalGames },
          { label: 'Valid Hits', value: profile.totalCorrect },
        ].map((s) => (
          <div key={s.label} className="panel-surface rounded-xl p-5">
            <p className="text-[11px] uppercase tracking-[0.14em] text-mutedSpace">{s.label}</p>
            <p className="font-display text-2xl text-warmWhite mt-1 tabular-nums">{s.value}</p>
          </div>
        ))}
      </section>

      <section className="panel-surface rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-lg text-warmWhite">Exploration Sectors</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {profile.regions.map((r) => (
            <div
              key={r.id}
              className={`rounded-lg border p-3 ${
                r.unlocked ? 'border-violetGlow/35 bg-white/[0.03]' : 'border-white/[0.06] opacity-45'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] text-mutedSpace">0{r.index}</span>
                {!r.unlocked && <Lock className="w-3 h-3 text-mutedSpace" />}
              </div>
              <p className="font-display text-xs text-warmWhite mt-1">{r.name}</p>
              <p className="font-mono text-[10px] text-dusk mt-0.5">{r.minXp.toLocaleString()} XP</p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-xl text-warmWhite">Achievements</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {achievements.map((a) => (
            <AchievementBadge key={a.id} achievement={a} unlocked={a.unlocked} />
          ))}
        </div>
      </section>

      <section className="panel-surface rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-xl text-warmWhite">Recent Matches</h2>
        {profile.recentMatches?.length === 0 ? (
          <p className="text-sm text-dusk py-6 text-center">No matches recorded yet.</p>
        ) : (
          <div className="divide-y divide-white/[0.05]">
            {profile.recentMatches.map((m) => (
              <div key={m.id} className="py-3 flex items-center justify-between text-sm">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-violetGlow">
                    {m.mode}
                  </span>
                  <p className="text-xs text-mutedSpace mt-0.5">
                    {new Date(m.playedAt).toLocaleString()} &middot; {m.correctCount}/{m.totalRounds} valid
                  </p>
                </div>
                <div className="text-right font-mono">
                  <p className="text-warmWhite">{m.score.toLocaleString()} pts</p>
                  <p className="text-[11px] text-pulsar">{m.averageRarity.toFixed(1)}% rarity</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

export default function ProfilePage() {
  return (
    <ProtectedRoute>
      <AppNav />
      <ProfileContent />
    </ProtectedRoute>
  );
}

