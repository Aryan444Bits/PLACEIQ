import { useState, useRef } from 'react';
import { Upload, Trash2, Download, FileText, Loader2, X } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { studentServiceApi } from '../api/student.api';
import { normalizeApiError } from '../lib/api';
import { isDevToken } from '../lib/tokens';
import { useAuth } from '../context/AuthContext';
import FormError from '../components/common/FormError';

const DEV_FALLBACK_PROFILE = {
  branch: 'Computer Science & Engineering',
  batch: '2026',
  enrollmentNumber: 'CS2026042',
  targetRole: 'Full Stack / SDE-1',
  placementStatus: 'Eligible & Verified',
  verified: true,
};

const DEV_FALLBACK_RESUME = {
  fileName: 'Alex_Johnson_Resume_2026.pdf',
  fileSize: 284120,
  uploadDate: new Date().toISOString(),
  fileUrl: '#',
};

export default function ProfilePage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const fileRef = useRef(null);
  const [uploadError, setUploadError] = useState('');
  const isDevBypass =
    typeof window !== 'undefined' &&
    isDevToken(localStorage.getItem('cs_token'));

  const [devProfile, setDevProfile] = useState(DEV_FALLBACK_PROFILE);
  const [devResume, setDevResume] = useState(DEV_FALLBACK_RESUME);
  const [isEditing, setIsEditing] = useState(false);
  const [editError, setEditError] = useState(null);
  const [downloadError, setDownloadError] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [formState, setFormState] = useState({
    branch: '',
    batch: '',
    enrollmentNumber: '',
    targetRole: '',
  });

  const { data: apiProfile, isLoading: profileLoading } = useQuery({
    queryKey: ['profile'],
    queryFn: async () => {
      const data = await studentServiceApi.getProfile();
      return data?.profile ?? data ?? null;
    },
    enabled: !isDevBypass,
    retry: false,
  });

  const { data: apiResume, isLoading: resumeLoading } = useQuery({
    queryKey: ['resume'],
    queryFn: async () => {
      const data = await studentServiceApi.getResume();
      return data?.resume ?? data ?? null;
    },
    enabled: !isDevBypass,
    retry: false,
  });

  const profile = isDevBypass ? devProfile : apiProfile;
  const resume = isDevBypass ? devResume : apiResume;

  const updateProfileMutation = useMutation({
    mutationFn: (payload) => {
      if (isDevBypass) {
        setDevProfile((prev) => ({ ...prev, ...payload }));
        return Promise.resolve({ ...devProfile, ...payload });
      }
      return studentServiceApi.updateProfile(payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['profile'] });
      setEditError(null);
      setIsEditing(false);
    },
    onError: (err) => setEditError(err.normalized || normalizeApiError(err)),
  });

  const uploadMutation = useMutation({
    mutationFn: (file) => {
      if (isDevBypass) {
        setDevResume({
          fileName: file.name,
          fileSize: file.size,
          uploadDate: new Date().toISOString(),
          fileUrl: '#',
        });
        return Promise.resolve();
      }
      const fd = new FormData();
      fd.append('resume', file);
      return studentServiceApi.uploadResume(fd);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['resume'] });
      setUploadError('');
    },
    onError: (err) => setUploadError((err.normalized || normalizeApiError(err)).message || 'Upload failed'),
  });

  const deleteMutation = useMutation({
    mutationFn: () => {
      if (isDevBypass) {
        setDevResume(null);
        return Promise.resolve();
      }
      return studentServiceApi.deleteResume();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['resume'] }),
  });

  const openEditModal = () => {
    setFormState({
      branch: profile?.branch || '',
      batch: profile?.batch ? String(profile.batch) : '',
      enrollmentNumber: profile?.enrollmentNumber || '',
      targetRole: profile?.targetRole || '',
    });
    setEditError(null);
    setIsEditing(true);
  };

  const handleProfileSubmit = (e) => {
    e.preventDefault();
    const fieldErrors = {};
    if (!formState.branch.trim()) fieldErrors.branch = 'Branch is required.';
    if (!formState.batch.trim()) fieldErrors.batch = 'Batch is required.';
    if (Object.keys(fieldErrors).length > 0) {
      setEditError({ message: 'Please fix the highlighted fields.', fieldErrors });
      return;
    }

    updateProfileMutation.mutate({
      branch: formState.branch.trim(),
      batch: formState.batch.trim(),
      enrollmentNumber: formState.enrollmentNumber.trim(),
      targetRole: formState.targetRole.trim(),
    });
  };

  const handleDownloadResume = async () => {
    if (!resume) return;
    setDownloadError('');
    if (isDevBypass) {
      setDownloadError('Resume download requires a live backend session.');
      return;
    }
    setDownloading(true);
    try {
      const { blob, fileName } = await studentServiceApi.downloadResume(resume.fileName || 'resume.pdf');
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setDownloadError((err.normalized || normalizeApiError(err)).message || 'Failed to download resume.');
    } finally {
      setDownloading(false);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    uploadMutation.mutate(file);
    e.target.value = '';
  };

  const formatSize = (bytes) => {
    if (!bytes) return '';
    return bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const initials = user?.name
    ? user.name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
    : 'AJ';

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[#1C1510] dark:text-white">Profile &amp; Resume</h2>
          <p className="text-sm text-[#5C544E] dark:text-slate-400 mt-1">Manage your student credentials and placement resume.</p>
        </div>
      </div>

      {/* Profile Header Card */}
      <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-[#C2410C] text-xl font-bold text-white flex items-center justify-center shrink-0 shadow-sm">
              {initials}
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h3 className="text-xl font-bold tracking-tight text-[#1C1510] dark:text-white">{user?.name || 'Student'}</h3>
                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/10 dark:text-[#22C55E] dark:border-transparent capitalize">
                  {user?.role || 'Student'}
                </span>
              </div>
              <p className="text-sm text-[#5C544E] dark:text-slate-400 mt-0.5">{user?.email || 'student@placeiq.ai'}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={openEditModal}
            className="px-5 py-2.5 rounded-xl border border-[#E5E1D8] dark:border-white/10 text-sm font-semibold text-[#1C1510] dark:text-slate-200 hover:bg-[#FAF6F0] dark:hover:bg-white/5 transition self-start sm:self-auto cursor-pointer"
          >
            Edit Profile
          </button>
        </div>

        {profileLoading && !isDevBypass ? (
          <div className="flex items-center gap-2 text-sm text-[#5C544E] mt-6 pt-6 border-t border-[#E5E1D8]/60 dark:border-white/5">
            <Loader2 className="h-4 w-4 animate-spin text-[#C2410C]" /> Loading profile...
          </div>
        ) : profile ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 mt-6 pt-6 border-t border-[#E5E1D8]/60 dark:border-white/5">
            {[
              ['Branch', profile.branch],
              ['Batch', profile.batch],
              ['Enrollment No.', profile.enrollmentNumber ?? '—'],
              ['Target Role', profile.targetRole ?? '—'],
              ['Placement Status', profile.placementStatus ?? '—'],
              ['Profile Verified', profile.verified ? 'Verified' : 'Pending'],
            ].map(([k, v]) => (
              <div key={k} className="p-3.5 rounded-xl bg-[#FAF6F0] dark:bg-white/5 border border-[#E5E1D8]/60 dark:border-white/5">
                <p className="text-[#5C544E] dark:text-slate-400 text-xs font-medium mb-1">{k}</p>
                <p className="font-semibold text-sm text-[#1C1510] dark:text-white capitalize">{v}</p>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-6 px-4 py-3 rounded-xl bg-[#FAF6F0] dark:bg-white/5 border border-[#E5E1D8] dark:border-white/10 text-sm text-[#5C544E] dark:text-slate-400 flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#D97706] dark:bg-[#F59E0B] shrink-0" />
            <span>Profile not set up yet. Contact your coordinator to configure placement details.</span>
          </div>
        )}
      </div>

      {/* Resume Upload Card */}
      <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-sm space-y-5">
        <h3 className="text-lg font-semibold text-[#1C1510] dark:text-white">Resume</h3>

        {uploadError && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 p-3 text-sm text-[#B91C1C] dark:text-rose-400">
            {uploadError}
          </div>
        )}
        {downloadError && <FormError message={downloadError} />}

        {resumeLoading && !isDevBypass ? (
          <div className="flex items-center gap-2 text-sm text-[#5C544E]">
            <Loader2 className="h-4 w-4 animate-spin text-[#C2410C]" /> Loading resume...
          </div>
        ) : resume ? (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border border-[#E5E1D8] dark:border-white/10 bg-[#FAF6F0] dark:bg-white/5">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-xl bg-rose-50 dark:bg-rose-500/10 flex items-center justify-center shrink-0">
                  <FileText className="w-6 h-6 text-[#B91C1C]" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#1C1510] dark:text-white truncate">{resume.fileName}</p>
                  <p className="text-xs text-[#5C544E] dark:text-slate-400 mt-0.5">
                    {formatSize(resume.fileSize)} • Uploaded {new Date(resume.uploadDate).toLocaleDateString()}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleDownloadResume}
                  disabled={downloading}
                  className="p-2.5 rounded-xl border border-[#E5E1D8] dark:border-white/10 text-[#5C544E] dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-white/10 transition cursor-pointer disabled:opacity-50"
                  title="Download"
                >
                  {downloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                </button>
                <button
                  onClick={() => deleteMutation.mutate()}
                  disabled={deleteMutation.isPending}
                  className="p-2.5 rounded-xl border border-rose-200 dark:border-rose-500/20 text-[#B91C1C] hover:bg-rose-50 dark:hover:bg-rose-500/10 transition disabled:opacity-50 cursor-pointer"
                  title="Delete"
                >
                  {deleteMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploadMutation.isPending}
              className="px-5 py-2.5 rounded-xl border border-[#E5E1D8] dark:border-white/10 text-sm font-semibold text-[#1C1510] dark:text-slate-200 hover:bg-[#FAF6F0] dark:hover:bg-white/5 transition inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {uploadMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              Replace Resume (PDF)
            </button>
          </div>
        ) : (
          <div className="border-2 border-dashed border-[#E5E1D8] dark:border-white/10 rounded-2xl p-10 flex flex-col items-center justify-center text-center gap-3 bg-[#FAF6F0]/60 dark:bg-white/2">
            <div className="w-12 h-12 rounded-2xl bg-[#FDF3EB] dark:bg-white/5 flex items-center justify-center text-[#C2410C] dark:text-slate-400">
              <FileText className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#1C1510] dark:text-slate-200">No resume uploaded</p>
              <p className="text-xs text-[#5C544E] dark:text-slate-500 mt-0.5">PDF only, max 5MB</p>
            </div>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploadMutation.isPending}
              className="px-5 py-2.5 rounded-xl mt-2 bg-[#C2410C] hover:bg-[#A83204] focus:ring-2 focus:ring-[#C2410C]/20 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition shadow-sm cursor-pointer disabled:opacity-50"
            >
              {uploadMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              Upload Resume (PDF)
            </button>
          </div>
        )}

        <input ref={fileRef} type="file" accept=".pdf" onChange={handleFileChange} className="hidden" />
      </div>

      {/* Edit Profile Modal */}
      {isEditing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-[#1C1510] dark:text-white">Edit Profile</h3>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="p-1.5 rounded-lg text-[#5C544E] hover:bg-[#FAF6F0] dark:text-slate-400 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <FormError error={editError} />

            <form onSubmit={handleProfileSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#5C544E] dark:text-slate-400 mb-1">
                  Branch
                </label>
                <input
                  type="text"
                  value={formState.branch}
                  onChange={(e) => setFormState((s) => ({ ...s, branch: e.target.value }))}
                  placeholder="e.g. Computer Science & Engineering"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white focus:outline-none focus:border-[#C2410C]"
                />
                <FormError error={editError} field="branch" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#5C544E] dark:text-slate-400 mb-1">
                    Batch
                  </label>
                  <input
                    type="text"
                    value={formState.batch}
                    onChange={(e) => setFormState((s) => ({ ...s, batch: e.target.value }))}
                    placeholder="e.g. 2026"
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white focus:outline-none focus:border-[#C2410C]"
                  />
                  <FormError error={editError} field="batch" />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#5C544E] dark:text-slate-400 mb-1">
                    Enrollment No.
                  </label>
                  <input
                    type="text"
                    value={formState.enrollmentNumber}
                    onChange={(e) => setFormState((s) => ({ ...s, enrollmentNumber: e.target.value }))}
                    placeholder="e.g. CS2026042"
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white focus:outline-none focus:border-[#C2410C]"
                  />
                  <FormError error={editError} field="enrollmentNumber" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C544E] dark:text-slate-400 mb-1">
                  Target Role
                </label>
                <input
                  type="text"
                  value={formState.targetRole}
                  onChange={(e) => setFormState((s) => ({ ...s, targetRole: e.target.value }))}
                  placeholder="e.g. Full Stack / SDE-1"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white focus:outline-none focus:border-[#C2410C]"
                />
                <FormError error={editError} field="targetRole" />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-4 py-2 rounded-xl text-sm font-medium border border-[#E5E1D8] dark:border-white/10 text-[#5C544E] dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updateProfileMutation.isPending}
                  className="px-5 py-2 rounded-xl text-sm font-semibold bg-[#C2410C] hover:bg-[#A83204] text-white inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {updateProfileMutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
