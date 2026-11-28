import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, ShieldCheck, Lock } from 'lucide-react';
import { coordinatorApi } from '../../api/coordinator.api';

export default function StudentAccessPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [branch, setBranch] = useState('all');

  const { data: students = [], isLoading } = useQuery({
    queryKey: ['coordinator-students', branch, search],
    queryFn: () => coordinatorApi.getCohortStudents({ branch, search }),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, driveAccess }) =>
      coordinatorApi.updateStudentEligibility(id, { driveAccess }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['coordinator-students'] });
    },
  });

  return (
    <div className="max-w-6xl mx-auto w-full space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#1C1510] dark:text-white">
          Student Drive Access & Eligibility
        </h1>
        <p className="text-sm text-[#5C544E] dark:text-zinc-400 mt-1">
          Audit resume verification status and toggle campus drive eligibility per student.
        </p>
      </div>

      <div className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#5C544E] dark:text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student name or email..."
            className="w-full pl-10 pr-4 py-2 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white focus:outline-none focus:border-[#C2410C] focus:ring-2 focus:ring-[#C2410C]/15"
          />
        </div>
        <select
          value={branch}
          onChange={(e) => setBranch(e.target.value)}
          className="px-3.5 py-2 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white focus:outline-none focus:border-[#C2410C]"
        >
          <option value="all">All Branches</option>
          <option value="CSE">CSE</option>
          <option value="IT">IT</option>
          <option value="ECE">ECE</option>
          <option value="ME">ME</option>
        </select>
      </div>

      <div className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E5E1D8] dark:border-white/10 text-[11px] font-semibold uppercase tracking-wider text-[#5C544E] dark:text-zinc-400">
                <th className="py-3.5 px-5">Student</th>
                <th className="py-3.5 px-4">Branch & CGPA</th>
                <th className="py-3.5 px-4">Resume</th>
                <th className="py-3.5 px-4">Readiness</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-5 text-right">Drive Access</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E1D8]/60 dark:divide-white/10 text-sm">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#5C544E] dark:text-zinc-400">
                    Loading cohort students...
                  </td>
                </tr>
              ) : (
                students.map((student) => (
                  <tr key={student._id} className="hover:bg-[#FAF6F0]/60 dark:hover:bg-white/[0.02]">
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
                          style={{ backgroundColor: student.avatarBg || '#C2410C' }}
                        >
                          {student.avatarInitials}
                        </div>
                        <div>
                          <p className="font-semibold text-[#1C1510] dark:text-white">{student.name}</p>
                          <p className="text-xs text-[#5C544E] dark:text-zinc-400">{student.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#5C544E] dark:text-zinc-300">
                      {student.branch} · {student.cgpa} CGPA
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                          student.resumeStatus === 'Verified'
                            ? 'bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30'
                            : 'bg-amber-50 text-[#D97706] border border-amber-200 dark:bg-[#F59E0B]/15 dark:text-[#F59E0B] dark:border-[#F59E0B]/30'
                        }`}
                      >
                        {student.resumeStatus}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-semibold text-[#1C1510] dark:text-white">
                      {student.readinessPct}%
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#5C544E] dark:text-zinc-300">
                      {student.placementStatus}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <button
                        onClick={() =>
                          toggleMutation.mutate({
                            id: student._id,
                            driveAccess: !student.driveAccess,
                          })
                        }
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                          student.driveAccess
                            ? 'bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30'
                            : 'bg-[#F4F3F1] text-[#5C544E] border border-[#E5E3DF] dark:bg-white/10 dark:text-zinc-400 dark:border-white/10'
                        }`}
                      >
                        {student.driveAccess ? (
                          <>
                            <ShieldCheck className="w-3.5 h-3.5" /> Enabled
                          </>
                        ) : (
                          <>
                            <Lock className="w-3.5 h-3.5" /> Restricted
                          </>
                        )}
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
