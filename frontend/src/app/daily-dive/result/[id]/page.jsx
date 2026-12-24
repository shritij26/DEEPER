'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Copy, Check, Trophy, Flame, Users, ArrowUp } from 'lucide-react';
import UndergroundScene from '@/components/UndergroundScene';
import DeeperLogo from '@/components/DeeperLogo';
import DiveLogChart from '@/components/DiveLogChart';
import PixelRelic from '@/components/PixelRelic';
import ProtectedRoute from '@/components/ui/ProtectedRoute';
import LoadingSkeleton from '@/components/ui/LoadingSkeleton';
import { apiFetch } from '@/lib/api';
import { useToast } from '@/context/ToastContext';
import { playBubblePop } from '@/lib/sound';
import {
  getLayerTier,
  pointsToDivePoints,
  pointsToMeters,
  buildExpeditionShareText,
} from '@/lib/undergroundTiers';

function DailyResultsContent() {
  const { id } = useParams();
  const router = useRouter();
  const toast = useToast();
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [ascending, setAscending] = useState(false);

  const goToSurface = () => {
    if (ascending) return;
    playBubblePop();
    setAscending(true);
    setTimeout(() => {
      router.push('/');
    }, 650);
  };

  useEffect(() => {
    if (!id) return;
    apiFetch(`/daily/results/${id}`)
      .then(setResults)
      .catch((err) => setError(err.message || 'Unable to load Expedition Log.'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center px-6">
        <UndergroundScene depthMeters={0} showRuler={false} isLanding />
        <div className="max-w-lg w-full">
          <LoadingSkeleton rows={4} />
        </div>
      </div>
    );
  }

  if (error || !results) {
    return (
      <div className="min-h-screen flex items-center justify-center px-6">
        <UndergroundScene depthMeters={0} isLanding />
        <div className="pixel-panel p-6 text-sunGold">{error || 'Results unavailable.'}</div>
      </div>
    );
  }

  const divePoints = results.rounds.reduce(
    (sum, r) => sum + pointsToDivePoints(r.pointsEarned || 0),
    0
  );
  const totalMeters = results.rounds.reduce(
    (sum, r) => sum + pointsToMeters(r.pointsEarned || 0),
    0
  );
  const percentile =
    results.dailyTotalPlayers > 1
      ? Math.max(
          1,
          Math.min(
            99,
            Math.round(
              ((results.dailyTotalPlayers - results.dailyRank) /
                (results.dailyTotalPlayers - 1)) *
                100
            )
          )
        )
      : 100;

  const copyCard = async () => {
    const txt = buildExpeditionShareText({
      dateKey: results.dateKey,
      divePoints,
      totalMeters,
      rounds: results.rounds,
    });
    try {
      await navigator.clipboard.writeText(txt);
      setCopied(true);
      toast.success('Expedition log copied!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Copy failed.');
    }
  };

  return (
    <div className="min-h-screen relative pb-16">
      <UndergroundScene
        depthMeters={ascending ? 0 : totalMeters}
        showRuler
        botMode={ascending || totalMeters === 0 ? 'surface' : 'elevator'}
        isLanding={ascending}
        showSurfaceSign={ascending}
        descending={ascending}
        dimOverlay={ascending ? 0.1 : 0.34}
      />

      <motion.main
        animate={ascending ? { opacity: 0, y: 40 } : { opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: 'easeIn' }}
        className="relative z-10 max-w-3xl mx-auto px-5 pt-8 space-y-8"
      >
        <div className="flex items-center justify-between gap-3">
          <Link href="/" onClick={(e) => { e.preventDefault(); goToSurface(); }}>
            <DeeperLogo size="sm" />
          </Link>
          <div className="flex items-center gap-2.5">
            <span className="hidden sm:inline-block font-mono text-[11px] tracking-[0.2em] uppercase text-[#101824] bg-white/70 px-3 py-1">
              EXPEDITION {results.dateKey} COMPLETE
            </span>
            <button
              type="button"
              onClick={goToSurface}
              disabled={ascending}
              className="pixel-btn-gold px-4 py-1.5 font-silk text-[11px] tracking-[0.14em] inline-flex items-center gap-1.5"
            >
              <ArrowUp className="w-3.5 h-3.5" />
              SURFACE
            </button>
          </div>
        </div>

        <section className="pt-4 text-center space-y-4">
          <div className="inline-flex items-baseline gap-3 justify-center">
            <h1 className="font-pixel text-5xl sm:text-6xl text-sunGold drop-shadow-[0_4px_12px_rgba(0,0,0,0.7)] tabular-nums">
              {divePoints}
            </h1>
            <span className="font-mono text-lg text-seaCyan drop-shadow">
              -{totalMeters}m
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 font-mono text-xs text-starlight">
            <span className="inline-flex items-center gap-1.5 bg-[#0f1522]/88 border border-sunGold/35 px-3 py-1">
              <Trophy className="w-3.5 h-3.5 text-sunGold" /> Rank #{results.dailyRank}/{results.dailyTotalPlayers}
            </span>
            <span className="inline-flex items-center gap-1.5 bg-[#0f1522]/88 border border-sunGold/35 px-3 py-1">
              <Flame className="w-3.5 h-3.5 text-[#fb7141]" /> {results.currentStreak}d Streak
            </span>
            <span className="bg-[#0f1522]/88 border border-sunGold/35 px-3 py-1 text-seaCyan">
              +{results.xpEarned} XP
            </span>
          </div>

          <div className="pt-1 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={goToSurface}
              disabled={ascending}
              className="pixel-btn-gold px-7 py-2.5 font-silk text-xs tracking-[0.18em] inline-flex items-center gap-2"
            >
              <ArrowUp className="w-3.5 h-3.5" />
              {ascending ? 'ASCENDING...' : 'GO TO SURFACE'}
            </button>
            <button
              type="button"
              onClick={copyCard}
              className="pixel-btn-cyan px-7 py-2.5 font-silk text-xs tracking-[0.18em] inline-flex items-center gap-2"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'COPIED!' : 'SHARE LOG'}
            </button>
          </div>
        </section>

        <DiveLogChart
          divePoints={divePoints}
          rounds={results.rounds}
          percentile={percentile}
        />

        <section className="space-y-3">
          <p className="font-mono text-[11px] tracking-[0.22em] uppercase text-starlight px-1">
            Answer Breakdown
          </p>
          {results.rounds.map((r) => {
            const layer = getLayerTier(r.rarityScore, r.isValid, r.isSkipped);
            const pts = pointsToDivePoints(r.pointsEarned || 0);
            const m = pointsToMeters(r.pointsEarned || 0);
            return (
              <div key={r.roundNumber} className="pixel-panel p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="pt-0.5 shrink-0">
                    <PixelRelic type={layer.icon} color={layer.color} size={24} />
                  </div>
                  <div className="min-w-0">
                    <p className="font-mono text-[10px] tracking-[0.16em] uppercase text-dusk">
                      Prompt {r.roundNumber} &middot; {r.category}
                    </p>
                    <p className="font-mono text-sm text-white mt-0.5">{r.prompt}</p>
                    <p className="font-mono text-xs mt-1">
                      <span className="text-sunGold">
                        {r.isSkipped ? 'Skipped' : `"${r.rawAnswer}"`}
                      </span>
                      <span className="text-dusk ml-2">— {r.explanation}</span>
                    </p>
                  </div>
                </div>
                <div className="text-left sm:text-right font-mono shrink-0">
                  <p className="text-xs font-bold uppercase" style={{ color: layer.color }}>
                    {layer.shortName}
                  </p>
                  <p className="text-sm text-white tabular-nums">
                    +{pts} pts <span className="text-dusk text-xs">(-{m}m)</span>
                  </p>
                </div>
              </div>
            );
          })}
        </section>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={goToSurface}
            disabled={ascending}
            className="pixel-btn-gold px-7 py-3.5 font-silk text-xs tracking-[0.16em] inline-flex items-center gap-2"
          >
            <ArrowUp className="w-4 h-4" /> GO TO SURFACE
          </button>
          <Link
            href="/multiplayer"
            className="pixel-btn-coral px-7 py-3.5 font-silk text-xs tracking-[0.16em] inline-flex items-center gap-2"
          >
            <Users className="w-4 h-4" /> EXPEDITION PARTY
          </Link>
          <Link
            href="/leaderboard"
            className="pixel-btn-cyan px-7 py-3.5 font-silk text-xs tracking-[0.16em]"
          >
            DEPTH RECORDS
          </Link>
        </div>
      </motion.main>
    </div>
  );
}

export default function DailyResultPage() {
  return (
    <ProtectedRoute>
      <DailyResultsContent />
    </ProtectedRoute>
  );
}
