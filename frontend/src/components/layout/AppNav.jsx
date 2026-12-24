'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Compass,
  Users,
  Trophy,
  Shield,
  LogOut,
  Menu,
  X,
  User as UserIcon,
  Settings,
  Volume2,
  VolumeX,
} from 'lucide-react';
import DeeperLogo from '@/components/DeeperLogo';
import Avatar from '@/components/ui/Avatar';
import { useAuth } from '@/context/AuthContext';
import { isMuted, setMuted, playBubblePop } from '@/lib/sound';

const NAV_LINKS = [
  { href: '/dashboard', label: 'Deck', icon: Compass },
  { href: '/daily-dive', label: 'Dive', icon: null },
  { href: '/multiplayer', label: 'Party', icon: Users },
  { href: '/leaderboard', label: 'Ranks', icon: Trophy },
];

export default function AppNav() {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [muted, setMutedState] = useState(false);

  useEffect(() => {
    setMutedState(isMuted());
  }, []);

  const toggleSound = () => {
    const next = !muted;
    setMutedState(next);
    setMuted(next);
    if (!next) playBubblePop();
  };

  const handleLogout = async () => {
    await logout();
    router.push('/');
  };

  const links =
    user?.role === 'ADMIN'
      ? [...NAV_LINKS, { href: '/admin', label: 'Admin', icon: Shield }]
      : NAV_LINKS;

  return (
    <header className="sticky top-0 z-40 border-b-2 border-sunGold/25 bg-[#0e131f]/92 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-5 h-15 py-3 flex items-center justify-between gap-4">
        <Link href={user ? '/dashboard' : '/'} className="shrink-0">
          <DeeperLogo size="sm" />
        </Link>

        {user ? (
          <>
            <nav className="hidden md:flex items-center gap-1 font-mono text-xs uppercase tracking-[0.12em]">
              {links.map((item) => {
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 border transition ${
                      active
                        ? 'text-seaCyan border-seaCyan/60 bg-seaCyan/10'
                        : 'text-starlight border-transparent hover:text-white hover:border-white/20'
                    }`}
                  >
                    {Icon ? <Icon className="w-3.5 h-3.5" /> : <span className="text-[10px]">▼</span>}
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <div className="hidden md:flex items-center gap-2.5">
              <button
                type="button"
                onClick={toggleSound}
                aria-label="Toggle sound"
                className="p-2 border border-white/15 hover:border-seaCyan/50 text-starlight hover:text-white transition"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <Link
                href="/profile"
                className="flex items-center gap-2 px-2.5 py-1 border border-transparent hover:border-seaCyan/40 transition"
              >
                <Avatar
                  avatarId={user.profile?.avatarId}
                  name={user.profile?.displayName || user.username}
                  size="sm"
                />
                <div className="text-left leading-tight">
                  <p className="text-xs font-medium text-white">
                    {user.profile?.displayName || user.username}
                  </p>
                  <p className="font-mono text-[10px] text-seaCyan">
                    LVL {user.profile?.level || 1}
                  </p>
                </div>
              </Link>
              <Link
                href="/settings"
                className="p-2 text-dusk hover:text-white transition"
                aria-label="Settings"
              >
                <Settings className="w-4 h-4" />
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="p-2 text-dusk hover:text-coral transition"
                aria-label="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="md:hidden p-2 border border-seaCyan/40 text-white"
              aria-label="Toggle menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </>
        ) : (
          <div className="flex items-center gap-2.5 font-mono text-xs uppercase tracking-[0.1em]">
            <Link href="/login" className="text-starlight hover:text-white px-3 py-1.5">
              Sign in
            </Link>
            <Link href="/register" className="pixel-btn-cyan px-4 py-2">
              Play
            </Link>
          </div>
        )}
      </div>

      {user && mobileOpen && (
        <div className="md:hidden border-t border-seaCyan/20 bg-[#081525] px-5 py-4 space-y-1 font-mono text-xs uppercase">
          {links.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className="block px-3 py-2.5 text-starlight hover:text-seaCyan"
            >
              {item.label}
            </Link>
          ))}
          <Link
            href="/profile"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2 px-3 py-2.5 text-starlight"
          >
            <UserIcon className="w-4 h-4" /> Profile
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full text-left flex items-center gap-2 px-3 py-2.5 text-coral"
          >
            <LogOut className="w-4 h-4" /> Sign out
          </button>
        </div>
      )}
    </header>
  );
}
