# Backend API

## Recruitment and placement management

All management routes require a bearer token. Role authorization is enforced by
the API, and resource access is checked against the authenticated account:

- Recruiters use `GET/PATCH /api/v1/recruiters/me` to manage their profile.
  `GET /api/v1/companies/me`, `POST /api/v1/companies`, and
  `PATCH /api/v1/companies/:companyId` manage companies; updates and job actions
  are restricted to companies whose recruiter list contains the authenticated
  recruiter. Job creation validates that company membership server-side.
- Recruiters and coordinators manage jobs through `/api/v1/jobs`. Recruiter job
  creation uses an authorized `companyId`. Coordinator job creation uses a
  `driveId`; the API takes its company and eligibility criteria from that stored
  drive. Applicants and application status are available through
  `GET /api/v1/jobs/:jobId/applications` and
  `PATCH /api/v1/applications/:applicationId/status`.
- Administrators assign coordinator scope with
  `PUT /api/v1/coordinators/:coordinatorId/scopes` and
  `{ "scopes": [{ "institution", "branches", "batches" }] }`. An institution
  scope has empty branch and batch arrays; branch, batch, or custom scope
  combinations list the allowed values. An empty `scopes` array revokes access.
  Institution assignment for students is administrator-only through
  `PUT /api/v1/students/:studentId/institution`; students cannot set this
  authorization field or their placement outcome.
- Coordinators and administrators manage drives under
  `/api/v1/placement-drives` (`GET`, `POST`, `GET/PUT/DELETE /:driveId`),
  review scoped drive applications at `GET /:driveId/applications`, and monitor
  progress at `GET /:driveId/progress`. Drive branch/batch restrictions must be
  contained in the coordinator's assigned scope.
- `GET /api/v1/students` is coordinator/admin-only and applies the coordinator's
  institution/branch/batch scope. Recruiters can view student details or resumes
  only for students who applied to one of their authorized companies' jobs.
  Coordinators can verify profiles and update outcomes only within their scope
  using `/api/v1/students/:studentId/verify` and
  `/api/v1/students/:studentId/placement-status`.
  A `placed` outcome includes `driveId` and `jobId`; the API verifies the
  coordinator's drive scope and an existing selected application, then records
  the outcome history against that drive.

## Administrator management and analytics

All `/api/v1/admin` routes require an active administrator account. User lists
support `page` (default 1), `limit` (default 20, maximum 100), `q`, `role`,
`isActive`, `from`, and `to` where applicable. Searches can match account name
or email, but responses omit email, password hashes, tokens, recruiter contact
details, resume URLs, and other private fields. Resource lists are paginated and
return only the fields needed for administration and monitoring.

- `GET /api/v1/admin/users` and `/users/:userId` list and inspect accounts.
  `GET /students`, `/coordinators`, and `/recruiters` provide role-specific
  lists. `PATCH /users/:userId/status` accepts `{ "isActive": boolean }`;
  deactivation revokes existing sessions. `PATCH /users/:userId/role` accepts
  `{ "role": "student" | "coordinator" | "recruiter" | "admin" }` and revokes
  existing sessions. Administrators cannot change their own account or remove
  the last active administrator.
- `GET /api/v1/admin/companies` supports `q` and `isVerified`.
  `PATCH /companies/:companyId` updates validated company profile fields.
  `PATCH /companies/:companyId/verification` accepts
  `{ "isVerified": boolean }`; verification records the acting administrator
  and timestamp. Coordinator scopes continue to be assigned through
  `PUT /api/v1/coordinators/:coordinatorId/scopes`.
- `GET /api/v1/admin/jobs`, `/challenges`, `/applications`, `/interviews`, and
  `/project-reviews` provide paginated monitoring lists. Job and challenge
  administration actions remain available through their existing
  `/api/v1/jobs` and `/api/v1/challenges` endpoints.
- `GET /api/v1/admin/analytics` returns total student, recruiter, and
  coordinator accounts; active jobs; applications; distinct students with a
  selected application; placement percentage; active challenges; distinct
  coding and mock-interview participants and their activity counts; and the
  average score from completed, scored mock interviews. Use optional ISO
  `from` and `to` filters to constrain dated activity; date-only `to` includes
  the full UTC day. Invalid dates and reversed ranges return `400`. Empty
  datasets return zero counts and a `null` average when no interview scores
  exist. Analytics use MongoDB aggregation pipelines, exclude orphaned
  student activity from distinct participation counts, and are accessible only
  to administrators.

## Job candidate recommendations

Publishing a job automatically queues candidate matching in a backend worker.
The worker analyzes the job requirements with the configured OpenRouter integration,
then compares eligible, verified students' profile and active-resume evidence. It
does not send student names, email addresses, or resume links to OpenRouter. Recruiter
access is restricted to jobs for companies that list the authenticated recruiter.
Students, coordinators, and administrators cannot use these recommendation routes.

- `POST /api/v1/jobs/:jobId/match-candidates` safely queues or retries matching
  (`202`). Repeated requests while queued or processing do not create duplicate runs.
- `GET /api/v1/jobs/:jobId/recommendations` returns paginated rankings, status counts,
  and supports `page`, `limit`, `eligibilityStatus`, `shortlistStatus`, and `search`.
- `GET /api/v1/jobs/:jobId/recommendations/:studentId` returns one authorized
  recommendation, current permitted profile details, and active-resume access.
- `PATCH /api/v1/jobs/:jobId/recommendations/:studentId/shortlist` accepts
  `{ "status": "shortlisted" | "rejected" | "pending" }`. Only eligible candidates
  can be shortlisted or rejected.

Recommendation records are keyed by job and student; profile and resume data are
loaded from their existing collections. Eligibility is checked deterministically
before ranking. Candidates failing stated branch, graduation year, CGPA, degree, certification,
experience, backlog, or mandatory skill requirements are marked `ineligible`;
missing required information or performance data is marked `incomplete`. Neither
group receives a final ranking score.

The existing models do not store a single combined student performance score.
Instead, the backend reuses completed mock-interview `overallScore`, completed
project-review `scores.overall`, and coding submission `pointsAwarded` values.
Coding uses each student's best score per challenge; each available domain is
averaged, and the available domain averages are equally weighted into a 0-100
performance score. The result includes its domain coverage so partial history is
visible. JD compatibility combines required skills (45%), preferred skills (10%),
project relevance (20%), experience relevance (15%), and required qualifications
(10%). Components without job requirements (preferred skills/qualifications) are
omitted and the remaining weights are normalized. Required skills and eligibility
remain hard filters. Semantic skill/project/experience evidence is validated from
OpenRouter; numeric scoring remains deterministic. The final score is
`JD compatibility * 0.60 + performance * 0.40`. Results are sorted by final score.

Matching runs only on publish, explicit retry, or when job requirements, student
profile/resume data, or stored performance scores change; opening the recommendations
dashboard does not rerun AI. Job generations and worker leases prevent duplicate and
stale runs. Configure `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`,
`OPENROUTER_TIMEOUT_MS`, `OPENROUTER_MAX_RETRIES`, and
`OPENROUTER_CONTEXT_MAX_CHARS` using the existing backend OpenRouter settings.
Final score weights default to 60/40 and can be adjusted with
`CANDIDATE_JD_WEIGHT` and `CANDIDATE_PERFORMANCE_WEIGHT`; they are normalized
to sum to 100.

## Career preparation roadmaps

All roadmap endpoints require the authenticated student's bearer token and are
scoped to that student:

- `POST /api/v1/students/me/roadmap` generates a roadmap once; if the student
  already has one, the existing roadmap is returned instead. Optional request
  fields are `targetRole`, `learningGoals`, `durationWeeks` (1-24), and
  `hoursPerWeek` (1-40).
- `GET /api/v1/students/me/roadmap` retrieves the current roadmap and each task's
  progress status.
- `PATCH /api/v1/students/me/roadmap/tasks/:stepId` accepts a task `status`
  (`pending`, `in_progress`, or `completed`) and optional `notes`.
- `GET /api/v1/students/me/roadmap/progress?week=1` returns weekly and overall
  completion counts; omit `week` for all weeks.
- `POST /api/v1/students/me/roadmap/regenerate` regenerates the current plan.
  Completed tasks are carried forward by default; send `resetCompleted: true` to
  clear their completion state. Omitted planning settings retain the existing
  roadmap's values.

OpenRouter receives the student's verified profile skills, confirmed resume
details, completed mock-interview feedback, coding-challenge results, target
role, and learning goals. AI output is schema-validated before persistence.
Generated resource titles are labeled `ai_suggestion` and have no URL; this
backend does not fabricate external links or currently maintain a catalog of
verified learning resources.

## Repository project reviews

These student-owned endpoints use the official GitHub REST API and require a
student bearer token:

- `POST /api/v1/students/me/project-reviews` with `{ "repoUrl" }` creates a
  review. The URL must be an HTTPS `github.com/owner/repository` URL.
- `GET /api/v1/students/me/project-reviews` returns that student's paginated
  review history (`page`, `limit`).
- `GET /api/v1/students/me/project-reviews/:id` retrieves one of that student's
  saved reviews.

The service retrieves public repository metadata, README structure signals,
language statistics, a bounded directory/file listing, and up to ten recent
commit timestamps. Missing README files, empty repositories, and sparse commit
history are reported as facts rather than treated as evidence of poor quality.
Binary, oversized, and sensitive-named files are excluded from the sample.
Private repositories are rejected, including when a configured server token can
see them.

To protect repository data, OpenRouter receives only a bounded summary of public
GitHub facts and file paths; source code, file contents, README text, commit
messages, and contributor identities are not sent or stored. `githubFacts`
contains retrieved facts and `aiReview` contains AI-generated judgments as
separate fields. Configure `GITHUB_TOKEN` optionally for higher public API rate
limits and `GITHUB_API_TIMEOUT_MS` for request timeouts. OpenRouter must be
configured with `OPENROUTER_API_KEY` and `OPENROUTER_MODEL`.

## Coding challenges

All routes below are under `/api/v1/challenges` and require a student bearer token,
except `GET /languages`.

- `POST /:challengeId/run` runs code without creating a submission or consuming an
  attempt. Send `{ "language", "sourceCode", "inputMode", "sampleTestCaseId" }`
  with `inputMode: "sample"` to use a sample case, or `{ "language", "sourceCode",
  "inputMode": "custom", "stdin" }` for custom input. Hidden cases cannot be selected.
- `POST /:challengeId/submissions` creates the official submission. Send
  `{ "language", "sourceCode" }` and a unique `Idempotency-Key` request header.
  The endpoint returns `202` with a pending submission; poll
  `GET /submissions/:submissionId` for its verdict and safe test-case results.
- `GET /submissions/me` lists the student's submission history and challenge
  completion/score summaries. `GET /:challengeId/submissions` lists that student's
  submissions for one challenge. Both support `page` and `limit`.

Official submissions are persisted before evaluation. The backend evaluates sample,
public, and hidden cases through Judge0 batches, stores provider tokens privately,
and recovers pending work after restart. Student responses never include hidden test
input or expected output. Attempt limits are reserved atomically per student and
challenge. Repeating a request with the same idempotency key and payload returns the
existing submission; reusing the key with a different payload returns `409`.

Output comparisons default to exact matching. Challenge test cases may configure
`mode` (`exact`, `trimmed`, or `numeric`), `normalizeWhitespace`
(`preserve`, `trim`, or `collapse`), `ignoreTrailingNewline`, and `caseSensitive`.
Numeric comparisons may additionally set absolute and relative tolerances.

## Real-time mock interviews

Create a student-owned session with `POST /api/v1/interviews` using a student
bearer token and `{ "targetRole", "category", "durationMinutes", "difficulty" }`.
`category` is `technical`, `behavioral`, `mixed`, `project`, or `hr`;
`durationMinutes` is a multiple of five from 5 through 90. An optional `resumeId`
must refer to the student's active, parsed, and confirmed resume. If omitted, the
backend uses the student's active confirmed resume when available and combines it
with saved profile skills, projects, experience, and education. Candidate context is
snapshotted into the private interview session; missing resume information does not
prevent a role-focused interview. A student may hold only one active interview. A
created session must be started within 15 minutes. `GET
/api/v1/interviews/:id` returns that student's saved session and conversation history.
`GET /api/v1/interviews/history` returns paginated interview history, and
`GET /api/v1/interviews/:id/report` returns the saved conversation and final report.
Answer processing is serialized per interview in MongoDB. AI question generation
evaluates each answer internally, decides whether another question is useful, and
persists that evaluation privately until the interview is complete. OpenRouter
streaming emits `interview:question:stream` deltas (or `{ "reset": true }` when the
stream falls back); only validated questions are emitted as `interview:question` or
`interview:next_question`.

Connect Socket.IO to the same backend origin with
`auth: { token: "<JWT>" }` (or an `Authorization: Bearer <JWT>` handshake header).
The server resolves identity from the verified JWT and database user record; client
user IDs are ignored. Join a session before starting or answering:

1. Client emits `interview:join` with `{ "interviewId" }`.
2. Client emits `interview:start` with `{ "interviewId" }`.
3. Client emits `interview:answer` with `{ "interviewId", "questionNumber", "answer" }`.
   `requestId` and `latencyMs` are optional; an identical repeat for the same
   question is idempotent.
4. Client may emit `interview:finish` with `{ "interviewId" }` after answering at
   least one question. The same event can retry a failed final evaluation up to the
   backend retry limit.
5. After reconnect, client emits `interview:resume` with `{ "interviewId" }` to
   restore the persisted current question and remaining server-side time.

Each client action supports a Socket.IO acknowledgement:
`{ "success": true, "data": ... }` or
`{ "success": false, "error": { "code", "message" } }`.
Server events are `interview:joined`, `interview:started`, `interview:question`,
`interview:answer_received`, `interview:next_question`, `interview:timer`,
`interview:completed`, and `interview:error`. Timer events include UTC `startedAt`,
`endTime`, and `serverTime`, plus the configured `durationSeconds` and authoritative
`remainingSeconds`. The backend enforces the saved deadline, finalizes expired
sessions even after a restart, and does not pause time for disconnected students.
The final score is calculated from a fixed weighted rubric; per-question scores,
feedback, recommendations, and the complete conversation are persisted in the
report. A failed evaluation preserves the conversation and can be retried.

The current question, answers, and session lifecycle are persisted in MongoDB;
OpenRouter settings above are used for question generation and final evaluation.
Configure `OPENROUTER_TIMEOUT_MS`,
`OPENROUTER_MAX_RETRIES`, `OPENROUTER_CONTEXT_MAX_CHARS`, and
`OPENROUTER_STREAMING` in the backend environment to tune request timeouts, retry
limits, prompt context bounds, and backend streaming. Token usage is logged when
OpenRouter provides it. Pending evaluations and interrupted answer processing are
recovered after their persisted processing lease is stale, avoiding duplicate AI
requests when multiple backend instances are running.

## Notifications and scheduled work

Authenticated notification endpoints are scoped to the current account:

- `GET /api/v1/notifications` returns the newest notifications, unread count, and
  pagination. Optional query parameters are `page`, `limit` (maximum 100), and
  `isRead=true|false`.
- `GET /api/v1/notifications/history` returns the same paginated history;
  `GET /api/v1/notifications/unread-count` returns `{ "unreadCount": number }`.
- `PATCH /api/v1/notifications/:id/read` marks one owned notification as read.
  `PATCH /api/v1/notifications/read-all` marks all of the account's unread items
  as read.

Job publication, application status changes, coding challenge publication and
deadlines, completed interview reports, roadmap creation or regeneration, and
placement drive announcements create persisted notifications. The backend emits
`notification:new` to the authenticated student's private Socket.IO room after
the notification is saved. The event is only a delivery attempt; unread state
remains persisted until the account marks it as read. Offline clients can
retrieve the persisted inbox, while socket emission failures are retried by the
worker.

Scheduled challenge publication follows each challenge's persisted `startDate`.
The backend checks due publications, 24-hour challenge deadline reminders,
ready interview reports, and scheduled notification deliveries every minute,
including immediately after a database-backed server restart. MongoDB state
transitions, per-user notification idempotency keys, delivery leases, and the
notification TTL index make repeated runs safe and clean up notification records
after 90 days.
