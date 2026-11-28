# PlaceIQ – Frontend

The React + Vite + Tailwind CSS v4 web application for **PlaceIQ**, an AI-powered campus placement, readiness, and recruitment platform supporting four dedicated role workspaces (**Student**, **Recruiter**, **Placement Coordinator**, and **Admin**).

---

## Tech Stack

- **Framework:** React 19 + Vite 8
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite`) with class-based dark mode (`@custom-variant dark`)
- **Routing:** React Router v7 with role-guarded routes (`ProtectedRoute` / `GuestRoute`)
- **Data Fetching:** TanStack React Query v5 + Axios (`/api/v1` proxy to `http://localhost:5000`)
- **Icons & Fonts:** `lucide-react`, `Plus Jakarta Sans`, `Inter`, `JetBrains Mono`
- **Linting:** `oxlint`

---

## Dual-Mode Theme System

The UI supports instant Light/Dark toggling via `ThemeContext` (persisted in `localStorage` under `cs_theme`):

- **Light Mode (Terracotta-Orange & Sand):** Warm sand canvas (`#FAF6F0`), crisp white cards (`#FFFFFF`), stone borders (`#E5E1D8`), charcoal text (`#1C1510`), and terracotta-orange primary actions (`#C2410C` / `#EA580C`).
- **Dark Mode (Obsidian & Emerald):** Deep obsidian canvas (`#09090B`), matte header/sidebar (`#0B0C0E`), carbon cards (`#111114`), translucent borders (`border-white/10`), electric emerald active accents (`#22C55E`), and warm amber alerts (`#F59E0B`).

---

## Role Workspaces & Routes

### 1. Student Workspace (`role: 'student'`)
- `/dashboard` – KPI overview, Personalized Learning Roadmap, AI Mock Interview spotlight, Recent Coding Challenges, Active Applications
- `/profile` – Student profile details & PDF resume upload/download/delete
- `/mock-interview` – AI Mock Interview launch & past session scores
- `/coding-challenges` – Filterable problem list (`All`, `Easy`, `Medium`, `Hard`) & submission stats
- `/roadmap` – Multi-stage (`Foundation`, `Intermediate`, `Advanced`) milestone tracker
- `/github-review` – GitHub connection & AI repository review cards
- `/jobs` – Searchable campus job & internship listings

### 2. Recruiter Command Center (`role: 'recruiter'`)
- `/recruiter/dashboard` – Hiring KPIs (`Active Postings`, `Total Applied`, `To Review`, `Hired`), Applicant Pipeline with quick actions & Candidate Drawer, Active Job Postings
- `/recruiter/jobs` – Job Postings Manager with Create/Edit modal & status toggle
- `/recruiter/applicants` – Full filterable Applicant Pipeline & slide-over Candidate/Resume Drawer
- `/recruiter/interviews` – Upcoming candidate interview schedule
- `/recruiter/hires` – Selected candidates list with CSV export
- `/recruiter/settings` – Company profile & notification preferences

### 3. Placement Coordinator Workspace (`role: 'coordinator'`)
- `/coordinator/dashboard` – Placement Rate sparkline, Active Drives, Shortlisted/Companies KPIs, Cohort Status & Drives, Student Readiness metrics & gauge
- `/coordinator/companies` – Partner Companies directory & Add Company modal
- `/coordinator/drives` – Placement Drives manager & Create/Edit Drive modal
- `/coordinator/analytics` – Branch-wise placement rates & cohort readiness funnel
- `/coordinator/students` – Searchable student roster, drive eligibility toggle & CSV export
- `/coordinator/challenges` – Cohort coding challenge manager
- `/coordinator/alerts` – Broadcast campus announcements & notification history

### 4. Admin Control Center (`role: 'admin'`)
- `/admin/dashboard` – Total Users, Pending Approvals, Active Services, AI API Usage, Approval Queue, System Health & Audit Logs
- `/admin/users` – User Management table with inline role switcher & Suspend/Activate toggle
- `/admin/approvals` – Pending Recruiter & Coordinator verification queue
- `/admin/problems` – Coding Challenge Problem Bank CRUD
- `/admin/health` – Service diagnostics & latency monitoring
- `/admin/logs` – Filterable security & audit log trail
- `/admin/settings` – Platform auth gates, OpenRouter model & rate-limit settings

---

## Quick Start

### 1. Install Dependencies
```bash
cd Frontend
npm install
```

### 2. Run Development Server
```bash
npm run dev
```
Opens at **`http://localhost:5173`**. API requests to `/api` are proxied to `http://localhost:5000` (configured in `vite.config.js`).

> **Dev Mode 1-Click Bypass:** On `/login`, use the **Student**, **Coordinator**, **Recruiter**, or **Admin** quick-bypass buttons to preview any workspace immediately without needing a running backend database.

### 3. Build & Lint
```bash
npm run build   # Production bundle via Vite
npm run lint    # Static checks via oxlint
```

---

## Directory Structure

```text
Frontend/
├── public/
│   └── favicon.svg                # PlaceIQ obsidian + emerald vector favicon
├── src/
│   ├── api/                       # Role API service layers (recruiter, coordinator, admin)
│   ├── components/
│   │   ├── common/PlaceIQLogo.jsx # Theme-aware SVG brand mark & wordmark
│   │   ├── coordinator/           # Drive, Company & Alert broadcast modals
│   │   ├── dashboard/             # Student dashboard cards
│   │   ├── layout/                # AppLayout, role-aware Sidebar & Topbar
│   │   └── recruiter/             # JobFormModal, CandidateDrawer, RejectConfirmModal, StatusPill
│   ├── context/                   # AuthContext & ThemeContext
│   ├── lib/                       # Axios client (api.js) & class utilities (utils.js)
│   ├── pages/
│   │   ├── admin/                 # Admin Control Center pages
│   │   ├── coordinator/           # Coordinator Workspace pages
│   │   ├── recruiter/             # Recruiter Command Center pages
│   │   └── *.jsx                  # Auth (Login, Register) & Student pages
│   ├── routes/                    # ProtectedRoute & GuestRoute
│   ├── App.jsx                    # Role-based router configuration
│   └── index.css                  # Tailwind v4 setup & base theme styles
├── .gitignore
├── index.html
├── package.json
└── vite.config.js
```