import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, Shield, Ban, CheckCircle2 } from 'lucide-react';
import { adminApi } from '../../api/admin.api';

export default function UserManagementPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('all');

  const { data: usersRes, isLoading } = useQuery({
    queryKey: ['admin-users', role, search],
    queryFn: () => adminApi.getAllUsers({ role, search }),
  });

  const users = Array.isArray(usersRes?.users)
    ? usersRes.users
    : Array.isArray(usersRes?.data)
      ? usersRes.data
      : Array.isArray(usersRes)
        ? usersRes
        : [];

  const roleMutation = useMutation({
    mutationFn: ({ id, newRole }) => adminApi.updateUserRole(id, newRole),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, isActive }) => adminApi.toggleUserStatus(id, isActive),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
  });

  return (
    <div className="max-w-6xl mx-auto w-full space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#1C1510] dark:text-white">
          User Management
        </h1>
        <p className="text-sm text-[#5C544E] dark:text-zinc-400 mt-1">
          Manage platform accounts, assign roles, and suspend or reactivate access.
        </p>
      </div>

      <div className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#5C544E] dark:text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email..."
            className="w-full pl-10 pr-4 py-2 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white focus:outline-none focus:border-[#C2410C] focus:ring-2 focus:ring-[#C2410C]/15"
          />
        </div>
        <select
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="px-3.5 py-2 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white"
        >
          <option value="all">All Roles</option>
          <option value="student">Student</option>
          <option value="coordinator">Coordinator</option>
          <option value="recruiter">Recruiter</option>
          <option value="admin">Admin</option>
        </select>
      </div>

      <div className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E5E1D8] dark:border-white/10 text-[11px] font-semibold uppercase tracking-wider text-[#5C544E] dark:text-zinc-400">
                <th className="py-3.5 px-5">User</th>
                <th className="py-3.5 px-4">Role</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Last Active</th>
                <th className="py-3.5 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E1D8]/60 dark:divide-white/10 text-sm">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[#5C544E] dark:text-zinc-400">
                    Loading users...
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u._id} className="hover:bg-[#FAF6F0]/60 dark:hover:bg-white/[0.02]">
                    <td className="py-3.5 px-5">
                      <p className="font-semibold text-[#1C1510] dark:text-white">{u.name}</p>
                      <p className="text-xs text-[#5C544E] dark:text-zinc-400">{u.email}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <select
                        value={u.role}
                        onChange={(e) => roleMutation.mutate({ id: u._id, newRole: e.target.value })}
                        className="px-2.5 py-1 rounded-lg text-xs font-medium bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-zinc-200 capitalize"
                      >
                        <option value="student">student</option>
                        <option value="coordinator">coordinator</option>
                        <option value="recruiter">recruiter</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                          u.isActive
                            ? 'bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30'
                            : 'bg-rose-50 text-[#B91C1C] border border-rose-200 dark:bg-[#F43F5E]/15 dark:text-[#F43F5E] dark:border-[#F43F5E]/30'
                        }`}
                      >
                        {u.isActive ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <Shield className="w-3 h-3" />
                        )}
                        {u.isActive ? 'active' : 'suspended'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#5C544E] dark:text-zinc-400">
                      {u.lastLogin ? new Date(u.lastLogin).toLocaleDateString() : 'Never'}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <button
                        onClick={() =>
                          statusMutation.mutate({
                            id: u._id,
                            isActive: !u.isActive,
                          })
                        }
                        disabled={statusMutation.isPending}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-zinc-200 hover:bg-[#FAF6F0] dark:hover:bg-white/5 cursor-pointer"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        {u.isActive ? 'Suspend' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
