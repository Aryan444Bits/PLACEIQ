import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Users, Calendar, Edit3 } from 'lucide-react';
import { coordinatorApi } from '../../api/coordinator.api';
import DriveFormModal from '../../components/coordinator/DriveFormModal';

const STATUS_STYLE = {
  Ongoing:
    'bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30',
  'Starting Tomorrow':
    'bg-amber-50 text-[#D97706] border border-amber-200 dark:bg-[#F59E0B]/15 dark:text-[#F59E0B] dark:border-[#F59E0B]/30',
  Upcoming:
    'bg-[#FDF6E2] text-[#D97706] border border-[#F8E2A5] dark:bg-[#F59E0B]/10 dark:text-[#F59E0B] dark:border-[#F59E0B]/20',
  Evaluation:
    'bg-amber-50 text-[#D97706] border border-amber-200 dark:bg-[#F59E0B]/15 dark:text-[#F59E0B] dark:border-[#F59E0B]/30',
  Completed:
    'bg-[#F4F3F1] text-[#5C544E] border border-[#E5E3DF] dark:bg-white/10 dark:text-zinc-300 dark:border-white/10',
};

export default function PlacementDrivesPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDrive, setEditingDrive] = useState(null);

  const { data: drives = [], isLoading } = useQuery({
    queryKey: ['coordinator-drives', statusFilter, search],
    queryFn: () => coordinatorApi.getPlacementDrives({ status: statusFilter, search }),
  });

  const { data: companies = [] } = useQuery({
    queryKey: ['coordinator-companies'],
    queryFn: () => coordinatorApi.getCompanies(),
  });

  const createMutation = useMutation({
    mutationFn: coordinatorApi.createPlacementDrive,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['coordinator-drives'] });
      queryClient.invalidateQueries({ queryKey: ['coordinator-stats'] });
      setModalOpen(false);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }) => coordinatorApi.updatePlacementDrive(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['coordinator-drives'] });
      setEditingDrive(null);
      setModalOpen(false);
    },
  });

  const handleSubmit = (payload) => {
    if (editingDrive) {
      updateMutation.mutate({ id: editingDrive._id, payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  return (
    <div className="max-w-6xl mx-auto w-full space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1C1510] dark:text-white">
            Placement Drives
          </h1>
          <p className="text-sm text-[#5C544E] dark:text-zinc-400 mt-1">
            Schedule campus drives, set eligibility rules, and track shortlists.
          </p>
        </div>
        <button
          onClick={() => {
            setEditingDrive(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-[#C2410C] hover:bg-[#A83204] text-white dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          New Drive
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#5C544E] dark:text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search drives or companies..."
            className="w-full pl-10 pr-4 py-2 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white focus:outline-none focus:border-[#C2410C] focus:ring-2 focus:ring-[#C2410C]/15"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white focus:outline-none focus:border-[#C2410C]"
        >
          <option value="all">All Statuses</option>
          <option value="Ongoing">Ongoing</option>
          <option value="Starting Tomorrow">Starting Tomorrow</option>
          <option value="Upcoming">Upcoming</option>
          <option value="Evaluation">Evaluation</option>
          <option value="Completed">Completed</option>
        </select>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-44 rounded-2xl bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {drives.map((drive) => (
            <div
              key={drive._id}
              className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-6 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-[#C2410C] dark:text-[#22C55E]">
                    {drive.companyName}
                  </span>
                  <h3 className="text-lg font-semibold text-[#1C1510] dark:text-white mt-0.5">
                    {drive.title}
                  </h3>
                  <p className="text-xs text-[#5C544E] dark:text-zinc-400 mt-0.5">{drive.phase}</p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium shrink-0 ${
                    STATUS_STYLE[drive.status] || STATUS_STYLE.Completed
                  }`}
                >
                  {drive.status}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-[#5C544E] dark:text-zinc-400">
                <span className="inline-flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  {drive.registeredCount} Registered · {drive.shortlistedCount} Shortlisted
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  Deadline: {drive.deadline}
                </span>
              </div>

              <div className="pt-3 border-t border-[#E5E1D8]/60 dark:border-white/10 flex items-center justify-between">
                <span className="text-xs font-medium text-[#1C1510] dark:text-zinc-200">
                  CTC: {drive.ctc} · Min CGPA {drive.eligibility?.minCgpa}
                </span>
                <button
                  onClick={() => {
                    setEditingDrive(drive);
                    setModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[#E5E1D8] text-[#1C1510] hover:bg-[#FAF6F0] dark:border-white/10 dark:text-zinc-200 dark:hover:bg-white/5"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <DriveFormModal
        open={modalOpen}
        initialDrive={editingDrive}
        companies={companies}
        onClose={() => {
          setModalOpen(false);
          setEditingDrive(null);
        }}
        onSubmit={handleSubmit}
        isPending={createMutation.isPending || updateMutation.isPending}
      />
    </div>
  );
}
