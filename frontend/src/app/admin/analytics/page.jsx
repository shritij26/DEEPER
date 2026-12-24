'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import AppNav from '@/components/layout/AppNav';
import ProtectedRoute from '@/components/ui/ProtectedRoute';
import LoadingSkeleton from '@/components/ui/LoadingSkeleton';
import { apiFetch } from '@/lib/api';

function AdminAnalyticsContent() {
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
        <LoadingSkeleton rows={5} />
      </div>
    );
  }

  return (
    <main className="max-w-6xl mx-auto px-6 py-10 space-y-8">
      <div>
        <Link href="/admin" className="inline-flex items-center gap-1.5 text-xs text-dusk hover:text-warmWhite mb-2">
          <ArrowLeft className="w-3.5 h-3.5" /> Admin Dashboard
        </Link>
        <h1 className="font-display text-3xl font-medium text-warmWhite">Telemetry & Analytics</h1>
      </div>

      {/* Category Distribution Chart */}
      <section className="panel-surface rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-lg text-warmWhite">Question Coverage by Category</h2>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data?.categories || []} margin={{ top: 10, right: 16, left: -12, bottom: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(167,139,250,0.1)" />
              <XAxis
                dataKey="category"
                tick={{ fill: '#8c89a6', fontSize: 11 }}
                angle={-20}
                textAnchor="end"
              />
              <YAxis tick={{ fill: '#8c89a6', fontSize: 11 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0e0d1e',
                  borderColor: 'rgba(167,139,250,0.35)',
                  borderRadius: '8px',
                  color: '#f5f3ef',
                }}
              />
              <Bar dataKey="count" fill="#7c3aed" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Top Questions Table */}
      <section className="panel-surface rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-white/[0.06]">
          <h2 className="font-display text-lg text-warmWhite">Popular Questions & Answer Distribution</h2>
        </div>
        <div className="divide-y divide-white/[0.05]">
          {(data?.popularQuestions || []).map((q) => (
            <div key={q.id} className="px-6 py-4 space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-violetGlow">
                    {q.category} &middot; {q.difficulty}
                  </span>
                  <p className="font-display text-base text-warmWhite">{q.prompt}</p>
                </div>
                <div className="flex items-center gap-5 font-mono text-xs shrink-0">
                  <span className="text-starlight">{q.totalSubmissions} subs</span>
                  <span className="text-pulsar">{q.averageRarity.toFixed(1)}% avg rarity</span>
                </div>
              </div>
              {q.topAnswers?.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {q.topAnswers.map((a) => (
                    <span
                      key={a.answer}
                      className="font-mono text-[11px] bg-white/[0.04] border border-white/[0.06] rounded px-2.5 py-0.5 text-dusk"
                    >
                      {a.answer} &times;{a.count}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

export default function AdminAnalyticsPage() {
  return (
    <ProtectedRoute adminOnly>
      <AppNav />
      <AdminAnalyticsContent />
    </ProtectedRoute>
  );
}

