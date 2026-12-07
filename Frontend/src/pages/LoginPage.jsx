import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Loader2, Sparkles, GraduationCap, Building2, UserCheck, ShieldCheck, Sun, Moon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { cn } from '../lib/utils';
import PlaceIQLogo from '../components/common/PlaceIQLogo';

export default function LoginPage() {
  const { login, devLogin } = useAuth();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();

  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
    setError('');
  };

  const getHomeRoute = (role) => {
    if (role === 'recruiter') return '/recruiter/dashboard';
    if (role === 'coordinator') return '/coordinator/dashboard';
    if (role === 'admin') return '/admin/dashboard';
    return '/dashboard';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.email || !form.password) { setError('Please fill in all fields.'); return; }
    setLoading(true);
    try {
      const loggedInUser = await login(form.email, form.password);
      navigate(getHomeRoute(loggedInUser?.role));
    } catch (err) {
      setError(
        err.response?.data?.error?.message ??
          (import.meta.env.DEV
            ? 'Login failed. (Tip: Use the Dev Bypass buttons below to test without running the backend)'
            : 'Login failed. Please check your credentials and try again.')
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDevBypass = (role) => {
    if (!import.meta.env.DEV || !devLogin) return;
    devLogin(role);
    navigate(getHomeRoute(role));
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
          <p className="text-sm text-[#5C544E] dark:text-zinc-400 mt-1">Sign in to your account</p>
        </div>

        {/* Dev Bypass Section */}
        {import.meta.env.DEV && (
          <div className="mb-4 rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-none dark:bg-[#111114] p-4 shadow-sm dark:shadow-none">
            <div className="flex items-center gap-2 mb-2.5">
              <Sparkles className="h-4 w-4 text-[#C2410C] dark:text-[#22C55E]" />
              <span className="text-xs font-semibold uppercase tracking-wider text-[#C2410C] dark:text-[#22C55E]">
                Dev Mode · 1-Click Profile Bypass
              </span>
            </div>
            <p className="text-xs text-[#5C544E] dark:text-zinc-400 mb-3 leading-relaxed">
              Test frontend features and navigation instantly without starting the backend database:
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <button
                type="button"
                onClick={() => handleDevBypass('student')}
                className="flex flex-col items-center justify-center p-2.5 rounded-xl border border-[#F1C2A3] dark:border-[#22C55E]/30 bg-[#FAF6F0] dark:bg-[#16161A] hover:bg-[#FDF3EB] dark:hover:bg-[#22C55E]/10 transition-all text-center group cursor-pointer"
              >
                <GraduationCap className="h-5 w-5 text-[#C2410C] dark:text-[#22C55E] mb-1 group-hover:scale-110 transition-transform" />
                <span className="text-xs font-semibold text-[#1C1510] dark:text-white">Student</span>
                <span className="text-[10px] text-[#5C544E] dark:text-zinc-400">Alex J.</span>
              </button>

              <button
                type="button"
                onClick={() => handleDevBypass('coordinator')}
                className="flex flex-col items-center justify-center p-2.5 rounded-xl border border-amber-200 dark:border-[#F59E0B]/30 bg-[#FAF6F0] dark:bg-[#16161A] hover:bg-amber-50 dark:hover:bg-[#F59E0B]/10 transition-all text-center group cursor-pointer"
              >
                <UserCheck className="h-5 w-5 text-[#D97706] dark:text-[#F59E0B] mb-1 group-hover:scale-110 transition-transform" />
                <span className="text-xs font-semibold text-[#1C1510] dark:text-white">Coordinator</span>
                <span className="text-[10px] text-[#5C544E] dark:text-zinc-400">Sarah W.</span>
              </button>

              <button
                type="button"
                onClick={() => handleDevBypass('recruiter')}
                className="flex flex-col items-center justify-center p-2.5 rounded-xl border border-[#E5E1D8] dark:border-[#3B82F6]/30 bg-[#FAF6F0] dark:bg-[#16161A] hover:bg-stone-100 dark:hover:bg-[#3B82F6]/10 transition-all text-center group cursor-pointer"
              >
                <Building2 className="h-5 w-5 text-[#5C544E] dark:text-[#60A5FA] mb-1 group-hover:scale-110 transition-transform" />
                <span className="text-xs font-semibold text-[#1C1510] dark:text-white">Recruiter</span>
                <span className="text-[10px] text-[#5C544E] dark:text-zinc-400">David M.</span>
              </button>

              <button
                type="button"
                onClick={() => handleDevBypass('admin')}
                className="flex flex-col items-center justify-center p-2.5 rounded-xl border border-[#E5E1D8] dark:border-[#F43F5E]/30 bg-white dark:bg-[#16161A] hover:bg-[#FAF6F0] dark:hover:bg-[#F43F5E]/10 transition-all text-center group cursor-pointer"
              >
                <ShieldCheck className="h-5 w-5 text-[#B91C1C] dark:text-[#F43F5E] mb-1 group-hover:scale-110 transition-transform" />
                <span className="text-xs font-semibold text-[#1C1510] dark:text-white">Admin</span>
                <span className="text-[10px] text-[#5C544E] dark:text-zinc-400">SysAdmin</span>
              </button>
            </div>
          </div>
        )}

        <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-sm dark:shadow-none">
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-lg bg-rose-50 dark:bg-red-900/20 border border-rose-200 dark:border-red-800 p-3 text-sm text-[#B91C1C] dark:text-red-400">
                {error}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-[#1C1510] dark:text-zinc-200 mb-1.5">
                Email address
              </label>
              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                placeholder="you@example.com"
                autoComplete="email"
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

            <div>
              <label className="block text-sm font-medium text-[#1C1510] dark:text-zinc-200 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  placeholder="••••••••"
                  autoComplete="current-password"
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
              <div className="mt-1.5 text-right">
                <Link to="/forgot-password" className="text-xs text-[#C2410C] hover:text-[#A83204] dark:text-[#22C55E] dark:hover:text-[#4ADE80]">
                  Forgot password?
                </Link>
              </div>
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
              {loading ? 'Signing in...' : 'Sign in (Backend)'}
            </button>
          </form>
        </div>

        <p className="mt-4 text-center text-sm text-[#5C544E] dark:text-zinc-400">
          Don&apos;t have an account?{' '}
          <Link to="/register" className="font-medium text-[#C2410C] hover:text-[#A83204] dark:text-[#22C55E] dark:hover:text-[#4ADE80]">
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
}
