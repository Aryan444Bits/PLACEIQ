import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Eye, EyeOff, Loader2, CheckCircle2, Sun, Moon } from 'lucide-react';
import { authApi } from '../lib/api';
import { useTheme } from '../context/ThemeContext';
import { cn } from '../lib/utils';
import PlaceIQLogo from '../components/common/PlaceIQLogo';

export default function ResetPasswordPage() {
  const { token } = useParams();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!password || !confirmPassword) {
      setError('Please fill in all fields.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!token) {
      setError('Invalid or missing reset token.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      await authApi.resetPassword(token, { password });
      setSuccess(true);
      setTimeout(() => navigate('/login'), 2000);
    } catch (err) {
      setError(err.normalized?.message ?? err.response?.data?.error?.message ?? 'Password reset failed. The link may be expired or invalid.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#FAF6F0] dark:bg-[#09090B] dark:bg-[radial-gradient(ellipse_at_top,rgba(34,197,94,0.06),transparent_55%)] p-4">
      <button
        onClick={toggle}
        className="fixed top-4 right-4 rounded-lg p-2 text-[#5C544E] hover:bg-[#E5E1D8]/50 dark:text-zinc-400 dark:hover:text-white dark:hover:bg-white/[0.06] transition-colors"
      >
        {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
      </button>

      <div className="w-full max-w-md">
        <div className="flex flex-col items-center mb-6">
          <PlaceIQLogo variant="stacked" size="lg" withIconContainer />
          <p className="text-sm text-[#5C544E] dark:text-zinc-400 mt-1">Set a new password</p>
        </div>

        <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-sm dark:shadow-none">
          {success ? (
            <div className="text-center space-y-4">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 dark:bg-[#22C55E]/10 text-emerald-600 dark:text-[#22C55E]">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-[#1C1510] dark:text-white">Password updated</h2>
                <p className="mt-1 text-sm text-[#5C544E] dark:text-zinc-400">
                  Your password has been reset. Redirecting you to sign in...
                </p>
              </div>
              <Link
                to="/login"
                className={cn(
                  'inline-flex w-full items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition-colors',
                  'bg-[#C2410C] hover:bg-[#A83204] dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200'
                )}
              >
                Continue to sign in
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="rounded-lg bg-rose-50 dark:bg-red-900/20 border border-rose-200 dark:border-red-800 p-3 text-sm text-[#B91C1C] dark:text-red-400">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-[#1C1510] dark:text-zinc-200 mb-1.5">
                  New password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setError('');
                    }}
                    placeholder="Min. 8 characters"
                    autoComplete="new-password"
                    className={cn(
                      'w-full rounded-xl border px-3.5 py-2.5 pr-10 text-sm',
                      'bg-[#FAF6F0] dark:bg-[#09090B]',
                      'border-[#E5E1D8] dark:border-white/10',
                      'text-[#1C1510] dark:text-white placeholder:text-[#5C544E]/60 dark:placeholder:text-zinc-500',
                      'focus:outline-none focus:ring-2 focus:ring-[#C2410C]/15 focus:border-[#C2410C] dark:focus:border-[#22C55E] dark:focus:ring-2 dark:focus:ring-[#22C55E]/20',
                      'transition-colors'
                    )}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5C544E] hover:text-[#1C1510] dark:text-zinc-400 dark:hover:text-zinc-200"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#1C1510] dark:text-zinc-200 mb-1.5">
                  Confirm new password
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="confirmPassword"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    setError('');
                  }}
                  placeholder="Re-enter your password"
                  autoComplete="new-password"
                  className={cn(
                    'w-full rounded-xl border px-3.5 py-2.5 text-sm',
                    'bg-[#FAF6F0] dark:bg-[#09090B]',
                    'border-[#E5E1D8] dark:border-white/10',
                    'text-[#1C1510] dark:text-white placeholder:text-[#5C544E]/60 dark:placeholder:text-zinc-500',
                    'focus:outline-none focus:ring-2 focus:ring-[#C2410C]/15 focus:border-[#C2410C] dark:focus:border-[#22C55E] dark:focus:ring-2 dark:focus:ring-[#22C55E]/20',
                    'transition-colors'
                  )}
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className={cn(
                  'w-full rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition-colors',
                  'bg-[#C2410C] hover:bg-[#A83204] focus:ring-2 focus:ring-[#C2410C]/20 dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200',
                  'disabled:opacity-60 disabled:cursor-not-allowed',
                  'flex items-center justify-center gap-2'
                )}
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {loading ? 'Resetting password...' : 'Reset password'}
              </button>
            </form>
          )}
        </div>

        <p className="mt-4 text-center text-sm text-[#5C544E] dark:text-zinc-400">
          Back to{' '}
          <Link to="/login" className="font-medium text-[#C2410C] hover:text-[#A83204] dark:text-[#22C55E] dark:hover:text-[#4ADE80]">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
