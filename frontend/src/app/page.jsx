'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { Volume2, VolumeX, Menu, Settings, User, X, Users, Trophy, LayoutDashboard } from 'lucide-react';
import UndergroundScene from '@/components/UndergroundScene';
import DeeperLogo from '@/components/DeeperLogo';
import LayerProgressionPanel from '@/components/LayerProgressionPanel';
import { isMuted, setMuted, playBubblePop, playPlungeSound } from '@/lib/sound';
import { getLayerForDepth } from '@/lib/undergroundTiers';

export default function LandingPage() {
  const [muted, setMutedState] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [howOpen, setHowOpen] = useState(false);
  const [previewDepth, setPreviewDepth] = useState(0);
  const [dropping, setDropping] = useState(false);

  useEffect(() => {
    setMutedState(isMuted());
  }, []);

  const toggleSound = () => {
    const next = !muted;
    setMutedState(next);
    setMuted(next);
    if (!next) playBubblePop();
  };

  const handleSelectLayer = (layer) => {
    if (layer.depth === previewDepth) return;
    playPlungeSound();
    setDropping(true);
    setPreviewDepth(layer.depth);
    setTimeout(() => setDropping(false), 750);
  };

  const activeLayer = getLayerForDepth(previewDepth);

  return (
    <div className="relative min-h-screen flex flex-col justify-between overflow-x-hidden">
      {/* Live animated Pixel-Art Surface Outpost (and switches live when previewing layers!) */}
      <UndergroundScene
        depthMeters={previewDepth}
        showRuler
        botMode={previewDepth === 0 ? 'surface' : 'elevator'}
        isLanding={previewDepth === 0}
        showSurfaceSign={previewDepth === 0}
        descending={dropping}
      />

      {/* Top-Left Menu Button */}
      <div className="fixed top-4 left-4 z-40">
        <button
          type="button"
          onClick={() => {
            playBubblePop();
            setMenuOpen(true);
          }}
          aria-label="Open menu"
          className="w-10 h-10 bg-[#141a28]/90 hover:bg-[#1e273b] border-2 border-[#7b93b0]/65 text-[#f4f7fb] flex items-center justify-center shadow-[0_4px_12px_rgba(0,0,0,0.35)] transition"
        >
          <Menu className="w-5 h-5" />
        </button>
      </div>

      {/* Top-Right Vertical Utility Buttons */}
      <div className="fixed top-4 right-4 z-40 flex flex-col gap-1.5">
        <button
          type="button"
          onClick={toggleSound}
          aria-label={muted ? 'Unmute sound' : 'Mute sound'}
          className="w-9 h-9 bg-[#141a28]/90 hover:bg-[#1e273b] border-2 border-[#7b93b0]/65 text-[#f4f7fb] flex items-center justify-center shadow-[0_4px_12px_rgba(0,0,0,0.35)] transition"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
        <Link
          href="/settings"
          aria-label="Settings"
          className="w-9 h-9 bg-[#141a28]/90 hover:bg-[#1e273b] border-2 border-[#7b93b0]/65 text-[#f4f7fb] flex items-center justify-center shadow-[0_4px_12px_rgba(0,0,0,0.35)] transition"
        >
          <Settings className="w-4 h-4" />
        </Link>
        <Link
          href="/profile"
          aria-label="Profile"
          className="w-9 h-9 bg-[#141a28]/90 hover:bg-[#1e273b] border-2 border-[#7b93b0]/65 text-[#f4f7fb] flex items-center justify-center shadow-[0_4px_12px_rgba(0,0,0,0.35)] transition"
        >
          <User className="w-4 h-4" />
        </Link>
      </div>

      {/* Slide-out Arcade Nav Drawer */}
      <AnimatePresence>
        {menuOpen && (
          <div className="fixed inset-0 z-50 flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMenuOpen(false)}
              className="absolute inset-0 bg-black/65 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', stiffness: 260, damping: 28 }}
              className="relative w-72 bg-[#101521] border-r-2 border-sunGold/50 p-6 flex flex-col gap-6 z-10"
            >
              <div className="flex items-center justify-between">
                <DeeperLogo size="sm" />
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  className="text-starlight hover:text-white"
                  aria-label="Close menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex flex-col gap-2 font-mono text-sm">
                {[
                  { href: '/daily-dive', label: 'Daily Descent', icon: '▼' },
                  { href: '/multiplayer', label: 'Expedition Party (2–5)', icon: '◈' },
                  { href: '/dashboard', label: 'Command', icon: '◉' },
                  { href: '/leaderboard', label: 'Depth Records', icon: '★' },
                  { href: '/profile', label: 'Explorer ID', icon: '●' },
                  { href: '/login', label: 'Sign In', icon: '→' },
                  { href: '/register', label: 'Create Explorer', icon: '+' },
                ].map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-3 px-3.5 py-2.5 border border-transparent hover:border-sunGold/45 hover:bg-sunGold/10 text-warmWhite transition"
                  >
                    <span className="text-sunGold w-4 text-center">{item.icon}</span>
                    {item.label}
                  </Link>
                ))}
              </nav>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* ==================== SKY TITLE SECTION (Upper 60vh — exact reference balance!) ==================== */}
      <section className="relative z-10 min-h-[58vh] flex flex-col items-center justify-start pt-10 sm:pt-14 px-6 text-center">
        {previewDepth > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-3 inline-flex items-center gap-2 px-3 py-1 bg-[#0e1422]/88 border border-white/20 font-mono text-[10px] tracking-[0.2em] uppercase"
            style={{ color: activeLayer.color }}
          >
            <span>{activeLayer.code}</span>
            <span>&middot;</span>
            <span>{activeLayer.name}</span>
            <span className="text-white">(-{activeLayer.depth}m)</span>
            <button
              type="button"
              onClick={() => handleSelectLayer({ depth: 0 })}
              className="ml-2 text-starlight hover:text-white underline"
            >
              Reset
            </button>
          </motion.div>
        )}

        <motion.div
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 120, damping: 14 }}
        >
          <DeeperLogo size="hero" />
        </motion.div>

        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.14 }}
          className={`mt-4 font-silk text-sm sm:text-base tracking-[0.32em] uppercase px-4 py-1 ${
            previewDepth === 0
              ? 'text-[#0e1c2e] bg-white/65 shadow-sm'
              : 'text-sunGold bg-[#0e1422]/82 border border-sunGold/35'
          }`}
        >
          THE DAILY DESCENT
        </motion.p>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.24 }}
          className={`mt-2.5 font-mono text-xs sm:text-sm font-medium tracking-[0.04em] px-3 py-0.5 ${
            previewDepth === 0
              ? 'text-[#122236] drop-shadow-[0_1px_0_rgba(255,255,255,0.65)]'
              : 'text-starlight'
          }`}
        >
          7 prompts &middot; 25 seconds each &middot; rarer answers sink deeper
        </motion.p>
      </section>

      {/* ==================== CLIFF ACTION SECTION (Exact button placement over rocky ledge!) ==================== */}
      <section className="relative z-10 flex-1 flex flex-col items-center justify-end px-5 pb-7 pt-2 gap-4">
        <div className="w-full max-w-md flex flex-col items-center gap-3.5">
          {/* Expandable How To Play + Live Layer Preview toggle */}
          <button
            type="button"
            onClick={() => {
              playBubblePop();
              setHowOpen((v) => !v);
            }}
            className="font-mono text-[11px] tracking-[0.22em] uppercase px-3 py-1 bg-[#0e1422]/80 border border-white/15 text-[#e2e8f0] hover:text-sunGold hover:border-sunGold/50 transition"
          >
            {howOpen ? '▼ HIDE RULES & LAYERS' : '▶ HOW TO PLAY'}
          </button>

          {/* Compact Multiplayer Button (exact same placement!) */}
          <div className="w-full max-w-xs relative self-center">
            <span className="inline-block bg-seaCyan text-[#071928] font-silk text-[10px] tracking-[0.1em] uppercase px-2.5 py-0.5 mb-[-2px] relative z-10 ml-3">
              LIVE &middot; 2–5 EXPLORERS
            </span>
            <Link
              href="/multiplayer"
              onClick={() => playBubblePop()}
              className="pixel-btn-cyan w-full flex items-center justify-between px-5 py-3 font-silk text-xs sm:text-sm tracking-[0.1em]"
            >
              <span className="inline-flex items-center gap-2.5">
                <Users className="w-4 h-4 text-sunGold" />
                EXPEDITION PARTY
              </span>
              <span className="font-mono text-[10px] text-seaCyan">&rarr; ARENA</span>
            </Link>
          </div>

          {/* Primary BEGIN DESCENT Button */}
          <Link
            href="/daily-dive"
            onClick={() => playBubblePop()}
            className="pixel-btn-gold w-full py-4 sm:py-5 px-6 text-center font-silk text-base sm:text-lg tracking-[0.22em] flex items-center justify-center gap-3"
          >
            <span className="text-sunGold text-xs">▼</span>
            BEGIN DESCENT
            <span className="text-sunGold text-xs">▼</span>
          </Link>
        </div>

        {/* Bottom Arcade Strip */}
        <div className="mt-3 w-full max-w-2xl flex flex-col sm:flex-row items-center justify-between gap-3 font-mono text-[11px] tracking-[0.14em] uppercase text-[#c7d5e4]">
          <span className="bg-[#0d121e]/70 px-2 py-0.5">DEEPER &middot; DAILY DESCENT</span>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Link
              href="/leaderboard"
              className="px-3 py-1.5 border border-[#6e85a0]/75 hover:border-sunGold hover:text-white bg-[#101624]/92 transition inline-flex items-center gap-1.5"
            >
              <Trophy className="w-3 h-3 text-sunGold" />
              DEPTH RECORDS
            </Link>
            <Link
              href="/dashboard"
              className="px-3 py-1.5 border border-[#6e85a0]/75 hover:border-seaCyan hover:text-white bg-[#101624]/92 transition inline-flex items-center gap-1.5"
            >
              <LayoutDashboard className="w-3 h-3 text-seaCyan" />
              COMMAND
            </Link>
            <Link
              href="/profile"
              className="px-3 py-1.5 border border-[#6e85a0]/75 hover:border-sunGold hover:text-white bg-[#101624]/92 transition inline-flex items-center gap-1.5"
            >
              <User className="w-3 h-3 text-starlight" />
              EXPLORER ID
            </Link>
          </div>
        </div>
      </section>

      {/* Expandable Modal for How to Play + Interactive 7-Layer Descent Preview */}
      <AnimatePresence>
        {howOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setHowOpen(false)}
              className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              className="relative z-10 w-full max-w-3xl max-h-[88vh] overflow-y-auto"
            >
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setHowOpen(false)}
                  aria-label="Close rules"
                  className="absolute top-4 right-4 z-20 p-1.5 bg-[#0e1422] border border-white/25 text-starlight hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
                <LayerProgressionPanel
                  activeDepthMeters={previewDepth}
                  onSelectLayer={(layer) => {
                    handleSelectLayer(layer);
                    setHowOpen(false);
                  }}
                />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
