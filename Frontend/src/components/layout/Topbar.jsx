import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Menu, Search, Bell, Sun, Moon, LogOut, ChevronDown, Check, CheckCheck, Loader2 } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { notificationsApi } from '../../api/notifications.api';
import { isDevToken } from '../../lib/tokens';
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
  const queryClient = useQueryClient();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const token = typeof window !== 'undefined' ? localStorage.getItem('cs_token') : null;
  const isLiveSession = Boolean(user && token && !isDevToken(token));

  const { data: unreadData } = useQuery({
    queryKey: ['notifications-unread-count'],
    queryFn: notificationsApi.getUnreadCount,
    enabled: isLiveSession,
    refetchInterval: 30_000,
    retry: false,
  });

  const { data: notifRes, isLoading: notifLoading } = useQuery({
    queryKey: ['notifications-list'],
    queryFn: () => notificationsApi.getNotifications({ page: 1, limit: 15 }),
    enabled: isLiveSession && notifOpen,
    retry: false,
  });

  const markReadMutation = useMutation({
    mutationFn: (id) => notificationsApi.markAsRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-list'] });
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => notificationsApi.markAllAsRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-list'] });
    },
  });

  const unreadCount =
    typeof unreadData === 'number'
      ? unreadData
      : unreadData?.unreadCount ?? unreadData?.count ?? 0;

  const notifications = Array.isArray(notifRes?.data)
    ? notifRes.data
    : Array.isArray(notifRes?.notifications)
      ? notifRes.notifications
      : Array.isArray(notifRes)
        ? notifRes
        : [];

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
        <div className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((v) => !v)}
            className="relative p-2 rounded-lg text-[#5C544E] hover:text-[#1C1510] hover:bg-[#FAF6F0] dark:text-zinc-400 dark:hover:text-zinc-200 dark:hover:bg-white/5 transition-colors cursor-pointer"
            aria-label="Notifications"
          >
            <Bell className="w-5 h-5 text-[#5C544E] dark:text-zinc-400" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 text-[10px] font-bold rounded-full flex items-center justify-center bg-[#C2410C] dark:bg-[#22C55E] text-white dark:text-[#09090B] shadow-xs">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setNotifOpen(false)} />
              <div className="absolute right-0 top-full mt-2 z-40 w-80 sm:w-96 rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] shadow-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-[#E5E1D8]/60 dark:border-white/10 flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#1C1510] dark:text-white">
                    Notifications
                  </span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() => markAllReadMutation.mutate()}
                      disabled={markAllReadMutation.isPending}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#C2410C] dark:text-[#22C55E] hover:underline cursor-pointer disabled:opacity-50"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      Mark all read
                    </button>
                  )}
                </div>

                <div className="max-h-80 overflow-y-auto divide-y divide-[#E5E1D8]/60 dark:divide-white/5">
                  {notifLoading ? (
                    <div className="p-6 flex items-center justify-center gap-2 text-xs text-[#5C544E] dark:text-zinc-400">
                      <Loader2 className="w-4 h-4 animate-spin text-[#C2410C]" />
                      Loading notifications...
                    </div>
                  ) : notifications.length === 0 ? (
                    <div className="p-6 text-center text-xs text-[#5C544E] dark:text-zinc-400">
                      No notifications yet.
                    </div>
                  ) : (
                    notifications.map((n) => {
                      const id = String(n._id || n.id);
                      const isRead = Boolean(n.isRead ?? n.read);
                      return (
                        <div
                          key={id}
                          className={cn(
                            'px-4 py-3 flex items-start justify-between gap-3 transition-colors',
                            !isRead
                              ? 'bg-[#FAF6F0]/70 dark:bg-white/[0.03]'
                              : 'bg-transparent'
                          )}
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <span
                              className={cn(
                                'mt-1.5 w-2 h-2 rounded-full shrink-0',
                                !isRead
                                  ? 'bg-[#C2410C] dark:bg-[#22C55E]'
                                  : 'bg-transparent'
                              )}
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#1C1510] dark:text-white truncate">
                                {n.title || 'Notification'}
                              </p>
                              <p className="text-xs text-[#5C544E] dark:text-zinc-400 mt-0.5 line-clamp-2">
                                {n.message || n.body}
                              </p>
                              {n.createdAt && (
                                <p className="text-[11px] text-[#5C544E]/70 dark:text-zinc-500 mt-1">
                                  {new Date(n.createdAt).toLocaleString()}
                                </p>
                              )}
                            </div>
                          </div>

                          {!isRead && (
                            <button
                              type="button"
                              onClick={() => markReadMutation.mutate(id)}
                              disabled={markReadMutation.isPending}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border border-[#E5E1D8] dark:border-white/10 text-[#5C544E] dark:text-zinc-300 hover:bg-white dark:hover:bg-white/10 shrink-0 cursor-pointer disabled:opacity-50"
                              title="Mark read"
                            >
                              <Check className="w-3 h-3" />
                              Mark read
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </>
          )}
        </div>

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
