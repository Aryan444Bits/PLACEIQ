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
- `/profile` – Student profile details, Edit Profile modal (`PUT /students/me`), and PDF resume upload/authenticated download/delete
- `/mock-interview` – AI Mock Interview sessions, history, and persisted evaluation reports
- `/coding-challenges` – Backend-backed coding challenges (`All`, `Easy`, `Medium`, `Hard`), Run/Submit execution, and test-case results
- `/roadmap` – Backend-persisted learning roadmap with generate/regenerate and milestone task completion
- `/github-review` – GitHub repository URL submission, review history, and detailed AI review output
- `/jobs` – Paginated campus job & internship listings with search and application status tracking

### 2. Recruiter Command Center (`role: 'recruiter'`)
- `/recruiter/dashboard` – Live job postings & applicant KPIs, recent postings, and deferred interview scheduling notice
- `/recruiter/jobs` – Job Postings Manager with Create/Edit modal (`CompanySelect`, ISO-offset deadlines) & Publish/Close actions
- `/recruiter/applicants` – Full filterable Applicant Pipeline & slide-over Candidate/Resume Drawer
- `/recruiter/interviews`, `/recruiter/hires`, `/recruiter/settings` – Deferred (`Coming Soon` — awaiting backend endpoints; hidden from sidebar)

### 3. Placement Coordinator Workspace (`role: 'coordinator'`)
- `/coordinator/dashboard` – Live drives & cohort student KPIs, recent drives, and deferred analytics/broadcasts notice
- `/coordinator/drives` – Placement Drives manager & Create/Edit Drive modal (`CompanySelect`, ISO-offset `startsAt`/`endsAt`, `planned`/`active`/`completed`/`cancelled`)
- `/coordinator/students` – Scoped student roster with profile verification and placement status updates
- `/coordinator/challenges` – Cohort coding challenge assignment (`ChallengeForm`)
- `/coordinator/companies`, `/coordinator/analytics`, `/coordinator/alerts` – Deferred (`Coming Soon` — awaiting backend endpoints; hidden from sidebar)

### 4. Admin Control Center (`role: 'admin'`)
- `/admin/dashboard` – Live platform totals (users, companies, coding problems) and deferred governance notice
- `/admin/users` – User Management table with inline role switcher & Suspend/Activate toggle
- `/admin/problems` – Coding Challenge Problem Bank CRUD (`/challenges` + `ChallengeForm`)
- `/admin/approvals`, `/admin/health`, `/admin/logs`, `/admin/settings` – Deferred (`Coming Soon` — awaiting backend endpoints; hidden from sidebar)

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
│   ├── api/                       # Role & feature API layers (student, recruiter, coordinator, admin, notifications)
│   ├── components/
│   │   ├── common/                # PlaceIQLogo, CompanySelect, ChallengeForm, FormError, ComingSoonCard
│   │   ├── coordinator/           # Drive, Company & Alert broadcast modals
│   │   ├── dashboard/             # Student dashboard cards
│   │   ├── layout/                # AppLayout, role-aware Sidebar & Topbar (live notifications)
│   │   └── recruiter/             # JobFormModal, CandidateDrawer, RejectConfirmModal, StatusPill
│   ├── context/                   # AuthContext & ThemeContext
│   ├── lib/                       # api.js, tokens.js, date.js, enums.js, utils.js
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