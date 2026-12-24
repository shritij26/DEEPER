'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Copy,
  Check,
  Crown,
  LogOut,
  Play,
  Trophy,
  UserMinus,
  Wifi,
  WifiOff,
  CheckCircle2,
  XCircle,
  Clock,
  Volume2,
  VolumeX,
  ArrowUp,
} from 'lucide-react';
import DeeperLogo from '@/components/DeeperLogo';
import UndergroundScene from '@/components/UndergroundScene';
import DescentOverlay from '@/components/DescentOverlay';
import MultiplayerShaft from '@/components/MultiplayerShaft';
import DiveLogChart from '@/components/DiveLogChart';
import ExplorerBot from '@/components/ExplorerBot';
import PixelRelic from '@/components/PixelRelic';
import ProtectedRoute from '@/components/ui/ProtectedRoute';
import Avatar from '@/components/ui/Avatar';
import Button from '@/components/ui/Button';
import LoadingSkeleton from '@/components/ui/LoadingSkeleton';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { getSocket } from '@/lib/socket';
import { apiFetch } from '@/lib/api';
import {
  getLayerTier,
  getLayerForDepth,
  pointsToDivePoints,
  pointsToMeters,
  buildExpeditionShareText,
} from '@/lib/undergroundTiers';
import {
  isMuted,
  setMuted,
  playPlungeSound,
  playRevealChord,
  playBubblePop,
} from '@/lib/sound';

const PREVIEW_SECONDS = 2;

function RoomArenaContent() {
  const { roomCode } = useParams();
  const code = String(roomCode || '').toUpperCase();
  const router = useRouter();
  const { user } = useAuth();
  const toast = useToast();
  const inputRef = useRef(null);
  const rafRef = useRef(null);
  const pendingFinishedRef = useRef(null);
  const lastMyDepthRef = useRef(0);
  const lastMyPtsRef = useRef(0);
  const queuedQuestionRef = useRef(null);

  const [room, setRoom] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [connected, setConnected] = useState(false);
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [activeRound, setActiveRound] = useState(null);
  const [answer, setAnswer] = useState('');
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [submittedUserIds, setSubmittedUserIds] = useState([]);
  const [remainingSec, setRemainingSec] = useState(25);
  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [muted, setMutedState] = useState(false);
  const [ascending, setAscending] = useState(false);

  // 4-phase Krillion-style flow identical to Daily Dive!
  // 'PREVIEW' | 'INPUT' | 'FALLING' | 'REVEAL'
  const [phase, setPhase] = useState('PREVIEW');
  const [previewCount, setPreviewCount] = useState(PREVIEW_SECONDS);

  // Per-round drop animation + analytics payload
  const [dropData, setDropData] = useState(null);
  const [dropProgress, setDropProgress] = useState(0);
  const [displayDepthMeters, setDisplayDepthMeters] = useState(0);
  const [displayScorePts, setDisplayScorePts] = useState(0);
  const [roundHistory, setRoundHistory] = useState([]); // Tracks player's personal rounds for the live progress squares
  const [nextRoundCountdown, setNextRoundCountdown] = useState(0);
  const [finishedRoomReady, setFinishedRoomReady] = useState(false);
  const [finishStage, setFinishStage] = useState('WINNER'); // 'WINNER' | 'ANALYTICS'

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

  const goToSurface = () => {
    if (ascending) return;
    playBubblePop();
    setAscending(true);
    setTimeout(() => router.push('/'), 600);
  };

  const syncFromRoom = useCallback(
    (nextRoom) => {
      setRoom(nextRoom);
      if (nextRoom?.session?.serverNow) {
        setServerOffsetMs(new Date(nextRoom.session.serverNow).getTime() - Date.now());
      }
      const myBoard = nextRoom?.session?.leaderboard?.find((e) => e.userId === user?.id);
      if (myBoard) {
        const m = pointsToMeters(myBoard.totalPoints);
        const p = pointsToDivePoints(myBoard.totalPoints);
        lastMyDepthRef.current = m;
        lastMyPtsRef.current = p;
        setDisplayDepthMeters(m);
        setDisplayScorePts(p);
      }

      if (nextRoom?.session?.activeRound) {
        const ar = nextRoom.session.activeRound;
        setActiveRound(ar);
        setSubmittedUserIds(ar.submittedUserIds || []);
        setHasSubmitted(ar.submittedUserIds?.includes(user?.id) || false);
        setPhase((prev) => (prev === 'FALLING' || prev === 'REVEAL' ? prev : 'INPUT'));
      }
    },
    [user?.id]
  );

  // Run the smooth rAF freefall animation exactly like Daily Dive
  const runFallingAnimation = useCallback((payload) => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);

    const { fromMeters, toMeters, earnedMeters, fromPts, toPts, mySub, isFinalRound } = payload;
    const baseDuration =
      !mySub?.isValid || mySub?.isSkipped
        ? 1350
        : Math.max(1750, Math.min(2900, 1400 + earnedMeters * 17));
    // Give the final round a slightly more dramatic descent before stopping!
    const durationMs = isFinalRound ? Math.max(2200, baseDuration + 550) : baseDuration;

    const startTime = performance.now();
    setDropProgress(0);
    setPhase('FALLING');
    playPlungeSound();

    const step = (now) => {
      const rawT = Math.min(1, (now - startTime) / durationMs);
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
        lastMyDepthRef.current = toMeters;
        lastMyPtsRef.current = toPts;
        playRevealChord(mySub?.rarityScore || 0);
        setPhase('REVEAL');
      }
    };

    rafRef.current = requestAnimationFrame(step);
  }, []);

  const activateQuestion = useCallback((payload) => {
    const offset = new Date(payload.serverNow).getTime() - Date.now();
    setServerOffsetMs(offset);
    setActiveRound(payload);
    setHasSubmitted(false);
    setSubmittedUserIds([]);
    setAnswer('');
    setDropData(null);
    setDropProgress(0);
    setPhase('PREVIEW');
    setPreviewCount(PREVIEW_SECONDS);
  }, []);

  // Fetch initial state & connect Socket.IO
  useEffect(() => {
    if (!code || !user) return undefined;
    let active = true;

    apiFetch(`/rooms/${code}`)
      .then((data) => {
        if (!active) return;
        syncFromRoom(data.room);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Unable to load room.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const socket = getSocket();
    if (!socket) return undefined;

    const handleConnect = () => {
      setConnected(true);
      socket.emit('room:reconnect', { roomCode: code }, (res) => {
        if (res?.ok && res.room) {
          syncFromRoom(res.room);
        }
      });
    };

    const handleDisconnect = () => setConnected(false);

    const onRoomUpdated = ({ room: updated }) => {
      if (updated?.code === code) setRoom(updated);
    };

    const onPlayerJoined = ({ room: updated, username }) => {
      if (updated?.code === code) {
        setRoom(updated);
        if (username && username !== user.username) {
          toast.info(`${username} joined the expedition.`);
        }
      }
    };

    const onPlayerLeft = ({ room: updated, userId, kicked }) => {
      if (userId === user.id && kicked) {
        toast.error('You were removed from the room by the host.');
        router.replace('/multiplayer');
        return;
      }
      if (updated?.code === code) setRoom(updated);
    };

    const onGameStarted = ({ room: updated }) => {
      pendingFinishedRef.current = null;
      queuedQuestionRef.current = null;
      setFinishedRoomReady(false);
      setFinishStage('WINNER');
      setRoundHistory([]);
      lastMyDepthRef.current = 0;
      lastMyPtsRef.current = 0;
      setDisplayDepthMeters(0);
      setDisplayScorePts(0);
      setHasSubmitted(false);
      setSubmittedUserIds([]);
      setAnswer('');
      if (updated?.code === code) syncFromRoom(updated);
    };

    const onQuestion = (payload) => {
      // If a final reveal is still finishing smoothly, queue this question briefly
      if (pendingFinishedRef.current) return;
      queuedQuestionRef.current = null;
      activateQuestion(payload);
    };

    const onTimerSync = (payload) => {
      if (payload?.serverNow) {
        setServerOffsetMs(new Date(payload.serverNow).getTime() - Date.now());
      }
      setActiveRound((prev) =>
        prev && prev.roundId === payload.roundId ? { ...prev, endsAt: payload.endsAt } : prev
      );
    };

    const onAnswerReceived = (payload) => {
      if (payload?.userId) {
        setSubmittedUserIds((prev) =>
          prev.includes(payload.userId) ? prev : [...prev, payload.userId]
        );
        if (payload.userId === user.id) setHasSubmitted(true);
      }
    };

    const onRoundEnded = (payload) => {
      setActiveRound(null);
      if (payload.leaderboard) {
        setRoom((prev) =>
          prev && prev.session
            ? { ...prev, session: { ...prev.session, leaderboard: payload.leaderboard } }
            : prev
        );
      }

      const mySub = (payload.submissions || []).find((s) => s.userId === user.id) || {
        rawAnswer: '',
        isValid: false,
        isSkipped: true,
        rarityScore: 0,
        pointsEarned: 0,
      };
      const myEntry = (payload.leaderboard || []).find((e) => e.userId === user.id);

      const fromMeters = lastMyDepthRef.current;
      const fromPts = lastMyPtsRef.current;
      const earnedMeters = pointsToMeters(mySub.pointsEarned || 0);
      const earnedPts = pointsToDivePoints(mySub.pointsEarned || 0);
      const toMeters = myEntry ? pointsToMeters(myEntry.totalPoints) : fromMeters + earnedMeters;
      const toPts = myEntry ? pointsToDivePoints(myEntry.totalPoints) : fromPts + earnedPts;
      const layer = getLayerTier(mySub.rarityScore, mySub.isValid, mySub.isSkipped);

      setRoundHistory((prev) => {
        const filtered = prev.filter((r) => r.roundNumber !== payload.roundNumber);
        return [
          ...filtered,
          {
            roundNumber: payload.roundNumber,
            rarityScore: mySub.rarityScore,
            pointsEarned: mySub.pointsEarned,
            isValid: mySub.isValid,
            isSkipped: mySub.isSkipped,
          },
        ];
      });

      const dropPayload = {
        ...payload,
        mySub,
        layer,
        fromMeters,
        toMeters,
        earnedMeters,
        fromPts,
        toPts,
        earnedPts,
        nextRoundEndsAt: payload.nextRoundInMs ? Date.now() + payload.nextRoundInMs : 0,
      };

      setDropData(dropPayload);
      runFallingAnimation(dropPayload);
    };

    const onFinished = ({ room: updated, rewards }) => {
      const myReward = rewards?.find((r) => r.userId === user.id);
      if (myReward?.newlyUnlocked?.length) {
        myReward.newlyUnlocked.forEach((a) => toast.success(`Badge unlocked: ${a.name}`));
      }
      // Do NOT auto-jump to winner screen! Wait for the final round's descent
      // to stop cleanly on the player score screen, then let EACH player click "WHO WON?".
      pendingFinishedRef.current = updated;
      setFinishedRoomReady(true);
    };

    const onError = (payload) => {
      if (payload?.message) toast.error(payload.message);
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('room:updated', onRoomUpdated);
    socket.on('room:player-joined', onPlayerJoined);
    socket.on('room:player-left', onPlayerLeft);
    socket.on('game:started', onGameStarted);
    socket.on('game:question', onQuestion);
    socket.on('game:timer-sync', onTimerSync);
    socket.on('game:answer-received', onAnswerReceived);
    socket.on('game:round-ended', onRoundEnded);
    socket.on('game:finished', onFinished);
    socket.on('game:error', onError);

    if (socket.connected) handleConnect();

    return () => {
      active = false;
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('room:updated', onRoomUpdated);
      socket.off('room:player-joined', onPlayerJoined);
      socket.off('room:player-left', onPlayerLeft);
      socket.off('game:started', onGameStarted);
      socket.off('game:question', onQuestion);
      socket.off('game:timer-sync', onTimerSync);
      socket.off('game:answer-received', onAnswerReceived);
      socket.off('game:round-ended', onRoundEnded);
      socket.off('game:finished', onFinished);
      socket.off('game:error', onError);
    };
  }, [code, user, router, toast, syncFromRoom, activateQuestion, runFallingAnimation]);

  // Brief PREVIEW countdown before unlocking input (emerge from depth background!)
  useEffect(() => {
    if (!activeRound?.roundId || phase !== 'PREVIEW') return undefined;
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
    }, 800);
    return () => clearInterval(id);
  }, [activeRound?.roundId, phase]);

  // Client display countdown strictly synced against server endsAt
  useEffect(() => {
    if (!activeRound?.endsAt) return undefined;
    const tick = () => {
      const nowMs = Date.now() + serverOffsetMs;
      const endMs = new Date(activeRound.endsAt).getTime();
      setRemainingSec(Math.max(0, (endMs - nowMs) / 1000));
    };
    tick();
    const id = setInterval(tick, 120);
    return () => clearInterval(id);
  }, [activeRound?.roundId, activeRound?.endsAt, serverOffsetMs]);

  // Countdown badge inside REVEAL showing when next round launches
  useEffect(() => {
    if (phase !== 'REVEAL' || !dropData?.nextRoundEndsAt) {
      setNextRoundCountdown(0);
      return undefined;
    }
    const tick = () => {
      setNextRoundCountdown(Math.max(0, Math.ceil((dropData.nextRoundEndsAt - Date.now()) / 1000)));
    };
    tick();
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [phase, dropData?.nextRoundEndsAt]);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast.success('Room code copied.');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('Copy failed. Select the code manually.');
    }
  };

  const me = room?.players?.find((p) => p.userId === user?.id);
  const isHost = room?.hostId === user?.id;

  const toggleReady = () => {
    const socket = getSocket();
    socket?.emit('room:ready', { roomCode: code, isReady: !me?.isReady }, (res) => {
      if (!res?.ok) toast.error(res?.error?.message || 'Unable to update ready status.');
    });
  };

  const kickPlayer = (targetUserId) => {
    const socket = getSocket();
    socket?.emit('room:kick', { roomCode: code, targetUserId }, (res) => {
      if (!res?.ok) toast.error(res?.error?.message || 'Unable to remove player.');
    });
  };

  const leaveRoom = () => {
    const socket = getSocket();
    socket?.emit('room:leave', { roomCode: code }, () => {
      router.push('/multiplayer');
    });
  };

  const startGame = () => {
    setStarting(true);
    playPlungeSound();
    const socket = getSocket();
    socket?.emit('room:start', { roomCode: code }, (res) => {
      setStarting(false);
      if (!res?.ok) toast.error(res?.error?.message || 'Unable to start match.');
    });
  };

  const submitAnswer = (skip = false) => {
    if (!activeRound || hasSubmitted || submitting) return;
    if (!skip && !answer.trim()) return;
    setSubmitting(true);
    playBubblePop();
    const socket = getSocket();
    socket?.emit(
      'game:submit-answer',
      {
        roomCode: code,
        roundId: activeRound.roundId,
        answer: skip ? '' : answer.trim(),
        skip,
      },
      (res) => {
        setSubmitting(false);
        if (res?.ok) {
          setHasSubmitted(true);
        } else {
          toast.error(res?.error?.message || 'Submission rejected.');
        }
      }
    );
  };

  const revealFinalNow = () => {
    playBubblePop();
    if (pendingFinishedRef.current) {
      const finalRoom = pendingFinishedRef.current;
      pendingFinishedRef.current = null;
      setActiveRound(null);
      setDropData(null);
      setFinishedRoomReady(false);
      setFinishStage('WINNER');
      syncFromRoom(finalRoom);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <UndergroundScene depthMeters={0} showRuler={false} isLanding />
        <div className="max-w-lg w-full px-6">
          <LoadingSkeleton rows={4} />
        </div>
      </div>
    );
  }

  if (error || !room) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-6 text-center gap-4">
        <UndergroundScene depthMeters={0} isLanding />
        <div className="pixel-panel p-6 space-y-3">
          <p className="text-sunGold">{error || 'Room not found.'}</p>
          <Link href="/multiplayer" className="pixel-btn-cyan inline-block px-5 py-2 font-silk text-xs">
            Return to Arena
          </Link>
        </div>
      </div>
    );
  }

  const getPlayerById = (userId) => room.players.find((p) => p.userId === userId);
  const leaderboard = room.session?.leaderboard || [];
  const winner = leaderboard[0] || null;
  const maxRoundDepth = room.roundCount * 100;
  const currentLayer = getLayerForDepth(displayDepthMeters);

  // Build combined player depth roster for the always-visible Live Shaft
  const shaftPlayers = room.players.map((p) => {
    const entry = leaderboard.find((e) => e.userId === p.userId);
    const totalPts = entry?.totalPoints || 0;
    return {
      userId: p.userId,
      username: p.username,
      displayName: p.displayName,
      avatarId: p.avatarId,
      depthMeters: pointsToMeters(totalPts),
      totalPts,
    };
  });

  // Personal rounds extracted for final DiveLogChart analytics
  const myFinishedRounds =
    room.status === 'FINISHED' && room.session?.rounds
      ? room.session.rounds.map((rd) => {
          const mySub = rd.submissions?.find((s) => s.userId === user?.id);
          return {
            roundNumber: rd.roundNumber,
            prompt: rd.prompt,
            category: rd.category,
            rawAnswer: mySub?.rawAnswer || '',
            isValid: mySub?.isValid || false,
            isSkipped: mySub?.isSkipped ?? true,
            rarityScore: mySub?.rarityScore || 0,
            pointsEarned: mySub?.pointsEarned || 0,
          };
        })
      : [];
  const myFinalPts = myFinishedRounds.reduce(
    (sum, r) => sum + pointsToDivePoints(r.pointsEarned || 0),
    0
  );
  const myFinalMeters = myFinishedRounds.reduce(
    (sum, r) => sum + pointsToMeters(r.pointsEarned || 0),
    0
  );
  const myRank = leaderboard.find((e) => e.userId === user?.id)?.rank || 1;
  const myPercentile =
    leaderboard.length > 1
      ? Math.max(1, Math.min(99, Math.round(((leaderboard.length - myRank) / (leaderboard.length - 1)) * 100)))
      : 100;

  const timerPct = Math.max(0, Math.min(1, remainingSec / (room.roundDurationSec || 25)));
  const r = 22;
  const circ = 2 * Math.PI * r;
  const currentRoundNumber = activeRound?.roundNumber || dropData?.roundNumber || room.session?.currentRoundNumber || 1;
  const crossedNewLayer =
    dropData &&
    getLayerForDepth(dropData.toMeters).index > getLayerForDepth(dropData.fromMeters).index;

  const copyMatchShare = async () => {
    const txt = buildExpeditionShareText({
      dateKey: `Arena ${room.code}`,
      divePoints: myFinalPts,
      totalMeters: myFinalMeters,
      rounds: myFinishedRounds,
    });
    try {
      await navigator.clipboard.writeText(txt);
      setShareCopied(true);
      toast.success('Match expedition log copied!');
      setTimeout(() => setShareCopied(false), 2000);
    } catch {
      toast.error('Copy failed.');
    }
  };

  return (
    <div className="min-h-screen flex flex-col relative overflow-x-hidden">
      {/* Same Continuous Vertical Underground Strata Scene as Daily Dive! */}
      <UndergroundScene
        depthMeters={
          ascending
            ? 0
            : room.status === 'WAITING'
              ? 0
              : room.status === 'FINISHED'
                ? myFinalMeters
                : displayDepthMeters
        }
        showRuler={room.status !== 'IN_PROGRESS'}
        botMode={
          ascending || room.status === 'WAITING'
            ? 'surface'
            : room.status === 'FINISHED'
              ? 'elevator'
              : 'hidden' // Live multi-player shaft handles ALL characters visibly!
        }
        isLanding={ascending || room.status === 'WAITING'}
        showSurfaceSign={ascending || room.status === 'WAITING'}
        descending={ascending || (room.status === 'IN_PROGRESS' && phase === 'FALLING')}
        dimOverlay={room.status === 'IN_PROGRESS' && phase === 'REVEAL' ? 0.34 : 0.24}
      />

      {/* Same Krillion-exact Freefall Descent Overlay during FALLING phase */}
      {room.status === 'IN_PROGRESS' && phase === 'FALLING' && dropData && (
        <DescentOverlay
          answerText={dropData.mySub?.rawAnswer || ''}
          isSkipped={dropData.mySub?.isSkipped ?? true}
          isValid={dropData.mySub?.isValid || false}
          earnedMeters={dropData.earnedMeters}
          fromMeters={dropData.fromMeters}
          toMeters={dropData.toMeters}
          progress={dropProgress}
          accentColor={dropData.layer?.color || '#f7c948'}
        />
      )}

      {/* Top Header */}
      <header className="relative z-30 px-4 sm:px-6 py-3.5 border-b-2 border-sunGold/25 bg-[#0e131f]/82 backdrop-blur-md">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link href="/" onClick={(e) => { e.preventDefault(); goToSurface(); }}>
              <DeeperLogo size="sm" />
            </Link>
            <div className="hidden sm:flex items-center gap-2 font-mono text-xs text-dusk">
              <span>ROOM</span>
              <span className="text-sunGold font-bold tracking-[0.2em]">{room.code}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 font-mono text-[11px] px-2 py-1 border border-white/10 ${
                connected ? 'text-emerald-300' : 'text-amber-300'
              }`}
            >
              {connected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              {connected ? 'Live' : 'Syncing'}
            </span>
            <button
              type="button"
              onClick={toggleSound}
              aria-label="Toggle sound"
              className="p-2 border border-white/15 hover:border-sunGold/50 text-starlight hover:text-white transition"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            {room.status !== 'IN_PROGRESS' && (
              <Button variant="ghost" size="sm" onClick={leaveRoom}>
                <LogOut className="w-3.5 h-3.5" />
                Leave
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="relative z-20 flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8 flex flex-col">
        {/* ================= WAITING LOBBY ================= */}
        {room.status === 'WAITING' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start my-auto">
            <div className="lg:col-span-5 pixel-panel-cyan p-7 space-y-6">
              <div>
                <p className="font-mono text-[11px] tracking-[0.22em] uppercase text-sunGold">
                  Expedition Lobby
                </p>
                <h1 className="font-silk text-xl sm:text-2xl text-white mt-1">
                  {room.name}
                </h1>
              </div>

              <div className="border-2 border-sunGold/35 bg-[#0a0f1b]/85 p-5 text-center space-y-3">
                <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-dusk">
                  Share Mission Code
                </p>
                <p className="font-pixel text-3xl sm:text-4xl tracking-[0.22em] text-sunGold">
                  {room.code}
                </p>
                <Button variant="secondary" size="sm" onClick={copyCode} className="w-full">
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied!' : 'Copy Room Code'}
                </Button>
              </div>

              <div className="grid grid-cols-3 gap-3 text-center border-y border-white/10 py-4 font-mono">
                <div>
                  <p className="text-base text-white">
                    {room.players.length}/{room.maxPlayers}
                  </p>
                  <p className="text-[10px] text-dusk uppercase">Explorers</p>
                </div>
                <div>
                  <p className="text-base text-sunGold">{room.roundCount}</p>
                  <p className="text-[10px] text-dusk uppercase">Rounds</p>
                </div>
                <div>
                  <p className="text-base text-seaCyan">{room.roundDurationSec}s</p>
                  <p className="text-[10px] text-dusk uppercase">Timer</p>
                </div>
              </div>

              {isHost ? (
                <div className="space-y-3">
                  <button
                    type="button"
                    disabled={starting || room.players.length < 2}
                    onClick={startGame}
                    className="pixel-btn-gold w-full py-4 font-silk text-sm tracking-[0.2em] flex items-center justify-center gap-2 disabled:opacity-45"
                  >
                    <Play className="w-4 h-4" />
                    {starting ? 'LAUNCHING...' : 'BEGIN DESCENT ▼'}
                  </button>
                  {room.players.length < 2 && (
                    <p className="font-mono text-xs text-center text-dusk">
                      Waiting for at least 1 more explorer to join...
                    </p>
                  )}
                </div>
              ) : (
                <Button
                  variant={me?.isReady ? 'cyan' : 'primary'}
                  size="lg"
                  onClick={toggleReady}
                  className="w-full py-3.5 font-silk tracking-[0.16em]"
                >
                  {me?.isReady ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" /> READY TO DESCEND
                    </>
                  ) : (
                    'MARK READY'
                  )}
                </Button>
              )}

              <Button variant="danger" size="sm" onClick={leaveRoom} className="w-full">
                Leave Room
              </Button>
            </div>

            <div className="lg:col-span-7 space-y-3">
              <p className="font-mono text-xs tracking-[0.18em] uppercase text-starlight px-1">
                Connected Crew ({room.players.length}/{room.maxPlayers})
              </p>
              <div className="space-y-3">
                {room.players.map((p) => (
                  <div
                    key={p.userId}
                    className="pixel-panel px-5 py-4 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <ExplorerBot
                        size={p.userId === user?.id ? 40 : 32}
                        accentColor={p.userId === user?.id ? '#f7c948' : '#4be1f2'}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-mono text-sm sm:text-base font-bold text-white truncate">
                            {p.displayName}
                          </p>
                          {p.isHost && (
                            <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase px-2 py-0.5 bg-sunGold/20 text-sunGold border border-sunGold/40">
                              <Crown className="w-3 h-3" /> Host
                            </span>
                          )}
                          {p.userId === user?.id && (
                            <span className="font-mono text-[10px] text-seaCyan">(you)</span>
                          )}
                        </div>
                        <p className="font-mono text-[11px] text-dusk">
                          @{p.username} &middot; LVL {p.level}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span
                        className={`font-mono text-xs px-2.5 py-1 border ${
                          p.isConnected
                            ? p.isReady || p.isHost
                              ? 'bg-emerald-400/15 text-emerald-300 border-emerald-400/40'
                              : 'bg-white/5 text-dusk border-white/10'
                            : 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                        }`}
                      >
                        {!p.isConnected ? 'Reconnecting' : p.isReady || p.isHost ? 'Ready' : 'Waiting'}
                      </span>
                      {isHost && p.userId !== user?.id && (
                        <button
                          type="button"
                          onClick={() => kickPlayer(p.userId)}
                          className="p-2 text-dusk hover:text-rose-300 hover:bg-rose-500/10 transition"
                          title={`Remove ${p.displayName}`}
                          aria-label={`Remove ${p.displayName}`}
                        >
                          <UserMinus className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ================= ACTIVE GAMEPLAY (MATCHES DAILY DIVE + LIVE SHAFT!) ================= */}
        {room.status === 'IN_PROGRESS' && (
          <div className="flex-1 flex flex-col gap-4">
            {/* Compact Top HUD (matches Daily Dive exactly!) */}
            <div className="flex items-start justify-between gap-3">
              <div className="pixel-panel px-4 py-2 min-w-[100px]">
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
                  {Array.from({ length: room.roundCount }).map((_, idx) => {
                    const rNum = idx + 1;
                    const isCurrent = rNum === currentRoundNumber && phase !== 'REVEAL' && phase !== 'FALLING';
                    const hist = roundHistory.find((h) => h.roundNumber === rNum);
                    const layer = hist ? getLayerTier(hist.rarityScore, hist.isValid, hist.isSkipped) : null;
                    return (
                      <div
                        key={rNum}
                        className={`w-4 h-4 border transition-all ${
                          isCurrent
                            ? 'scale-110 border-white shadow-[0_0_10px_#f7c948]'
                            : 'border-[#40526b]'
                        }`}
                        style={{
                          backgroundColor: isCurrent ? '#f7c948' : layer ? layer.color : '#0d1320',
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
                    ({currentRoundNumber}/{room.roundCount})
                  </span>
                </div>
              </div>

              <div className="pixel-panel px-4 py-2 min-w-[100px] text-right">
                <p className="font-mono text-[9px] tracking-[0.2em] uppercase text-dusk">Score</p>
                <p className="font-silk text-base sm:text-lg text-sunGold tabular-nums">
                  {displayScorePts}
                </p>
              </div>
            </div>

            {/* Mobile horizontal mini-race bar so mobile players also see all bots moving down! */}
            <div className="md:hidden pixel-panel px-3 py-2 space-y-1.5">
              <p className="font-mono text-[9px] tracking-[0.2em] uppercase text-sunGold">
                All Explorers
              </p>
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {shaftPlayers.map((p) => {
                  const isMe = p.userId === user?.id;
                  const depth = isMe && phase === 'FALLING' ? displayDepthMeters : p.depthMeters;
                  return (
                    <div
                      key={p.userId}
                      className={`shrink-0 flex items-center gap-1.5 px-2 py-1 border ${
                        isMe ? 'border-sunGold bg-sunGold/10' : 'border-white/15 bg-[#090e18]/80'
                      }`}
                    >
                      <ExplorerBot size={isMe ? 24 : 18} accentColor={isMe ? '#f7c948' : '#4be1f2'} />
                      <span className={`font-mono text-[10px] ${isMe ? 'text-sunGold font-bold' : 'text-starlight'}`}>
                        {isMe ? 'YOU' : p.displayName.slice(0, 6)} -{depth}m
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Main Split: Center Stage + Right Always-Visible Live Shaft */}
            <div className="flex-1 flex items-center gap-5 lg:gap-7">
              <div className="flex-1 flex flex-col justify-center items-center min-h-[420px]">
                <AnimatePresence mode="wait">
                  {/* Phase 4: RICH ROUND ANALYTICS & REVEAL */}
                  {phase === 'REVEAL' && dropData ? (
                    <motion.div
                      key={`ended-${dropData.roundId}`}
                      initial={{ opacity: 0, scale: 0.9, y: 20 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, y: -24 }}
                      transition={{ type: 'spring', stiffness: 150, damping: 16 }}
                      className="w-full max-w-2xl pixel-panel p-5 sm:p-7 space-y-5"
                    >
                      {/* Your Round Highlight Banner */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
                        <div className="flex items-center gap-3.5">
                          <PixelRelic type={dropData.layer.icon} color={dropData.layer.color} size={40} />
                          <div>
                            <p className="font-mono text-[10px] tracking-[0.22em] uppercase text-dusk">
                              Round {dropData.roundNumber} Analytics
                            </p>
                            <h2
                              className="font-pixel text-lg sm:text-xl uppercase leading-tight"
                              style={{ color: dropData.layer.color }}
                            >
                              {dropData.layer.name}
                            </h2>
                            <p className="font-mono text-xs text-starlight mt-0.5">
                              {dropData.prompt}
                            </p>
                          </div>
                        </div>
                        <div className="text-left sm:text-right font-mono shrink-0">
                          <p className="text-base font-bold" style={{ color: dropData.layer.color }}>
                            +{dropData.earnedPts} PTS
                          </p>
                          <p className="text-xs text-white">descend -{dropData.earnedMeters}m</p>
                        </div>
                      </div>

                      {crossedNewLayer && (
                        <div
                          className="text-center py-1.5 font-mono text-[10px] tracking-[0.22em] uppercase border"
                          style={{
                            color: currentLayer.color,
                            borderColor: currentLayer.border,
                            backgroundColor: currentLayer.bg,
                          }}
                        >
                          ▼ NEW DEPTH REACHED: {currentLayer.name} ▼
                        </div>
                      )}

                      {/* All Players' Round Drop Comparison Bars */}
                      <div className="space-y-2.5">
                        {[...(dropData.submissions || [])]
                          .sort((a, b) => b.pointsEarned - a.pointsEarned)
                          .map((s) => {
                            const isMe = s.userId === user?.id;
                            const layer = getLayerTier(s.rarityScore, s.isValid, s.isSkipped);
                            const m = pointsToMeters(s.pointsEarned || 0);
                            const pts = pointsToDivePoints(s.pointsEarned || 0);
                            const barPct = Math.max(4, Math.min(100, m));
                            const boardRow = (dropData.leaderboard || []).find((e) => e.userId === s.userId);
                            const player = getPlayerById(s.userId);

                            return (
                              <div
                                key={s.userId}
                                className={`p-3 border space-y-2 ${
                                  isMe
                                    ? 'bg-sunGold/[0.08] border-sunGold/60'
                                    : 'bg-[#090e18]/80 border-white/10'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-3">
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <ExplorerBot
                                      size={isMe ? 30 : 22}
                                      accentColor={layer.color}
                                    />
                                    <div className="min-w-0">
                                      <p className="font-mono text-xs sm:text-sm font-bold text-white truncate">
                                        {isMe ? 'YOU' : s.displayName || player?.displayName}
                                        {boardRow && (
                                          <span className="ml-2 text-[10px] font-normal text-dusk">
                                            #{boardRow.rank}
                                          </span>
                                        )}
                                      </p>
                                      <p className="font-mono text-[11px] flex items-center gap-1.5">
                                        {s.isValid ? (
                                          <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                                        ) : (
                                          <XCircle className="w-3 h-3 text-rose-400 shrink-0" />
                                        )}
                                        <span className="text-starlight truncate">
                                          {s.isSkipped ? 'skipped' : `"${s.rawAnswer}"`}
                                        </span>
                                      </p>
                                    </div>
                                  </div>

                                  <div className="text-right font-mono shrink-0">
                                    <div className="inline-flex items-center gap-1.5">
                                      <PixelRelic type={layer.icon} color={layer.color} size={14} />
                                      <span
                                        className="text-[11px] font-bold uppercase"
                                        style={{ color: layer.color }}
                                      >
                                        {layer.shortName}
                                      </span>
                                    </div>
                                    <p className="text-xs text-white tabular-nums">
                                      +{pts} pts <span className="text-dusk">(-{m}m)</span>
                                    </p>
                                  </div>
                                </div>

                                {/* Animated drop comparison bar */}
                                <div className="h-2 w-full bg-[#060912] border border-white/10 overflow-hidden">
                                  <motion.div
                                    initial={{ width: 0 }}
                                    animate={{ width: `${s.isValid && !s.isSkipped ? barPct : 0}%` }}
                                    transition={{ duration: 0.7, ease: 'easeOut' }}
                                    className="h-full"
                                    style={{
                                      backgroundColor: layer.color,
                                      boxShadow: `0 0 10px ${layer.color}88`,
                                    }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                      </div>

                      <div className="flex items-center justify-center pt-1">
                        {dropData.isFinalRound ? (
                          <motion.button
                            initial={{ opacity: 0, scale: 0.92 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: 0.25 }}
                            type="button"
                            disabled={!finishedRoomReady && !pendingFinishedRef.current}
                            onClick={revealFinalNow}
                            className="pixel-btn-gold px-9 py-3 font-silk text-xs sm:text-sm tracking-[0.2em] disabled:opacity-60"
                          >
                            {finishedRoomReady || pendingFinishedRef.current
                              ? 'WHO WON? ▼'
                              : 'CALCULATING WINNER...'}
                          </motion.button>
                        ) : (
                          <p className="font-mono text-xs text-sunGold tracking-[0.16em] uppercase animate-pulse">
                            Descending to Round {dropData.nextRoundNumber}
                            {nextRoundCountdown > 0 ? ` in ${nextRoundCountdown}s...` : '...'}
                          </p>
                        )}
                      </div>
                    </motion.div>
                  ) : (phase === 'PREVIEW' || phase === 'INPUT') && activeRound ? (
                    <motion.div
                      key={`prompt-${activeRound.roundId}`}
                      initial={{ opacity: 0, scale: 0.85, y: 24 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.92, y: -32 }}
                      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                      className="w-full max-w-xl space-y-6"
                    >
                      <div className="pixel-panel px-7 py-8 sm:px-9 sm:py-9 space-y-4">
                        <p className="font-mono text-[10px] tracking-[0.26em] uppercase text-sunGold">
                          Prompt {activeRound.roundNumber} of {room.roundCount} &middot; {activeRound.category}
                        </p>
                        <h1 className="font-mono text-xl sm:text-3xl font-medium text-[#f4f7fb] leading-snug">
                          {activeRound.prompt}
                        </h1>
                        <p className="font-mono text-[11px] tracking-[0.14em] text-[#8ea3b8]">
                          ▼ rarer answers sink deeper ▼
                        </p>
                      </div>

                      {/* Bottom Controls */}
                      {phase === 'PREVIEW' ? (
                        <div className="flex justify-center">
                          <div className="pixel-panel px-6 py-2.5 font-mono text-xs sm:text-sm tracking-[0.12em] text-starlight">
                            descending &middot; the clock starts in{' '}
                            <span className="font-silk text-sunGold ml-1">{previewCount}</span>
                          </div>
                        </div>
                      ) : hasSubmitted ? (
                        <div className="pixel-panel-cyan px-6 py-5 text-center space-y-2">
                          <CheckCircle2 className="w-6 h-6 text-emerald-400 mx-auto" />
                          <p className="font-silk text-sm text-white tracking-[0.12em]">
                            ANSWER LOCKED IN
                          </p>
                          <p className="font-mono text-xs text-dusk inline-flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5" />
                            Waiting for explorers ({submittedUserIds.length}/{room.players.length})
                          </p>
                        </div>
                      ) : (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            submitAnswer(false);
                          }}
                          className="flex items-center gap-2.5 sm:gap-3"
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
                            className="flex-1 bg-[#0b101b]/95 border-2 border-sunGold/60 focus:border-sunGold px-4 sm:px-5 py-3.5 font-mono text-sm sm:text-base text-white placeholder:text-[#6e7e94] focus:outline-none focus:shadow-[0_0_20px_rgba(247,201,72,0.24)]"
                          />

                          <button
                            type="submit"
                            disabled={!answer.trim() || submitting}
                            className="pixel-btn-coral px-5 sm:px-7 py-3.5 font-silk text-sm tracking-[0.14em] disabled:opacity-45 shrink-0"
                          >
                            {submitting ? '...' : 'DIVE'}
                          </button>

                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => submitAnswer(true)}
                            className="hidden sm:inline-block font-mono text-[11px] uppercase tracking-[0.12em] text-dusk hover:text-white px-2 py-2 bg-[#0e1422]/75"
                          >
                            skip
                          </button>
                        </form>
                      )}
                    </motion.div>
                  ) : phase === 'FALLING' ? (
                    <div className="h-40" />
                  ) : (
                    <div className="pixel-panel p-10 text-center">
                      <p className="font-mono text-sm text-sunGold animate-pulse">
                        Synchronizing shaft telemetry...
                      </p>
                    </div>
                  )}
                </AnimatePresence>
              </div>

              {/* ALWAYS-VISIBLE Live Descent Shaft showing BIG own bot & smaller rival bots moving down! */}
              <MultiplayerShaft
                players={shaftPlayers}
                currentUserId={user?.id}
                maxDepthMeters={maxRoundDepth}
                submittedUserIds={submittedUserIds}
                liveOverrideDepth={phase === 'FALLING' ? displayDepthMeters : null}
                phase={phase}
              />
            </div>
          </div>
        )}

        {/* ================= FINISHED: STAGE 1 (WINNER) -> STAGE 2 (ANALYTICS) ================= */}
        {room.status === 'FINISHED' && (
          <AnimatePresence mode="wait">
            {finishStage === 'WINNER' ? (
              <motion.div
                key="stage-winner"
                initial={{ opacity: 0, scale: 0.94, y: 16 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ type: 'spring', stiffness: 150, damping: 18 }}
                className="max-w-3xl mx-auto w-full space-y-7 pb-10 my-auto"
              >
                {winner && (
                  <div className="pixel-panel-cyan p-8 sm:p-10 text-center space-y-5 relative overflow-hidden">
                    <div className="inline-flex items-center gap-2 font-mono text-xs tracking-[0.26em] uppercase text-sunGold">
                      <Trophy className="w-4 h-4" />
                      Expedition Victor
                    </div>
                    <div className="flex items-center justify-center gap-5">
                      <ExplorerBot size={64} inElevator accentColor="#f7c948" />
                      <Avatar avatarId={winner.avatarId} name={winner.displayName} size="xl" />
                    </div>
                    <div>
                      <h1 className="font-pixel text-2xl sm:text-4xl text-sunGold">
                        {winner.displayName}
                      </h1>
                      <p className="font-mono text-sm text-seaCyan mt-2">
                        -{pointsToMeters(winner.totalPoints)}m &middot;{' '}
                        {pointsToDivePoints(winner.totalPoints)} pts &middot;{' '}
                        {winner.averageRarity.toFixed(1)}% avg rarity
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          playBubblePop();
                          setFinishStage('ANALYTICS');
                        }}
                        className="pixel-btn-gold px-7 py-3 font-silk text-xs tracking-[0.18em]"
                      >
                        VIEW ANALYTICS ▼
                      </button>
                      <button
                        type="button"
                        onClick={copyMatchShare}
                        className="pixel-btn-cyan px-6 py-3 font-silk text-xs tracking-[0.16em] inline-flex items-center gap-2"
                      >
                        {shareCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {shareCopied ? 'COPIED!' : 'SHARE LOG'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Final Standings */}
                <div className="pixel-panel overflow-hidden">
                  <div className="px-6 py-4 border-b border-white/10">
                    <h2 className="font-silk text-sm tracking-[0.16em] uppercase text-white">
                      Final Standings
                    </h2>
                  </div>
                  <div className="divide-y divide-white/[0.06]">
                    {leaderboard.map((entry) => {
                      const isMe = entry.userId === user?.id;
                      return (
                        <div
                          key={entry.userId}
                          className={`px-6 py-4 flex items-center justify-between gap-4 ${
                            isMe ? 'bg-sunGold/[0.08]' : ''
                          }`}
                        >
                          <div className="flex items-center gap-3.5">
                            <span className="font-mono text-sm w-6 text-dusk">#{entry.rank}</span>
                            <ExplorerBot
                              size={isMe ? 38 : 28}
                              accentColor={entry.isWinner ? '#f7c948' : '#4be1f2'}
                            />
                            <div>
                              <p className="font-mono text-sm font-bold text-white">
                                {entry.displayName} {isMe && <span className="text-sunGold">(you)</span>}
                                {entry.isWinner && (
                                  <Crown className="inline w-3.5 h-3.5 text-sunGold ml-1.5" />
                                )}
                              </p>
                              <p className="font-mono text-[11px] text-dusk">
                                {entry.correctCount}/{room.roundCount} valid &middot;{' '}
                                {entry.averageRarity.toFixed(1)}% avg rarity
                              </p>
                            </div>
                          </div>
                          <div className="text-right font-mono">
                            <p className="text-sm font-bold text-seaCyan">
                              -{pointsToMeters(entry.totalPoints)}m
                            </p>
                            <p className="text-[11px] text-sunGold">+{entry.xpEarned} XP</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row justify-center gap-3">
                  <button
                    type="button"
                    onClick={goToSurface}
                    disabled={ascending}
                    className="pixel-btn-cyan px-7 py-3.5 font-silk text-xs tracking-[0.16em] inline-flex items-center justify-center gap-2"
                  >
                    <ArrowUp className="w-4 h-4" /> GO TO SURFACE
                  </button>
                  <Link
                    href="/multiplayer/create"
                    className="pixel-btn-coral px-7 py-3.5 font-silk text-xs tracking-[0.16em] text-center"
                  >
                    NEW ROOM
                  </Link>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="stage-analytics"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -16 }}
                transition={{ duration: 0.35 }}
                className="max-w-3xl mx-auto w-full space-y-7 pb-10"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-mono text-[10px] tracking-[0.22em] uppercase text-sunGold">
                      Expedition Analytics &middot; Room {room.code}
                    </p>
                    <h2 className="font-pixel text-xl sm:text-2xl text-white mt-1">
                      -{myFinalMeters}m <span className="text-sm text-seaCyan font-mono">({myFinalPts} pts)</span>
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playBubblePop();
                      setFinishStage('WINNER');
                    }}
                    className="pixel-btn-cyan px-4 py-2 font-silk text-[11px] tracking-[0.14em]"
                  >
                    &larr; WINNER
                  </button>
                </div>

                {/* Personal Match Analytics Chart (same as Daily Dive!) */}
                {myFinishedRounds.length > 0 && (
                  <DiveLogChart
                    divePoints={myFinalPts}
                    rounds={myFinishedRounds}
                    percentile={myPercentile}
                  />
                )}

                {/* Per-round comparison breakdown */}
                {room.session?.rounds?.length > 0 && (
                  <div className="pixel-panel p-5 sm:p-6 space-y-4">
                    <p className="font-mono text-[11px] tracking-[0.22em] uppercase text-starlight">
                      Round-by-Round Comparison
                    </p>
                    <div className="space-y-3">
                      {room.session.rounds.map((rd) => (
                        <div key={rd.roundNumber} className="border border-white/10 bg-[#090e18]/70 p-4 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-sunGold">
                              Round {rd.roundNumber} &middot; {rd.category}
                            </p>
                          </div>
                          <p className="font-mono text-sm text-white">{rd.prompt}</p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                            {[...(rd.submissions || [])]
                              .sort((a, b) => b.pointsEarned - a.pointsEarned)
                              .map((sub) => {
                                const isMe = sub.userId === user?.id;
                                const p = getPlayerById(sub.userId);
                                const lyr = getLayerTier(sub.rarityScore, sub.isValid, sub.isSkipped);
                                return (
                                  <div
                                    key={sub.userId}
                                    className={`flex items-center justify-between gap-2 px-3 py-2 border font-mono text-xs ${
                                      isMe ? 'border-sunGold/60 bg-sunGold/[0.08]' : 'border-white/10 bg-black/25'
                                    }`}
                                  >
                                    <span className="truncate text-starlight">
                                      <strong className="text-white mr-1.5">
                                        {isMe ? 'YOU' : p?.displayName || '?'}
                                      </strong>
                                      {sub.isSkipped ? 'skip' : `"${sub.rawAnswer}"`}
                                    </span>
                                    <span className="shrink-0 font-bold" style={{ color: lyr.color }}>
                                      -{pointsToMeters(sub.pointsEarned || 0)}m
                                    </span>
                                  </div>
                                );
                              })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row justify-center gap-3">
                  <button
                    type="button"
                    onClick={goToSurface}
                    disabled={ascending}
                    className="pixel-btn-gold px-7 py-3.5 font-silk text-xs tracking-[0.16em] inline-flex items-center justify-center gap-2"
                  >
                    <ArrowUp className="w-4 h-4" /> GO TO SURFACE
                  </button>
                  <Link
                    href="/multiplayer/create"
                    className="pixel-btn-coral px-7 py-3.5 font-silk text-xs tracking-[0.16em] text-center"
                  >
                    NEW ROOM
                  </Link>
                  <Link
                    href="/dashboard"
                    className="pixel-btn-cyan px-7 py-3.5 font-silk text-xs tracking-[0.16em] text-center"
                  >
                    COMMAND DECK
                  </Link>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </main>
    </div>
  );
}

export default function RoomPage() {
  return (
    <ProtectedRoute>
      <RoomArenaContent />
    </ProtectedRoute>
  );
}
