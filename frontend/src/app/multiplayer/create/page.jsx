'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Rocket } from 'lucide-react';
import AppNav from '@/components/layout/AppNav';
import ProtectedRoute from '@/components/ui/ProtectedRoute';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';

function CreateRoomContent() {
  const { user } = useAuth();
  const router = useRouter();
  const toast = useToast();

  const [name, setName] = useState(`${user?.profile?.displayName || 'Explorer'}'s Orbit`);
  const [displayName, setDisplayName] = useState(user?.profile?.displayName || user?.username || '');
  const [maxPlayers, setMaxPlayers] = useState(4);
  const [roundCount, setRoundCount] = useState(5);
  const [roundDurationSec, setRoundDurationSec] = useState(25);
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data = await apiFetch('/rooms', {
        method: 'POST',
        body: JSON.stringify({
          name,
          displayName,
          maxPlayers,
          roundCount,
          roundDurationSec,
          password,
        }),
      });
      toast.success(`Room ${data.room.code} created.`);
      router.push(`/room/${data.room.code}`);
    } catch (err) {
      setError(err.message || 'Unable to create room.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-xl mx-auto px-6 py-12 space-y-8">
      <Link
        href="/multiplayer"
        className="inline-flex items-center gap-2 text-xs text-dusk hover:text-warmWhite transition"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Arena
      </Link>

      <div className="panel-elevated rounded-2xl p-8 space-y-6">
        <div className="space-y-1.5">
          <p className="font-mono text-[11px] tracking-[0.2em] uppercase text-violetGlow">
            Room Configuration
          </p>
          <h1 className="font-display text-2xl font-medium text-warmWhite">Create Arena Room</h1>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <Input
            id="roomName"
            label="Room Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            required
          />
          <Input
            id="displayName"
            label="Your Display Name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            maxLength={32}
            required
          />

          <div className="space-y-1.5">
            <label className="block text-xs font-medium tracking-[0.08em] uppercase text-dusk">
              Maximum Explorers
            </label>
            <div className="grid grid-cols-4 gap-2.5">
              {[2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setMaxPlayers(n)}
                  className={`py-2.5 rounded-lg font-mono text-sm border transition ${
                    maxPlayers === n
                      ? 'bg-electric/25 border-violetGlow text-warmWhite'
                      : 'bg-white/[0.02] border-white/[0.08] text-dusk hover:text-warmWhite'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium tracking-[0.08em] uppercase text-dusk">
                Rounds
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[5, 7].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRoundCount(r)}
                    className={`py-2.5 rounded-lg font-mono text-sm border transition ${
                      roundCount === r
                        ? 'bg-electric/25 border-violetGlow text-warmWhite'
                        : 'bg-white/[0.02] border-white/[0.08] text-dusk'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium tracking-[0.08em] uppercase text-dusk">
                Round Timer
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[20, 25].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setRoundDurationSec(s)}
                    className={`py-2.5 rounded-lg font-mono text-sm border transition ${
                      roundDurationSec === s
                        ? 'bg-cyan-400/20 border-pulsar text-warmWhite'
                        : 'bg-white/[0.02] border-white/[0.08] text-dusk'
                    }`}
                  >
                    {s}s
                  </button>
                ))}
              </div>
            </div>
          </div>

          <Input
            id="password"
            label="Room Password (Optional)"
            type="password"
            placeholder="Leave empty for an open room"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            maxLength={40}
          />

          <Button type="submit" variant="violet" size="lg" loading={submitting} className="w-full py-3.5">
            <Rocket className="w-4 h-4" />
            Launch Lobby
          </Button>
        </form>
      </div>
    </main>
  );
}

export default function CreateRoomPage() {
  return (
    <ProtectedRoute>
      <AppNav />
      <CreateRoomContent />
    </ProtectedRoute>
  );
}

