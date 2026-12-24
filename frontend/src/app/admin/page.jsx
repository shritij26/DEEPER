'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Shield, Database, BarChart3, ArrowRight, AlertCircle } from 'lucide-react';
import AppNav from '@/components/layout/AppNav';
import ProtectedRoute from '@/components/ui/ProtectedRoute';
import LoadingSkeleton from '@/components/ui/LoadingSkeleton';
import { apiFetch } from '@/lib/api';

function AdminOverviewContent() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch('/admin/analytics')
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-6 py-12">
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  const ov = data?.overview || {};

  return (
    <main className="max-w-6xl mx-auto px-6 py-12 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs tracking-[0.22em] uppercase text-pulsar flex items-center gap-2">
            <Shield className="w-3.5 h-3.5" /> Mission Control
          </p>
          <h1 className="font-display text-3xl font-medium text-warmWhite mt-1">Admin Dashboard</h1>
        </div>
        <div className="flex gap-3">
          <Link
            href="/admin/questions"
            className="inline-flex items-center gap-2 bg-electric hover:bg-violet-600 text-warmWhite px-4 py-2.5 rounded-lg text-sm transition"
          >
            <Database className="w-4 h-4" /> Question Bank
          </Link>
          <Link
            href="/admin/analytics"
            className="inline-flex items-center gap-2 border border-violetGlow/30 hover:border-violetGlow/55 text-warmWhite px-4 py-2.5 rounded-lg text-sm transition"
          >
            <BarChart3 className="w-4 h-4" /> Analytics
          </Link>
        </div>
      </div>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Users', value: ov.totalUsers ?? 0 },
          { label: 'Completed Games', value: ov.totalGames ?? 0 },
          { label: 'Active Rooms', value: ov.activeRooms ?? 0 },
          { label: 'Daily Players (UTC)', value: ov.dailyParticipantsToday ?? 0 },
          { label: 'Active Questions', value: ov.activeQuestions ?? 0 },
          { label: 'Total Questions', value: ov.totalQuestions ?? 0 },
          { label: 'Pending Reviews', value: ov.pendingUnrecognized ?? 0 },
        ].map((stat) => (
          <div key={stat.label} className="panel-surface rounded-xl p-5">
            <p className="text-[11px] uppercase tracking-[0.14em] text-mutedSpace">{stat.label}</p>
            <p className="font-display text-3xl text-warmWhite mt-1 tabular-nums">{stat.value}</p>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Link href="/admin/questions" className="panel-elevated rounded-2xl p-7 space-y-3 hover:border-violetGlow/45 transition">
          <Database className="w-5 h-5 text-violetGlow" />
          <h2 className="font-display text-xl text-warmWhite">Curate Questions & Accepted Answers</h2>
          <p className="text-sm text-dusk">
            Create, edit, deactivate questions, add aliases, and review unrecognized player answers.
          </p>
          <span className="inline-flex items-center gap-2 text-sm text-pulsar pt-2">
            Open Question Manager <ArrowRight className="w-4 h-4" />
          </span>
        </Link>

        <Link href="/admin/analytics" className="panel-elevated rounded-2xl p-7 space-y-3 hover:border-pulsar/45 transition">
          <AlertCircle className="w-5 h-5 text-pulsar" />
          <h2 className="font-display text-xl text-warmWhite">Inspect Telemetry & Rarity Distribution</h2>
          <p className="text-sm text-dusk">
            Explore category coverage, top answer frequencies, and pending review queues with live charts.
          </p>
          <span className="inline-flex items-center gap-2 text-sm text-violetGlow pt-2">
            Open Analytics <ArrowRight className="w-4 h-4" />
          </span>
        </Link>
      </div>
    </main>
  );
}

export default function AdminPage() {
  return (
    <ProtectedRoute adminOnly>
      <AppNav />
      <AdminOverviewContent />
    </ProtectedRoute>
  );
}

