# 🔐 CareerSync AI — Environment Variables Guide

This document maintains the canonical reference for all environment variables used by the CareerSync AI platform, including exact instructions for obtaining required third-party credentials.

---

## 📋 Quick Reference

| Variable | Required in Dev | Required in Prod | Default Value | Description |
|----------|:---------------:|:----------------:|---------------|-------------|
| `PORT` | No | No | `5000` | Port on which Express server listens |
| `NODE_ENV` | No | Yes | `development` | Runtime environment (`development`, `production`, `test`) |
| `API_PREFIX` | No | No | `/api/v1` | Routing prefix for versioned REST API |
| `CLIENT_URL` | No | Yes | `http://localhost:5173` | Allowed frontend origin(s) for CORS (comma-separated for multiple) |
| `MONGO_URI` | Yes | Yes | `mongodb://localhost:27017/careersync` | MongoDB connection string |
| `JWT_SECRET` | No (has fallback) | Yes | `careersync_secure_jwt_secret_dev_key_2026` | Secret key for signing JSON Web Tokens |
| `JWT_EXPIRES_IN`| No | No | `7d` | Lifetime duration for issued JWT tokens |
| `COORDINATOR_KEY`| No (has fallback) | Yes | `careersync_coord_invite_2026` | Secret onboarding key for coordinator registration |
| `OPENROUTER_API_KEY`| No (Phase 5+) | Yes (Phase 5+) | `None` | API Key for OpenRouter LLM Gateway |
| `OPENROUTER_MODEL`  | No (Phase 5+) | No | `meta-llama/llama-3.3-70b-instruct:free` | Model identifier on OpenRouter |
| `OPENROUTER_BASE_URL`| No | No | `https://openrouter.ai/api/v1` | OpenRouter OpenAI-compatible API base URL |
| `GITHUB_TOKEN` | No (Phase 5+) | Optional | `None` | GitHub Personal Access Token for repository analysis |
| `CODE_RUNNER_URL` | No (Phase 5+) | Optional | `https://judge0-ce.p.rapidapi.com` | Judge0 code execution runner endpoint |
| `CODE_RUNNER_KEY` | No (Phase 5+) | Optional | `None` | RapidAPI / Judge0 runner authentication key |
| `SMTP_HOST` | No (Phase 4+) | Yes (Phase 4+) | `smtp.example.com` | SMTP host for email notifications |
| `SMTP_PORT` | No (Phase 4+) | Yes (Phase 4+) | `587` | SMTP port |
| `SMTP_USER` | No (Phase 4+) | Yes (Phase 4+) | `you@example.com` | SMTP authentication username |
| `SMTP_PASS` | No (Phase 4+) | Yes (Phase 4+) | `your_smtp_password` | SMTP authentication password |

---

## 🛠️ How to Obtain External Credentials

### 1. JWT Secret Key (`JWT_SECRET`)
Generate a cryptographically secure 256-bit random key via terminal:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```
Or via OpenSSL:
```bash
openssl rand -hex 32
```
Set in `.env`:
```env
JWT_SECRET=4f8b2d3e1a7c5b9... # (64-character hex string)
JWT_EXPIRES_IN=7d
COORDINATOR_KEY=your_secure_coordinator_invitation_secret
```

---

### 2. OpenRouter API Key (`OPENROUTER_API_KEY`)
> **Mandatory Policy:** OpenRouter is the designated LLM gateway for CareerSync AI. Do not use direct vendor APIs or train custom ML models.

1. Navigate to **[https://openrouter.ai](https://openrouter.ai)** and create an account.
2. Go to **Settings** → **Keys** ([https://openrouter.ai/keys](https://openrouter.ai/keys)).
3. Click **"Create Key"** and copy the generated key (`sk-or-v1-...`).
4. Set in `.env`:
   ```env
   OPENROUTER_API_KEY=sk-or-v1-xxxxxxxxxxxxxxxxxxxx
   OPENROUTER_MODEL=meta-llama/llama-3.3-70b-instruct:free
   OPENROUTER_BASE_URL=https://openrouter.ai/api/v1
   ```

---

### 3. MongoDB Connection String (`MONGO_URI`)
* **Local:** `mongodb://localhost:27017/careersync`
* **Atlas:** `mongodb+srv://<username>:<password>@cluster0.mongodb.net/careersync?retryWrites=true&w=majority`
