import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Loader2, Sun, Moon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { cn } from '../lib/utils';
import PlaceIQLogo from '../components/common/PlaceIQLogo';

export default function RegisterPage() {
  const { register } = useAuth();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'student',
    branch: 'CSE',
    batch: new Date().getFullYear() + 1,
    coordinatorKey: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name || !form.email || !form.password) {
      setError('Please fill in all required fields.');
      return;
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setLoading(true);
    try {
      const created = await register(form);
      if (created?.role === 'recruiter') navigate('/recruiter/dashboard');
      else if (created?.role === 'coordinator') navigate('/coordinator/dashboard');
      else navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.error?.message ?? 'Registration failed. Please try again.');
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

      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center mb-8">
          <PlaceIQLogo variant="stacked" size="lg" withIconContainer />
          <p className="text-sm text-[#5C544E] dark:text-zinc-400 mt-1">
            Create your account
          </p>
        </div>

        <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-sm dark:shadow-none">
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-lg bg-rose-50 dark:bg-red-900/20 border border-rose-200 dark:border-red-800 p-3 text-sm text-[#B91C1C] dark:text-red-400">
                {error}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-[#1C1510] dark:text-zinc-200 mb-1.5">Full name *</label>
              <input
                type="text" name="name" value={form.name} onChange={handleChange}
                placeholder="John Doe" autoComplete="name"
                className={cn('w-full rounded-xl border px-3.5 py-2.5 text-sm bg-[#FAF6F0] dark:bg-[#09090B] border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white placeholder:text-[#5C544E]/60 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#C2410C]/15 focus:border-[#C2410C] dark:focus:border-[#22C55E] dark:focus:ring-[#22C55E]/20 transition-colors')}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#1C1510] dark:text-zinc-200 mb-1.5">Email address *</label>
              <input
                type="email" name="email" value={form.email} onChange={handleChange}
                placeholder="you@example.com" autoComplete="email"
                className={cn('w-full rounded-xl border px-3.5 py-2.5 text-sm bg-[#FAF6F0] dark:bg-[#09090B] border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white placeholder:text-[#5C544E]/60 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#C2410C]/15 focus:border-[#C2410C] dark:focus:border-[#22C55E] dark:focus:ring-[#22C55E]/20 transition-colors')}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#1C1510] dark:text-zinc-200 mb-1.5">Password *</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'} name="password" value={form.password} onChange={handleChange}
                  placeholder="Min. 8 characters" autoComplete="new-password"
                  className={cn('w-full rounded-xl border px-3.5 py-2.5 pr-10 text-sm bg-[#FAF6F0] dark:bg-[#09090B] border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white placeholder:text-[#5C544E]/60 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#C2410C]/15 focus:border-[#C2410C] dark:focus:border-[#22C55E] dark:focus:ring-[#22C55E]/20 transition-colors')}
                />
                <button type="button" onClick={() => setShowPassword((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5C544E] hover:text-[#1C1510] dark:text-zinc-400 dark:hover:text-zinc-200">
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#1C1510] dark:text-zinc-200 mb-1.5">Role</label>
              <select
                name="role" value={form.role} onChange={handleChange}
                className={cn('w-full rounded-xl border px-3.5 py-2.5 text-sm bg-[#FAF6F0] dark:bg-[#09090B] border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#C2410C]/15 focus:border-[#C2410C] dark:focus:border-[#22C55E] dark:focus:ring-[#22C55E]/20 transition-colors')}
              >
                <option value="student">Student</option>
                <option value="recruiter">Recruiter</option>
                <option value="coordinator">Placement Coordinator</option>
              </select>
            </div>

            {form.role === 'student' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-[#1C1510] dark:text-zinc-200 mb-1.5">Branch</label>
                  <select
                    name="branch" value={form.branch} onChange={handleChange}
                    className={cn('w-full rounded-xl border px-3.5 py-2.5 text-sm bg-[#FAF6F0] dark:bg-[#09090B] border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#C2410C]/15 focus:border-[#C2410C] dark:focus:border-[#22C55E] dark:focus:ring-[#22C55E]/20 transition-colors')}
                  >
                    {['CSE', 'IT', 'ECE', 'EEE', 'ME', 'CE', 'OTHER'].map((b) => <option key={b}>{b}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#1C1510] dark:text-zinc-200 mb-1.5">Batch Year</label>
                  <input
                    type="number" name="batch" value={form.batch} onChange={handleChange}
                    min={2020} max={2035}
                    className={cn('w-full rounded-xl border px-3.5 py-2.5 text-sm bg-[#FAF6F0] dark:bg-[#09090B] border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#C2410C]/15 focus:border-[#C2410C] dark:focus:border-[#22C55E] dark:focus:ring-[#22C55E]/20 transition-colors')}
                  />
                </div>
              </div>
            )}

            {form.role === 'coordinator' && (
              <div>
                <label className="block text-sm font-medium text-[#1C1510] dark:text-zinc-200 mb-1.5">Coordinator Key *</label>
                <input
                  type="password" name="coordinatorKey" value={form.coordinatorKey} onChange={handleChange}
                  placeholder="Enter your coordinator invitation key"
                  className={cn('w-full rounded-xl border px-3.5 py-2.5 text-sm bg-[#FAF6F0] dark:bg-[#09090B] border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white placeholder:text-[#5C544E]/60 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#C2410C]/15 focus:border-[#C2410C] dark:focus:border-[#22C55E] dark:focus:ring-[#22C55E]/20 transition-colors')}
                />
              </div>
            )}

            <button
              type="submit" disabled={loading}
              className={cn('w-full rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition-colors bg-[#C2410C] hover:bg-[#A83204] focus:ring-2 focus:ring-[#C2410C]/20 dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2')}
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {loading ? 'Creating account...' : 'Create account'}
            </button>
          </form>
        </div>

        <p className="mt-4 text-center text-sm text-[#5C544E] dark:text-zinc-400">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-[#C2410C] hover:text-[#A83204] dark:text-[#22C55E] dark:hover:text-[#4ADE80]">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
