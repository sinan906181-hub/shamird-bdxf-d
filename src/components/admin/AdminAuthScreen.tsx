import { useRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { motion } from 'motion/react';

export interface AuthUser {
  email: string;
  username: string;
  displayName: string;
  timeoutMinutes: number;
}

interface AdminAuthScreenProps {
  initialized: boolean;
  sessionMessage: string | null;
  onAuthenticated: (token: string, user: AuthUser) => void;
}

export function AdminAuthScreen({ initialized, sessionMessage, onAuthenticated }: AdminAuthScreenProps) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [succeeded, setSucceeded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submitLockRef = useRef(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || submitting || succeeded) return;
    setError(null);

    if (!password.trim()) {
      setError('Enter admin password.');
      return;
    }

    if (!initialized && password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }

    submitLockRef.current = true;
    setSubmitting(true);
    let didSucceed = false;

    try {
      const endpoint = initialized ? '/api/admin/login' : '/api/admin/setup';
      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ password }),
      });

      if (res.status === 429) {
        setError('Too many attempts. Please wait a moment and try again.');
        return;
      }

      const isJson = (res.headers.get('content-type') || '').includes('application/json');
      if (!isJson) {
        setError('Unable to connect to the server. Please try again.');
        return;
      }

      const data = (await res.json()) as {
        success?: boolean;
        token?: string;
        user?: AuthUser;
        message?: string;
        error?: string;
      };

      if (!res.ok || !data.token || !data.user) {
        if (res.status === 401) {
          setError(data.message || data.error || 'Invalid admin password.');
        } else {
          setError(
            data.message ||
              data.error ||
              (initialized ? 'Invalid admin password.' : 'Unable to save password.'),
          );
        }
        return;
      }

      didSucceed = true;
      setSucceeded(true);
      onAuthenticated(data.token, data.user);
    } catch {
      setError('Unable to connect to the server. Please try again.');
    } finally {
      if (!didSucceed) {
        submitLockRef.current = false;
      }
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#020202] text-[#FFFFFF] flex items-center justify-center px-5 py-12">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-[400px] border border-[#1E1E1E] bg-[#0B0B0B] p-8 sm:p-10"
        style={{ borderRadius: '6px' }}
      >
        <div className="text-center mb-8">
          <h1 className="font-editorial text-4xl sm:text-[2.75rem] font-bold tracking-[0.18em] text-[#FFFFFF] leading-none">
            ADMIN
          </h1>
          <p className="mt-3 text-xs tracking-[0.16em] uppercase text-[#8A8A8A]">
            {initialized ? 'Secure Admin Access' : 'Create Admin Password'}
          </p>
        </div>

        {sessionMessage && (
          <div className="mb-5 p-3 text-xs text-center border border-[#00F6AC]/40 bg-[#00F6AC]/10 text-[#00F6AC] rounded">
            {sessionMessage}
          </div>
        )}

        {error && (
          <div className="mb-5 p-3 text-xs text-center border border-[#FFFFFF]/30 bg-[#141414] text-[#FFFFFF] rounded">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <input
              id="admin-password"
              type={showPassword ? 'text' : 'password'}
              required
              autoFocus
              disabled={submitting || succeeded}
              autoComplete={initialized ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter Admin Password"
              aria-label="Enter Admin Password"
              className="w-full px-4 py-3.5 pr-12 text-sm bg-[#020202] border border-[#1E1E1E] text-[#FFFFFF] placeholder:text-[#8A8A8A]/70 focus:outline-none focus:border-[#00F6AC] disabled:opacity-60 transition-colors rounded"
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-2 text-[#8A8A8A] hover:text-[#00F6AC] transition-colors cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          <button
            type="submit"
            disabled={submitting || succeeded}
            className="w-full py-3.5 px-5 text-xs font-semibold tracking-[0.2em] uppercase bg-[#00F6AC] text-[#020202] hover:bg-[#00D696] disabled:opacity-60 transition-colors cursor-pointer rounded"
          >
            {succeeded
              ? 'SUCCESS — OPENING...'
              : submitting
                ? 'VERIFYING...'
                : initialized
                  ? 'LOGIN'
                  : 'SET PASSWORD & LOGIN'}
          </button>
        </form>
      </motion.div>
    </div>
  );
}
