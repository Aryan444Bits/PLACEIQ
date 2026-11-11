# CareerSync AI — Database Schema

Mongoose models (CommonJS). Place this folder at `backend/models/`.

## Collections and relationships

| Model | Key references | Purpose |
|---|---|---|
| User | company → Company | Auth + role (student / coordinator / recruiter / admin) |
| Company | createdBy → User | Recruiting companies |
| StudentProfile | user → User (1:1), activeResume → Resume | Education, skills, projects, internships, certifications, placement status |
| Resume | student → User | Uploaded file, extracted text, LLM-structured data |
| Job | company, postedBy, drive | Job postings with eligibility and rounds |
| PlacementDrive | company, coordinator | Placement drive events |
| JobApplication | job, student, resume | Applications + status history (unique per job+student) |
| MockInterview | student, resume | Session config, server timestamps, final evaluation |
| InterviewMessage | interview | Chat transcript (ordered by `sequence`) |
| CodingChallenge | createdBy | Problems; hidden tests are `select:false` |
| CodingSubmission | challenge, student | Verdicts, per-test results, server-calculated score |
| LearningRoadmap | student, basedOn.* | AI roadmap: weeks → days → tasks |
| RoadmapProgress | roadmap, student, taskId | Per-task progress |
| ProjectReview | student | GitHub snapshot + AI review |
| Notification | recipient | In-app notifications, TTL 90 days |

## Design notes

- **Hidden test cases**: stored in `CodingChallenge.hiddenTestCases` with `select: false`. Load them in the judge service only via `.select('+hiddenTestCases')`. Hidden outputs are never saved in `CodingSubmission.testResults`.
- **Server-authoritative timing**: `MockInterview.startedAt / expiresAt / endedAt` are set by the backend only.
- **One active interview per student**: partial unique index on `status: 'in_progress'`.
- **Idempotency / duplicate prevention**: unique indexes on `JobApplication(job, student)`, `Resume(student, fileHash)`, `idempotencyKey` fields, `InterviewMessage(interview, sequence)`, and `Notification(recipient, dedupeKey)`.
- **Password**: `User.password` and `tokenVersion` are `select: false`. Hash with bcrypt in the auth service/controller.
- **Roadmap progress**: task `_id`s inside `LearningRoadmap` are referenced by `RoadmapProgress.taskId`; `completedTasks` / `completionPercentage` are denormalized and updated on progress changes.
- Scores, timers and verdicts must always be computed server-side; never accept them from the client.
