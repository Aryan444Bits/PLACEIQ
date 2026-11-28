// Placement Coordinator API Service Layer
// TODO: wire live endpoint once /api/v1/coordinator/* routes are mounted on Backend

const MOCK_DRIVES = [
  {
    _id: 'drv-001',
    companyId: 'comp-001',
    companyName: 'Vercel',
    title: 'Vercel Drive',
    roleTitle: 'Frontend Engineer',
    phase: 'Phase 2',
    status: 'Ongoing',
    registeredCount: 324,
    shortlistedCount: 35,
    ctc: '26 LPA',
    deadline: '2026-12-12',
    eligibility: { minCgpa: 7.5, allowedBranches: ['CSE', 'IT', 'ECE'], maxBacklogs: 0 },
    description: 'Campus recruitment drive for Frontend & Full-Stack platform engineering roles.',
  },
  {
    _id: 'drv-002',
    companyId: 'comp-002',
    companyName: 'Stripe',
    title: 'Stripe SWE',
    roleTitle: 'Software Engineer',
    phase: 'Round 1',
    status: 'Starting Tomorrow',
    registeredCount: 448,
    shortlistedCount: 13,
    ctc: '32 LPA',
    deadline: '2026-12-18',
    eligibility: { minCgpa: 8.0, allowedBranches: ['CSE', 'IT'], maxBacklogs: 0 },
    description: 'Core payments infrastructure hiring drive with live coding and architecture rounds.',
  },
  {
    _id: 'drv-003',
    companyId: 'comp-003',
    companyName: 'Supabase',
    title: 'Supabase',
    roleTitle: 'Backend Engineer',
    phase: 'Phase 1',
    status: 'Evaluation',
    registeredCount: 158,
    shortlistedCount: 12,
    ctc: '22 LPA',
    deadline: '2026-12-22',
    eligibility: { minCgpa: 7.0, allowedBranches: ['CSE', 'IT', 'ECE'], maxBacklogs: 0 },
    description: 'PostgreSQL, Realtime, and Edge Functions engineering recruitment drive.',
  },
  {
    _id: 'drv-004',
    companyId: 'comp-004',
    companyName: 'PlanetScale',
    title: 'PlanetScale Campus',
    roleTitle: 'Database Reliability Intern',
    phase: 'Final Offers',
    status: 'Completed',
    registeredCount: 210,
    shortlistedCount: 18,
    ctc: '85k/mo',
    deadline: '2026-11-20',
    eligibility: { minCgpa: 7.5, allowedBranches: ['CSE', 'IT'], maxBacklogs: 0 },
    description: 'Database internals and distributed Vitess internship track.',
  },
];

const MOCK_COMPANIES = [
  {
    _id: 'comp-001',
    name: 'Vercel',
    slug: 'vercel',
    industry: 'Cloud & Developer Tools',
    headquarters: 'San Francisco, CA',
    website: 'https://vercel.com',
    recruiterContact: 'recruiting@vercel.com',
    activeDrivesCount: 2,
    totalHires: 14,
    isVerified: true,
  },
  {
    _id: 'comp-002',
    name: 'Stripe',
    slug: 'stripe',
    industry: 'FinTech & Payments',
    headquarters: 'Bengaluru / San Francisco',
    website: 'https://stripe.com',
    recruiterContact: 'david.miller@stripe.com',
    activeDrivesCount: 3,
    totalHires: 19,
    isVerified: true,
  },
  {
    _id: 'comp-003',
    name: 'Supabase',
    slug: 'supabase',
    industry: 'Database & Backend Platform',
    headquarters: 'Remote / Singapore',
    website: 'https://supabase.com',
    recruiterContact: 'talent@supabase.io',
    activeDrivesCount: 1,
    totalHires: 8,
    isVerified: true,
  },
  {
    _id: 'comp-004',
    name: 'PlanetScale',
    slug: 'planetscale',
    industry: 'Data Infrastructure',
    headquarters: 'Mountain View, CA',
    website: 'https://planetscale.com',
    recruiterContact: 'campus@planetscale.com',
    activeDrivesCount: 1,
    totalHires: 6,
    isVerified: true,
  },
  {
    _id: 'comp-005',
    name: 'Railway',
    slug: 'railway',
    industry: 'Cloud Infrastructure',
    headquarters: 'Remote',
    website: 'https://railway.app',
    recruiterContact: 'jobs@railway.app',
    activeDrivesCount: 1,
    totalHires: 4,
    isVerified: false,
  },
];

const MOCK_STUDENTS = [
  {
    _id: 'stu-001',
    name: 'Alex Johnson',
    email: 'alex.johnson@university.edu',
    branch: 'CSE',
    batch: 2026,
    cgpa: 8.9,
    readinessPct: 86,
    resumeStatus: 'Verified',
    avgInterviewScore: 84,
    challengesSolved: 12,
    placementStatus: 'Shortlisted',
    driveAccess: true,
    avatarInitials: 'AJ',
    avatarBg: 'bg-emerald-600 text-white',
  },
  {
    _id: 'stu-002',
    name: 'Taylor Smith',
    email: 'taylor.smith@university.edu',
    branch: 'IT',
    batch: 2026,
    cgpa: 8.2,
    readinessPct: 72,
    resumeStatus: 'Pending',
    avgInterviewScore: 71,
    challengesSolved: 8,
    placementStatus: 'Unplaced',
    driveAccess: true,
    avatarInitials: 'TS',
    avatarBg: 'bg-amber-600 text-white',
  },
  {
    _id: 'stu-003',
    name: 'Clara Oswald',
    email: 'clara.oswald@university.edu',
    branch: 'CSE',
    batch: 2026,
    cgpa: 9.4,
    readinessPct: 94,
    resumeStatus: 'Verified',
    avgInterviewScore: 91,
    challengesSolved: 24,
    placementStatus: 'Placed',
    driveAccess: true,
    avatarInitials: 'CO',
    avatarBg: 'bg-indigo-600 text-white',
  },
  {
    _id: 'stu-004',
    name: 'Leo Chang',
    email: 'leo.chang@university.edu',
    branch: 'ECE',
    batch: 2026,
    cgpa: 8.5,
    readinessPct: 81,
    resumeStatus: 'Verified',
    avgInterviewScore: 78,
    challengesSolved: 15,
    placementStatus: 'Shortlisted',
    driveAccess: true,
    avatarInitials: 'LC',
    avatarBg: 'bg-sky-600 text-white',
  },
  {
    _id: 'stu-005',
    name: 'Priya Sharma',
    email: 'priya.sharma@university.edu',
    branch: 'CSE',
    batch: 2026,
    cgpa: 7.4,
    readinessPct: 64,
    resumeStatus: 'Pending',
    avgInterviewScore: 66,
    challengesSolved: 5,
    placementStatus: 'Unplaced',
    driveAccess: false,
    avatarInitials: 'PS',
    avatarBg: 'bg-rose-600 text-white',
  },
];

const MOCK_CHALLENGES = [
  { _id: 'ch-1', title: 'Two Sum', category: 'Array', difficulty: 'EASY', submissions: 412, passRate: '84%' },
  { _id: 'ch-2', title: 'LRU Cache', category: 'Design', difficulty: 'MEDIUM', submissions: 289, passRate: '61%' },
  { _id: 'ch-3', title: 'Merge K Sorted Lists', category: 'Heap', difficulty: 'HARD', submissions: 145, passRate: '42%' },
  { _id: 'ch-4', title: 'Binary Tree Level Order', category: 'Tree', difficulty: 'MEDIUM', submissions: 318, passRate: '73%' },
];

const MOCK_ALERTS = [
  {
    _id: 'alt-001',
    title: 'Stripe SWE Round 1 — Assessment Window Opens Tomorrow',
    audience: 'Eligible Cohort',
    category: 'Drive Update',
    message: 'All shortlisted CSE & IT candidates must complete system check by 9:00 AM IST.',
    sentAt: '2 hours ago',
  },
  {
    _id: 'alt-002',
    title: 'Resume Verification Deadline Extended',
    audience: 'All Students',
    category: 'Deadline Reminder',
    message: 'Upload updated PDF resumes before Friday 6:00 PM to stay eligible for Phase 2 drives.',
    sentAt: '1 day ago',
  },
  {
    _id: 'alt-003',
    title: 'Weekly Coding Challenge #14 Live',
    audience: 'All Students',
    category: 'Coding Challenge',
    message: 'Dynamic Programming & Graph traversal problems are now unlocked on the portal.',
    sentAt: '3 days ago',
  },
];

let drivesStore = [...MOCK_DRIVES];
let companiesStore = [...MOCK_COMPANIES];
let studentsStore = [...MOCK_STUDENTS];
let challengesStore = [...MOCK_CHALLENGES];
let alertsStore = [...MOCK_ALERTS];

const delay = (ms = 120) => new Promise((r) => setTimeout(r, ms));

export const coordinatorApi = {
  // TODO: wire live endpoint GET /coordinator/stats
  async getCoordinatorStats() {
    await delay();
    return {
      placementRate: 76,
      activeDrives: drivesStore.filter((d) => d.status !== 'Completed').length + 9,
      shortlistedCount: 324,
      partnerCompanies: companiesStore.length + 30,
      resumesAuditedPct: 100,
      avgMockInterviewScore: 74,
    };
  },

  // TODO: wire live endpoint GET /coordinator/drives
  async getPlacementDrives(filters = {}) {
    await delay();
    let list = [...drivesStore];
    if (filters.status && filters.status !== 'all') {
      list = list.filter((d) => d.status.toLowerCase() === filters.status.toLowerCase());
    }
    if (filters.search) {
      const q = filters.search.toLowerCase();
      list = list.filter(
        (d) =>
          d.title.toLowerCase().includes(q) ||
          d.companyName.toLowerCase().includes(q) ||
          d.roleTitle.toLowerCase().includes(q)
      );
    }
    return list;
  },

  // TODO: wire live endpoint POST /coordinator/drives
  async createPlacementDrive(payload) {
    await delay();
    const newDrive = {
      _id: `drv-${Date.now()}`,
      registeredCount: 0,
      shortlistedCount: 0,
      status: payload.status || 'Upcoming',
      ...payload,
    };
    drivesStore = [newDrive, ...drivesStore];
    return newDrive;
  },

  // TODO: wire live endpoint PUT /coordinator/drives/:id
  async updatePlacementDrive(id, payload) {
    await delay();
    drivesStore = drivesStore.map((d) => (d._id === id ? { ...d, ...payload } : d));
    return drivesStore.find((d) => d._id === id);
  },

  // TODO: wire live endpoint PATCH /coordinator/drives/:id/status
  async updateDriveStatus(id, status) {
    await delay();
    drivesStore = drivesStore.map((d) => (d._id === id ? { ...d, status } : d));
    return drivesStore.find((d) => d._id === id);
  },

  // TODO: wire live endpoint GET /coordinator/companies
  async getCompanies(filters = {}) {
    await delay();
    let list = [...companiesStore];
    if (filters.search) {
      const q = filters.search.toLowerCase();
      list = list.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.industry.toLowerCase().includes(q)
      );
    }
    return list;
  },

  // TODO: wire live endpoint POST /coordinator/companies
  async createCompany(payload) {
    await delay();
    const newCompany = {
      _id: `comp-${Date.now()}`,
      slug: payload.name.toLowerCase().replace(/\s+/g, '-'),
      activeDrivesCount: 0,
      totalHires: 0,
      isVerified: true,
      ...payload,
    };
    companiesStore = [newCompany, ...companiesStore];
    return newCompany;
  },

  // TODO: wire live endpoint PUT /coordinator/companies/:id
  async updateCompany(id, payload) {
    await delay();
    companiesStore = companiesStore.map((c) => (c._id === id ? { ...c, ...payload } : c));
    return companiesStore.find((c) => c._id === id);
  },

  // TODO: wire live endpoint GET /coordinator/students
  async getCohortStudents(filters = {}) {
    await delay();
    let list = [...studentsStore];
    if (filters.branch && filters.branch !== 'all') {
      list = list.filter((s) => s.branch === filters.branch);
    }
    if (filters.resumeStatus && filters.resumeStatus !== 'all') {
      list = list.filter((s) => s.resumeStatus === filters.resumeStatus);
    }
    if (filters.placementStatus && filters.placementStatus !== 'all') {
      list = list.filter((s) => s.placementStatus === filters.placementStatus);
    }
    if (filters.search) {
      const q = filters.search.toLowerCase();
      list = list.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.email.toLowerCase().includes(q)
      );
    }
    return list;
  },

  // TODO: wire live endpoint PATCH /coordinator/students/:studentId/eligibility
  async updateStudentEligibility(studentId, payload) {
    await delay();
    studentsStore = studentsStore.map((s) =>
      s._id === studentId ? { ...s, ...payload } : s
    );
    return studentsStore.find((s) => s._id === studentId);
  },

  // TODO: wire live endpoint GET /coordinator/challenges
  async getCoordinatorChallenges() {
    await delay();
    return [...challengesStore];
  },

  // TODO: wire live endpoint POST /coordinator/challenges
  async createCoordinatorChallenge(payload) {
    await delay();
    const ch = {
      _id: `ch-${Date.now()}`,
      submissions: 0,
      passRate: '0%',
      ...payload,
    };
    challengesStore = [ch, ...challengesStore];
    return ch;
  },

  // TODO: wire live endpoint GET /coordinator/alerts
  async getAlerts() {
    await delay();
    return [...alertsStore];
  },

  // TODO: wire live endpoint POST /coordinator/alerts/broadcast
  async broadcastAlert(payload) {
    await delay();
    const newAlert = {
      _id: `alt-${Date.now()}`,
      sentAt: 'Just now',
      ...payload,
    };
    alertsStore = [newAlert, ...alertsStore];
    return newAlert;
  },

  // TODO: wire live endpoint GET /coordinator/analytics
  async getAnalyticsData() {
    await delay();
    return {
      branchPlacement: [
        { branch: 'CSE', placed: 84, total: 100, rate: 84 },
        { branch: 'IT', placed: 62, total: 80, rate: 78 },
        { branch: 'ECE', placed: 49, total: 70, rate: 70 },
        { branch: 'EEE', placed: 28, total: 45, rate: 62 },
      ],
      readinessFunnel: [
        { label: 'Resumes Verified', pct: 100 },
        { label: 'Mock Interview Avg ≥ 70', pct: 74 },
        { label: 'Coding Challenges ≥ 10 Solved', pct: 68 },
        { label: 'Shortlisted in ≥ 1 Drive', pct: 58 },
      ],
    };
  },
};
