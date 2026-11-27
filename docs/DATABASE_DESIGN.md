# 🗄️ CareerSync AI — Database Architecture & Schema Specification

This document details the MongoDB database architecture designed with Mongoose for CareerSync AI.

---

## 🗺️ Entity Relationship Overview

```
                      ┌───────────────┐
                      │     User      │ (Auth & Identity: student, coordinator, recruiter, admin)
                      └──┬────┬────┬──┘
                         │    │    │
       ┌─────────────────┘    │    └───────────────────────────────────────┐
       ▼                      ▼                                            ▼
┌──────────────┐     ┌────────────────┐                           ┌─────────────────┐
│StudentProfile│     │  Company (1)   │◄──────────┐               │  Notification   │
└──────┬───────┘     └───────┬────────┘           │               └─────────────────┘
       │ (1-to-1)            │                    │
       ▼                     ▼ (1-to-N)           │ (recruiterId)
┌──────────────┐     ┌────────────────┐           │
│    Resume    │     │      Job       │───────────┘
└──────┬───────┘     └───────┬────────┘
       │                     │
       │     ┌───────────────┴───────────────┐
       ▼     ▼                               ▼
┌─────────────────┐                 ┌─────────────────┐
│ JobApplication  │                 │ CodingChallenge │
└─────────────────┘                 └────────┬────────┘
                                             │
       ┌────────────────────────┬────────────┴────────────┐
       ▼                        ▼                         ▼
┌───────────────┐      ┌──────────────────┐      ┌─────────────────┐
│ MockInterview │      │ CodingSubmission │      │ LearningRoadmap │
└──────┬────────┘      └──────────────────┘      └────────┬────────┘
       │ (1-to-N)                                         │ (1-to-N)
       ▼                                                  ▼
┌──────────────────┐                             ┌─────────────────┐
│ InterviewMessage │                             │ RoadmapProgress │
└──────────────────┘                             └─────────────────┘
```

---

## 🏛️ Entity Breakdown & Specifications

### 1. User (`User`)
* **Purpose:** Single source of truth for authentication, authorization (RBAC), and user identity.
* **Key Fields:** `name`, `email` (unique, lowercase), `password` (minlength 8, `select: false`), `role` (`student`, `coordinator`, `recruiter`, `admin`), `avatarUrl`, `isActive`, `isEmailVerified`, `lastLogin`.
* **Security & Performance:** Password hash is strictly excluded from query results by default (`select: false`).
* **Indexes:** `{ email: 1 }` (unique), `{ role: 1 }`.

### 2. StudentProfile (`StudentProfile`)
* **Purpose:** Academic, verified skill, and placement profile for students. References `User` without duplicating identity data.
* **Relationship:** 1-to-1 with `User` (`userId` with unique index).
* **Key Fields:** `userId`, `enrollmentNumber` (unique, sparse), `branch` (CSE, IT, ECE, EEE, ME, CE, OTHER), `batch`, `cgpa` (0–10), `verified` (pending, verified, rejected), `verifiedBy` (ref User), `skills` (`[{ name, category, proficiency, isVerified }]`), `academicHistory`, `socialProfiles` (GitHub, LinkedIn, LeetCode), `placementStatus`, `currentResumeId` (ref Resume).
* **Compound Index:** `{ batch: 1, branch: 1, verified: 1 }` (powers coordinator placement drive filtering).

### 3. Resume (`Resume`)
* **Purpose:** Stores PDF metadata and parsed skill/project context.
* **Performance:** `rawText` is protected with `select: false` to keep resume list queries fast and low-bandwidth.
* **Key Fields:** `studentId` (ref User), `fileName`, `fileUrl`, `fileSize`, `mimeType`, `parsedSkills`, `parsedExperience`, `parsedEducation`, `parsedProjects`, `parsingStatus` (pending, processing, completed, failed), `isActive`.
* **Indexes:** `{ studentId: 1, isActive: 1 }`, `{ studentId: 1, createdAt: -1 }`.

### 4. MockInterview (`MockInterview`)
* **Purpose:** Header document for interview sessions.
* **Separation Design:** Separated from turn-by-turn messages so interview history and stats load without pulling large message transcripts.
* **Key Fields:** `studentId` (ref User), `resumeId` (ref Resume), `targetRole`, `difficulty` (easy, medium, hard), `totalQuestions` (1–15), `questionsAnswered`, `status` (in_progress, completed, abandoned), `overallScore` (0–100), `feedbackSummary` (strengths, weaknesses, recommendations), `startedAt`, `completedAt`.
* **Indexes:** `{ studentId: 1, createdAt: -1 }`, `{ studentId: 1, status: 1 }`.

### 5. InterviewMessage (`InterviewMessage`)
* **Purpose:** Turn-by-turn conversational questions, student answers, and isolated AI evaluations.
* **Untrusted Data Isolation:** The `evaluation` subdocument (`score`, `correctness`, `clarity`, `depth`, `feedback`) is isolated and written exclusively by the backend LLM service.
* **Duplicate Prevention:** Unique compound index `{ interviewId: 1, questionIndex: 1 }` guarantees sequential message ordering.

### 6. CodingChallenge (`CodingChallenge`)
* **Purpose:** Managed coding problems, language templates, publication schedules, and weighted test suites.
* **Test-case privacy:** Sample cases are returned to students. Public and hidden evaluation suites use `select: false`; the student-facing controller explicitly serializes only samples and public cases. Hidden input and expected output are never included in public responses.
* **Key Fields:** `title`, unique `slug`, `description`, `problemStatement`, `difficulty`, `topic`, `constraints`, `inputFormat`, `outputFormat`, `supportedLanguages`, `starterCode`, `sampleTestCases`, `publicTestCases`, hidden `testCases`, comparison settings, `timeLimitMs`, `memoryLimitMb`, `maxSourceCodeSizeBytes`, `maxSubmissions`, `status`, `startDate`, and `endDate`.
* **Test-case limits:** At most 200 cases and 250,000 combined input/output characters per challenge; each input or expected output is limited to 10,000 characters. Empty strings, multiline content, and trailing newlines are retained.
* **Comparison metadata:** `exact` means byte-for-byte output comparison, `trimmed` means compare after trimming surrounding whitespace, and `numeric` allows configured absolute and relative tolerances. The API validates and stores this policy; no code runner is included.
* **Authorization:** Challenge management routes require an authenticated `admin` or `coordinator`. Student-facing list and detail routes include only active published challenges.
* **Scheduling:** Draft, scheduled, published, and expired states are persisted. A backend scheduler performs conditional status transitions, making repeated publication passes idempotent.
* **Indexes:** `{ slug: 1 }` (unique), `{ isActive: 1, weekNumber: 1 }`, `{ difficulty: 1, isActive: 1 }`, `{ status: 1, startDate: 1, endDate: 1 }`.

#### Challenge API (`/api/v1/challenges`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/` | Public | List challenges currently published and not expired |
| `GET` | `/:slug` | Public | Read a challenge with sample and public cases only |
| `GET` | `/manage` | Admin, Coordinator | List challenges including private test suites |
| `POST` | `/` | Admin, Coordinator | Create a challenge |
| `PUT` | `/:id` | Admin, Coordinator | Update challenge details or replace its test suites |
| `DELETE` | `/:id` | Admin, Coordinator | Delete a challenge |
| `POST` | `/:id/test-cases` | Admin, Coordinator | Add a test case |
| `PUT` | `/:id/test-cases/:caseId` | Admin, Coordinator | Update a test case |
| `DELETE` | `/:id/test-cases/:caseId` | Admin, Coordinator | Delete a test case |

Code execution, submissions, and bulk test-case import are not implemented by these endpoints.

### 7. CodingSubmission (`CodingSubmission`)
* **Purpose:** Student code submissions, sandbox evaluations, points, and streak calculations.
* **Untrusted Data Isolation:** Client submits `language` and `code`. Evaluation metrics (`status`, `passedTests`, `runtimeMs`, `pointsAwarded`) are populated strictly by the code execution engine.
* **Compound Indexes:**
  - `{ studentId: 1, challengeId: 1, createdAt: -1 }` (student submission history)
  - `{ challengeId: 1, status: 1, pointsAwarded: -1, runtimeMs: 1 }` (real-time leaderboard queries)

### 8. LearningRoadmap (`LearningRoadmap`)
* **Purpose:** Week-by-week learning plans generated based on detected skill gaps.
* **Key Fields:** `studentId` (ref User), `targetRole`, `skillGaps`, `durationWeeks`, `hoursPerWeek`, `milestones` (`[{ week, focus, checkpoint, resources }]`), `status` (active, completed, archived).
* **Indexes:** `{ studentId: 1, status: 1 }`, `{ studentId: 1, createdAt: -1 }`.

### 9. RoadmapProgress (`RoadmapProgress`)
* **Purpose:** Step-level tracking of checkpoints and milestones.
* **Duplicate Prevention:** Unique compound index `{ roadmapId: 1, week: 1, stepId: 1 }` guarantees idempotent step completion updates.

### 10. ProjectReview (`ProjectReview`)
* **Purpose:** GitHub repository analysis, code hygiene metrics, and verified skill discovery.
* **Key Fields:** `studentId` (ref User), `repoUrl`, `repoName`, `owner`, `isPrivate`, `repoMetadata`, `scores` (overall, readme, structure, commits, testing, documentation), `detectedSkills`, `strengths`, `issues`, `suggestions`, `status`, `lastSyncedAt`.
* **Indexes:** `{ studentId: 1, repoUrl: 1 }` (avoids duplicate review documents for the same repository).

### 11. Company (`Company`)
* **Purpose:** Organization entity representing hiring employers.
* **Key Fields:** `name` (unique), `slug` (unique), `website`, `logoUrl`, `description`, `industry`, `headquarters`, `recruiters` (array of ref User), `isVerified`, `verifiedBy`.
* **Indexes:** `{ name: 1 }` (unique), `{ slug: 1 }` (unique).

### 12. Job (`Job`)
* **Purpose:** Job postings with eligibility criteria and skill matching tags.
* **Key Fields:** `title`, `companyId` (ref Company), `recruiterId` (ref User), `description`, `jobType`, `workplaceType`, `location`, `salaryRange`, `requiredSkills` (indexed), `optionalSkills`, `eligibilityCriteria` (minCgpa, allowedBranches, allowedBatches, maxActiveBacklogs), `vacancies`, `deadline`, `status` (draft, published, closed, archived).
* **Compound Indexes:**
  - `{ status: 1, deadline: 1 }` (active jobs query)
  - `{ companyId: 1, status: 1 }` (company portal jobs)
  - `{ requiredSkills: 1, status: 1 }` (candidate skill matching)

### 13. JobApplication (`JobApplication`)
* **Purpose:** Tracks student job applications, hiring pipeline stages, and explainable match scores.
* **Duplicate Prevention:** Unique compound index `{ jobId: 1, studentId: 1 }` strictly prevents double-applying to the same job.
* **Data Protection:** `recruiterNotes` is configured with `select: false` so private evaluation notes are never leaked to students.
* **Key Fields:** `jobId`, `studentId`, `companyId`, `resumeId`, `status` (applied, under_review, shortlisted, rejected, selected), `matchScore`, `matchAnalysis`, `statusHistory`.
* **Compound Indexes:** `{ jobId: 1, studentId: 1 }` (unique), `{ studentId: 1, createdAt: -1 }`, `{ jobId: 1, status: 1 }`.

### 14. Notification (`Notification`)
* **Purpose:** Alerts for job updates, placement drives, interview feedback, and challenges.
* **Retention Policy:** Native MongoDB TTL index on `createdAt` expiring after 90 days (`expireAfterSeconds: 7776000`), automatically preventing database bloat without scheduled cron jobs.
* **Compound Index:** `{ userId: 1, isRead: 1, createdAt: -1 }` (powers unread notifications first, newest first).

