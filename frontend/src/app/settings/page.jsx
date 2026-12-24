'use client';

import { useState } from 'react';
import { Save } from 'lucide-react';
import AppNav from '@/components/layout/AppNav';
import ProtectedRoute from '@/components/ui/ProtectedRoute';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Avatar from '@/components/ui/Avatar';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { apiFetch } from '@/lib/api';
import { AVATAR_MAP } from '@/lib/constants';

function SettingsContent() {
  const { user, refreshUser } = useAuth();
  const toast = useToast();

  const [username, setUsername] = useState(user?.username || '');
  const [displayName, setDisplayName] = useState(user?.profile?.displayName || '');
  const [avatarId, setAvatarId] = useState(user?.profile?.avatarId || 'orbit-violet');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await apiFetch('/users/profile', {
        method: 'PATCH',
        body: JSON.stringify({ username, displayName, avatarId }),
      });
      await refreshUser();
      toast.success('Profile updated.');
    } catch (err) {
      setError(err.message || 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="max-w-2xl mx-auto px-6 py-12 space-y-8">
      <div>
        <p className="font-mono text-xs tracking-[0.22em] uppercase text-violetGlow">
          Explorer Configuration
        </p>
        <h1 className="font-display text-3xl font-medium text-warmWhite mt-1">Settings</h1>
      </div>

      <form onSubmit={handleSave} className="panel-elevated rounded-2xl p-8 space-y-6">
        {error && (
          <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        <div className="flex items-center gap-4">
          <Avatar avatarId={avatarId} name={displayName || username} size="lg" />
          <div>
            <p className="text-sm font-medium text-warmWhite">{displayName || username}</p>
            <p className="font-mono text-xs text-mutedSpace">{user?.email}</p>
          </div>
        </div>

        <Input
          id="username"
          label="Callsign (Username)"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
        />
        <Input
          id="displayName"
          label="Display Name"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          required
        />

        <div className="space-y-2.5">
          <label className="block text-xs font-medium tracking-[0.08em] uppercase text-dusk">
            Avatar Signal
          </label>
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-3">
            {Object.entries(AVATAR_MAP).map(([id, meta]) => (
              <button
                key={id}
                type="button"
                onClick={() => setAvatarId(id)}
                className={`p-1.5 rounded-full flex items-center justify-center transition ${
                  avatarId === id ? 'ring-2 ring-pulsar bg-white/[0.08]' : 'hover:bg-white/[0.04]'
                }`}
                title={meta.label}
                aria-label={meta.label}
              >
                <Avatar avatarId={id} name={displayName || username} size="sm" />
              </button>
            ))}
          </div>
        </div>

        <Button type="submit" loading={saving} className="w-full py-3">
          <Save className="w-4 h-4" />
          Save Changes
        </Button>
      </form>
    </main>
  );
}

export default function SettingsPage() {
  return (
    <ProtectedRoute>
      <AppNav />
      <SettingsContent />
    </ProtectedRoute>
  );
}

