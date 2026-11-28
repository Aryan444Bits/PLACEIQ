// Admin Control Center API Service Layer
// TODO: wire live endpoint once /api/v1/admin/* routes are mounted on Backend

const MOCK_APPROVALS = [
  {
    _id: 'apr-001',
    name: 'Elena Rostova',
    email: 'elena.rostova@linear.app',
    requestedRole: 'recruiter',
    organization: 'Linear',
    status: 'Pending',
    requestedAt: '14 mins ago',
  },
  {
    _id: 'apr-002',
    name: 'Dr. Vikram Mehta',
    email: 'v.mehta@university.edu',
    requestedRole: 'coordinator',
    organization: 'CSE Placement Cell',
    status: 'Pending',
    requestedAt: '1 hour ago',
  },
  {
    _id: 'apr-003',
    name: 'Marcus Vance',
    email: 'mvance@vercel.com',
    requestedRole: 'recruiter',
    organization: 'Vercel',
    status: 'Pending',
    requestedAt: '3 hours ago',
  },
  {
    _id: 'apr-004',
    name: 'Priya Nair',
    email: 'priya.nair@stripe.com',
    requestedRole: 'recruiter',
    organization: 'Stripe',
    status: 'Verified',
    requestedAt: 'Yesterday',
  },
];

const MOCK_USERS = [
  { _id: 'usr-001', name: 'Alex Johnson', email: 'alex.johnson@university.edu', role: 'student', status: 'Active', joinedAt: '2026-08-12' },
  { _id: 'usr-002', name: 'Prof. Sarah Williams', email: 'placement.coord@university.edu', role: 'coordinator', status: 'Active', joinedAt: '2026-07-04' },
  { _id: 'usr-003', name: 'David Miller', email: 'david.miller@stripe.com', role: 'recruiter', status: 'Active', joinedAt: '2026-09-18' },
  { _id: 'usr-004', name: 'Clara Oswald', email: 'clara.oswald@university.edu', role: 'student', status: 'Active', joinedAt: '2026-08-15' },
  { _id: 'usr-005', name: 'Leo Chang', email: 'leo.chang@university.edu', role: 'student', status: 'Suspended', joinedAt: '2026-08-19' },
  { _id: 'usr-006', name: 'System Admin', email: 'admin@placeiq.ai', role: 'admin', status: 'Active', joinedAt: '2026-06-01' },
];

const MOCK_SERVICES = [
  { id: 'mongo', name: 'MongoDB Atlas', metric: '18ms', status: 'Healthy', uptime: '99.99%', region: 'ap-south-1' },
  { id: 'judge0', name: 'Judge0 Sandbox', metric: '142ms', status: 'Healthy', uptime: '99.95%', region: 'docker-pool-02' },
  { id: 'openrouter', name: 'OpenRouter AI', metric: '310ms', status: 'Healthy', uptime: '99.92%', region: 'us-east-edge' },
  { id: 'socketio', name: 'Socket.IO Server', metric: 'Online', status: 'Healthy', uptime: '100.0%', region: 'ws-cluster-01' },
];

const MOCK_AUDIT_LOGS = [
  { _id: 'log-1', action: 'Role Approved', actor: 'System Admin', target: 'Priya Nair (Recruiter @ Stripe)', severity: 'info', timestamp: '10:42 AM' },
  { _id: 'log-2', action: 'Rate Limit Triggered', actor: 'Judge0 Gateway', target: 'IP 192.168.1.44 (120 req/min)', severity: 'warning', timestamp: '09:58 AM' },
  { _id: 'log-3', action: 'User Suspended', actor: 'System Admin', target: 'Leo Chang (Student)', severity: 'danger', timestamp: 'Yesterday' },
  { _id: 'log-4', action: 'Problem Published', actor: 'Prof. Sarah Williams', target: 'Course Schedule II (MEDIUM)', severity: 'info', timestamp: 'Yesterday' },
  { _id: 'log-5', action: 'OpenRouter Key Rotated', actor: 'System Admin', target: 'Production LLM Gateway', severity: 'info', timestamp: '2 days ago' },
];

const MOCK_PROBLEMS = [
  { _id: 'prob-1', title: 'Two Sum', difficulty: 'EASY', tags: ['Array', 'Hash Table'], testCasesCount: 24 },
  { _id: 'prob-2', title: 'LRU Cache', difficulty: 'MEDIUM', tags: ['Design', 'Linked List'], testCasesCount: 18 },
  { _id: 'prob-3', title: 'Merge K Sorted Lists', difficulty: 'HARD', tags: ['Heap', 'Divide & Conquer'], testCasesCount: 32 },
  { _id: 'prob-4', title: 'Binary Tree Level Order', difficulty: 'MEDIUM', tags: ['Tree', 'BFS'], testCasesCount: 20 },
];

let approvalsStore = [...MOCK_APPROVALS];
let usersStore = [...MOCK_USERS];
let logsStore = [...MOCK_AUDIT_LOGS];
let problemsStore = [...MOCK_PROBLEMS];
let platformSettingsStore = {
  allowStudentSelfSignup: true,
  requireAdminApprovalForRecruiters: true,
  openRouterModel: 'google/gemini-2.5-flash',
  judge0MaxConcurrent: 40,
  apiRateLimitPerMin: 120,
  maintenanceMode: false,
};

const delay = (ms = 120) => new Promise((r) => setTimeout(r, ms));

export const adminApi = {
  // TODO: wire live endpoint GET /admin/stats
  async getAdminStats() {
    await delay();
    const pendingCount = approvalsStore.filter((a) => a.status === 'Pending').length + 6;
    return {
      totalUsers: 1428,
      growthLabel: '+12% this month',
      pendingApprovals: pendingCount,
      uptimePct: '99.98%',
      aiApiUsage: '42.8k',
      distribution: [
        { label: 'Students', count: 1280, pct: 89.6 },
        { label: 'Recruiters', count: 112, pct: 7.8 },
        { label: 'Coordinators', count: 36, pct: 2.6 },
      ],
    };
  },

  // TODO: wire live endpoint GET /admin/approvals
  async getPendingApprovals() {
    await delay();
    return [...approvalsStore];
  },

  // TODO: wire live endpoint POST /admin/approvals/:userId/approve
  async approveUser(userId) {
    await delay();
    const target = approvalsStore.find((a) => a._id === userId);
    approvalsStore = approvalsStore.map((a) =>
      a._id === userId ? { ...a, status: 'Verified' } : a
    );
    if (target) {
      logsStore = [
        {
          _id: `log-${Date.now()}`,
          action: 'Role Approved',
          actor: 'System Admin',
          target: `${target.name} (${target.requestedRole} @ ${target.organization})`,
          severity: 'info',
          timestamp: 'Just now',
        },
        ...logsStore,
      ];
    }
    return approvalsStore.find((a) => a._id === userId);
  },

  // TODO: wire live endpoint POST /admin/approvals/:userId/reject
  async rejectUser(userId, reason = 'Verification failed') {
    await delay();
    const target = approvalsStore.find((a) => a._id === userId);
    approvalsStore = approvalsStore.map((a) =>
      a._id === userId ? { ...a, status: 'Rejected', reason } : a
    );
    if (target) {
      logsStore = [
        {
          _id: `log-${Date.now()}`,
          action: 'Role Rejected',
          actor: 'System Admin',
          target: `${target.name} (${reason})`,
          severity: 'danger',
          timestamp: 'Just now',
        },
        ...logsStore,
      ];
    }
    return approvalsStore.find((a) => a._id === userId);
  },

  // TODO: wire live endpoint GET /admin/users
  async getAllUsers(filters = {}) {
    await delay();
    let list = [...usersStore];
    if (filters.role && filters.role !== 'all') {
      list = list.filter((u) => u.role === filters.role.toLowerCase());
    }
    if (filters.search) {
      const q = filters.search.toLowerCase();
      list = list.filter(
        (u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
      );
    }
    return list;
  },

  // TODO: wire live endpoint PATCH /admin/users/:userId/role
  async updateUserRole(userId, role) {
    await delay();
    usersStore = usersStore.map((u) => (u._id === userId ? { ...u, role } : u));
    return usersStore.find((u) => u._id === userId);
  },

  // TODO: wire live endpoint PATCH /admin/users/:userId/status
  async toggleUserStatus(userId) {
    await delay();
    usersStore = usersStore.map((u) =>
      u._id === userId
        ? { ...u, status: u.status === 'Active' ? 'Suspended' : 'Active' }
        : u
    );
    return usersStore.find((u) => u._id === userId);
  },

  // TODO: wire live endpoint GET /admin/system-health
  async getSystemHealth() {
    await delay();
    return [...MOCK_SERVICES];
  },

  // TODO: wire live endpoint GET /admin/audit-logs
  async getAuditLogs(filters = {}) {
    await delay();
    let list = [...logsStore];
    if (filters.severity && filters.severity !== 'all') {
      list = list.filter((l) => l.severity === filters.severity);
    }
    if (filters.search) {
      const q = filters.search.toLowerCase();
      list = list.filter(
        (l) =>
          l.action.toLowerCase().includes(q) ||
          l.target.toLowerCase().includes(q) ||
          l.actor.toLowerCase().includes(q)
      );
    }
    return list;
  },

  // TODO: wire live endpoint GET /admin/problems
  async getProblems() {
    await delay();
    return [...problemsStore];
  },

  // TODO: wire live endpoint POST /admin/problems
  async createProblem(payload) {
    await delay();
    const prob = { _id: `prob-${Date.now()}`, ...payload };
    problemsStore = [prob, ...problemsStore];
    return prob;
  },

  // TODO: wire live endpoint DELETE /admin/problems/:id
  async deleteProblem(id) {
    await delay();
    problemsStore = problemsStore.filter((p) => p._id !== id);
    return true;
  },

  // TODO: wire live endpoint GET /admin/settings
  async getPlatformSettings() {
    await delay();
    return { ...platformSettingsStore };
  },

  // TODO: wire live endpoint PUT /admin/settings
  async updatePlatformSettings(payload) {
    await delay();
    platformSettingsStore = { ...platformSettingsStore, ...payload };
    return { ...platformSettingsStore };
  },
};
