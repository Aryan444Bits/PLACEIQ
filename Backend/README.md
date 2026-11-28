# Backend API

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
