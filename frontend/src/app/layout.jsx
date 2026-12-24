import { Press_Start_2P, Silkscreen, JetBrains_Mono, Inter } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';
import { ToastProvider } from '@/context/ToastContext';

const pressStart = Press_Start_2P({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-pixel',
  display: 'swap',
});

const silkscreen = Silkscreen({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-silk',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata = {
  title: 'DEEPER — the daily dive',
  description:
    '7 prompts. 25 seconds each. Rarer answers sink deeper. A sunlit ocean-to-abyss rarity trivia game with live multiplayer.',
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${pressStart.variable} ${silkscreen.variable} ${jetbrainsMono.variable} ${inter.variable}`}
    >
      <body className="font-mono bg-[#0b1f33] text-[#eaf6fb] min-h-screen antialiased overflow-x-hidden">
        <div className="crt-scanlines pointer-events-none fixed inset-0 z-[100]" aria-hidden="true" />
        <ToastProvider>
          <AuthProvider>{children}</AuthProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
