import { useQuery } from '@tanstack/react-query';
import { Award, CheckCircle2, Mail } from 'lucide-react';
import { recruiterApi } from '../../api/recruiter.api';
import StatusPill from '../../components/recruiter/StatusPill';

export default function HiresPage() {
  const { data: hires = [], isLoading } = useQuery({
    queryKey: ['recruiter-hires'],
    queryFn: recruiterApi.getHires,
  });

  return (
    <div className="max-w-6xl mx-auto w-full space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#1C1510] dark:text-white">
          Hires & Offers
        </h1>
        <p className="text-sm text-[#5C544E] dark:text-zinc-400 mt-1">
          Track extended offers, compensation packages, and onboarding readiness.
        </p>
      </div>

      <div className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-[#5C544E] dark:text-zinc-400">
            Loading hired candidates...
          </div>
        ) : hires.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Award className="w-8 h-8 text-[#C2410C] dark:text-[#22C55E] mx-auto" />
            <p className="text-sm font-medium text-[#1C1510] dark:text-white">No offers extended yet</p>
            <p className="text-xs text-[#5C544E] dark:text-zinc-400">
              Select candidates from the Applicant Pipeline to extend offers.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#E5E1D8]/60 dark:divide-white/10">
            {hires.map((hire) => (
              <div
                key={hire._id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5">
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
                    style={{ backgroundColor: hire.student?.avatarBg || '#C2410C' }}
                  >
                    {hire.student?.avatarInitials}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-[#1C1510] dark:text-white">
                        {hire.student?.name}
                      </p>
                      <CheckCircle2 className="w-4 h-4 text-[#C2410C] dark:text-[#22C55E]" />
                    </div>
                    <p className="text-xs text-[#5C544E] dark:text-zinc-400">
                      {hire.jobTitle} · {hire.student?.branch} ({hire.student?.batch})
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="text-sm font-semibold text-[#1C1510] dark:text-white">
                      {hire.ctc || '18 LPA'}
                    </p>
                    <p className="text-xs text-[#5C544E] dark:text-zinc-400">
                      {hire.offerStatus || 'Offer Accepted'}
                    </p>
                  </div>
                  <StatusPill status={hire.status} />
                  <a
                    href={`mailto:${hire.student?.email}`}
                    className="p-2 rounded-lg border border-[#E5E1D8] dark:border-white/10 text-[#5C544E] dark:text-zinc-300 hover:bg-[#FAF6F0] dark:hover:bg-white/5"
                    title="Email candidate"
                  >
                    <Mail className="w-4 h-4" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
