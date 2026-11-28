import { useQuery } from '@tanstack/react-query';
import { Calendar, Clock, Video, MapPin, UserCheck } from 'lucide-react';
import { recruiterApi } from '../../api/recruiter.api';
import StatusPill from '../../components/recruiter/StatusPill';

export default function InterviewsPage() {
  const { data: interviews = [], isLoading } = useQuery({
    queryKey: ['recruiter-interviews'],
    queryFn: recruiterApi.getInterviews,
  });

  return (
    <div className="max-w-6xl mx-auto w-full space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#1C1510] dark:text-white">
          Interview Schedule
        </h1>
        <p className="text-sm text-[#5C544E] dark:text-zinc-400 mt-1">
          Coordinate technical and system design rounds with shortlisted students.
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-24 rounded-2xl bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {interviews.map((item) => (
            <div
              key={item._id}
              className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-6 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-[#1C1510] dark:text-white">
                    {item.candidateName}
                  </h3>
                  <p className="text-xs text-[#5C544E] dark:text-zinc-400 mt-0.5">
                    {item.role} · {item.round}
                  </p>
                </div>
                <StatusPill status={item.status} />
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs text-[#5C544E] dark:text-zinc-300">
                <div className="flex items-center gap-2">
                  <Calendar className="w-3.5 h-3.5 text-[#C2410C] dark:text-[#22C55E]" />
                  <span>{item.date}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-[#C2410C] dark:text-[#22C55E]" />
                  <span>{item.time}</span>
                </div>
                <div className="flex items-center gap-2">
                  <UserCheck className="w-3.5 h-3.5 text-[#C2410C] dark:text-[#22C55E]" />
                  <span>{item.interviewer}</span>
                </div>
                <div className="flex items-center gap-2">
                  {item.mode === 'Virtual' ? (
                    <Video className="w-3.5 h-3.5 text-[#C2410C] dark:text-[#22C55E]" />
                  ) : (
                    <MapPin className="w-3.5 h-3.5 text-[#C2410C] dark:text-[#22C55E]" />
                  )}
                  <span>{item.mode}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
