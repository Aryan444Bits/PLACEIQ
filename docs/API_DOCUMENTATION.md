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
| `429` | `TOO_MANY_ATTEMPTS` | Exceeded 10 login attempts within 15 minutes |
| `500` | `INTERNAL_SERVER_ERROR` | Unexpected runtime exception |
