# 📡 CareerSync AI — API Documentation

This document maintains the living specification of all API endpoints, request/response formats, error codes, and architectural conventions for CareerSync AI.

---

## 🌐 Base URL & Configuration

| Environment | Base URL | Versioned Prefix |
|-------------|----------|-------------------|
| **Development** | `http://localhost:5000` | `/api/v1` (`http://localhost:5000/api/v1`) |
| **Production** | *(Configured via `PORT` & host domain)* | `/api/v1` |

* **Protocol:** HTTP / HTTPS
* **Data Format:** JSON (`Content-Type: application/json; charset=utf-8`)
* **CORS Origin:** Defaults to `http://localhost:5173` (Vite dev server); configurable via `CLIENT_URL`
* **Authentication Header:** `Authorization: Bearer <token>`

---

## 📋 Standard Response Contracts

All endpoints adhere strictly to uniform JSON envelope shapes.

### 1. Success Envelope (`2xx`)

```json
{
  "success": true,
  "message": "Human-readable confirmation message",
  "data": { ... }
}
```

### 2. Error Envelope (`4xx`, `5xx`)

```json
{
  "success": false,
  "error": {
    "code": "MACHINE_READABLE_ERROR_CODE",
    "message": "Human-readable description of what went wrong",
    "details": null
  }
}
```
*(In development mode, a `stack` field is included for debugging. In production, stack traces are automatically suppressed).*

---

## 🩺 Core & Health Endpoints

### 1. Root Service Welcome
* **Method:** `GET`
* **Path:** `/`
* **Access:** Public
* **Description:** Provides service discovery and links to primary routes.

### 2. Root Health Check
* **Method:** `GET`
* **Path:** `/health`
* **Access:** Public (suitable for uptime monitors, Docker healthchecks, reverse proxies)

### 3. API v1 Information & Health
* **Method:** `GET`
* **Path:** `/api/v1` and `/api/v1/health`
* **Access:** Public

---

## 🔐 Authentication & Identity APIs (`/api/v1/auth`)

### 1. User Registration
* **Method:** `POST`
* **Path:** `/api/v1/auth/register`
* **Access:** Public (Student, Recruiter; Coordinator requires invitation key)
* **Security Constraints:** Public Admin registration is strictly forbidden (`403 FORBIDDEN`). Coordinator registration requires `coordinatorKey`.

#### Request Body
```json
{
  "name": "Jane Student",
  "email": "jane@college.edu",
  "password": "SecurePassword123",
  "role": "student",
  "branch": "CSE",
  "batch": 2026
}
```

#### Response `201 Created`
```json
{
  "success": true,
  "message": "Registration successful",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsIn...",
    "user": {
      "_id": "665f...",
      "name": "Jane Student",
      "email": "jane@college.edu",
      "role": "student",
      "isActive": true
    }
  }
}
```

---

### 2. User Login
* **Method:** `POST`
* **Path:** `/api/v1/auth/login`
* **Access:** Public (Rate-limited to 10 requests / 15 minutes)

#### Request Body
```json
{
  "email": "jane@college.edu",
  "password": "SecurePassword123"
}
```

#### Response `200 OK`
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsIn...",
    "user": {
      "_id": "665f...",
      "name": "Jane Student",
      "email": "jane@college.edu",
      "role": "student",
      "isActive": true
    }
  }
}
```

---

### 3. Current User Profile
* **Method:** `GET`
* **Path:** `/api/v1/auth/me`
* **Access:** Authenticated (Any valid role)
* **Header:** `Authorization: Bearer <token>`

#### Response `200 OK`
```json
{
  "success": true,
  "message": "Current user profile retrieved successfully",
  "data": {
    "user": {
      "_id": "665f...",
      "name": "Jane Student",
      "email": "jane@college.edu",
      "role": "student",
      "isActive": true
    },
    "studentProfile": {
      "branch": "CSE",
      "batch": 2026,
      "cgpa": 0,
      "verified": "pending",
      "skills": []
    }
  }
}
```

---

### 4. User Logout (Token Revocation)
* **Method:** `POST`
* **Path:** `/api/v1/auth/logout`
* **Access:** Authenticated
* **Mechanism:** Increments user's `tokenVersion`, invalidating the current JWT and all active tokens immediately.

#### Response `200 OK`
```json
{
  "success": true,
  "message": "Logged out successfully. Token has been invalidated."
}
```

---

### 5. Change Password
* **Method:** `POST`
* **Path:** `/api/v1/auth/change-password`
* **Access:** Authenticated
* **Mechanism:** Verifies current password, hashes new password with bcrypt, updates `passwordChangedAt`, increments `tokenVersion` (invalidates old tokens), and issues a fresh token.

#### Request Body
```json
{
  "currentPassword": "SecurePassword123",
  "newPassword": "NewStrongPassword#2026"
}
```

#### Response `200 OK`
```json
{
  "success": true,
  "message": "Password changed successfully. Prior tokens have been invalidated.",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsIn..."
  }
}
```

---

### 6. Forgot Password
* **Method:** `POST`
* **Path:** `/api/v1/auth/forgot-password`
* **Access:** Public
* **Security:** Returns generic message to prevent account email enumeration. Generates a cryptographically random SHA-256 reset token valid for 15 minutes.

#### Request Body
```json
{
  "email": "jane@college.edu"
}
```

#### Response `200 OK`
```json
{
  "success": true,
  "message": "If an account exists with that email, password reset instructions have been issued."
}
```

---

### 7. Reset Password
* **Method:** `POST`
* **Path:** `/api/v1/auth/reset-password/:token`
* **Access:** Public (Requires valid, unexpired reset token parameter)

#### Request Body
```json
{
  "newPassword": "BrandNewPassword#2026"
}
```

#### Response `200 OK`
```json
{
  "success": true,
  "message": "Password reset successful. You are now logged in.",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsIn...",
    "user": { ... }
  }
}
```

---

## 🎓 Student Profile & Resume Management APIs (`/api/v1/students`)

All `/students` endpoints require authenticated access via `Authorization: Bearer <token>`.

### 1. Get Current Student Profile
* **Method:** `GET`
* **Path:** `/api/v1/students/me`
* **Access:** Authenticated `student`
* **Description:** Retrieves the logged-in student's full profile including populated user identity, education, skills, projects, internships, work experience, certifications, achievements, and active resume metadata.

#### Response `200 OK`
```json
{
  "success": true,
  "data": {
    "profile": {
      "_id": "665f...",
      "userId": {
        "_id": "665f...",
        "name": "Jane Student",
        "email": "jane@college.edu",
        "role": "student"
      },
      "branch": "CSE",
      "batch": 2026,
      "cgpa": 8.95,
      "targetRole": "Full Stack Engineer",
      "verified": "pending",
      "placementStatus": "unplaced",
      "skills": [
        { "name": "Node.js", "category": "backend", "proficiency": "advanced", "isVerified": false }
      ],
      "education": [
        { "institution": "IIT Delhi", "degree": "B.Tech", "grade": "8.95", "isCurrent": true }
      ],
      "projects": [
        { "title": "CareerSync AI", "technologies": ["Node.js", "MongoDB"], "link": "https://careersync.ai" }
      ],
      "internships": [],
      "workExperience": [],
      "certifications": [],
      "achievements": [],
      "currentResumeId": {
        "_id": "666a...",
        "fileName": "Jane_Resume.pdf",
        "fileSize": 128450,
        "mimeType": "application/pdf",
        "uploadDate": "2026-11-23T19:00:00.000Z",
        "isActive": true
      }
    }
  }
}
```

---

### 2. Create or Update Student Profile
* **Method:** `PUT`
* **Path:** `/api/v1/students/me`
* **Access:** Authenticated `student`
* **Security:** Automatically sanitizes and ignores privileged fields (`verified`, `verifiedBy`, `verifiedAt`, `userId`, `_id`, `currentResumeId`, `isVerified`).

#### Request Body
```json
{
  "branch": "CSE",
  "batch": 2026,
  "cgpa": 9.1,
  "targetRole": "Full Stack Engineer",
  "placementStatus": "unplaced",
  "skills": [
    { "name": "Node.js", "category": "backend", "proficiency": "advanced" },
    { "name": "React", "category": "frontend", "proficiency": "intermediate" }
  ],
  "education": [
    {
      "institution": "State Technical University",
      "degree": "B.Tech in Computer Science",
      "grade": "9.1",
      "isCurrent": true
    }
  ],
  "projects": [
    {
      "title": "Placement Portal",
      "description": "Full-stack campus placement management tool",
      "technologies": ["Node.js", "React", "MongoDB"],
      "githubUrl": "https://github.com/jane/portal"
    }
  ],
  "socialProfiles": {
    "github": "https://github.com/jane",
    "linkedin": "https://linkedin.com/in/jane"
  }
}
```

#### Response `200 OK`
```json
{
  "success": true,
  "message": "Student profile updated successfully",
  "data": {
    "profile": { ... }
  }
}
```

---

### 3. Upload or Replace Resume (ImageKit Cloud Storage)
* **Method:** `POST`
* **Path:** `/api/v1/students/me/resume`
* **Access:** Authenticated `student`
* **Content-Type:** `multipart/form-data`
* **Field Name:** `resume`
* **Validation & Safety:**
  - Strict format: PDF only (`.pdf` extension, `application/pdf` MIME type).
  - Binary signature validation: Must begin with `%PDF` (0x25 0x50 0x44 0x46).
  - Structural check: Must contain valid EOF marker (`%%EOF`).
  - Size limit: Configurable up to 5MB (enforced via `MAX_FILE_SIZE`).
  - Cloud storage: Uploaded directly to ImageKit cloud storage; CDN link (`fileUrl`) and metadata are recorded in MongoDB.
  - Safe replacement: New file is uploaded to ImageKit and DB record created before old file is deleted from ImageKit and marked inactive. Failures trigger immediate orphan file cleanup on ImageKit without deleting prior resume.

#### Response `201 Created`
```json
{
  "success": true,
  "message": "Resume uploaded successfully",
  "data": {
    "resume": {
      "id": "666a...",
      "fileName": "Jane_Resume.pdf",
      "fileUrl": "https://ik.imagekit.io/careersync/resumes/resume-665f...-1795441000-abcd.pdf",
      "fileSize": 128450,
      "mimeType": "application/pdf",
      "checksum": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      "uploadDate": "2026-11-23T19:00:00.000Z",
      "isActive": true
    }
  }
}
```

---

### 4. Get Current Active Resume Metadata
* **Method:** `GET`
* **Path:** `/api/v1/students/me/resume`
* **Access:** Authenticated `student`

#### Response `200 OK`
```json
{
  "success": true,
  "data": {
    "resume": {
      "id": "666a...",
      "fileName": "Jane_Resume.pdf",
      "fileUrl": "https://ik.imagekit.io/careersync/resumes/resume-665f...-1795441000-abcd.pdf",
      "fileSize": 128450,
      "mimeType": "application/pdf",
      "checksum": "e3b0c442...",
      "uploadDate": "2026-11-23T19:00:00.000Z",
      "isActive": true,
      "parsingStatus": "pending"
    }
  }
}
```

---

### 5. Download / Access Current Active Resume
* **Method:** `GET`
* **Path:** `/api/v1/students/me/resume/download`
* **Access:** Authenticated `student`
* **Response:** HTTP 302 redirect directly to the ImageKit CDN URL (`resume.fileUrl`).

---

### 6. Delete Current Active Resume
* **Method:** `DELETE`
* **Path:** `/api/v1/students/me/resume`
* **Access:** Authenticated `student`
* **Behavior:** Safely unlinks physical file from storage, removes database record, and unsets `currentResumeId` on the student profile.

#### Response `200 OK`
```json
{
  "success": true,
  "message": "Resume deleted successfully"
}
```

---

### 7. List Student Profiles
* **Method:** `GET`
* **Path:** `/api/v1/students`
* **Access:** Authenticated `coordinator`, `recruiter`, `admin`
* **Query Parameters:**
  - `branch` (e.g. `CSE`, `IT`)
  - `batch` (e.g. `2026`)
  - `verified` (`pending`, `verified`, `rejected`)
  - `targetRole` (regex search)
  - `skill` (search by technical skill name)
  - `placementStatus` (`unplaced`, `placed`, `opted_out`)
  - `page` (default 1)
  - `limit` (default 10, max 50)

#### Response `200 OK`
```json
{
  "success": true,
  "data": {
    "students": [ ... ],
    "pagination": {
      "totalCount": 42,
      "totalPages": 5,
      "currentPage": 1,
      "limit": 10
    }
  }
}
```

---

### 8. Get Student Profile by ID
* **Method:** `GET`
* **Path:** `/api/v1/students/:id`
* **Access:** Self-access (`student` matching `id`) OR `coordinator`, `recruiter`, `admin`
* **Security:** Blocks students from viewing another student's profile (`403 FORBIDDEN`).

---

### 9. Download Student Resume by ID
* **Method:** `GET`
* **Path:** `/api/v1/students/:id/resume/download`
* **Access:** Self-access (`student` matching `id`) OR `coordinator`, `recruiter`, `admin`
* **Security:** Blocks students from downloading another student's resume (`403 FORBIDDEN`).

---

### 10. Verify Student Profile
* **Method:** `PATCH`
* **Path:** `/api/v1/students/:id/verify`
* **Access:** Authenticated `coordinator`, `admin`

#### Request Body
```json
{
  "status": "verified"
}
```
*(Allowed status values: `"verified"`, `"rejected"`)*

#### Response `200 OK`
```json
{
  "success": true,
  "message": "Student profile verified successfully",
  "data": {
    "profileId": "665f...",
    "userId": "665f...",
    "verified": "verified",
    "verifiedBy": "665a...",
    "verifiedAt": "2026-11-23T19:05:00.000Z"
  }
}
```

---

## 🚫 Standard Error Codes Registry

| HTTP Status | Error Code | Description / Trigger |
|:-----------:|------------|------------------------|
| `400` | `INVALID_NAME` | Name is empty or under 2 characters |
| `400` | `INVALID_EMAIL` | Email format is invalid |
| `400` | `WEAK_PASSWORD` | Password does not meet 8-character minimum |
| `400` | `DUPLICATE_EMAIL` | Account with this email already exists |
| `400` | `SAME_PASSWORD` | New password is identical to current password |
| `400` | `INVALID_CURRENT_PASSWORD` | Provided current password does not match |
| `400` | `INVALID_OR_EXPIRED_RESET_TOKEN` | Password reset token is malformed, invalid, or expired |
| `400` | `FILE_REQUIRED` | No file provided in resume upload |
| `400` | `EMPTY_FILE` | Uploaded resume has 0 bytes |
| `400` | `FILE_TOO_LARGE` | Uploaded resume exceeds MAX_FILE_SIZE (default 5MB) |
| `400` | `INVALID_MIME_TYPE` | Non-PDF MIME type provided |
| `400` | `INVALID_FILE_EXTENSION` | File does not have .pdf extension |
| `400` | `INVALID_FILE_SIGNATURE` | File content missing %PDF magic byte header |
| `400` | `CORRUPTED_PDF` | File truncated or missing %%EOF trailer |
| `400` | `INVALID_BRANCH` | Branch not in allowed engineering branches |
| `400` | `INVALID_BATCH` | Batch year out of 2000–2100 range |
| `400` | `INVALID_CGPA` | CGPA out of 0.0–10.0 range |
| `400` | `INVALID_VERIFICATION_STATUS` | Status not 'verified' or 'rejected' |
| `401` | `INVALID_CREDENTIALS` | Incorrect email or password during login |
| `401` | `TOKEN_MISSING` | Missing Bearer token in Authorization header |
| `401` | `INVALID_TOKEN` | Malformed or tampered JWT signature |
| `401` | `TOKEN_EXPIRED` | JWT lifetime has expired |
| `401` | `TOKEN_INVALIDATED` | Token was revoked due to logout or recent password change |
| `401` | `USER_NOT_FOUND` | User belonging to token no longer exists |
| `403` | `ADMIN_REGISTRATION_FORBIDDEN` | Attempt to register with role `admin` through public endpoint |
| `403` | `COORDINATOR_KEY_REQUIRED` | Missing or invalid coordinator onboarding key |
| `403` | `ACCOUNT_DEACTIVATED` | User account is deactivated |
| `403` | `FORBIDDEN` | Authenticated user lacks RBAC permission for this resource |
| `404` | `PROFILE_NOT_FOUND` | Student profile does not exist |
| `404` | `RESUME_NOT_FOUND` | No active resume found for student |
| `404` | `RESUME_FILE_MISSING` | Stored physical resume file missing from server disk |
| `429` | `TOO_MANY_ATTEMPTS` | Exceeded 10 login attempts within 15 minutes |
| `500` | `STORAGE_FAILURE` | Storage driver failed to persist file to disk |
| `500` | `INTERNAL_SERVER_ERROR` | Unexpected runtime exception |
