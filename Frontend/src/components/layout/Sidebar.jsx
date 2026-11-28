import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  UserCircle,
  MonitorPlay,
  Code2,
  Map,
  GitBranch,
  Briefcase,
  Users,
  CalendarClock,
  Award,
  Settings,
  Building2,
  Trophy,
  BarChart3,
  Bell,
  ShieldCheck,
  Activity,
  ScrollText,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { useAuth } from '../../context/AuthContext';
import PlaceIQLogo from '../common/PlaceIQLogo';

const studentNavItems = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/profile', icon: UserCircle, label: 'Profile & Resume' },
  { to: '/mock-interview', icon: MonitorPlay, label: 'AI Mock Interview' },
  { to: '/coding-challenges', icon: Code2, label: 'Coding Challenges' },
  { to: '/roadmap', icon: Map, label: 'Learning Roadmap' },
  { to: '/github-review', icon: GitBranch, label: 'GitHub Review' },
  { to: '/jobs', icon: Briefcase, label: 'Jobs' },
];

const recruiterNavItems = [
  { to: '/recruiter/dashboard', icon: LayoutDashboard, label: 'Overview' },
  { to: '/recruiter/jobs', icon: Briefcase, label: 'Job Postings' },
  { to: '/recruiter/applicants', icon: Users, label: 'Applicant Pipeline' },
  { to: '/recruiter/interviews', icon: CalendarClock, label: 'Interviews' },
  { to: '/recruiter/hires', icon: Award, label: 'Hires List' },
  { to: '/recruiter/settings', icon: Settings, label: 'Settings' },
];

const coordinatorNavItems = [
  { to: '/coordinator/dashboard', icon: LayoutDashboard, label: 'Overview' },
  { to: '/coordinator/companies', icon: Building2, label: 'Companies' },
  { to: '/coordinator/drives', icon: Trophy, label: 'Placement Drives' },
  { to: '/coordinator/analytics', icon: BarChart3, label: 'Cohort Analytics' },
  { to: '/coordinator/students', icon: Users, label: 'Student Access' },
  { to: '/coordinator/challenges', icon: Code2, label: 'Coding Challenges' },
  { to: '/coordinator/alerts', icon: Bell, label: 'Alerts' },
];

const adminNavItems = [
  { to: '/admin/dashboard', icon: LayoutDashboard, label: 'Overview' },
  { to: '/admin/users', icon: Users, label: 'User Management' },
  { to: '/admin/approvals', icon: ShieldCheck, label: 'Role Approvals' },
  { to: '/admin/problems', icon: Code2, label: 'Problem Bank' },
  { to: '/admin/health', icon: Activity, label: 'System Health' },
  { to: '/admin/logs', icon: ScrollText, label: 'Audit Logs' },
  { to: '/admin/settings', icon: Settings, label: 'Settings' },
];

export default function Sidebar({ open, onClose }) {
  const { user } = useAuth();
  const navItems =
    user?.role === 'recruiter'
      ? recruiterNavItems
      : user?.role === 'coordinator'
        ? coordinatorNavItems
        : user?.role === 'admin'
          ? adminNavItems
          : studentNavItems;

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/50 md:hidden backdrop-blur-xs"
          onClick={onClose}
        />
      )}

      <aside
        className={cn(
          'fixed top-0 left-0 z-50 h-full w-64 shrink-0 flex flex-col gap-6 px-4 py-6',
          'bg-white dark:bg-[#0B0C0E] border-r border-[#E5E1D8] dark:border-white/10',
          'transition-transform duration-200',
          open ? 'translate-x-0' : '-translate-x-full',
          'md:translate-x-0 md:static md:z-auto'
        )}
      >
        <div className="px-2">
          <PlaceIQLogo variant="horizontal" size="md" />
        </div>

        <nav className="flex-1 overflow-y-auto space-y-1.5">
          {navItems.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              onClick={onClose}
              className={({ isActive }) =>
                cn(
                  'group flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-[#FFF0E6] text-[#C2410C] font-semibold dark:bg-none dark:bg-[#22C55E]/15 dark:text-white dark:border dark:border-[#22C55E]/25'
                    : 'text-[#5C544E] hover:bg-[#FAF6F0] hover:text-[#1C1510] dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-zinc-100'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={cn(
                      'h-4 w-4 shrink-0 transition-colors',
                      isActive
                        ? 'text-[#EA580C] dark:text-[#22C55E]'
                        : 'text-[#5C544E] dark:text-zinc-500 group-hover:dark:text-zinc-300'
                    )}
                  />
                  <span className="truncate">{label}</span>
                  {isActive && (
                    <span className="ml-auto w-2 h-2 rounded-full bg-[#C2410C] dark:bg-[#22C55E]" />
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </aside>
    </>
  );
}
