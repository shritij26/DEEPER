'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, Volume2, VolumeX } from 'lucide-react';
import UndergroundScene from '@/components/UndergroundScene';
import DescentOverlay from '@/components/DescentOverlay';
import ExplorerBot from '@/components/ExplorerBot';
import PixelRelic from '@/components/PixelRelic';
import ProtectedRoute from '@/components/ui/ProtectedRoute';
import LoadingSkeleton from '@/components/ui/LoadingSkeleton';
import { apiFetch } from '@/lib/api';
import { useToast } from '@/context/ToastContext';
import {
  getLayerTier,
  getLayerForDepth,
  pointsToDivePoints,
  pointsToMeters,
} from '@/lib/undergroundTiers';
import {
  isMuted,
  setMuted,
  playPlungeSound,
  playRevealChord,
  playBubblePop,
} from '@/lib/sound';

const PREVIEW_SECONDS = 3;

function DailyDiveContent() {
  const router = useRouter();
  const toast = useToast();
  const inputRef = useRef(null);
  const rafRef = useRef(null);
  const autoSubmittedRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [session, setSession] = useState(null);
  const [answer, setAnswer] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [starting, setStarting] = useState(false);
  const [remainingSec, setRemainingSec] = useState(25);
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [muted, setMutedState] = useState(false);

  // 4-phase Krillion-style round state machine:
  // 'PREVIEW' -> 'INPUT' -> 'FALLING' -> 'REVEAL'
  const [phase, setPhase] = useState('PREVIEW');
  const [previewCount, setPreviewCount] = useState(PREVIEW_SECONDS);

  // Active descent animation state
  const [dropData, setDropData] = useState(null);
  const [dropProgress, setDropProgress] = useState(0);
  const [displayDepthMeters, setDisplayDepthMeters] = useState(0);
  const [displayScorePts, setDisplayScorePts] = useState(0);

  useEffect(() => {
    setMutedState(isMuted());
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const toggleSound = () => {
    const next = !muted;
    setMutedState(next);
    setMuted(next);
    if (!next) playBubblePop();
  };

  const syncTotalsFromSession = useCallback((sess) => {
    const rounds = sess?.rounds || [];
    const pts = rounds.reduce(
      (sum, r) => sum + pointsToDivePoints(r.submission?.pointsEarned || 0),
      0
    );
    const meters = rounds.reduce(
      (sum, r) => sum + pointsToMeters(r.submission?.pointsEarned || 0),
      0
    );
    setDisplayScorePts(pts);
    setDisplayDepthMeters(meters);
    return { pts, meters };
  }, []);

  const loadState = useCallback(async () => {
    try {
      const [todayData, sessionData] = await Promise.all([
        apiFetch('/daily/today'),
        apiFetch('/daily/session'),
      ]);
      setOverview(todayData);
      if (sessionData?.session) {
        if (sessionData.status === 'COMPLETED') {
          router.replace(`/daily-dive/result/${sessionData.session.sessionId}`);
          return;
        }
        setServerOffsetMs(
          new Date(sessionData.session.serverNow).getTime() - Date.now()
        );
        setSession(sessionData.session);
        syncTotalsFromSession(sessionData.session);
        setPhase('PREVIEW');
        setPreviewCount(PREVIEW_SECONDS);
      }
    } catch (err) {
      toast.error(err.message || 'Unable to load Daily Descent.');
    } finally {
      setLoading(false);
    }
  }, [router, toast, syncTotalsFromSession]);

  useEffect(() => {
    loadState();
  }, [loadState]);

  const activeRound = session?.activeRound || null;
  const activeRoundId = activeRound?.roundId || null;

  // Phase 1: 3-second PREVIEW countdown before clock unlocks (like Krillion!)
  useEffect(() => {
    if (!activeRoundId || phase !== 'PREVIEW') return;
    setAnswer('');
    setPreviewCount(PREVIEW_SECONDS);
    let current = PREVIEW_SECONDS;

    const id = setInterval(() => {
      current -= 1;
      if (current <= 0) {
        clearInterval(id);
        setPhase('INPUT');
        setTimeout(() => inputRef.current?.focus(), 60);
      } else {
        setPreviewCount(current);
      }
    }, 850);

    return () => clearInterval(id);
  }, [activeRoundId, phase]);

  // Phase 2: Server-synced 25s countdown timer during INPUT (and visually ticking in PREVIEW)
  useEffect(() => {
    if (!activeRound?.endsAt || phase === 'FALLING' || phase === 'REVEAL') return;

    const tick = () => {
      const nowMs = Date.now() + serverOffsetMs;
      const endMs = new Date(activeRound.endsAt).getTime();
      const left = Math.max(0, (endMs - nowMs) / 1000);
      setRemainingSec(left);
      if (
        left <= 0 &&
        !submitting &&
        autoSubmittedRef.current !== activeRound.roundId
      ) {
        autoSubmittedRef.current = activeRound.roundId;
        handleSubmit({ skip: true, autoExpired: true });
      }
    };
    tick();
    const id = setInterval(tick, 120);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeRoundId, activeRound?.endsAt, serverOffsetMs, phase]);

  const handleStart = async () => {
    setStarting(true);
    playPlungeSound();
    try {
      const started = await apiFetch('/daily/start', { method: 'POST' });
      setServerOffsetMs(new Date(started.serverNow).getTime() - Date.now());
      setSession(started);
      syncTotalsFromSession(started);
      setPhase('PREVIEW');
      setPreviewCount(PREVIEW_SECONDS);
    } catch (err) {
      if (err.code === 'DAILY_ALREADY_COMPLETED' && err.details?.sessionId) {
        router.replace(`/daily-dive/result/${err.details.sessionId}`);
        return;
      }
      toast.error(err.message || 'Unable to start Daily Descent.');
    } finally {
      setStarting(false);
    }
  };

  // Run the smooth rAF freefall animation from `fromMeters` down to `toMeters`
  const runFallingAnimation = useCallback((payload) => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);

    const { fromMeters, toMeters, earnedMeters, fromPts, toPts, roundResult } = payload;
    // Scale fall duration by how far the answer drops! (short for obvious, dramatic for deep!)
    const durationMs =
      !roundResult.isValid || roundResult.isSkipped
        ? 1100
        : Math.max(1500, Math.min(3100, 1200 + earnedMeters * 19));

    const startTime = performance.now();
    setDropProgress(0);
    setPhase('FALLING');

    const step = (now) => {
      const rawT = Math.min(1, (now - startTime) / durationMs);
      // Ease-out cubic so the elevator accelerates into the shaft and brakes cleanly at the layer!
      const eased = 1 - Math.pow(1 - rawT, 3);
      setDropProgress(eased);
      setDisplayDepthMeters(Math.round(fromMeters + (toMeters - fromMeters) * eased));
      setDisplayScorePts(Math.round(fromPts + (toPts - fromPts) * eased));

      if (rawT < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        setDropProgress(1);
        setDisplayDepthMeters(toMeters);
        setDisplayScorePts(toPts);
        playRevealChord(roundResult.rarityScore);
        setPhase('REVEAL');
      }
    };

    rafRef.current = requestAnimationFrame(step);
  }, []);

  const handleSubmit = async ({ skip = false, autoExpired = false } = {}) => {
    if (
      !session ||
      !activeRound ||
      submitting ||
      phase === 'FALLING' ||
      phase === 'REVEAL'
    ) {
      return;
    }
    if (!skip && !answer.trim()) return;

    const fromMeters = displayDepthMeters;
    const fromPts = displayScorePts;

    setSubmitting(true);
    playPlungeSound();

    try {
      const res = await apiFetch('/daily/submit', {
        method: 'POST',
        body: JSON.stringify({
          sessionId: session.sessionId,
          roundId: activeRound.roundId,
          answer: skip ? '' : answer.trim(),
          skip,
        }),
      });

      setServerOffsetMs(new Date(res.session.serverNow).getTime() - Date.now());

      const nextRounds = res.session?.rounds || [];
      const toPts = nextRounds.reduce(
        (sum, r) => sum + pointsToDivePoints(r.submission?.pointsEarned || 0),
        0
      );
      const toMeters = nextRounds.reduce(
        (sum, r) => sum + pointsToMeters(r.submission?.pointsEarned || 0),
        0
      );
      const earnedMeters = pointsToMeters(res.roundResult.pointsEarned);
      const earnedPts = pointsToDivePoints(res.roundResult.pointsEarned);
      const layer = getLayerTier(
        res.roundResult.rarityScore,
        res.roundResult.isValid,
        res.roundResult.isSkipped
      );

      if (res.newlyUnlocked?.length > 0) {
        for (const a of res.newlyUnlocked) {
          toast.success(`Badge unlocked: ${a.name}`);
        }
      }

      const payload = {
        roundResult: res.roundResult,
        completed: res.completed,
        nextSession: res.session,
        autoExpired,
        fromMeters,
        toMeters,
        earnedMeters,
        fromPts,
        toPts,
        earnedPts,
        layer,
      };
      setDropData(payload);
      runFallingAnimation(payload);
    } catch (err) {
      toast.error(err.message || 'Submission failed.');
      await loadState();
    } finally {
      setSubmitting(false);
    }
  };

  // Next question comes directly into the CURRENT underground layer (never resets to Surface!)
  const proceedNext = () => {
    if (!dropData) return;
    playBubblePop();
    if (dropData.completed) {
      router.replace(`/daily-dive/result/${dropData.nextSession.sessionId}`);
      return;
    }
    setSession(dropData.nextSession);
    setDisplayDepthMeters(dropData.toMeters);
    setDisplayScorePts(dropData.toPts);
    setDropData(null);
    setDropProgress(0);
    setAnswer('');
    setPhase('PREVIEW');
    setPreviewCount(PREVIEW_SECONDS);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <UndergroundScene depthMeters={0} showRuler={false} botMode="surface" isLanding />
        <div className="w-full max-w-md px-6">
          <LoadingSkeleton rows={3} />
        </div>
      </div>
    );
  }

  // Pre-launch Briefing — Surface Outpost
  if (!session) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-6">
        <UndergroundScene depthMeters={0} showRuler botMode="surface" showSurfaceSign isLanding />
        <Link
          href="/dashboard"
          className="fixed top-4 left-4 w-10 h-10 bg-[#141a28]/88 hover:bg-[#1e273b] border-2 border-[#7b93b0]/65 text-[#f4f7fb] flex items-center justify-center"
          aria-label="Back to command"
        >
          <Menu className="w-5 h-5" />
        </Link>

        <motion.div
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="pixel-panel-cyan max-w-md w-full p-8 text-center space-y-6 mt-12"
        >
          <div className="flex justify-center">
            <ExplorerBot size={56} inElevator accentColor="#f7c948" />
          </div>
          <div className="space-y-2">
            <p className="font-mono text-[11px] tracking-[0.24em] uppercase text-sunGold">
              {overview?.dateKey} UTC &middot; {overview?.totalParticipants || 0} explorers today
            </p>
            <h1 className="font-silk text-2xl sm:text-3xl text-white">READY TO DESCEND?</h1>
            <p className="text-xs sm:text-sm text-starlight leading-relaxed">
              7 open prompts &middot; 25s each &middot; one shot per round.
              Each answer drops you straight downward — from{' '}
              <span className="text-white">Surface (0m)</span> down to{' '}
              <span className="text-sunGold font-bold">Earth&apos;s Core (-700m)</span>!
            </p>
          </div>
          <button
            type="button"
            disabled={starting}
            onClick={handleStart}
            className="pixel-btn-gold w-full py-4 font-silk text-base tracking-[0.2em] disabled:opacity-50"
          >
            {starting ? 'DESCENDING...' : '▼ BEGIN DESCENT ▼'}
          </button>
          <Link
            href="/dashboard"
            className="inline-block font-mono text-[11px] text-dusk hover:text-white"
          >
            &larr; BACK TO COMMAND
          </Link>
        </motion.div>
      </div>
    );
  }

  const timerPct = Math.max(0, Math.min(1, remainingSec / (session.roundDurationSec || 25)));
  const r = 22;
  const circ = 2 * Math.PI * r;

  // During FALLING, background depth tracks the live animated `displayDepthMeters` smoothly,
  // so crossing a layer threshold slides the new underground layer UP into view!
  const currentLayer = getLayerForDepth(displayDepthMeters);
  const roundList = dropData?.nextSession?.rounds || session?.rounds || [];
  const revealLayer = dropData?.layer || currentLayer;
  const crossedNewLayerOnReveal =
    dropData &&
    getLayerForDepth(dropData.toMeters).index > getLayerForDepth(dropData.fromMeters).index;

  return (
    <div className="min-h-screen flex flex-col justify-between relative overflow-hidden">
      {/* Continuous Vertical Strata Scene — stays at your current depth, never jumps back to Surface! */}
      <UndergroundScene
        depthMeters={displayDepthMeters}
        showRuler
        botMode={
          phase === 'FALLING'
            ? 'hidden'
            : displayDepthMeters === 0 && phase !== 'REVEAL'
              ? 'surface'
              : phase === 'REVEAL'
                ? 'hidden'
                : 'elevator'
        }
        showSurfaceSign={displayDepthMeters === 0 && (phase === 'PREVIEW' || phase === 'INPUT')}
        descending={phase === 'FALLING'}
        dimOverlay={phase === 'REVEAL' ? 0.34 : 0.22}
      />

      {/* Krillion-exact Freefall Descent Overlay during FALLING phase */}
      {phase === 'FALLING' && dropData && (
        <DescentOverlay
          answerText={dropData.roundResult.rawAnswer}
          isSkipped={dropData.roundResult.isSkipped}
          isValid={dropData.roundResult.isValid}
          earnedMeters={dropData.earnedMeters}
          fromMeters={dropData.fromMeters}
          toMeters={dropData.toMeters}
          progress={dropProgress}
          accentColor={dropData.layer.color}
        />
      )}

      {/* Corner Icon Buttons */}
      <Link
        href="/dashboard"
        className="fixed top-4 left-4 z-40 w-9 h-9 bg-[#141a28]/88 hover:bg-[#1e273b] border-2 border-[#7b93b0]/65 text-[#f4f7fb] flex items-center justify-center"
        aria-label="Back to command"
      >
        <Menu className="w-4 h-4" />
      </Link>
      <button
        type="button"
        onClick={toggleSound}
        className="fixed top-4 right-4 z-40 w-9 h-9 bg-[#141a28]/88 hover:bg-[#1e273b] border-2 border-[#7b93b0]/65 text-[#f4f7fb] flex items-center justify-center"
        aria-label="Toggle sound"
      >
        {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
      </button>

      {/* ==================== TOP HUD (Depth ticks UP live during fall!) ==================== */}
      <header className="relative z-30 pt-4 px-16 max-w-4xl mx-auto w-full flex items-start justify-between gap-4">
        <div className="pixel-panel px-4 py-2 min-w-[106px]">
          <p className="font-mono text-[9px] tracking-[0.2em] uppercase text-dusk">Depth</p>
          <p
            className="font-silk text-base sm:text-lg tabular-nums transition-colors duration-300"
            style={{ color: currentLayer.color }}
          >
            {displayDepthMeters === 0 ? '0m' : `-${displayDepthMeters}m`}
          </p>
        </div>

        <div className="flex flex-col items-center gap-1.5 pt-1">
          <div className="flex items-center gap-1.5">
            {session.rounds.map((rd) => {
              const isCurrent =
                activeRound?.roundNumber === rd.roundNumber &&
                phase !== 'REVEAL' &&
                phase !== 'FALLING';
              const sub = roundList.find((x) => x.roundId === rd.roundId)?.submission;
              const layer = sub ? getLayerTier(sub.rarityScore, sub.isValid, sub.isSkipped) : null;
              return (
                <div
                  key={rd.roundId}
                  className={`w-4 h-4 border transition-all ${
                    isCurrent
                      ? 'scale-110 border-white shadow-[0_0_10px_#f7c948]'
                      : 'border-[#40526b]'
                  }`}
                  style={{
                    backgroundColor: isCurrent
                      ? '#f7c948'
                      : layer
                        ? layer.color
                        : '#0d1320',
                  }}
                />
              );
            })}
          </div>
          <div
            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-[#0e1422]/85 border border-white/15 font-mono text-[9px] sm:text-[10px] tracking-[0.18em] uppercase"
            style={{ color: currentLayer.color }}
          >
            <PixelRelic type={currentLayer.icon} color={currentLayer.color} size={11} />
            <span>{currentLayer.code}</span>
            <span className="hidden sm:inline">&middot; {currentLayer.shortName}</span>
            <span className="text-starlight">
              ({Math.min(session.currentRoundNumber, session.totalRounds)}/{session.totalRounds})
            </span>
          </div>
        </div>

        <div className="pixel-panel px-4 py-2 min-w-[106px] text-right">
          <p className="font-mono text-[9px] tracking-[0.2em] uppercase text-dusk">Score</p>
          <p className="font-silk text-base sm:text-lg text-sunGold tabular-nums">
            {displayScorePts}
          </p>
        </div>
      </header>

      {/* ==================== CENTER STAGE ==================== */}
      <main className="relative z-20 flex-1 flex flex-col items-center justify-center px-5 py-6">
        <AnimatePresence mode="wait">
          {/* Phase 4: REVEAL card right where the falling answer landed */}
          {phase === 'REVEAL' && dropData ? (
            <motion.div
              key={`reveal-${dropData.roundResult.roundId}`}
              initial={{ opacity: 0, scale: 0.88, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, y: -32, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 155, damping: 17 }}
              className="text-center max-w-lg mx-auto space-y-4 flex flex-col items-center px-7 py-7 pixel-panel"
            >
              <motion.div
                initial={{ y: -24, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 120, damping: 14 }}
                className="flex items-center justify-center gap-4"
              >
                <PixelRelic type={revealLayer.icon} color={revealLayer.color} size={46} />
                <ExplorerBot size={52} inElevator accentColor={revealLayer.color} />
              </motion.div>

              {crossedNewLayerOnReveal && (
                <motion.span
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="font-mono text-[10px] tracking-[0.22em] uppercase px-3 py-1 border"
                  style={{
                    color: currentLayer.color,
                    borderColor: currentLayer.border,
                    backgroundColor: currentLayer.bg,
                  }}
                >
                  ▼ NEW DEPTH REACHED: {currentLayer.name} ▼
                </motion.span>
              )}

              <motion.h2
                initial={{ letterSpacing: '0.32em', opacity: 0 }}
                animate={{ letterSpacing: '0.14em', opacity: 1 }}
                transition={{ duration: 0.45 }}
                className="font-pixel text-xl sm:text-3xl uppercase leading-snug"
                style={{
                  color: revealLayer.color,
                  textShadow: `0 0 24px ${revealLayer.color}88`,
                }}
              >
                {revealLayer.name}
              </motion.h2>

              <p className="font-mono text-lg sm:text-xl text-white">
                {dropData.roundResult.isSkipped
                  ? '— skipped —'
                  : `"${dropData.roundResult.rawAnswer}"`}
              </p>

              <p className="font-mono text-sm sm:text-base tracking-[0.06em]">
                <span style={{ color: revealLayer.color }} className="font-bold">
                  +{dropData.earnedPts} PTS
                </span>
                <span className="text-dusk mx-2">&middot;</span>
                <span className="text-starlight">descend -{dropData.earnedMeters}m</span>
              </p>

              <p className="font-mono text-xs text-[#b5c4d6] max-w-sm">
                {dropData.roundResult.isSkipped
                  ? dropData.autoExpired
                    ? 'Time ran out before the elevator dropped.'
                    : 'Zero depth added for skipping.'
                  : !dropData.roundResult.isValid
                    ? 'Not in the curated expedition archive for this prompt.'
                    : revealLayer.tagline}
              </p>

              {dropData.roundResult.isValid && (
                <p className="font-mono text-[11px] text-dusk">
                  {dropData.roundResult.frequency} of {dropData.roundResult.totalValidInPool}{' '}
                  valid explorer {dropData.roundResult.totalValidInPool === 1 ? 'entry' : 'entries'}{' '}
                  ({dropData.roundResult.distinctValidInPool} unique)
                </p>
              )}
            </motion.div>
          ) : (phase === 'PREVIEW' || phase === 'INPUT') && activeRound ? (
            /* Next prompt emerges smoothly from the depth background right where we are! */
            <motion.div
              key={`prompt-${activeRound.roundId}`}
              initial={{ opacity: 0, scale: 0.84, y: 24 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: -36 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              className="pixel-panel w-full max-w-xl px-7 py-8 sm:px-10 sm:py-10 text-left space-y-4 -mt-6 sm:-mt-10"
            >
              <p className="font-mono text-[10px] tracking-[0.26em] uppercase text-sunGold">
                Prompt {activeRound.roundNumber} of {session.totalRounds} &middot;{' '}
                {activeRound.category}
              </p>
              <h1 className="font-mono text-xl sm:text-3xl font-medium text-[#f4f7fb] leading-snug">
                {activeRound.prompt}
              </h1>
              <p className="font-mono text-[11px] tracking-[0.14em] text-[#8ea3b8]">
                ▼ rarer answers sink deeper ▼
              </p>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </main>

      {/* ==================== BOTTOM CONTROL DOCK ==================== */}
      <footer className="relative z-30 pb-6 px-4 flex justify-center min-h-[76px] items-center">
        {phase === 'FALLING' ? (
          <div className="font-mono text-xs tracking-[0.22em] uppercase text-sunGold bg-[#0e1422]/85 border border-sunGold/40 px-6 py-2.5">
            descending &middot; {displayDepthMeters === 0 ? '0m' : `-${displayDepthMeters}m`}
          </div>
        ) : phase === 'REVEAL' && dropData ? (
          <motion.button
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            type="button"
            onClick={proceedNext}
            className="pixel-btn-gold px-10 py-3.5 font-silk text-sm tracking-[0.24em]"
          >
            {dropData.completed ? 'VIEW EXPEDITION LOG ▼' : 'DESCEND ▼'}
          </motion.button>
        ) : phase === 'PREVIEW' ? (
          /* Matches Krillion's exact "descending · the clock starts in 3" pill! */
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="pixel-panel px-7 py-3 font-mono text-xs sm:text-sm tracking-[0.12em] text-starlight"
          >
            descending &middot; the clock starts in{' '}
            <span className="font-silk text-sunGold ml-1">{previewCount}</span>
          </motion.div>
        ) : (
          <motion.form
            key={`input-${activeRoundId}`}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28 }}
            onSubmit={(e) => {
              e.preventDefault();
              handleSubmit({ skip: false });
            }}
            className="w-full max-w-2xl flex items-center gap-3"
          >
            <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
              <svg width="56" height="56" className="-rotate-90">
                <circle
                  cx="28"
                  cy="28"
                  r={r}
                  fill="#0e131f"
                  stroke="rgba(247,201,72,0.22)"
                  strokeWidth="3.5"
                />
                <circle
                  cx="28"
                  cy="28"
                  r={r}
                  fill="none"
                  stroke={remainingSec <= 6 ? '#fb7141' : '#f7c948'}
                  strokeWidth="3.5"
                  strokeDasharray={circ}
                  strokeDashoffset={circ * (1 - timerPct)}
                  style={{ transition: 'stroke-dashoffset 120ms linear' }}
                />
              </svg>
              <span
                className={`absolute font-silk text-sm tabular-nums ${
                  remainingSec <= 6 ? 'text-[#fb7141]' : 'text-sunGold'
                }`}
              >
                {Math.ceil(remainingSec)}
              </span>
            </div>

            <input
              ref={inputRef}
              type="text"
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              disabled={submitting}
              maxLength={100}
              autoComplete="off"
              placeholder="type one answer..."
              className="flex-1 bg-[#0b101b]/95 border-2 border-sunGold/60 focus:border-sunGold px-5 py-3.5 font-mono text-sm sm:text-base text-white placeholder:text-[#6e7e94] focus:outline-none focus:shadow-[0_0_20px_rgba(247,201,72,0.24)]"
            />

            <button
              type="submit"
              disabled={!answer.trim() || submitting}
              className="pixel-btn-coral px-6 sm:px-8 py-3.5 font-silk text-sm tracking-[0.16em] disabled:opacity-45 shrink-0"
            >
              {submitting ? '...' : 'DIVE'}
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmit({ skip: true })}
              className="hidden sm:inline-block font-mono text-[11px] uppercase tracking-[0.12em] text-dusk hover:text-white px-2 py-2 bg-[#0e1422]/75"
            >
              skip
            </button>
          </motion.form>
        )}
      </footer>
    </div>
  );
}

export default function DailyDivePage() {
  return (
    <ProtectedRoute>
      <DailyDiveContent />
    </ProtectedRoute>
  );
}
