'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Trophy, ChevronLeft, ChevronRight } from 'lucide-react';
import AppNav from '@/components/layout/AppNav';
import OceanScene from '@/components/OceanScene';
import Avatar from '@/components/ui/Avatar';
import LoadingSkeleton from '@/components/ui/LoadingSkeleton';
import EmptyState from '@/components/ui/EmptyState';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

const TABS = [
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'all-time', label: 'All Time' },
];

export default function LeaderboardPage() {
  const { user } = useAuth();
  const [period, setPeriod] = useState('all-time');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiFetch(`/leaderboard?period=${period}&page=${page}&limit=15`)
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [period, page]);

  const handleTab = (next) => {
    setPeriod(next);
    setPage(1);
  };

  return (
    <>
      <AppNav />
      <OceanScene skyHeight="26vh" depthFraction={0.18} showRuler={false} diverMode="surface" showJelly />
      <main className="max-w-5xl mx-auto px-6 py-12 space-y-8 relative">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs tracking-[0.22em] uppercase text-violetGlow">
              Global Rankings
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-medium text-warmWhite mt-1">
              Explorer Leaderboard
            </h1>
          </div>

          <div className="inline-flex rounded-lg border border-violetGlow/20 bg-void/60 p-1">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => handleTab(t.id)}
                className={`px-4 py-2 rounded-md text-xs font-medium transition ${
                  period === t.id
                    ? 'bg-electric text-warmWhite'
                    : 'text-dusk hover:text-warmWhite'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Highlighted current user position */}
        {user && data?.currentUser && (
          <div className="panel-elevated rounded-xl px-5 py-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="font-mono text-xs uppercase tracking-[0.16em] text-pulsar">
                Your Position
              </span>
              <span className="font-mono text-sm text-warmWhite">#{data.currentUser.rank}</span>
              <Avatar
                avatarId={data.currentUser.avatarId}
                name={data.currentUser.displayName}
                size="xs"
              />
              <span className="text-sm text-warmWhite">{data.currentUser.displayName}</span>
            </div>
            <div className="flex items-center gap-5 font-mono text-xs">
              <span className="text-dusk hidden sm:inline">
                {data.currentUser.averageRarity.toFixed(1)}% rarity
              </span>
              <span className="text-warmWhite">{data.currentUser.xp.toLocaleString()} XP</span>
            </div>
          </div>
        )}

        {loading ? (
          <LoadingSkeleton rows={6} />
        ) : !data?.entries?.length ? (
          <EmptyState
            icon={Trophy}
            title="No expeditions recorded for this period yet"
            description="Complete a Daily Dive or Multiplayer Arena match to claim the top orbital slot."
          />
        ) : (
          <div className="panel-surface rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.06] font-mono text-[11px] uppercase tracking-[0.14em] text-mutedSpace">
                    <th className="py-3.5 px-5">Rank</th>
                    <th className="py-3.5 px-5">Explorer</th>
                    <th className="py-3.5 px-5 text-right">XP</th>
                    <th className="py-3.5 px-5 text-right hidden sm:table-cell">Wins</th>
                    <th className="py-3.5 px-5 text-right hidden md:table-cell">Avg Rarity</th>
                    <th className="py-3.5 px-5 text-right hidden sm:table-cell">Games</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {data.entries.map((entry) => (
                    <tr
                      key={entry.userId}
                      className={`transition ${
                        entry.isCurrentUser ? 'bg-violetGlow/[0.08]' : 'hover:bg-white/[0.025]'
                      }`}
                    >
                      <td className="py-4 px-5 font-mono text-sm text-dusk">
                        {entry.rank === 1 ? (
                          <Trophy className="w-4 h-4 text-pulsar" />
                        ) : (
                          `#${entry.rank}`
                        )}
                      </td>
                      <td className="py-4 px-5">
                        <div className="flex items-center gap-3">
                          <Avatar
                            avatarId={entry.avatarId}
                            name={entry.displayName}
                            size="sm"
                          />
                          <div>
                            <p className="text-sm font-medium text-warmWhite">
                              {entry.displayName}
                              {entry.isCurrentUser && (
                                <span className="ml-2 font-mono text-[10px] text-pulsar">YOU</span>
                              )}
                            </p>
                            <p className="font-mono text-[11px] text-mutedSpace">
                              @{entry.username} &middot; {entry.region}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-5 text-right font-mono text-sm text-warmWhite">
                        {entry.xp.toLocaleString()}
                      </td>
                      <td className="py-4 px-5 text-right font-mono text-sm text-starlight hidden sm:table-cell">
                        {entry.wins}
                      </td>
                      <td className="py-4 px-5 text-right font-mono text-sm text-pulsar hidden md:table-cell">
                        {entry.averageRarity.toFixed(1)}%
                      </td>
                      <td className="py-4 px-5 text-right font-mono text-sm text-dusk hidden sm:table-cell">
                        {entry.gamesPlayed}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="px-5 py-4 border-t border-white/[0.06] flex items-center justify-between text-xs text-dusk">
              <span className="font-mono">
                Page {data.pagination.page} of {data.pagination.totalPages} ({data.pagination.total} explorers)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 rounded-md border border-white/[0.08] hover:bg-white/[0.06] disabled:opacity-40"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={page >= data.pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="p-1.5 rounded-md border border-white/[0.08] hover:bg-white/[0.06] disabled:opacity-40"
                  aria-label="Next page"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </>
  );
}

