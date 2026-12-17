import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Code2,
  Eye,
  Menu,
  Moon,
  Sun,
  Swords,
  Trophy,
  BookOpen,
  Compass,
  X,
  Terminal,
} from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import { AuthModal } from '@/components/auth/AuthModal';
import { Button } from '@/components/ui/Primitives';
import { cn } from '@/lib/cn';

const PRIMARY_LINKS = [
  { to: '/playground', label: 'IDE', icon: Terminal },
  { to: '/visualizer', label: 'Visualizer', icon: Eye },
  { to: '/algorithms', label: 'Algorithms', icon: Code2 },
  { to: '/problems', label: 'Problems', icon: Trophy },
  { to: '/rooms', label: 'Multiplayer', icon: Swords },
  { to: '/learn', label: 'Learn', icon: BookOpen },
  { to: '/explore', label: 'Explore', icon: Compass },
];

export function SiteShell({ fullBleed = false }: { fullBleed?: boolean }) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const { user, profile, signOut } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const location = useLocation();

  return (
    <div className="min-h-screen flex flex-col bg-[var(--vx-bg)] text-[var(--vx-text)]">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 border-b border-[var(--vx-border)] bg-[var(--vx-bg)]/90 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link
              to="/"
              className="flex items-center gap-2.5 text-[var(--vx-text)] no-underline font-bold tracking-tight"
            >
              <span className="h-8 w-8 rounded-[var(--vx-radius-md)] bg-gradient-to-br from-[var(--vx-violet)] to-[var(--vx-cyan)] flex items-center justify-center text-white text-sm font-mono shadow-sm">
                VX
              </span>
              <span
                className="text-base tracking-wide"
                style={{ fontFamily: 'var(--vx-font-display)' }}
              >
                VEXORA
              </span>
            </Link>

            <nav aria-label="Primary" className="hidden lg:flex items-center gap-1">
              {PRIMARY_LINKS.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    cn(
                      'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[var(--vx-radius-sm)] text-sm font-medium no-underline transition-colors',
                      isActive
                        ? 'bg-[var(--vx-surface-2)] text-[var(--vx-text)]'
                        : 'text-[var(--vx-text-muted)] hover:text-[var(--vx-text)] hover:bg-[var(--vx-surface-2)]/60'
                    )
                  }
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={toggleTheme}
              aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
              title={`Theme: ${resolvedTheme}`}
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
              <span className="hidden sm:inline capitalize">{resolvedTheme}</span>
            </Button>

            <Link
              to="/dashboard"
              className="hidden sm:inline-flex items-center px-3 py-1.5 text-sm font-medium rounded-[var(--vx-radius-md)] border border-[var(--vx-border)] text-[var(--vx-text-muted)] hover:text-[var(--vx-text)] hover:bg-[var(--vx-surface-2)] no-underline transition-colors"
            >
              {profile ? `@${profile.username}` : 'Dashboard'}
            </Link>

            {user ? (
              <Button size="sm" variant="ghost" onClick={() => void signOut()}>
                Sign Out
              </Button>
            ) : (
              <Button size="sm" variant="secondary" onClick={() => setAuthModalOpen(true)}>
                Sign In
              </Button>
            )}

            {location.pathname !== '/playground' && (
              <Link
                to="/playground"
                className="inline-flex items-center px-3.5 py-1.5 text-sm font-semibold rounded-[var(--vx-radius-md)] bg-[var(--vx-violet)] text-white hover:brightness-110 no-underline transition-all"
              >
                Start Coding
              </Link>
            )}

            <button
              type="button"
              className="lg:hidden inline-flex items-center justify-center min-w-9 min-h-9 rounded-[var(--vx-radius-md)] border border-[var(--vx-border)] text-[var(--vx-text)] bg-transparent cursor-pointer"
              aria-expanded={mobileMenuOpen}
              aria-label="Toggle navigation menu"
              onClick={() => setMobileMenuOpen((v) => !v)}
            >
              {mobileMenuOpen ? (
                <X className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Menu className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Mobile"
            className="lg:hidden border-t border-[var(--vx-border)] bg-[var(--vx-surface-1)] px-4 py-3 grid grid-cols-2 gap-2"
          >
            {PRIMARY_LINKS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-2 px-3 py-2 rounded-[var(--vx-radius-md)] text-sm font-medium no-underline',
                    isActive
                      ? 'bg-[var(--vx-surface-3)] text-[var(--vx-text)]'
                      : 'text-[var(--vx-text-muted)] hover:bg-[var(--vx-surface-2)]'
                  )
                }
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            ))}
            <Link
              to="/dashboard"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2 px-3 py-2 rounded-[var(--vx-radius-md)] text-sm font-medium text-[var(--vx-text-muted)] hover:bg-[var(--vx-surface-2)] no-underline"
            >
              Dashboard
            </Link>
          </nav>
        )}
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 flex flex-col outline-none">
        {fullBleed ? (
          <Outlet />
        ) : (
          <div className="flex-1">
            <Outlet />
          </div>
        )}
      </main>

      {!fullBleed && (
        <footer className="border-t border-[var(--vx-border)] bg-[var(--vx-surface-1)]">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-10 grid grid-cols-2 md:grid-cols-4 gap-8 text-sm">
            <div>
              <div className="flex items-center gap-2 font-bold text-[var(--vx-text)] mb-3">
                <span className="h-6 w-6 rounded bg-gradient-to-br from-[var(--vx-violet)] to-[var(--vx-cyan)] flex items-center justify-center text-white text-xs font-mono">
                  VX
                </span>
                <span>VEXORA</span>
              </div>
              <p className="text-[var(--vx-text-muted)] leading-relaxed m-0">
                Code. Visualize. Compete. Open developer workspace for execution tracing,
                algorithm mastery, and multiplayer problem solving.
              </p>
            </div>

            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--vx-text-subtle)] mb-3">
                Platform
              </h2>
              <ul className="list-none p-0 m-0 space-y-2">
                <li><Link to="/playground" className="text-[var(--vx-text-muted)] hover:text-[var(--vx-text)] no-underline">Online IDE</Link></li>
                <li><Link to="/visualizer" className="text-[var(--vx-text-muted)] hover:text-[var(--vx-text)] no-underline">Execution Visualizer</Link></li>
                <li><Link to="/algorithms" className="text-[var(--vx-text-muted)] hover:text-[var(--vx-text)] no-underline">Algorithm Library</Link></li>
                <li><Link to="/learn" className="text-[var(--vx-text-muted)] hover:text-[var(--vx-text)] no-underline">Learning Paths</Link></li>
              </ul>
            </div>

            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--vx-text-subtle)] mb-3">
                Compete &amp; Share
              </h2>
              <ul className="list-none p-0 m-0 space-y-2">
                <li><Link to="/problems" className="text-[var(--vx-text-muted)] hover:text-[var(--vx-text)] no-underline">Problem Library</Link></li>
                <li><Link to="/contests" className="text-[var(--vx-text-muted)] hover:text-[var(--vx-text)] no-underline">Contests</Link></li>
                <li><Link to="/rooms" className="text-[var(--vx-text-muted)] hover:text-[var(--vx-text)] no-underline">Multiplayer Rooms</Link></li>
                <li><Link to="/explore" className="text-[var(--vx-text-muted)] hover:text-[var(--vx-text)] no-underline">Explore Projects</Link></li>
              </ul>
            </div>

            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--vx-text-subtle)] mb-3">
                Resources
              </h2>
              <ul className="list-none p-0 m-0 space-y-2">
                <li><Link to="/docs" className="text-[var(--vx-text-muted)] hover:text-[var(--vx-text)] no-underline">Documentation</Link></li>
                <li><Link to="/community" className="text-[var(--vx-text-muted)] hover:text-[var(--vx-text)] no-underline">Community</Link></li>
                <li><Link to="/privacy" className="text-[var(--vx-text-muted)] hover:text-[var(--vx-text)] no-underline">Privacy Policy</Link></li>
                <li><Link to="/terms" className="text-[var(--vx-text-muted)] hover:text-[var(--vx-text)] no-underline">Terms of Service</Link></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-[var(--vx-border)] py-4 px-4 sm:px-6 text-xs text-[var(--vx-text-subtle)] max-w-[1440px] mx-auto flex flex-wrap justify-between gap-2">
            <span>VEXORA Platform — Phase 1 Core Website &amp; IDE</span>
            <span>Guest IDE &amp; ZIP exports work with zero registration required.</span>
          </div>
        </footer>
      )}
      <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </div>
  );
}
