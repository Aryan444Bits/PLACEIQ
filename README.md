<div align="center">

# 🎯 PlaceIQ

### An Intelligent and Transparent AI-Powered Career & Placement Management Platform

**Smarter Careers. Fairer Opportunities.**

![Status](https://img.shields.io/badge/status-in%20development-orange)
![Node](https://img.shields.io/badge/node-%3E%3D18-339933?logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/frontend-React%20%2B%20Vite-61DAFB?logo=react&logoColor=black)
![MongoDB](https://img.shields.io/badge/database-MongoDB-47A248?logo=mongodb&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-blue)

*B.Tech Computer Science · Final Year Project*

</div>

---

## 📑 Table of Contents

- [About](#-about)
- [Problem Statement](#-problem-statement)
- [Key Features](#-key-features)
- [Featured AI Modules](#-featured-ai-modules)
- [User Roles](#-user-roles)
- [Tech Stack](#-tech-stack)
- [System Architecture](#-system-architecture)
- [Getting Started](#-getting-started)
- [Environment Variables](#-environment-variables)
- [API Reference](#-api-reference)
- [Project Structure](#-project-structure)
- [Fair & Transparent Matching](#-fair--transparent-matching)
- [Roadmap](#-roadmap)
- [Team](#-team)
- [License](#-license)

---

## 📖 About

**PlaceIQ** is a single, trusted platform that connects **students**, **placement coordinators**, **recruiters** and **admins**. It turns a resume into structured skill intelligence, matches students to jobs with *visible reasoning*, and helps students prepare with AI-driven mock interviews, weekly coding challenges, personalised roadmaps and automated GitHub project reviews.

> **AI assists decisions; it does not make them.** Every critical step (profile verification, shortlisting, final selection) stays under human control.

## ❗ Problem Statement

| # | Problem |
|---|---------|
| 1 | Manual student data handling |
| 2 | Large volumes of fragmented information |
| 3 | Slow candidate screening |
| 4 | Weak student–job matching |
| 5 | Unknown employer skill demand |
| 6 | Low visibility into companies & technologies |

## ✨ Key Features

**Core platform**

- ✅ Verified student profiles
- 📄 Resume intelligence (PDF parsing → structured skills)
- 🤖 AI job matching with **explainable ranking**
- 🧭 Skill-gap analysis & career recommendations
- 📝 Application tracking
- 🏢 Placement drives & announcements
- 🔔 Technology alerts & email notifications
- 📊 Analytics dashboards

**Student growth suite** *(new)*

| # | Feature | What it does |
|---|---------|--------------|
| 1 | 🎤 **Resume-based Mock Interview** | Text-based interview whose questions are generated from the student's own resume, with per-answer feedback and a final score |
| 2 | 🏆 **Weekly Coding Challenge** | A new problem every week, auto-evaluated, with a leaderboard |
| 3 | 🗺️ **Personalised Roadmap** | Step-by-step learning plan for students who are weak in required skills |
| 4 | 🔍 **GitHub Project Review** | Analyses a student's repository through the GitHub API and returns an AI-written review |

## 🧠 Featured AI Modules

### 1. 🎤 Text-Based Mock Interview (Resume-Aware)

1. Student starts a session, optionally picking a target role.
2. The backend parses the latest resume and builds a context (skills, projects, experience).
3. The LLM asks one question at a time — HR, technical and project-based.
4. Each answer is scored on **correctness, clarity, depth and relevance** with improvement tips.
5. On completion, the student gets an overall score, strengths, weaknesses and a suggested focus list.

```
Resume ──► Parse ──► Context ──► LLM Question ──► Student Answer ──► LLM Evaluation ──┐
                                      ▲                                               │
                                      └───────────────── next question ◄──────────────┘
                                                                                      ▼
                                                                              Final Report
```

### 2. 🏆 Weekly Coding Challenge

- Coordinators and admins can create, edit, schedule, publish and expire challenges with language templates and sample, public and hidden test cases.
- Student-facing challenge reads expose only sample and public test cases; hidden inputs and expected outputs stay private.
- Code execution, submissions, points and leaderboards are not implemented yet.

### 3. 🗺️ Roadmap for Weak Students

- Compares the student's detected skills against target-role requirements (and live job demand).
- Produces a week-by-week roadmap: topics → resources → mini-projects → checkpoints.
- Progress can be ticked off; the roadmap is regenerated as skills improve.

```
Current skills ─┐
                ├─► Skill-gap engine ─► LLM roadmap generator ─► Weekly plan + milestones
Target role ────┘
```

### 4. 🔍 Project Review via GitHub API

- Student submits a GitHub repository URL (public, or private via OAuth).
- The backend fetches repo metadata, languages, file tree, README, commit history and (optionally) open issues/PRs.
- Heuristics + LLM produce a review covering:
  - **README quality**, project structure, code organisation
  - **Tech stack** and skills evidenced
  - **Commit hygiene** and consistency
  - **Tests, CI, docs**, security red flags (e.g. committed secrets)
  - Concrete improvement suggestions and a 0–100 score
- Verified skills can be added to the student's profile after review.

## 👥 User Roles

| Role | Capabilities |
|------|--------------|
| 🎓 **Student** | Profile, resume, skills, applications, mock interviews, coding challenges, roadmap, project review |
| 🧑‍💼 **Placement Coordinator** | Verify profiles, manage drives, publish challenges, send announcements, monitor placements |
| 🏢 **Recruiter** | Company profile, post jobs, view ranked candidates, shortlist |
| 🛡️ **Admin** | Manage users & companies, platform analytics, system configuration |

## 🛠 Tech Stack

| Layer | Technologies |
|-------|--------------|
| **Frontend** | React.js, Vite, Tailwind CSS, React Router, Axios |
| **Backend** | Node.js, Express.js, REST APIs |
| **Database & Security** | MongoDB, Mongoose, JWT, bcrypt, RBAC |
| **AI / Intelligence** | LLM APIs, NLP, Semantic similarity, Embeddings |
| **Integrations** | GitHub REST API, Email (SMTP), PDF parsing, Code-execution sandbox |
| **DevOps** | Git, Cloud hosting, Managed database |

## 🏗 System Architecture

```
┌──────────────┐     HTTPS / JSON      ┌───────────────────────────┐
│  React + Vite│ ────────────────────► │   Express REST API        │
│  (Tailwind)  │ ◄──────────────────── │  Auth · RBAC · Validation │
└──────────────┘                       └──────┬─────────┬──────────┘
                                              │         │
                      ┌───────────────────────┘         └──────────────────────┐
                      ▼                                                         ▼
              ┌──────────────┐                                       ┌────────────────────┐
              │   MongoDB    │                                       │    AI Services     │
              │  (Mongoose)  │                                       │ LLM · Embeddings   │
              └──────────────┘                                       └────────────────────┘
                                                                              │
                                    ┌─────────────────┬───────────────────────┤
                                    ▼                 ▼                       ▼
                              GitHub API       Code Sandbox            Email Service
```

## 🚀 Getting Started

### Prerequisites

- Node.js **v18+** and npm
- MongoDB (local or Atlas)
- An LLM API key
- A GitHub personal access token (for the project-review feature)

### Installation

```bash
# 1. Clone
git clone https://github.com/<your-username>/careersync-ai.git
cd careersync-ai

# 2. Backend
cd server
npm install
cp .env.example .env     # then fill in the values
npm run dev              # http://localhost:5000

# 3. Frontend (new terminal)
cd ../client
npm install
cp .env.example .env
npm run dev              # http://localhost:5173
```

## 🔐 Environment Variables

**`server/.env`**

```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://localhost:27017/careersync

JWT_SECRET=change_me
JWT_EXPIRES_IN=7d

LLM_API_KEY=your_llm_key
LLM_MODEL=your_model_name

GITHUB_TOKEN=ghp_xxxxxxxxxxxxxxxx
CODE_RUNNER_URL=https://your-judge0-instance
CODE_RUNNER_KEY=your_runner_key

SMTP_HOST=smtp.example.com
SMTP_USER=you@example.com
SMTP_PASS=your_password
CLIENT_URL=http://localhost:5173
```

**`client/.env`**

```env
VITE_API_BASE_URL=http://localhost:5000/api/v1
```

---

## 📡 API Reference

**Base URL:** `http://localhost:5000/api/v1`

**Authentication:** send the JWT in the header `Authorization: Bearer <token>`.
**Format:** all requests and responses are JSON (except resume upload → `multipart/form-data`).

**Role legend:** 🎓 Student · 🧑‍💼 Coordinator · 🏢 Recruiter · 🛡️ Admin · 🌐 Public

### Standard response shape

```json
{ "success": true, "data": { }, "message": "OK" }
```

```json
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "email is required" } }
```

### 🔑 Auth

| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| `POST` | `/auth/register` | Register a new user | 🌐 |
| `POST` | `/auth/login` | Login and receive JWT | 🌐 |
| `GET` | `/auth/me` | Get current user | Any |
| `POST` | `/auth/forgot-password` | Send reset email | 🌐 |
| `POST` | `/auth/reset-password/:token` | Reset password | 🌐 |

<details>
<summary><b>Example: <code>POST /auth/login</code></b></summary>

```json
// Request
{ "email": "student@college.edu", "password": "Secret@123" }

// Response 200
{
  "success": true,
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIs...",
    "user": { "id": "665f...", "name": "Agam Nigam", "role": "student" }
  }
}
```
</details>

### 👤 Students & Profile

| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| `GET` | `/students/me` | Get own profile | 🎓 |
| `PUT` | `/students/me` | Update profile | 🎓 |
| `POST` | `/students/me/resume` | Upload resume (PDF) → parsed skills | 🎓 |
| `GET` | `/students/me/skills` | Get detected skills & gaps | 🎓 |
| `PUT` | `/students/me/skills` | Review / confirm extracted skills | 🎓 |
| `GET` | `/students` | List students (filters, pagination) | 🧑‍💼 🏢 🛡️ |
| `GET` | `/students/:id` | Get a student profile | 🧑‍💼 🏢 🛡️ |
| `PATCH` | `/students/:id/verify` | Verify / reject a profile | 🧑‍💼 |

### 💼 Jobs, Matching & Applications

| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| `POST` | `/jobs` | Create a draft job | Recruiter, coordinator, admin |
| `GET` | `/jobs` | Search/filter jobs (students see eligible published jobs) | Authenticated |
| `GET` | `/jobs/:id` | Retrieve job details | Authorized recruiter/coordinator/admin or eligible student |
| `PUT` | `/jobs/:id` | Update job details | Owning company recruiter, coordinator, admin |
| `PATCH` | `/jobs/:id/publish` | Publish a draft job | Owning company recruiter, coordinator, admin |
| `PATCH` | `/jobs/:id/close` | Close a draft or published job | Owning company recruiter, coordinator, admin |
| `DELETE` | `/jobs/:id` | Delete an empty draft or archive a job with application history | Owning company recruiter, coordinator, admin |
| `POST` | `/jobs/:id/applications` | Apply using an owned, active, confirmed resume | Student |
| `GET` | `/jobs/:id/applications` | Retrieve applicants and authorized profile/resume snapshots | Owning company recruiter, coordinator, admin |
| `GET` | `/applications/me` | Retrieve application history and status history | Student |
| `PATCH` | `/applications/:id/withdraw` | Withdraw an application before a final decision | Applicant student |
| `PATCH` | `/applications/:id/status` | Review, shortlist, reject, or select an applicant | Owning company recruiter, coordinator, admin |

Job creation starts in `draft`. Recruiters can manage only companies that list them as recruiters; coordinators and admins can manage all companies. Applications require a verified student profile and are checked against branch, graduation batch, CGPA, and active-backlog criteria. Duplicate applications are prevented by a unique database index, application reservation is atomic with job closure/deadline checks, and submitted resume metadata is snapshotted for application history.
Deleting a resume that is already attached to an application removes it from the student’s active profile but retains its file for that application’s records.

### 🧭 Career Recommendations

| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| `GET` | `/recommendations/careers` | Suggested roles with fit % | 🎓 |
| `GET` | `/recommendations/skill-gap?role=` | Skill-gap for a target role | 🎓 |

### 🏫 Placement Drives & Announcements

| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| `POST` | `/drives` | Create a drive | 🧑‍💼 |
| `GET` | `/drives` | List drives | Any |
| `PUT` | `/drives/:id` | Update a drive | 🧑‍💼 |
| `POST` | `/announcements` | Publish announcement (+ email) | 🧑‍💼 🛡️ |
| `GET` | `/announcements` | List announcements | Any |
| `GET` | `/notifications` | My notifications | Any |

---

### 🎤 Feature 1 — Mock Interview

| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| `POST` | `/interviews` | Start a resume-based interview session | 🎓 |
| `GET` | `/interviews` | List my past interviews | 🎓 |
| `GET` | `/interviews/:id` | Get session (questions, answers, scores) | 🎓 |
| `POST` | `/interviews/:id/answer` | Submit an answer → feedback + next question | 🎓 |
| `POST` | `/interviews/:id/finish` | End session and generate final report | 🎓 |
| `DELETE` | `/interviews/:id` | Delete a session | 🎓 |

<details>
<summary><b>Example: start → answer → finish</b></summary>

**`POST /interviews`**
```json
// Request
{ "targetRole": "Full Stack Developer", "difficulty": "medium", "totalQuestions": 8 }

// Response 201
{
  "success": true,
  "data": {
    "interviewId": "6650a1...",
    "question": {
      "id": 1,
      "type": "project",
      "text": "In your CareerSync project, why did you choose MongoDB over a relational database?"
    }
  }
}
```

**`POST /interviews/:id/answer`**
```json
// Request
{ "questionId": 1, "answer": "Because the profile data is semi-structured and schema changes often..." }

// Response 200
{
  "success": true,
  "data": {
    "feedback": {
      "score": 7.5,
      "correctness": 8, "clarity": 7, "depth": 7,
      "strengths": ["Clear justification"],
      "improvements": ["Mention indexing and trade-offs such as joins"]
    },
    "nextQuestion": { "id": 2, "type": "technical", "text": "Explain how JWT authentication works." }
  }
}
```

**`POST /interviews/:id/finish`**
```json
{
  "success": true,
  "data": {
    "overallScore": 74,
    "strengths": ["Project explanation", "React fundamentals"],
    "weaknesses": ["System design", "Cloud basics"],
    "recommendedTopics": ["Docker", "AWS basics", "Database indexing"]
  }
}
```
</details>

---

### 🏆 Feature 2 — Weekly Coding Challenge

| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| `GET` | `/api/v1/challenges` | Currently published challenges | Public |
| `GET` | `/api/v1/challenges/:slug` | Challenge details and visible cases only | Public |
| `GET` | `/api/v1/challenges/manage` | Challenges and private test suites | Admin, Coordinator |
| `POST` | `/api/v1/challenges` | Create / schedule a challenge | Admin, Coordinator |
| `PUT` | `/api/v1/challenges/:id` | Update a challenge and its test suites | Admin, Coordinator |
| `DELETE` | `/api/v1/challenges/:id` | Delete a challenge | Admin, Coordinator |
| `POST` | `/api/v1/challenges/:id/test-cases` | Add a test case | Admin, Coordinator |
| `PUT` | `/api/v1/challenges/:id/test-cases/:caseId` | Update a test case | Admin, Coordinator |
| `DELETE` | `/api/v1/challenges/:id/test-cases/:caseId` | Delete a test case | Admin, Coordinator |

Challenge code execution, submissions, AI generation, and leaderboards are not implemented.

---

### 🗺️ Feature 3 — Roadmap for Weak Students

| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| `POST` | `/roadmaps/generate` | Generate roadmap for a target role | 🎓 |
| `GET` | `/roadmaps/me` | Get my active roadmap | 🎓 |
| `GET` | `/roadmaps/:id` | Get a specific roadmap | 🎓 |
| `PATCH` | `/roadmaps/:id/steps/:stepId` | Mark a step done / not done | 🎓 |
| `POST` | `/roadmaps/:id/regenerate` | Re-plan using updated skills | 🎓 |
| `GET` | `/roadmaps/weak-students` | Students flagged as needing support | 🧑‍💼 🛡️ |

<details>
<summary><b>Example: <code>POST /roadmaps/generate</code></b></summary>

```json
// Request
{ "targetRole": "Full Stack Developer", "hoursPerWeek": 10, "durationWeeks": 8 }

// Response 201
{
  "success": true,
  "data": {
    "roadmapId": "6651b2...",
    "skillGap": ["Docker", "AWS", "System Design"],
    "weeks": [
      {
        "week": 1,
        "focus": "Docker fundamentals",
        "steps": [
          { "id": "s1", "title": "Containers vs VMs", "type": "learn", "resource": "https://docs.docker.com/get-started/" },
          { "id": "s2", "title": "Dockerise your Node app", "type": "project", "done": false }
        ],
        "checkpoint": "Run the full MERN stack with docker-compose"
      }
    ]
  }
}
```
</details>

---

### 🔍 Feature 4 — GitHub Project Review

| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| `POST` | `/projects/review` | Submit a repo URL for review | 🎓 |
| `GET` | `/projects/reviews` | List my project reviews | 🎓 |
| `GET` | `/projects/reviews/:id` | Get a full review report | 🎓 🧑‍💼 🏢 |
| `POST` | `/projects/reviews/:id/rerun` | Re-run review after improvements | 🎓 |
| `DELETE` | `/projects/reviews/:id` | Delete a review | 🎓 |
| `GET` | `/auth/github` | Start GitHub OAuth (private repos) | 🎓 |
| `GET` | `/auth/github/callback` | OAuth callback | 🌐 |

<details>
<summary><b>Example: <code>POST /projects/review</code></b></summary>

```json
// Request
{ "repoUrl": "https://github.com/octocat/hello-world" }

// Response 201
{
  "success": true,
  "data": {
    "reviewId": "6652c3...",
    "repo": { "name": "hello-world", "stars": 12, "languages": { "JavaScript": 78.2, "CSS": 21.8 } },
    "scores": {
      "overall": 78,
      "readme": 85,
      "structure": 80,
      "commits": 70,
      "testing": 55,
      "documentation": 82
    },
    "detectedSkills": ["React", "Node.js", "MongoDB"],
    "strengths": ["Clear README with setup steps", "Well-organised folder structure"],
    "issues": ["No automated tests", "Large commits with vague messages"],
    "suggestions": ["Add Jest tests for API routes", "Add a GitHub Actions workflow"]
  }
}
```
</details>

> **GitHub API usage:** the backend calls `GET /repos/{owner}/{repo}`, `/languages`, `/contents`, `/commits`, `/readme` and `/pulls`. Authenticated requests are rate-limited to 5,000/hour, so results are cached in MongoDB.

---

### 🏢 Companies, Admin & Analytics

| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| `POST` | `/companies` | Register a company | 🏢 🛡️ |
| `GET` | `/companies` | List companies | Any |
| `GET` | `/admin/users` | List all users | 🛡️ |
| `PATCH` | `/admin/users/:id` | Activate / deactivate / change role | 🛡️ |
| `GET` | `/analytics/placements` | Placement statistics | 🧑‍💼 🛡️ |
| `GET` | `/analytics/skills-demand` | In-demand skills from job postings | Any |

### HTTP Status Codes

| Code | Meaning |
|------|---------|
| `200` / `201` | Success / Created |
| `400` | Validation error |
| `401` | Missing or invalid token |
| `403` | Role not permitted |
| `404` | Resource not found |
| `429` | Rate limit exceeded |
| `500` | Internal server error |

---

## 📂 Project Structure

```
careersync-ai/
├── client/                     # React + Vite frontend
│   └── src/
│       ├── components/
│       ├── pages/
│       ├── services/           # Axios API clients
│       └── App.jsx
├── server/                     # Express backend
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/         # auth, RBAC, validation, rate-limit
│   │   ├── models/             # Mongoose schemas
│   │   ├── routes/
│   │   ├── services/
│   │   │   ├── ai/             # LLM, embeddings, matching
│   │   │   ├── interview.service.js
│   │   │   ├── challenge.service.js
│   │   │   ├── roadmap.service.js
│   │   │   └── github.service.js
│   │   └── server.js
│   └── .env.example
└── README.md
```

## ⚖️ Fair & Transparent Matching

| ✅ Considered | 🚫 Ignored |
|--------------|-----------|
| Skills | Religion |
| Academic eligibility | Caste |
| Projects | Gender |
| Certifications | Photograph |
| Experience | |
| Qualifications | |

Every ranking comes with its reasoning (matched vs. missing skills). Resume extraction is **reviewable** before the verified profile is updated.

> ⚠️ AI assists decisions; it does not guarantee zero bias.

## 🗓 Roadmap

- [✅] Project planning & architecture
- [✅] Authentication & RBAC
- [✅] Resume parsing & verified profiles
- [✅] AI job matching & explainable ranking
- [ ] Mock interview module
- [✅] Weekly coding challenge module
- [ ] Learning roadmap generator
- [ ] GitHub project review module
- [ ] Analytics & email notifications
- [ ] Deployment

## 👨‍💻 Team

| Name | GitHub |
|------|--------|
| Agam Nigam | [@agam-nigam](https://github.com/agam-nigam) |
| Abhinnet Singh | [@AbhineetSingh18](https://github.com/AbhineetSingh18) |
| Abhishek Prajapati | [@abhishek44lh-png](https://github.com/abhishek44lh-png) |
| Aryan Baranwal | [@Aryan444Bits](https://github.com/Aryan444Bits) |
| Apoorv Nigam | [@apoorv7nigam](https://github.com/apoorv7nigam) |

## 📄 License

Distributed under the MIT License. See `LICENSE` for details.

<div align="center">

**PlaceIQ — Smarter Careers. Fairer Opportunities.**

</div>
