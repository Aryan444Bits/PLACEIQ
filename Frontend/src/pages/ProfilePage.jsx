import { useState, useRef, useEffect } from 'react';
import {
  Upload,
  Trash2,
  Download,
  FileText,
  Loader2,
  X,
  Sparkles,
  CheckCircle2,
  Clock,
  XCircle,
  ExternalLink,
} from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { studentServiceApi } from '../api/student.api';
import { normalizeApiError } from '../lib/api';
import { isDevToken } from '../lib/tokens';
import { useAuth } from '../context/AuthContext';
import FormError from '../components/common/FormError';
import { cn } from '../lib/utils';

const ALLOWED_BRANCHES = ['CSE', 'IT', 'ECE', 'EEE', 'ME', 'CE', 'OTHER'];

const DEV_FALLBACK_PROFILE = {
  branch: 'CSE',
  batch: 2026,
  enrollmentNumber: 'CS2026042',
  targetRole: 'Full Stack / SDE-1',
  placementStatus: 'Eligible & Verified',
  verified: 'verified',
  cgpa: 8.6,
  skills: [
    { name: 'React', category: 'frontend', proficiency: 'advanced' },
    { name: 'Node.js', category: 'backend', proficiency: 'intermediate' },
    { name: 'MongoDB', category: 'database', proficiency: 'intermediate' },
  ],
  socialProfiles: {
    github: 'https://github.com/alexjohnson',
    linkedin: 'https://linkedin.com/in/alexjohnson',
    leetcode: 'https://leetcode.com/alexjohnson',
    portfolio: '',
  },
  academicHistory: {
    tenthPercentage: 92.4,
    twelfthPercentage: 90.8,
    activeBacklogs: 0,
  },
};

const DEV_FALLBACK_RESUME = {
  fileName: 'Alex_Johnson_Resume_2026.pdf',
  fileSize: 284120,
  uploadDate: new Date().toISOString(),
  fileUrl: '#',
};

const EMPTY_EXTRACTED = {
  personal: { fullName: null, email: null, phone: null },
  education: [],
  skills: {
    technicalSkills: [],
    programmingLanguages: [],
    frameworks: [],
    databases: [],
    tools: [],
  },
  projects: [],
  internships: [],
  workExperience: [],
  certifications: [],
};

function VerificationBadge({ status }) {
  const normalized =
    status === true ? 'verified' : status === false ? 'pending' : status || 'pending';

  if (normalized === 'verified') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30">
        <CheckCircle2 className="w-3.5 h-3.5" />
        Verified
      </span>
    );
  }
  if (normalized === 'rejected') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-[#B91C1C] border border-rose-200 dark:bg-rose-500/15 dark:text-rose-400 dark:border-rose-500/30">
        <XCircle className="w-3.5 h-3.5" />
        Rejected
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FEF6E9] text-[#D97706] border border-[#F9E1B8] dark:bg-[#F59E0B]/15 dark:text-[#F59E0B] dark:border-[#F59E0B]/30">
      <Clock className="w-3.5 h-3.5" />
      Pending
    </span>
  );
}

function ParsingStatusBadge({ status }) {
  const styles = {
    completed:
      'bg-[#FDF3EB] text-[#C2410C] border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30',
    processing:
      'bg-[#FEF6E9] text-[#D97706] border-[#F9E1B8] dark:bg-[#F59E0B]/15 dark:text-[#F59E0B] dark:border-[#F59E0B]/30',
    failed:
      'bg-rose-50 text-[#B91C1C] border-rose-200 dark:bg-rose-500/15 dark:text-rose-400 dark:border-rose-500/30',
    pending:
      'bg-[#F4F3F1] text-[#5C544E] border-[#E5E3DF] dark:bg-white/[0.06] dark:text-zinc-300 dark:border-white/10',
  };
  const label = status ? status.charAt(0).toUpperCase() + status.slice(1) : 'Pending';
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border capitalize',
        styles[status] || styles.pending
      )}
    >
      {label}
    </span>
  );
}

const inputCls =
  'w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white focus:outline-none focus:border-[#C2410C] dark:focus:border-[#22C55E]';

export default function ProfilePage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const fileRef = useRef(null);
  const [uploadError, setUploadError] = useState('');
  const isDevBypass =
    typeof window !== 'undefined' && isDevToken(localStorage.getItem('cs_token'));

  const [devProfile, setDevProfile] = useState(DEV_FALLBACK_PROFILE);
  const [devResume, setDevResume] = useState(DEV_FALLBACK_RESUME);
  const [isEditing, setIsEditing] = useState(false);
  const [editError, setEditError] = useState(null);
  const [parseError, setParseError] = useState('');
  const [confirmMessage, setConfirmMessage] = useState('');
  const [editedExtracted, setEditedExtracted] = useState(EMPTY_EXTRACTED);

  const [formState, setFormState] = useState({
    branch: 'CSE',
    batch: '',
    enrollmentNumber: '',
    targetRole: '',
    cgpa: '',
    skillsText: '',
    github: '',
    linkedin: '',
    leetcode: '',
    portfolio: '',
    tenthPercentage: '',
    twelfthPercentage: '',
    activeBacklogs: '0',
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

  const { data: parsedResume, isLoading: parsedLoading } = useQuery({
    queryKey: ['parsed-resume'],
    queryFn: () => studentServiceApi.getParsedResume(),
    enabled: !isDevBypass && Boolean(resume),
    retry: false,
  });

  useEffect(() => {
    if (parsedResume?.extracted) {
      setEditedExtracted({
        ...EMPTY_EXTRACTED,
        ...parsedResume.extracted,
        skills: {
          ...EMPTY_EXTRACTED.skills,
          ...(parsedResume.extracted.skills || {}),
        },
        education: Array.isArray(parsedResume.extracted.education)
          ? parsedResume.extracted.education
          : [],
        projects: Array.isArray(parsedResume.extracted.projects)
          ? parsedResume.extracted.projects
          : [],
        internships: Array.isArray(parsedResume.extracted.internships)
          ? parsedResume.extracted.internships
          : [],
        workExperience: Array.isArray(parsedResume.extracted.workExperience)
          ? parsedResume.extracted.workExperience
          : [],
        certifications: Array.isArray(parsedResume.extracted.certifications)
          ? parsedResume.extracted.certifications
          : [],
      });
    }
  }, [parsedResume]);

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
      qc.invalidateQueries({ queryKey: ['parsed-resume'] });
      setUploadError('');
      setConfirmMessage('');
    },
    onError: (err) =>
      setUploadError((err.normalized || normalizeApiError(err)).message || 'Upload failed'),
  });

  const deleteMutation = useMutation({
    mutationFn: () => {
      if (isDevBypass) {
        setDevResume(null);
        return Promise.resolve();
      }
      return studentServiceApi.deleteResume();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['resume'] });
      qc.invalidateQueries({ queryKey: ['parsed-resume'] });
    },
  });

  const parseMutation = useMutation({
    mutationFn: () => studentServiceApi.parseResume(),
    onSuccess: () => {
      setParseError('');
      setConfirmMessage('');
      qc.invalidateQueries({ queryKey: ['parsed-resume'] });
    },
    onError: (err) =>
      setParseError((err.normalized || normalizeApiError(err)).message || 'Failed to parse resume.'),
  });

  const confirmMutation = useMutation({
    mutationFn: (payload) => studentServiceApi.confirmParsedResume(payload),
    onSuccess: () => {
      setParseError('');
      setConfirmMessage('Resume data confirmed and saved to your profile.');
      qc.invalidateQueries({ queryKey: ['parsed-resume'] });
      qc.invalidateQueries({ queryKey: ['profile'] });
    },
    onError: (err) =>
      setParseError((err.normalized || normalizeApiError(err)).message || 'Failed to confirm resume data.'),
  });

  const openEditModal = () => {
    const branchVal = ALLOWED_BRANCHES.includes(profile?.branch) ? profile.branch : 'CSE';
    const skillsStr = Array.isArray(profile?.skills)
      ? profile.skills.map((s) => (typeof s === 'string' ? s : s.name)).filter(Boolean).join(', ')
      : '';
    setFormState({
      branch: branchVal,
      batch: profile?.batch ? String(profile.batch) : '',
      enrollmentNumber: profile?.enrollmentNumber || '',
      targetRole: profile?.targetRole || '',
      cgpa: profile?.cgpa !== undefined && profile?.cgpa !== null ? String(profile.cgpa) : '',
      skillsText: skillsStr,
      github: profile?.socialProfiles?.github || '',
      linkedin: profile?.socialProfiles?.linkedin || '',
      leetcode: profile?.socialProfiles?.leetcode || '',
      portfolio: profile?.socialProfiles?.portfolio || '',
      tenthPercentage:
        profile?.academicHistory?.tenthPercentage !== undefined &&
        profile?.academicHistory?.tenthPercentage !== null
          ? String(profile.academicHistory.tenthPercentage)
          : '',
      twelfthPercentage:
        profile?.academicHistory?.twelfthPercentage !== undefined &&
        profile?.academicHistory?.twelfthPercentage !== null
          ? String(profile.academicHistory.twelfthPercentage)
          : '',
      activeBacklogs:
        profile?.academicHistory?.activeBacklogs !== undefined &&
        profile?.academicHistory?.activeBacklogs !== null
          ? String(profile.academicHistory.activeBacklogs)
          : '0',
    });
    setEditError(null);
    setIsEditing(true);
  };

  const handleProfileSubmit = (e) => {
    e.preventDefault();
    const fieldErrors = {};
    if (!ALLOWED_BRANCHES.includes(formState.branch)) {
      fieldErrors.branch = 'Please select a valid branch.';
    }
    if (!formState.batch.trim()) {
      fieldErrors.batch = 'Batch is required.';
    }
    if (formState.cgpa.trim() !== '') {
      const cgpaNum = Number(formState.cgpa);
      if (Number.isNaN(cgpaNum) || cgpaNum < 0 || cgpaNum > 10) {
        fieldErrors.cgpa = 'CGPA must be between 0.0 and 10.0.';
      }
    }
    if (Object.keys(fieldErrors).length > 0) {
      setEditError({ message: 'Please fix the highlighted fields.', fieldErrors });
      return;
    }

    const skills = formState.skillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((name) => ({ name, category: 'other', proficiency: 'intermediate' }));

    const payload = {
      branch: formState.branch,
      batch: Number(formState.batch.trim()),
      enrollmentNumber: formState.enrollmentNumber.trim(),
      targetRole: formState.targetRole.trim(),
      skills,
      socialProfiles: {
        github: formState.github.trim() || null,
        linkedin: formState.linkedin.trim() || null,
        leetcode: formState.leetcode.trim() || null,
        portfolio: formState.portfolio.trim() || null,
      },
      academicHistory: {
        tenthPercentage:
          formState.tenthPercentage.trim() !== '' ? Number(formState.tenthPercentage) : null,
        twelfthPercentage:
          formState.twelfthPercentage.trim() !== '' ? Number(formState.twelfthPercentage) : null,
        activeBacklogs:
          formState.activeBacklogs.trim() !== '' ? Number(formState.activeBacklogs) : 0,
      },
    };

    if (formState.cgpa.trim() !== '') {
      payload.cgpa = Number(formState.cgpa);
    }

    updateProfileMutation.mutate(payload);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    uploadMutation.mutate(file);
    e.target.value = '';
  };

  const formatSize = (bytes) => {
    if (!bytes) return '';
    return bytes < 1024 * 1024
      ? `${(bytes / 1024).toFixed(1)} KB`
      : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const updateSkillCategory = (category, value) => {
    const list = value
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    setEditedExtracted((prev) => ({
      ...prev,
      skills: {
        ...prev.skills,
        [category]: list,
      },
    }));
  };

  const updateArrayField = (section, index, field, value) => {
    setEditedExtracted((prev) => ({
      ...prev,
      [section]: prev[section].map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item
      ),
    }));
  };

  const initials = user?.name
    ? user.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'AJ';

  const socialEntries = [
    ['GitHub', profile?.socialProfiles?.github],
    ['LinkedIn', profile?.socialProfiles?.linkedin],
    ['LeetCode', profile?.socialProfiles?.leetcode],
    ['Portfolio', profile?.socialProfiles?.portfolio],
  ].filter(([, url]) => Boolean(url));

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[#1C1510] dark:text-white">
            Profile &amp; Resume
          </h2>
          <p className="text-sm text-[#5C544E] dark:text-slate-400 mt-1">
            Manage your student credentials and placement resume.
          </p>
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
              <div className="flex items-center gap-2.5 flex-wrap">
                <h3 className="text-xl font-bold tracking-tight text-[#1C1510] dark:text-white">
                  {user?.name || 'Student'}
                </h3>
                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/10 dark:text-[#22C55E] dark:border-transparent capitalize">
                  {user?.role || 'Student'}
                </span>
                {profile && <VerificationBadge status={profile.verified} />}
              </div>
              <p className="text-sm text-[#5C544E] dark:text-slate-400 mt-0.5">
                {user?.email || 'student@placeiq.ai'}
              </p>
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
          <div className="mt-6 pt-6 border-t border-[#E5E1D8]/60 dark:border-white/5 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {[
                ['Branch', profile.branch || '—'],
                ['Batch', profile.batch || '—'],
                ['CGPA', profile.cgpa !== undefined && profile.cgpa !== null ? profile.cgpa : '—'],
                ['Enrollment No.', profile.enrollmentNumber || '—'],
                ['Target Role', profile.targetRole || '—'],
                ['Placement Status', profile.placementStatus || '—'],
                [
                  '10th / 12th %',
                  `${profile.academicHistory?.tenthPercentage ?? '—'}% / ${
                    profile.academicHistory?.twelfthPercentage ?? '—'
                  }%`,
                ],
                [
                  'Active Backlogs',
                  profile.academicHistory?.activeBacklogs ?? 0,
                ],
              ].map(([k, v]) => (
                <div
                  key={k}
                  className="p-3.5 rounded-xl bg-[#FAF6F0] dark:bg-white/5 border border-[#E5E1D8]/60 dark:border-white/5"
                >
                  <p className="text-[#5C544E] dark:text-slate-400 text-xs font-medium mb-1">{k}</p>
                  <p className="font-semibold text-sm text-[#1C1510] dark:text-white">{v}</p>
                </div>
              ))}
              <div className="p-3.5 rounded-xl bg-[#FAF6F0] dark:bg-white/5 border border-[#E5E1D8]/60 dark:border-white/5">
                <p className="text-[#5C544E] dark:text-slate-400 text-xs font-medium mb-1">
                  Profile Verification
                </p>
                <VerificationBadge status={profile.verified} />
              </div>
            </div>

            {Array.isArray(profile.skills) && profile.skills.length > 0 && (
              <div>
                <p className="text-xs font-medium text-[#5C544E] dark:text-slate-400 mb-2">
                  Skills
                </p>
                <div className="flex flex-wrap gap-2">
                  {profile.skills.map((skill, idx) => {
                    const label = typeof skill === 'string' ? skill : skill.name;
                    return (
                      <span
                        key={`${label}-${idx}`}
                        className="px-2.5 py-1 rounded-full text-xs font-medium bg-[#FAF6F0] dark:bg-white/5 border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-zinc-200"
                      >
                        {label}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            {socialEntries.length > 0 && (
              <div>
                <p className="text-xs font-medium text-[#5C544E] dark:text-slate-400 mb-2">
                  Social Profiles
                </p>
                <div className="flex flex-wrap gap-3">
                  {socialEntries.map(([label, url]) => (
                    <a
                      key={label}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-[#FAF6F0] dark:bg-white/5 border border-[#E5E1D8] dark:border-white/10 text-[#C2410C] dark:text-[#22C55E] hover:underline"
                    >
                      {label}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-6 px-4 py-3 rounded-xl bg-[#FAF6F0] dark:bg-white/5 border border-[#E5E1D8] dark:border-white/10 text-sm text-[#5C544E] dark:text-slate-400 flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#D97706] dark:bg-[#F59E0B] shrink-0" />
            <span>Profile not set up yet. Click Edit Profile to configure placement details.</span>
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
                  <p className="text-sm font-semibold text-[#1C1510] dark:text-white truncate">
                    {resume.fileName}
                  </p>
                  <p className="text-xs text-[#5C544E] dark:text-slate-400 mt-0.5">
                    {formatSize(resume.fileSize)} • Uploaded{' '}
                    {new Date(resume.uploadDate).toLocaleDateString()}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {resume.fileUrl && resume.fileUrl !== '#' ? (
                  <a
                    href={resume.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    download={resume.fileName || 'resume.pdf'}
                    className="p-2.5 rounded-xl border border-[#E5E1D8] dark:border-white/10 text-[#5C544E] dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-white/10 transition inline-flex items-center justify-center"
                    title="Download"
                  >
                    <Download className="w-4 h-4" />
                  </a>
                ) : (
                  <span
                    className="p-2.5 rounded-xl border border-[#E5E1D8] dark:border-white/10 text-[#5C544E]/50 dark:text-slate-500 inline-flex items-center justify-center cursor-not-allowed"
                    title="Download requires a live resume URL"
                  >
                    <Download className="w-4 h-4" />
                  </span>
                )}
                <button
                  onClick={() => deleteMutation.mutate()}
                  disabled={deleteMutation.isPending}
                  className="p-2.5 rounded-xl border border-rose-200 dark:border-rose-500/20 text-[#B91C1C] hover:bg-rose-50 dark:hover:bg-rose-500/10 transition disabled:opacity-50 cursor-pointer"
                  title="Delete"
                >
                  {deleteMutation.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploadMutation.isPending}
              className="px-5 py-2.5 rounded-xl border border-[#E5E1D8] dark:border-white/10 text-sm font-semibold text-[#1C1510] dark:text-slate-200 hover:bg-[#FAF6F0] dark:hover:bg-white/5 transition inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {uploadMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Upload className="w-4 h-4" />
              )}
              Replace Resume (PDF)
            </button>
          </div>
        ) : (
          <div className="border-2 border-dashed border-[#E5E1D8] dark:border-white/10 rounded-2xl p-10 flex flex-col items-center justify-center text-center gap-3 bg-[#FAF6F0]/60 dark:bg-white/2">
            <div className="w-12 h-12 rounded-2xl bg-[#FDF3EB] dark:bg-white/5 flex items-center justify-center text-[#C2410C] dark:text-slate-400">
              <FileText className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#1C1510] dark:text-slate-200">
                No resume uploaded
              </p>
              <p className="text-xs text-[#5C544E] dark:text-slate-500 mt-0.5">PDF only, max 5MB</p>
            </div>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploadMutation.isPending}
              className="px-5 py-2.5 rounded-xl mt-2 bg-[#C2410C] hover:bg-[#A83204] focus:ring-2 focus:ring-[#C2410C]/20 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition shadow-sm cursor-pointer disabled:opacity-50"
            >
              {uploadMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Upload className="w-4 h-4" />
              )}
              Upload Resume (PDF)
            </button>
          </div>
        )}

        <input
          ref={fileRef}
          type="file"
          accept=".pdf"
          onChange={handleFileChange}
          className="hidden"
        />
      </div>

      {/* Resume AI Verification Card */}
      {resume && (
        <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <Sparkles className="w-5 h-5 text-[#C2410C] dark:text-[#22C55E]" />
                <h3 className="text-lg font-semibold text-[#1C1510] dark:text-white">
                  Resume AI Verification
                </h3>
                <ParsingStatusBadge status={parsedResume?.parsingStatus || 'pending'} />
                {parsedResume?.confirmedAt && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Confirmed {new Date(parsedResume.confirmedAt).toLocaleDateString()}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#5C544E] dark:text-slate-400 mt-1">
                Extract structured skills, education, projects, and experience from your resume and confirm to sync with your profile.
              </p>
            </div>

            {!isDevBypass && (
              <button
                type="button"
                onClick={() => parseMutation.mutate()}
                disabled={
                  parseMutation.isPending || parsedResume?.parsingStatus === 'processing'
                }
                className="px-4 py-2.5 rounded-xl bg-[#C2410C] hover:bg-[#A83204] dark:bg-[#22C55E] dark:text-[#09090B] dark:hover:bg-[#4ADE80] text-white text-sm font-semibold inline-flex items-center gap-2 transition disabled:opacity-50 cursor-pointer shrink-0"
              >
                {parseMutation.isPending || parsedResume?.parsingStatus === 'processing' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                Parse Resume with AI
              </button>
            )}
          </div>

          {parseError && <FormError message={parseError} />}
          {parsedResume?.parsingError && parsedResume?.parsingStatus === 'failed' && (
            <FormError message={parsedResume.parsingError} />
          )}
          {confirmMessage && (
            <div className="rounded-xl bg-[#FDF3EB] dark:bg-[#22C55E]/10 border border-[#FAD3B4] dark:border-[#22C55E]/30 p-3 text-sm text-[#C2410C] dark:text-[#22C55E]">
              {confirmMessage}
            </div>
          )}

          {parsedLoading && !isDevBypass ? (
            <div className="flex items-center gap-2 text-sm text-[#5C544E]">
              <Loader2 className="h-4 w-4 animate-spin text-[#C2410C]" /> Loading parsed data...
            </div>
          ) : parsedResume?.parsingStatus === 'completed' ? (
            <div className="space-y-5 pt-2 border-t border-[#E5E1D8]/60 dark:border-white/5">
              {/* Skills */}
              <div className="space-y-3">
                <h4 className="text-sm font-semibold text-[#1C1510] dark:text-white">
                  Extracted Skills (comma-separated)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    ['technicalSkills', 'Technical Skills'],
                    ['programmingLanguages', 'Programming Languages'],
                    ['frameworks', 'Frameworks'],
                    ['databases', 'Databases'],
                    ['tools', 'Tools'],
                  ].map(([key, label]) => (
                    <div key={key}>
                      <label className="block text-xs font-medium text-[#5C544E] dark:text-slate-400 mb-1">
                        {label}
                      </label>
                      <input
                        type="text"
                        value={(editedExtracted.skills?.[key] || []).join(', ')}
                        onChange={(e) => updateSkillCategory(key, e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Education */}
              {editedExtracted.education.length > 0 && (
                <div className="space-y-2.5">
                  <h4 className="text-sm font-semibold text-[#1C1510] dark:text-white">
                    Education ({editedExtracted.education.length})
                  </h4>
                  <div className="space-y-2.5">
                    {editedExtracted.education.map((edu, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl bg-[#FAF6F0] dark:bg-white/5 border border-[#E5E1D8]/60 dark:border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-2.5"
                      >
                        <input
                          type="text"
                          value={edu.college || ''}
                          onChange={(e) =>
                            updateArrayField('education', idx, 'college', e.target.value)
                          }
                          placeholder="Institution"
                          className={inputCls}
                        />
                        <input
                          type="text"
                          value={edu.degree || ''}
                          onChange={(e) =>
                            updateArrayField('education', idx, 'degree', e.target.value)
                          }
                          placeholder="Degree"
                          className={inputCls}
                        />
                        <input
                          type="text"
                          value={edu.cgpaOrPercentage ?? ''}
                          onChange={(e) =>
                            updateArrayField('education', idx, 'cgpaOrPercentage', e.target.value)
                          }
                          placeholder="CGPA / %"
                          className={inputCls}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Projects */}
              {editedExtracted.projects.length > 0 && (
                <div className="space-y-2.5">
                  <h4 className="text-sm font-semibold text-[#1C1510] dark:text-white">
                    Projects ({editedExtracted.projects.length})
                  </h4>
                  <div className="space-y-2.5">
                    {editedExtracted.projects.map((proj, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl bg-[#FAF6F0] dark:bg-white/5 border border-[#E5E1D8]/60 dark:border-white/10 space-y-2.5"
                      >
                        <input
                          type="text"
                          value={proj.name || ''}
                          onChange={(e) =>
                            updateArrayField('projects', idx, 'name', e.target.value)
                          }
                          placeholder="Project Title"
                          className={inputCls}
                        />
                        <textarea
                          rows={2}
                          value={proj.description || ''}
                          onChange={(e) =>
                            updateArrayField('projects', idx, 'description', e.target.value)
                          }
                          placeholder="Project Description"
                          className={inputCls}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Internships */}
              {editedExtracted.internships.length > 0 && (
                <div className="space-y-2.5">
                  <h4 className="text-sm font-semibold text-[#1C1510] dark:text-white">
                    Internships ({editedExtracted.internships.length})
                  </h4>
                  <div className="space-y-2.5">
                    {editedExtracted.internships.map((intern, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl bg-[#FAF6F0] dark:bg-white/5 border border-[#E5E1D8]/60 dark:border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-2.5"
                      >
                        <input
                          type="text"
                          value={intern.role || ''}
                          onChange={(e) =>
                            updateArrayField('internships', idx, 'role', e.target.value)
                          }
                          placeholder="Role"
                          className={inputCls}
                        />
                        <input
                          type="text"
                          value={intern.organization || ''}
                          onChange={(e) =>
                            updateArrayField('internships', idx, 'organization', e.target.value)
                          }
                          placeholder="Organization"
                          className={inputCls}
                        />
                        <input
                          type="text"
                          value={intern.duration || ''}
                          onChange={(e) =>
                            updateArrayField('internships', idx, 'duration', e.target.value)
                          }
                          placeholder="Duration"
                          className={inputCls}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Work Experience */}
              {editedExtracted.workExperience.length > 0 && (
                <div className="space-y-2.5">
                  <h4 className="text-sm font-semibold text-[#1C1510] dark:text-white">
                    Work Experience ({editedExtracted.workExperience.length})
                  </h4>
                  <div className="space-y-2.5">
                    {editedExtracted.workExperience.map((work, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl bg-[#FAF6F0] dark:bg-white/5 border border-[#E5E1D8]/60 dark:border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-2.5"
                      >
                        <input
                          type="text"
                          value={work.jobTitle || ''}
                          onChange={(e) =>
                            updateArrayField('workExperience', idx, 'jobTitle', e.target.value)
                          }
                          placeholder="Job Title"
                          className={inputCls}
                        />
                        <input
                          type="text"
                          value={work.company || ''}
                          onChange={(e) =>
                            updateArrayField('workExperience', idx, 'company', e.target.value)
                          }
                          placeholder="Company"
                          className={inputCls}
                        />
                        <input
                          type="text"
                          value={work.duration || ''}
                          onChange={(e) =>
                            updateArrayField('workExperience', idx, 'duration', e.target.value)
                          }
                          placeholder="Duration"
                          className={inputCls}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Certifications */}
              {editedExtracted.certifications.length > 0 && (
                <div className="space-y-2.5">
                  <h4 className="text-sm font-semibold text-[#1C1510] dark:text-white">
                    Certifications ({editedExtracted.certifications.length})
                  </h4>
                  <div className="space-y-2.5">
                    {editedExtracted.certifications.map((cert, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl bg-[#FAF6F0] dark:bg-white/5 border border-[#E5E1D8]/60 dark:border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                      >
                        <input
                          type="text"
                          value={cert.name || ''}
                          onChange={(e) =>
                            updateArrayField('certifications', idx, 'name', e.target.value)
                          }
                          placeholder="Certification Name"
                          className={inputCls}
                        />
                        <input
                          type="text"
                          value={cert.issuingOrganization || ''}
                          onChange={(e) =>
                            updateArrayField(
                              'certifications',
                              idx,
                              'issuingOrganization',
                              e.target.value
                            )
                          }
                          placeholder="Issuing Organization"
                          className={inputCls}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => confirmMutation.mutate({ extracted: editedExtracted })}
                  disabled={confirmMutation.isPending}
                  className="px-5 py-2.5 rounded-xl bg-[#C2410C] hover:bg-[#A83204] dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 text-white text-sm font-semibold inline-flex items-center gap-2 transition disabled:opacity-50 cursor-pointer"
                >
                  {confirmMutation.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  Confirm &amp; Save to Profile
                </button>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* Edit Profile Modal */}
      {isEditing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-xl space-y-4 my-8">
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
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#5C544E] dark:text-slate-400 mb-1">
                    Branch
                  </label>
                  <select
                    value={formState.branch}
                    onChange={(e) => setFormState((s) => ({ ...s, branch: e.target.value }))}
                    className={inputCls}
                  >
                    {ALLOWED_BRANCHES.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                  <FormError error={editError} field="branch" />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#5C544E] dark:text-slate-400 mb-1">
                    Batch
                  </label>
                  <input
                    type="number"
                    min={2000}
                    max={2100}
                    value={formState.batch}
                    onChange={(e) => setFormState((s) => ({ ...s, batch: e.target.value }))}
                    placeholder="e.g. 2026"
                    className={inputCls}
                  />
                  <FormError error={editError} field="batch" />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#5C544E] dark:text-slate-400 mb-1">
                    CGPA (0 - 10)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    max={10}
                    value={formState.cgpa}
                    onChange={(e) => setFormState((s) => ({ ...s, cgpa: e.target.value }))}
                    placeholder="e.g. 8.5"
                    className={inputCls}
                  />
                  <FormError error={editError} field="cgpa" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#5C544E] dark:text-slate-400 mb-1">
                    Enrollment No.
                  </label>
                  <input
                    type="text"
                    value={formState.enrollmentNumber}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, enrollmentNumber: e.target.value }))
                    }
                    placeholder="e.g. CS2026042"
                    className={inputCls}
                  />
                  <FormError error={editError} field="enrollmentNumber" />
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
                    className={inputCls}
                  />
                  <FormError error={editError} field="targetRole" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C544E] dark:text-slate-400 mb-1">
                  Skills (comma-separated)
                </label>
                <input
                  type="text"
                  value={formState.skillsText}
                  onChange={(e) => setFormState((s) => ({ ...s, skillsText: e.target.value }))}
                  placeholder="e.g. React, Node.js, MongoDB, Python"
                  className={inputCls}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#5C544E] dark:text-slate-400 mb-1">
                    10th Percentage
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    max={100}
                    value={formState.tenthPercentage}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, tenthPercentage: e.target.value }))
                    }
                    placeholder="e.g. 92.5"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C544E] dark:text-slate-400 mb-1">
                    12th Percentage
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    max={100}
                    value={formState.twelfthPercentage}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, twelfthPercentage: e.target.value }))
                    }
                    placeholder="e.g. 90.0"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C544E] dark:text-slate-400 mb-1">
                    Active Backlogs
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={formState.activeBacklogs}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, activeBacklogs: e.target.value }))
                    }
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#5C544E] dark:text-slate-400 mb-1">
                    GitHub URL
                  </label>
                  <input
                    type="url"
                    value={formState.github}
                    onChange={(e) => setFormState((s) => ({ ...s, github: e.target.value }))}
                    placeholder="https://github.com/username"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C544E] dark:text-slate-400 mb-1">
                    LinkedIn URL
                  </label>
                  <input
                    type="url"
                    value={formState.linkedin}
                    onChange={(e) => setFormState((s) => ({ ...s, linkedin: e.target.value }))}
                    placeholder="https://linkedin.com/in/username"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C544E] dark:text-slate-400 mb-1">
                    LeetCode URL
                  </label>
                  <input
                    type="url"
                    value={formState.leetcode}
                    onChange={(e) => setFormState((s) => ({ ...s, leetcode: e.target.value }))}
                    placeholder="https://leetcode.com/username"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C544E] dark:text-slate-400 mb-1">
                    Portfolio URL
                  </label>
                  <input
                    type="url"
                    value={formState.portfolio}
                    onChange={(e) => setFormState((s) => ({ ...s, portfolio: e.target.value }))}
                    placeholder="https://yourportfolio.dev"
                    className={inputCls}
                  />
                </div>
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
                  {updateProfileMutation.isPending && (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  )}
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
