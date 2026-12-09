import type { Metadata, Viewport } from 'next';
import { GeistMono } from 'geist/font/mono';
import { GeistSans } from 'geist/font/sans';
import { AppShell } from '@/components/AppShell';
import { isSupabaseConfigured } from '@/lib/db/repository';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'INFRAINTEL - From incidents to intelligence',
    template: '%s | INFRAINTEL',
  },
  description:
    'INFRAINTEL turns campus infrastructure complaints into intelligence: it links reports to assets, detects recurring failures, ranks risk and predicts the next failure.',
};

export const viewport: Viewport = {
  themeColor: '#070d19',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const dataMode = isSupabaseConfigured() ? 'supabase' : 'demo_local';
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable} h-full antialiased`}>
      <body className="min-h-full bg-canvas font-sans text-ink">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2 focus:font-semibold focus:text-accent-ink"
        >
          Skip to main content
        </a>
        <AppShell dataMode={dataMode}>{children}</AppShell>
      </body>
    </html>
  );
}
