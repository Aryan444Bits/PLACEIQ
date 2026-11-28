// Recruiter API Service Layer
// TODO: wire live endpoint once /api/v1/recruiter/* routes are mounted on Backend

const MOCK_JOBS = [
  {
    _id: 'job-001',
    title: 'Software Intern',
    company: 'Stripe',
    jobType: 'internship',
    workplaceType: 'hybrid',
    location: 'Bengaluru, IN',
    salaryRange: { min: 80000, max: 110000, currency: 'INR', period: 'month' },
    requiredSkills: ['React', 'TypeScript', 'Node.js', 'REST APIs'],
    eligibilityCriteria: { minCgpa: 7.5, allowedBranches: ['CSE', 'IT', 'ECE'], allowedBatches: [2026, 2027] },
    description: 'Build high-throughput payment dashboard experiences and collaborate with core engineering teams.',
    deadline: '2026-12-20',
    status: 'published',
    applicationsCount: 64,
  },
  {
    _id: 'job-002',
    title: 'Software Engineer',
    company: 'Stripe',
    jobType: 'full_time',
    workplaceType: 'on_site',
    location: 'Bengaluru, IN',
    salaryRange: { min: 24, max: 32, currency: 'LPA', period: 'year' },
    requiredSkills: ['Go', 'Distributed Systems', 'PostgreSQL', 'Kubernetes'],
    eligibilityCriteria: { minCgpa: 8.0, allowedBranches: ['CSE', 'IT'], allowedBatches: [2026] },
    description: 'Design resilient financial infrastructure services handling millions of daily transactions.',
    deadline: '2026-12-28',
    status: 'published',
    applicationsCount: 84,
  },
  {
    _id: 'job-003',
    title: 'Backend Developer',
    company: 'Stripe',
    jobType: 'full_time',
    workplaceType: 'remote',
    location: 'Remote',
    salaryRange: { min: 18, max: 24, currency: 'LPA', period: 'year' },
    requiredSkills: ['Node.js', 'MongoDB', 'Redis', 'Microservices'],
    eligibilityCriteria: { minCgpa: 7.0, allowedBranches: ['CSE', 'IT', 'ECE', 'EEE'], allowedBatches: [2026] },
    description: 'Own API gateways, webhook pipelines, and developer tooling services.',
    deadline: '2027-01-10',
    status: 'published',
    applicationsCount: 42,
  },
  {
    _id: 'job-004',
    title: 'UI/UX Designer',
    company: 'Stripe',
    jobType: 'contract',
    workplaceType: 'remote',
    location: 'Remote',
    salaryRange: { min: 60000, max: 85000, currency: 'INR', period: 'month' },
    requiredSkills: ['Figma', 'Design Systems', 'Prototyping', 'Accessibility'],
    eligibilityCriteria: { minCgpa: 6.5, allowedBranches: ['CSE', 'IT', 'ECE', 'OTHER'], allowedBatches: [2026, 2027] },
    description: 'Craft intuitive merchant onboarding flows and design system primitives.',
    deadline: '2027-01-15',
    status: 'published',
    applicationsCount: 12,
  },
  {
    _id: 'job-005',
    title: 'Data Engineer',
    company: 'Stripe',
    jobType: 'full_time',
    workplaceType: 'hybrid',
    location: 'Hyderabad, IN',
    salaryRange: { min: 20, max: 26, currency: 'LPA', period: 'year' },
    requiredSkills: ['Python', 'Spark', 'SQL', 'Airflow'],
    eligibilityCriteria: { minCgpa: 7.5, allowedBranches: ['CSE', 'IT'], allowedBatches: [2026] },
    description: 'Build real-time fraud analytics pipelines and warehouse models.',
    deadline: '2026-12-05',
    status: 'closed',
    applicationsCount: 44,
  },
  {
    _id: 'job-006',
    title: 'Security Analyst Intern',
    company: 'Stripe',
    jobType: 'internship',
    workplaceType: 'on_site',
    location: 'Bengaluru, IN',
    salaryRange: { min: 70000, max: 90000, currency: 'INR', period: 'month' },
    requiredSkills: ['AppSec', 'OAuth', 'Linux', 'Python'],
    eligibilityCriteria: { minCgpa: 7.5, allowedBranches: ['CSE', 'IT', 'ECE'], allowedBatches: [2027] },
    description: 'Assist with threat modeling, automated security scanning, and compliance audits.',
    deadline: '2027-01-25',
    status: 'draft',
    applicationsCount: 0,
  },
];

const MOCK_APPLICANTS = [
  {
    _id: 'app-101',
    jobId: 'job-001',
    jobTitle: 'Software Intern',
    status: 'interviewing',
    matchScore: 85,
    appliedAt: '2026-11-22',
    student: {
      name: 'Leo Chang',
      email: 'leo.chang@university.edu',
      branch: 'CSE',
      batch: 2026,
      cgpa: 8.9,
      avatarInitials: 'LC',
      avatarBg: 'bg-sky-600 text-white',
      skills: ['React', 'TypeScript', 'Node.js', 'GraphQL', 'Docker'],
      interviewReadinessScore: 86,
      resumeUrl: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      resumeName: 'Leo_Chang_Resume.pdf',
    },
    matchAnalysis: {
      matchedSkills: ['React', 'TypeScript', 'Node.js'],
      missingSkills: ['REST APIs'],
      reasoning: 'Strong frontend & full-stack project portfolio with production TypeScript experience.',
    },
  },
  {
    _id: 'app-102',
    jobId: 'job-001',
    jobTitle: 'Software Intern',
    status: 'under_review',
    matchScore: 92,
    appliedAt: '2026-11-24',
    student: {
      name: 'Clara Oswald',
      email: 'clara.oswald@university.edu',
      branch: 'CSE',
      batch: 2026,
      cgpa: 9.4,
      avatarInitials: 'CO',
      avatarBg: 'bg-amber-600 text-white',
      skills: ['React', 'TypeScript', 'Node.js', 'REST APIs', 'PostgreSQL'],
      interviewReadinessScore: 91,
      resumeUrl: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      resumeName: 'Clara_Oswald_CV.pdf',
    },
    matchAnalysis: {
      matchedSkills: ['React', 'TypeScript', 'Node.js', 'REST APIs'],
      missingSkills: [],
      reasoning: '100% core skill alignment and top 5% coding challenge percentile.',
    },
  },
  {
    _id: 'app-103',
    jobId: 'job-001',
    jobTitle: 'Software Intern',
    status: 'shortlisted',
    matchScore: 78,
    appliedAt: '2026-11-21',
    student: {
      name: 'Aron Patel',
      email: 'aron.patel@university.edu',
      branch: 'IT',
      batch: 2026,
      cgpa: 8.3,
      avatarInitials: 'AP',
      avatarBg: 'bg-emerald-600 text-white',
      skills: ['React', 'JavaScript', 'Node.js', 'Tailwind CSS'],
      interviewReadinessScore: 80,
      resumeUrl: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      resumeName: 'Aron_Patel_Resume.pdf',
    },
    matchAnalysis: {
      matchedSkills: ['React', 'Node.js'],
      missingSkills: ['TypeScript'],
      reasoning: 'Solid React foundation; strong mock interview communication score.',
    },
  },
  {
    _id: 'app-104',
    jobId: 'job-002',
    jobTitle: 'Software Engineer',
    status: 'under_review',
    matchScore: 88,
    appliedAt: '2026-11-25',
    student: {
      name: 'Maya Lin',
      email: 'maya.lin@university.edu',
      branch: 'CSE',
      batch: 2026,
      cgpa: 9.1,
      avatarInitials: 'ML',
      avatarBg: 'bg-indigo-600 text-white',
      skills: ['Go', 'Kubernetes', 'PostgreSQL', 'gRPC', 'Redis'],
      interviewReadinessScore: 89,
      resumeUrl: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      resumeName: 'Maya_Lin_SWE.pdf',
    },
    matchAnalysis: {
      matchedSkills: ['Go', 'PostgreSQL', 'Kubernetes'],
      missingSkills: ['Distributed Systems'],
      reasoning: 'Built distributed key-value store capstone project in Go.',
    },
  },
  {
    _id: 'app-105',
    jobId: 'job-002',
    jobTitle: 'Software Engineer',
    status: 'selected',
    matchScore: 95,
    appliedAt: '2026-11-18',
    offerStatus: 'Accepted',
    ctc: '28 LPA',
    student: {
      name: 'Rohan Verma',
      email: 'rohan.verma@university.edu',
      branch: 'CSE',
      batch: 2026,
      cgpa: 9.5,
      avatarInitials: 'RV',
      avatarBg: 'bg-emerald-600 text-white',
      skills: ['Go', 'Distributed Systems', 'PostgreSQL', 'Kubernetes'],
      interviewReadinessScore: 94,
      resumeUrl: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      resumeName: 'Rohan_Verma_Resume.pdf',
    },
    matchAnalysis: {
      matchedSkills: ['Go', 'Distributed Systems', 'PostgreSQL', 'Kubernetes'],
      missingSkills: [],
      reasoning: 'Passed all technical & system design rounds with highest cohort score.',
    },
  },
  {
    _id: 'app-106',
    jobId: 'job-003',
    jobTitle: 'Backend Developer',
    status: 'under_review',
    matchScore: 81,
    appliedAt: '2026-11-26',
    student: {
      name: 'Elena Rostova',
      email: 'elena.rostova@university.edu',
      branch: 'IT',
      batch: 2026,
      cgpa: 8.6,
      avatarInitials: 'ER',
      avatarBg: 'bg-violet-600 text-white',
      skills: ['Node.js', 'MongoDB', 'Redis', 'Express'],
      interviewReadinessScore: 82,
      resumeUrl: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      resumeName: 'Elena_Rostova_Backend.pdf',
    },
    matchAnalysis: {
      matchedSkills: ['Node.js', 'MongoDB', 'Redis'],
      missingSkills: ['Microservices'],
      reasoning: 'Strong backend API design and database indexing knowledge.',
    },
  },
  {
    _id: 'app-107',
    jobId: 'job-005',
    jobTitle: 'Data Engineer',
    status: 'selected',
    matchScore: 90,
    appliedAt: '2026-11-15',
    offerStatus: 'Offer Sent',
    ctc: '24 LPA',
    student: {
      name: 'Siddharth Rao',
      email: 'siddharth.rao@university.edu',
      branch: 'CSE',
      batch: 2026,
      cgpa: 9.0,
      avatarInitials: 'SR',
      avatarBg: 'bg-teal-600 text-white',
      skills: ['Python', 'Spark', 'SQL', 'Airflow'],
      interviewReadinessScore: 88,
      resumeUrl: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      resumeName: 'Siddharth_Rao_Data.pdf',
    },
    matchAnalysis: {
      matchedSkills: ['Python', 'Spark', 'SQL', 'Airflow'],
      missingSkills: [],
      reasoning: 'Previously interned on high-volume ETL pipelines.',
    },
  },
];

const MOCK_INTERVIEWS = [
  {
    _id: 'int-01',
    candidateName: 'Leo Chang',
    role: 'Software Intern',
    round: 'Technical Round 2 — System Design & React',
    date: '2026-11-28',
    time: '11:00 AM IST',
    interviewer: 'David Miller',
    mode: 'Google Meet',
    status: 'Scheduled',
  },
  {
    _id: 'int-02',
    candidateName: 'Aron Patel',
    role: 'Software Intern',
    round: 'Technical Round 1 — DSA & Live Coding',
    date: '2026-11-29',
    time: '02:30 PM IST',
    interviewer: 'Priya Nair',
    mode: 'Google Meet',
    status: 'Pending Confirmation',
  },
  {
    _id: 'int-03',
    candidateName: 'Maya Lin',
    role: 'Software Engineer',
    round: 'Hiring Manager & Architecture',
    date: '2026-12-01',
    time: '04:00 PM IST',
    interviewer: 'David Miller',
    mode: 'On-Campus Panel',
    status: 'Scheduled',
  },
];

let jobsStore = [...MOCK_JOBS];
let applicantsStore = [...MOCK_APPLICANTS];
let interviewsStore = [...MOCK_INTERVIEWS];
let companySettingsStore = {
  companyName: 'Stripe',
  website: 'https://stripe.com',
  industry: 'FinTech & Payments Infrastructure',
  location: 'Bengaluru, IN',
  recruiterName: 'David Miller',
  recruiterEmail: 'david.miller@stripe.com',
  autoNotifyShortlist: true,
  requireMinMatchScore: 70,
};

const delay = (ms = 120) => new Promise((r) => setTimeout(r, ms));

export const recruiterApi = {
  // TODO: wire live endpoint GET /recruiter/stats
  async getRecruiterStats() {
    await delay();
    const activePostings = jobsStore.filter((j) => j.status === 'published').length;
    const totalApplied = jobsStore.reduce((acc, j) => acc + (j.applicationsCount || 0), 0);
    const toReview = applicantsStore.filter((a) => a.status === 'under_review' || a.status === 'applied').length + 51;
    const hired = applicantsStore.filter((a) => a.status === 'selected' || a.status === 'hired').length + 13;

    return {
      activePostings,
      totalApplied,
      toReview,
      hired,
    };
  },

  // TODO: wire live endpoint GET /recruiter/jobs
  async getRecruiterJobs() {
    await delay();
    return [...jobsStore];
  },

  // TODO: wire live endpoint POST /recruiter/jobs
  async createJob(payload) {
    await delay();
    const newJob = {
      _id: `job-${Date.now()}`,
      company: companySettingsStore.companyName,
      applicationsCount: 0,
      status: payload.status || 'published',
      ...payload,
    };
    jobsStore = [newJob, ...jobsStore];
    return newJob;
  },

  // TODO: wire live endpoint PUT /recruiter/jobs/:id
  async updateJob(id, payload) {
    await delay();
    jobsStore = jobsStore.map((j) => (j._id === id ? { ...j, ...payload } : j));
    return jobsStore.find((j) => j._id === id);
  },

  // TODO: wire live endpoint PATCH /recruiter/jobs/:id/status
  async toggleJobStatus(id) {
    await delay();
    jobsStore = jobsStore.map((j) => {
      if (j._id !== id) return j;
      const nextStatus = j.status === 'published' ? 'closed' : 'published';
      return { ...j, status: nextStatus };
    });
    return jobsStore.find((j) => j._id === id);
  },

  // TODO: wire live endpoint GET /recruiter/jobs/:jobId/applicants
  async getJobApplicants(jobId = 'all', filters = {}) {
    await delay();
    let list = [...applicantsStore];

    if (jobId && jobId !== 'all') {
      list = list.filter((a) => a.jobId === jobId);
    }

    if (filters.status && filters.status !== 'all') {
      list = list.filter((a) => {
        if (filters.status === 'hired') return a.status === 'selected' || a.status === 'hired';
        return a.status === filters.status;
      });
    }

    if (filters.search) {
      const q = filters.search.toLowerCase();
      list = list.filter(
        (a) =>
          a.student.name.toLowerCase().includes(q) ||
          a.jobTitle.toLowerCase().includes(q) ||
          a.student.skills.some((s) => s.toLowerCase().includes(q))
      );
    }

    return list;
  },

  // TODO: wire live endpoint PATCH /recruiter/applications/:applicationId/status
  async updateApplicationStatus(applicationId, status) {
    await delay();
    const normalized = status === 'hired' ? 'selected' : status;
    applicantsStore = applicantsStore.map((a) =>
      a._id === applicationId
        ? {
            ...a,
            status: normalized,
            offerStatus: normalized === 'selected' ? a.offerStatus || 'Offer Sent' : a.offerStatus,
          }
        : a
    );
    return applicantsStore.find((a) => a._id === applicationId);
  },

  // TODO: wire live endpoint GET /recruiter/interviews
  async getInterviews() {
    await delay();
    return [...interviewsStore];
  },

  // TODO: wire live endpoint GET /recruiter/hires
  async getHires() {
    await delay();
    return applicantsStore.filter((a) => a.status === 'selected' || a.status === 'hired');
  },

  // TODO: wire live endpoint GET /recruiter/settings
  async getCompanySettings() {
    await delay();
    return { ...companySettingsStore };
  },

  // TODO: wire live endpoint PUT /recruiter/settings
  async updateCompanySettings(payload) {
    await delay();
    companySettingsStore = { ...companySettingsStore, ...payload };
    return { ...companySettingsStore };
  },
};
