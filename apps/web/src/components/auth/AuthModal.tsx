import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Button, ModalDialog } from '@/components/ui/Primitives';

export function AuthModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { configured, signIn, signUp } = useAuth();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setSubmitting(true);

    if (mode === 'signin') {
      const res = await signIn(email.trim(), password);
      setSubmitting(false);
      if (res.error) setError(res.error);
      else onClose();
      return;
    }

    const res = await signUp(email.trim(), password, username.trim());
    setSubmitting(false);
    if (res.error) {
      setError(res.error);
    } else {
      setInfo('Account created! Check your email if verification is enabled, or sign in now.');
    }
  }

  return (
    <ModalDialog
      open={open}
      title={mode === 'signin' ? 'Sign In to VEXORA' : 'Create VEXORA Account'}
      onClose={onClose}
    >
      {!configured ? (
        <div className="space-y-3 text-sm text-[var(--vx-text-muted)]">
          <div className="p-3 rounded-[var(--vx-radius-md)] bg-[var(--vx-surface-2)] border border-[var(--vx-border)] flex items-start gap-2.5 text-xs">
            <Lock className="w-4 h-4 shrink-0 text-[var(--vx-amber)] mt-0.5" aria-hidden="true" />
            <span>
              Supabase Authentication is not configured in this build (`VITE_SUPABASE_URL` /
              `VITE_SUPABASE_ANON_KEY` are unset). All guest IDE, execution, visualizer, BYOK AI,
              and ZIP export features remain fully available without an account.
            </span>
          </div>
          <div className="flex justify-end">
            <Button variant="primary" size="sm" onClick={onClose}>
              Continue as Guest
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex gap-2">
            <Button
              size="sm"
              variant={mode === 'signin' ? 'primary' : 'ghost'}
              onClick={() => {
                setMode('signin');
                setError(null);
              }}
            >
              Sign In
            </Button>
            <Button
              size="sm"
              variant={mode === 'signup' ? 'primary' : 'ghost'}
              onClick={() => {
                setMode('signup');
                setError(null);
              }}
            >
              Register
            </Button>
          </div>

          {mode === 'signup' && (
            <div>
              <label htmlFor="auth-username" className="block text-xs text-[var(--vx-text-muted)] mb-1">
                Public Username
              </label>
              <input
                id="auth-username"
                type="text"
                required
                minLength={3}
                maxLength={32}
                pattern="[a-zA-Z0-9_-]+"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="ada_lovelace"
                className="w-full px-3 py-2 text-sm rounded-[var(--vx-radius-sm)] bg-[var(--vx-surface-2)] border border-[var(--vx-border-strong)] text-[var(--vx-text)]"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs text-[var(--vx-text-muted)] mb-1">
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-[var(--vx-radius-sm)] bg-[var(--vx-surface-2)] border border-[var(--vx-border-strong)] text-[var(--vx-text)]"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-xs text-[var(--vx-text-muted)] mb-1">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-[var(--vx-radius-sm)] bg-[var(--vx-surface-2)] border border-[var(--vx-border-strong)] text-[var(--vx-text)]"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs text-[var(--vx-red)] m-0">
              {error}
            </p>
          )}
          {info && (
            <p className="text-xs text-[var(--vx-green)] m-0">{info}</p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? 'Submitting...' : mode === 'signin' ? 'Sign In' : 'Create Account'}
            </Button>
          </div>
        </form>
      )}
    </ModalDialog>
  );
}
