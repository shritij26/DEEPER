'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Orbit,
  Users,
  Trophy,
  Flame,
  ArrowRight,
  CheckCircle2,
  Clock,
  Sparkles,
  Lock,
} from 'lucide-react';
import AppNav from '@/components/layout/AppNav';
import OceanScene from '@/components/OceanScene';
import ProtectedRoute from '@/components/ui/ProtectedRoute';
import Avatar from '@/components/ui/Avatar';
import LoadingSkeleton from '@/components/ui/LoadingSkeleton';
import AchievementBadge from '@/components/ui/AchievementBadge';
import { apiFetch } from '@/lib/api';

function DashboardContent() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch('/dashboard')
      .then(setData)
      .catch((err) => setError(err.message || 'Unable to load command center.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-6 py-12">
        <LoadingSkeleton rows={5} />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-16">
        <div className="panel-surface rounded-xl p-6 text-rose-200 border-rose-500/30">
          {error || 'Dashboard data unavailable.'}
        </div>
      </div>
    );
  }

  const { explorer, regions, dailyDive, recentHistory, achievements } = data;
  const dailyDone = dailyDive?.status === 'COMPLETED';
  const dailyInProgress = dailyDive?.status === 'IN_PROGRESS';

  return (
    <main className="max-w-6xl mx-auto px-6 py-10 space-y-10 relative">
      <OceanScene skyHeight="30vh" depthFraction={0.14} showRuler={false} diverMode="surface" showJelly />
      {/* Header Greeting */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="flex items-center gap-4">
          <Avatar avatarId={explorer.avatarId} name={explorer.displayName} size="lg" />
          <div>
            <p className="font-mono text-[11px] tracking-[0.22em] uppercase text-violetGlow">
              Sector {explorer.region.index} &middot; {explorer.region.name}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-medium text-warmWhite mt-0.5">
              Welcome back, {explorer.displayName}
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-3 font-mono text-xs">
          <div className="panel-surface rounded-lg px-4 py-2.5 flex items-center gap-2">
            <Trophy className="w-3.5 h-3.5 text-pulsar" />
            <span className="text-dusk">Rank</span>
            <span className="text-warmWhite">#{explorer.globalRank}</span>
          </div>
          <div className="panel-surface rounded-lg px-4 py-2.5 flex items-center gap-2">
            <Flame className="w-3.5 h-3.5 text-amber-300" />
            <span className="text-warmWhite">{explorer.currentStreak}d</span>
            <span className="text-dusk">streak</span>
          </div>
        </div>
      </section>

      {/* Primary Launch Cards */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="panel-elevated rounded-2xl p-7 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 font-mono text-xs tracking-[0.2em] uppercase text-pulsar">
                <Orbit className="w-4 h-4" />
                Daily Dive &middot; {dailyDive.dateKey}
              </span>
              {dailyDone ? (
                <span className="inline-flex items-center gap-1 text-xs text-cyan-300">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Completed
                </span>
              ) : dailyInProgress ? (
                <span className="inline-flex items-center gap-1 text-xs text-amber-300">
                  <Clock className="w-3.5 h-3.5" /> In progress
                </span>
              ) : (
                <span className="text-xs text-violetGlow">Available</span>
              )}
            </div>
            <h2 className="font-display text-2xl font-medium text-warmWhite">
              {dailyDone
                ? `Today’s score: ${dailyDive.participation?.totalScore?.toLocaleString()} pts`
                : dailyInProgress
                  ? 'Resume your active orbit'
                  : 'Seven shared prompts await.'}
            </h2>
            <p className="text-sm text-dusk">
              {dailyDone
                ? `Average rarity ${dailyDive.participation?.averageRarity?.toFixed(1)}% across ${dailyDive.participation?.correctCount}/${dailyDive.totalRounds} valid signals.`
                : `${dailyDive.totalParticipants} explorers have launched today’s UTC challenge.`}
            </p>
          </div>
          <Link
            href={dailyDone ? `/daily-dive/result/${dailyDive.participation?.sessionId}` : '/daily-dive'}
            className="inline-flex items-center justify-between bg-warmWhite text-void hover:bg-white transition rounded-lg px-5 py-3 text-sm font-medium"
          >
            <span>
              {dailyDone ? 'Inspect Daily Results' : dailyInProgress ? 'Resume Daily Dive' : 'Launch Daily Dive'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="panel-surface rounded-2xl p-7 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-2 font-mono text-xs tracking-[0.2em] uppercase text-violetGlow">
              <Users className="w-4 h-4" />
              Multiplayer Arena
            </span>
            <h2 className="font-display text-2xl font-medium text-warmWhite">
              Compete in real time (2–5 players).
            </h2>
            <p className="text-sm text-dusk">
              Host a private room or join an active crew using a 6-character code. Synchronized questions and server-authoritative timers.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <Link
              href="/multiplayer/create"
              className="flex-1 inline-flex items-center justify-center gap-2 bg-electric hover:bg-violet-600 text-warmWhite transition rounded-lg px-5 py-3 text-sm font-medium"
            >
              Create Room
            </Link>
            <Link
              href="/multiplayer/join"
              className="flex-1 inline-flex items-center justify-center gap-2 border border-violetGlow/30 hover:border-violetGlow/55 text-warmWhite transition rounded-lg px-5 py-3 text-sm"
            >
              Join by Code
            </Link>
          </div>
        </div>
      </section>

      {/* Telemetry Stats */}
      <section className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {[
          { label: 'Level', value: explorer.level, sub: `${explorer.xp.toLocaleString()} XP` },
          { label: 'Games Played', value: explorer.totalGames, sub: 'Total dives' },
          { label: 'Arena Wins', value: explorer.totalWins, sub: 'Victories' },
          { label: 'Avg Rarity', value: `${explorer.averageRarity.toFixed(1)}%`, sub: 'Valid hits' },
          { label: 'Best Score', value: explorer.highestScore.toLocaleString(), sub: 'Single match' },
        ].map((stat) => (
          <div key={stat.label} className="panel-surface rounded-xl px-5 py-4">
            <p className="text-[11px] uppercase tracking-[0.14em] text-mutedSpace">{stat.label}</p>
            <p className="font-display text-2xl font-medium text-warmWhite mt-1 tabular-nums">
              {stat.value}
            </p>
            <p className="font-mono text-[11px] text-dusk mt-0.5">{stat.sub}</p>
          </div>
        ))}
      </section>

      {/* Cosmic Progression */}
      <section className="panel-surface rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="font-mono text-[11px] tracking-[0.2em] uppercase text-pulsar">
              Deep-Space Progression
            </p>
            <h2 className="font-display text-xl font-medium text-warmWhite mt-1">
              {explorer.region.name}
            </h2>
          </div>
          <p className="font-mono text-xs text-dusk">
            {explorer.region.nextRegion
              ? `${explorer.region.xpToNext.toLocaleString()} XP to ${explorer.region.nextRegion.name}`
              : 'Maximum exploration sector reached'}
          </p>
        </div>

        <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-electric via-violetGlow to-pulsar transition-all duration-700"
            style={{ width: `${Math.max(3, explorer.region.progressPercent)}%` }}
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {regions.map((r) => (
            <div
              key={r.id}
              className={`rounded-lg border p-3 transition ${
                r.unlocked
                  ? 'border-violetGlow/30 bg-white/[0.03]'
                  : 'border-white/[0.06] bg-void/40 opacity-50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] text-mutedSpace">0{r.index}</span>
                {!r.unlocked && <Lock className="w-3 h-3 text-mutedSpace" />}
              </div>
              <p className="font-display text-xs font-medium text-warmWhite mt-1">{r.name}</p>
              <p className="font-mono text-[10px] text-dusk mt-1">{r.minXp.toLocaleString()} XP</p>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom Split: Recent History + Achievements */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 panel-surface rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-medium text-warmWhite">Recent Expeditions</h2>
            <Link href="/profile" className="text-xs text-violetGlow hover:text-purple-200 transition">
              Full log
            </Link>
          </div>
          {recentHistory.length === 0 ? (
            <div className="py-10 text-center text-sm text-dusk">
              No expeditions logged yet. Launch your first Daily Dive to begin charting the cosmos.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.05]">
              {recentHistory.map((h) => (
                <div key={h.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-mono text-[10px] uppercase tracking-[0.14em] px-2 py-0.5 rounded ${
                          h.mode === 'DAILY'
                            ? 'bg-cyan-400/10 text-cyan-300'
                            : 'bg-violetGlow/15 text-violetGlow'
                        }`}
                      >
                        {h.mode}
                      </span>
                      {h.isWinner && (
                        <span className="font-mono text-[10px] text-amber-300">WIN</span>
                      )}
                    </div>
                    <p className="text-xs text-mutedSpace mt-1">
                      {new Date(h.playedAt).toLocaleDateString()} &middot; {h.correctCount}/{h.totalRounds} valid
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-sm text-warmWhite">{h.score.toLocaleString()} pts</p>
                    <p className="font-mono text-[11px] text-dusk">{h.averageRarity.toFixed(1)}% rarity</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 panel-surface rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-medium text-warmWhite flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-pulsar" />
              Achievements
            </h2>
            <span className="font-mono text-xs text-dusk">
              {achievements.unlockedCount}/{achievements.total}
            </span>
          </div>
          {achievements.items.length === 0 ? (
            <div className="py-10 text-center text-sm text-dusk">
              Complete your first game to unlock <span className="text-warmWhite">First Contact</span>.
            </div>
          ) : (
            <div className="space-y-2.5">
              {achievements.items.map((a) => (
                <AchievementBadge key={a.id} achievement={a} unlocked />
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

export default function DashboardPage() {
  return (
    <ProtectedRoute>
      <AppNav />
      <DashboardContent />
    </ProtectedRoute>
  );
}

