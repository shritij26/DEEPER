'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import OceanScene from '@/components/OceanScene';
import DeeperLogo from '@/components/DeeperLogo';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';

export default function RegisterPage() {
  const { user, register } = useAuth();
  const router = useRouter();
  const toast = useToast();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) router.replace('/dashboard');
  }, [user, router]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register({ username, email, password, displayName: username });
      toast.success('Diver license issued!');
      router.push('/dashboard');
    } catch (err) {
      setError(err.message || 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6 py-12 relative">
      <OceanScene skyHeight="48vh" depthFraction={0.08} diverMode="surface" showRuler={false} />
      <Link href="/" className="mb-8 relative z-10">
        <DeeperLogo size="lg" />
      </Link>

      <div className="w-full max-w-md pixel-panel-cyan p-8 space-y-6 relative z-10">
        <div className="space-y-1.5">
          <p className="font-mono text-[11px] tracking-[0.22em] uppercase text-seaCyan">
            New Diver
          </p>
          <h1 className="font-silk text-xl text-white">SUIT UP</h1>
        </div>

        {error && (
          <div className="border-2 border-coral/60 bg-coral/15 px-4 py-3 text-xs text-white">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            id="username"
            label="Diver Name"
            type="text"
            autoComplete="username"
            placeholder="reef_runner"
            hint="3–24 characters: letters, numbers, underscores."
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
          <Input
            id="email"
            label="Email"
            type="email"
            autoComplete="email"
            placeholder="diver@deeper.game"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <Input
            id="password"
            label="Password"
            type="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <Button type="submit" loading={submitting} className="w-full pixel-btn-coral py-3.5 font-silk tracking-[0.16em]">
            BEGIN DIVING
          </Button>
        </form>

        <div className="pt-4 border-t border-white/10 text-center text-xs text-starlight">
          Already have an account?{' '}
          <Link href="/login" className="text-seaCyan hover:text-white font-bold">
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
