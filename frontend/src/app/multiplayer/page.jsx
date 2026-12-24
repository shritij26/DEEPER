'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Users, Plus, KeyRound, ArrowRight, RefreshCw } from 'lucide-react';
import AppNav from '@/components/layout/AppNav';
import OceanScene from '@/components/OceanScene';
import ProtectedRoute from '@/components/ui/ProtectedRoute';
import EmptyState from '@/components/ui/EmptyState';
import { apiFetch } from '@/lib/api';
import { useToast } from '@/context/ToastContext';

function MultiplayerHubContent() {
  const router = useRouter();
  const toast = useToast();
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [joiningCode, setJoiningCode] = useState('');

  const loadRooms = async () => {
    setLoading(true);
    try {
      const data = await apiFetch('/rooms/public');
      setRooms(data.rooms || []);
    } catch {
      setRooms([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRooms();
  }, []);

  const quickJoin = async (code) => {
    setJoiningCode(code);
    try {
      await apiFetch('/rooms/join', {
        method: 'POST',
        body: JSON.stringify({ roomCode: code }),
      });
      router.push(`/room/${code}`);
    } catch (err) {
      toast.error(err.message || 'Unable to join room.');
    } finally {
      setJoiningCode('');
    }
  };

  return (
    <main className="max-w-5xl mx-auto px-6 py-12 space-y-10 relative">
      <OceanScene skyHeight="28vh" depthFraction={0.14} showRuler={false} diverMode="surface" showJelly />
      <div className="space-y-2">
        <p className="font-mono text-xs tracking-[0.22em] uppercase text-violetGlow">
          Real-Time Arena
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-medium text-warmWhite">
          Multiplayer Arena
        </h1>
        <p className="text-sm text-dusk max-w-xl">
          Launch a synchronized match for 2 to 5 explorers. Out-think your crew to claim the highest rarity index.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Link
          href="/multiplayer/create"
          className="panel-elevated rounded-2xl p-8 group hover:border-violetGlow/45 transition flex flex-col justify-between gap-6"
        >
          <div className="space-y-3">
            <div className="w-11 h-11 rounded-lg bg-electric/20 border border-violetGlow/30 flex items-center justify-center text-violetGlow">
              <Plus className="w-5 h-5" />
            </div>
            <h2 className="font-display text-2xl font-medium text-warmWhite">Create Private Room</h2>
            <p className="text-sm text-dusk">
              Configure player capacity (2–5), round count (5 or 7), round duration (20 or 25s), and an optional password.
            </p>
          </div>
          <span className="inline-flex items-center gap-2 text-sm text-warmWhite group-hover:translate-x-1 transition">
            Configure Room <ArrowRight className="w-4 h-4" />
          </span>
        </Link>

        <Link
          href="/multiplayer/join"
          className="panel-surface rounded-2xl p-8 group hover:border-pulsar/45 transition flex flex-col justify-between gap-6"
        >
          <div className="space-y-3">
            <div className="w-11 h-11 rounded-lg bg-cyan-400/10 border border-cyan-400/25 flex items-center justify-center text-pulsar">
              <KeyRound className="w-5 h-5" />
            </div>
            <h2 className="font-display text-2xl font-medium text-warmWhite">Join with Room Code</h2>
            <p className="text-sm text-dusk">
              Enter a 6-character alphanumeric mission code shared by a host to enter their waiting lobby.
            </p>
          </div>
          <span className="inline-flex items-center gap-2 text-sm text-pulsar group-hover:translate-x-1 transition">
            Enter Code <ArrowRight className="w-4 h-4" />
          </span>
        </Link>
      </div>

      {/* Open waiting rooms */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-medium text-warmWhite">Open Waiting Rooms</h2>
          <button
            type="button"
            onClick={loadRooms}
            className="inline-flex items-center gap-1.5 text-xs text-dusk hover:text-warmWhite transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {rooms.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No open rooms waiting"
            description="Create a room and share the 6-character code to assemble a crew."
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {rooms.map((r) => (
              <div
                key={r.code}
                className="panel-surface rounded-xl p-5 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-display text-base text-warmWhite truncate">{r.name}</p>
                    <span className="font-mono text-[11px] text-pulsar">{r.code}</span>
                  </div>
                  <p className="text-xs text-dusk mt-1">
                    Host: {r.hostName} &middot; {r.roundCount} rounds &middot; {r.roundDurationSec}s
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono text-xs text-starlight">
                    {r.playerCount}/{r.maxPlayers}
                  </span>
                  <button
                    type="button"
                    disabled={joiningCode === r.code}
                    onClick={() => quickJoin(r.code)}
                    className="px-3.5 py-2 rounded-lg bg-white/[0.06] hover:bg-electric text-xs text-warmWhite transition"
                  >
                    {joiningCode === r.code ? 'Joining...' : 'Join'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

export default function MultiplayerPage() {
  return (
    <ProtectedRoute>
      <AppNav />
      <MultiplayerHubContent />
    </ProtectedRoute>
  );
}

