import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Menu, Search, Bell, Sun, Moon, LogOut, ChevronDown } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { cn } from '../../lib/utils';

const routeTitles = {
  '/dashboard': 'Student Dashboard',
  '/profile': 'Profile & Resume',
  '/mock-interview': 'AI Mock Interview',
  '/coding-challenges': 'Coding Challenges',
  '/roadmap': 'Learning Roadmap',
  '/github-review': 'GitHub Review',
  '/jobs': 'Jobs',
  '/recruiter/dashboard': 'Recruiter Command Center',
  '/recruiter/jobs': 'Job Postings',
  '/recruiter/applicants': 'Applicant Pipeline',
  '/recruiter/interviews': 'Interviews',
  '/recruiter/hires': 'Hires List',
  '/recruiter/settings': 'Settings',
  '/coordinator/dashboard': 'Coordinator Workspace',
  '/coordinator/companies': 'Partner Companies',
  '/coordinator/drives': 'Placement Drives',
  '/coordinator/analytics': 'Cohort Analytics',
  '/coordinator/students': 'Student Access',
  '/coordinator/challenges': 'Coding Challenges',
  '/coordinator/alerts': 'Alerts & Announcements',
  '/admin/dashboard': 'Admin Control Center',
  '/admin/users': 'User Management',
  '/admin/approvals': 'Role Approvals',
  '/admin/problems': 'Problem Bank',
  '/admin/health': 'System Health',
  '/admin/logs': 'Audit Logs',
  '/admin/settings': 'Settings',
};

export default function Topbar({ onMenuClick }) {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const location = useLocation();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const initials =
    user?.role === 'admin'
      ? 'AD'
      : user?.name
        ? user.name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
        : 'AJ';

  const currentTitle = routeTitles[location.pathname] || 'Student Dashboard';

  return (
    <header className="sticky top-0 z-20 flex h-16 px-8 border-b border-[#E5E1D8] dark:border-white/10 items-center justify-between backdrop-blur-md bg-white/95 dark:bg-[#0B0C0E]/90">
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="rounded-lg p-1.5 text-[#5C544E] hover:bg-[#FAF6F0] dark:text-zinc-400 dark:hover:bg-white/5 md:hidden cursor-pointer"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div>
          <h1 className="text-lg font-bold tracking-tight text-[#1C1510] dark:text-white leading-tight">
            {currentTitle}
          </h1>
          {user?.role === 'recruiter' && (
            <p className="text-xs text-[#5C544E] dark:text-zinc-500">
              PlaceIQ / {user?.companyName || 'Stripe'}
            </p>
          )}
          {user?.role === 'coordinator' && (
            <p className="text-xs text-[#5C544E] dark:text-zinc-500">
              PlaceIQ / Campus
            </p>
          )}
          {user?.role === 'admin' && (
            <p className="text-xs text-[#5C544E] dark:text-zinc-500">
              PlaceIQ / System
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-4">
        {/* Search Input */}
        <div className="relative w-72 hidden sm:flex items-center">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5C544E] dark:text-zinc-500 pointer-events-none" />
          <input
            type="text"
            placeholder={user?.role === 'admin' ? 'Search users, logs...' : 'Search...'}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={cn(
              'w-full pl-10 pr-14 py-2 text-sm rounded-xl border',
              'border-[#E5E1D8] dark:border-white/10',
              'bg-[#FAF6F0] dark:bg-[#141518]',
              'text-[#1C1510] dark:text-zinc-200',
              'placeholder:text-[#5C544E]/70 dark:placeholder:text-zinc-500',
              'focus:outline-none focus:border-[#C2410C] focus:ring-2 focus:ring-[#C2410C]/15 dark:focus:ring-[#22C55E]/40 transition-all'
            )}
          />
          <kbd className="absolute right-3 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[11px] font-mono rounded border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-white/[0.06] text-[#5C544E] dark:text-zinc-400 shadow-xs pointer-events-none">
            ⌘K
          </kbd>
        </div>

        {/* Notification Bell */}
        <button
          className="relative p-2 rounded-lg text-[#5C544E] hover:text-[#1C1510] hover:bg-[#FAF6F0] dark:text-zinc-400 dark:hover:text-zinc-200 dark:hover:bg-white/5 transition-colors cursor-pointer"
          aria-label="Notifications"
        >
          <Bell className="w-5 h-5 text-[#5C544E] dark:text-zinc-400" />
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 text-[10px] font-bold rounded-full flex items-center justify-center bg-[#C2410C] dark:bg-[#22C55E] text-white dark:text-[#09090B] shadow-xs">
            3
          </span>
        </button>

        {/* Theme toggle */}
        <button
          onClick={toggle}
          className="p-2 rounded-lg text-[#5C544E] hover:text-[#1C1510] hover:bg-[#FAF6F0] dark:text-zinc-400 dark:hover:text-zinc-200 dark:hover:bg-white/5 transition-colors cursor-pointer"
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? (
            <Sun className="w-5 h-5 text-[#F59E0B]" />
          ) : (
            <Moon className="w-5 h-5 text-[#5C544E]" />
          )}
        </button>

        {/* User avatar */}
        <div className="relative">
          <button
            onClick={() => setDropdownOpen((v) => !v)}
            className="flex items-center gap-2 rounded-full p-0.5 hover:ring-2 hover:ring-[#C2410C]/20 transition-all cursor-pointer"
          >
            <div className="w-9 h-9 rounded-full flex items-center justify-center bg-[#C2410C] text-xs font-semibold text-white shadow-sm overflow-hidden">
              {user?.avatarUrl ? (
                <img src={user.avatarUrl} alt={user.name} className="h-full w-full object-cover" />
              ) : (
                <span>{initials}</span>
              )}
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-[#5C544E] hidden sm:block" />
          </button>

          {dropdownOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setDropdownOpen(false)} />
              <div className="absolute right-0 top-full mt-2 z-40 w-56 rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] shadow-xl p-2">
                <div className="px-3 py-2 border-b border-[#E5E1D8]/60 dark:border-white/5">
                  <p className="text-sm font-semibold text-[#1C1510] dark:text-white truncate">{user?.name || 'Student'}</p>
                  <p className="text-xs text-[#5C544E] truncate">{user?.email || 'student@placeiq.ai'}</p>
                  <span className="mt-1.5 inline-block rounded-md bg-[#FDF3EB] dark:bg-[#22C55E]/10 px-2 py-0.5 text-[11px] font-medium text-[#C2410C] dark:text-[#22C55E] capitalize">
                    {user?.role || 'Student'}
                  </span>
                </div>
                <div className="pt-1">
                  <button
                    onClick={() => { setDropdownOpen(false); logout(); }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign out
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
