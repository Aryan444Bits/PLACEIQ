import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Building2, Globe, CheckCircle2, Edit3 } from 'lucide-react';
import { coordinatorApi } from '../../api/coordinator.api';
import CompanyFormModal from '../../components/coordinator/CompanyFormModal';

export default function CompaniesPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState(null);

  const { data: companies = [], isLoading } = useQuery({
    queryKey: ['coordinator-companies', search],
    queryFn: () => coordinatorApi.getCompanies({ search }),
  });

  const createMutation = useMutation({
    mutationFn: coordinatorApi.createCompany,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['coordinator-companies'] });
      queryClient.invalidateQueries({ queryKey: ['coordinator-stats'] });
      setModalOpen(false);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }) => coordinatorApi.updateCompany(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['coordinator-companies'] });
      setEditingCompany(null);
      setModalOpen(false);
    },
  });

  const handleSubmit = (payload) => {
    if (editingCompany) {
      updateMutation.mutate({ id: editingCompany._id, payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  return (
    <div className="max-w-6xl mx-auto w-full space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1C1510] dark:text-white">
            Partner Companies
          </h1>
          <p className="text-sm text-[#5C544E] dark:text-zinc-400 mt-1">
            Manage verified campus recruiters and corporate relationships.
          </p>
        </div>
        <button
          onClick={() => {
            setEditingCompany(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-[#C2410C] hover:bg-[#A83204] text-white dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Partner
        </button>
      </div>

      <div className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-4">
        <div className="relative">
          <Search className="w-4 h-4 text-[#5C544E] dark:text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search companies by name or industry..."
            className="w-full pl-10 pr-4 py-2 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white focus:outline-none focus:border-[#C2410C] focus:ring-2 focus:ring-[#C2410C]/15"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-44 rounded-2xl bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {companies.map((company) => (
            <div
              key={company._id}
              className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-6 space-y-4 flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#FFF0E6] dark:bg-[#22C55E]/15 flex items-center justify-center text-[#C2410C] dark:text-[#22C55E]">
                      <Building2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-semibold text-[#1C1510] dark:text-white">
                        {company.name}
                      </h3>
                      <p className="text-xs text-[#5C544E] dark:text-zinc-400">{company.industry}</p>
                    </div>
                  </div>
                  {company.isVerified && (
                    <CheckCircle2 className="w-4 h-4 text-[#C2410C] dark:text-[#22C55E] shrink-0" />
                  )}
                </div>

                <div className="text-xs text-[#5C544E] dark:text-zinc-400 space-y-1">
                  <p>{company.headquarters}</p>
                  <p className="inline-flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5" />
                    {company.website}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-[#E5E1D8]/60 dark:border-white/10 flex items-center justify-between text-xs">
                <span className="text-[#5C544E] dark:text-zinc-400">
                  {company.activeDrivesCount} Drives · {company.totalHires} Hires
                </span>
                <button
                  onClick={() => {
                    setEditingCompany(company);
                    setModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1 font-medium text-[#C2410C] dark:text-[#22C55E] hover:underline"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <CompanyFormModal
        open={modalOpen}
        initialCompany={editingCompany}
        onClose={() => {
          setModalOpen(false);
          setEditingCompany(null);
        }}
        onSubmit={handleSubmit}
        isPending={createMutation.isPending || updateMutation.isPending}
      />
    </div>
  );
}
