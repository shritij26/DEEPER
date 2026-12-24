'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import AppNav from '@/components/layout/AppNav';
import ProtectedRoute from '@/components/ui/ProtectedRoute';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';

function JoinRoomContent() {
  const { user } = useAuth();
  const router = useRouter();
  const toast = useToast();

  const [roomCode, setRoomCode] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState(user?.profile?.displayName || user?.username || '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const code = roomCode.trim().toUpperCase();
    if (code.length !== 6) {
      setError('Room code must be exactly 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      await apiFetch('/rooms/join', {
        method: 'POST',
        body: JSON.stringify({ roomCode: code, password, displayName }),
      });
      toast.success(`Entered room ${code}.`);
      router.push(`/room/${code}`);
    } catch (err) {
      setError(err.message || 'Unable to join room.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-md mx-auto px-6 py-12 space-y-8">
      <Link
        href="/multiplayer"
        className="inline-flex items-center gap-2 text-xs text-dusk hover:text-warmWhite transition"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Arena
      </Link>

      <div className="panel-elevated rounded-2xl p-8 space-y-6">
        <div className="space-y-1.5">
          <p className="font-mono text-[11px] tracking-[0.2em] uppercase text-pulsar">
            Join Mission
          </p>
          <h1 className="font-display text-2xl font-medium text-warmWhite">Enter Room Code</h1>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            id="roomCode"
            label="6-Character Room Code"
            placeholder="X7K2M9"
            value={roomCode}
            onChange={(e) => setRoomCode(e.target.value.toUpperCase().slice(0, 6))}
            className="font-mono text-center text-xl tracking-[0.28em] uppercase"
            required
          />
          <Input
            id="displayName"
            label="Display Name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            maxLength={32}
            required
          />
          <Input
            id="password"
            label="Room Password (if required)"
            type="password"
            placeholder="Optional"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Button type="submit" size="lg" loading={submitting} className="w-full py-3.5 mt-2">
            Join Room
            <ArrowRight className="w-4 h-4" />
          </Button>
        </form>
      </div>
    </main>
  );
}

export default function JoinRoomPage() {
  return (
    <ProtectedRoute>
      <AppNav />
      <JoinRoomContent />
    </ProtectedRoute>
  );
}

