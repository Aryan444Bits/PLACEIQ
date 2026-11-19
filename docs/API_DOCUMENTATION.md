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

## 🩺 Active Implemented Endpoints

### 1. Root Service Welcome
* **Method:** `GET`
* **Path:** `/`
* **Access:** Public
* **Description:** Provides service discovery and links to primary routes.

#### Response `200 OK`
```json
{
  "success": true,
  "message": "Welcome to CareerSync AI Backend",
  "data": {
    "service": "CareerSync AI Backend API",
    "status": "active",
    "endpoints": {
      "health": "/health",
      "apiV1": "/api/v1",
      "apiV1Health": "/api/v1/health"
    }
  }
}
```

---

### 2. Root Health Check
* **Method:** `GET`
* **Path:** `/health`
* **Access:** Public (suitable for uptime monitors, Docker healthchecks, reverse proxies)
* **Description:** Verifies server responsiveness, uptime, environment, and Node memory allocation.

#### Response `200 OK`
```json
{
  "success": true,
  "message": "CareerSync AI Backend is healthy",
  "data": {
    "status": "UP",
    "service": "CareerSync AI Backend",
    "version": "1.0.0",
    "environment": "development",
    "timestamp": "2026-11-11T13:15:00.000Z",
    "uptime": 12.34
  }
}
```

---

### 3. API v1 Information
* **Method:** `GET`
* **Path:** `/api/v1`
* **Access:** Public
* **Description:** Entry point for API v1 documentation discovery.

#### Response `200 OK`
```json
{
  "success": true,
  "message": "Welcome to CareerSync AI API v1",
  "data": {
    "name": "CareerSync AI REST API",
    "version": "v1",
    "documentation": "See README.md for endpoint specifications"
  }
}
```

---

### 4. API v1 Health Check
* **Method:** `GET`
* **Path:** `/api/v1/health`
* **Access:** Public
* **Description:** Versioned health check conforming to `/api/v1` path semantics.

#### Response `200 OK`
```json
{
  "success": true,
  "message": "CareerSync AI Backend is healthy",
  "data": {
    "status": "UP",
    "service": "CareerSync AI Backend",
    "version": "1.0.0",
    "environment": "development",
    "timestamp": "2026-11-11T13:15:00.000Z",
    "uptime": 12.34
  }
}
```

---

## 🚫 Standard Error Codes Registry

| HTTP Status | Error Code | Description / Trigger |
|:-----------:|------------|------------------------|
| `400` | `INVALID_JSON` | Body parser detected malformed JSON syntax in request body |
| `400` | `BAD_REQUEST` | Validation error or missing required request parameters |
| `401` | `UNAUTHORIZED` | Missing, invalid, or expired JWT token |
| `403` | `FORBIDDEN` | Authenticated user lacks RBAC permission for this resource |
| `403` | `CORS_ORIGIN_NOT_ALLOWED` | Request origin is not permitted by CORS policy |
| `404` | `ROUTE_NOT_FOUND` | Requested HTTP method + path does not match any route |
| `404` | `NOT_FOUND` | Requested resource ID does not exist in the database |
| `500` | `INTERNAL_SERVER_ERROR` | Unhandled runtime exception or downstream service failure |

---

## 🗺️ Planned Endpoints (Upcoming Phases)

Per project policy, features are developed phase-by-phase without premature implementation:

* **Phase 2 (Auth & Profiles):** `/api/v1/auth/*` (register, login, me, reset-password), `/api/v1/students/*`
* **Phase 3 (Jobs & Applications):** `/api/v1/jobs/*`, `/api/v1/applications/*`
* **Phase 4 (Career Intelligence):** `/api/v1/recommendations/*`, `/api/v1/drives/*`, `/api/v1/announcements/*`
* **Phase 5 (AI Suite via OpenRouter):** `/api/v1/interviews/*`, `/api/v1/challenges/*`, `/api/v1/roadmaps/*`, `/api/v1/projects/*`

