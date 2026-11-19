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
| `MONGO_URI` | Yes (Phase 2+) | Yes | `mongodb://localhost:27017/careersync` | MongoDB connection string |
| `JWT_SECRET` | No (Phase 2+) | Yes (Phase 2+) | `None` | Secret key for signing JSON Web Tokens |
| `JWT_EXPIRES_IN`| No | No | `7d` | Lifetime duration for issued JWT tokens |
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

### 1. OpenRouter API Key (`OPENROUTER_API_KEY`)
> **Mandatory Policy:** OpenRouter is the designated LLM gateway for CareerSync AI. Do not use direct vendor APIs or train custom ML models.

1. Navigate to **[https://openrouter.ai](https://openrouter.ai)** and create an account (or sign in with GitHub/Google).
2. Go to **Settings** → **Keys** ([https://openrouter.ai/keys](https://openrouter.ai/keys)).
3. Click **"Create Key"**.
4. Provide a friendly name (e.g. `CareerSync AI Dev`).
5. Copy the generated key (starts with `sk-or-v1-...`).
6. Set in `.env`:
   ```env
   OPENROUTER_API_KEY=sk-or-v1-xxxxxxxxxxxxxxxxxxxx
   OPENROUTER_MODEL=meta-llama/llama-3.3-70b-instruct:free
   OPENROUTER_BASE_URL=https://openrouter.ai/api/v1
   ```

---

### 2. MongoDB Connection String (`MONGO_URI`)

#### Local MongoDB (Recommended for Offline Dev)
1. Download and install **MongoDB Community Server** from [https://www.mongodb.com/try/download/community](https://www.mongodb.com/try/download/community).
2. Start the local MongoDB service.
3. Default URI:
   ```env
   MONGO_URI=mongodb://localhost:27017/careersync
   ```

#### Cloud MongoDB (MongoDB Atlas)
1. Register at **[https://www.mongodb.com/cloud/atlas](https://www.mongodb.com/cloud/atlas)**.
2. Create a free shared cluster (M0 sandbox).
3. Under **Database Access**, create a database user and record the username and password.
4. Under **Network Access**, add your current IP address (or `0.0.0.0/0` for development).
5. Click **Connect** → **Drivers** → Node.js and copy the connection string:
   ```env
   MONGO_URI=mongodb+srv://<username>:<password>@cluster0.mongodb.net/careersync?retryWrites=true&w=majority
   ```

---

### 3. JWT Secret Key (`JWT_SECRET`)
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
```

---

### 4. GitHub Token (`GITHUB_TOKEN`)
Required for Feature 4 (GitHub Project Review module):
1. Sign in to GitHub and visit **[https://github.com/settings/tokens](https://github.com/settings/tokens)**.
2. Select **Generate new token (classic)**.
3. Check the `public_repo` scope (or `repo` if private repo review is desired) and `read:user`.
4. Copy the personal access token (`ghp_...`).
5. Set in `.env`:
   ```env
   GITHUB_TOKEN=ghp_xxxxxxxxxxxxxxxxxxxx
   ```

---

### 5. Judge0 Code Sandbox (`CODE_RUNNER_URL` & `CODE_RUNNER_KEY`)
Required for Feature 2 (Weekly Coding Challenge module):
* **Option A: RapidAPI Hosted Judge0:**
  1. Visit [Judge0 CE on RapidAPI](https://rapidapi.com/judge0-official/api/judge0-ce).
  2. Subscribe to the free tier and copy your `X-RapidAPI-Key`.
  3. Set `CODE_RUNNER_URL=https://judge0-ce.p.rapidapi.com` and `CODE_RUNNER_KEY=<your-key>`.
* **Option B: Self-Hosted Docker:**
  1. Deploy locally: `docker run -it -p 2358:2358 judge0/judge0:latest`.
  2. Set `CODE_RUNNER_URL=http://localhost:2358` (no key required for local instance).

---

### 6. SMTP Email Credentials (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`)
Required for placement drive alerts and password resets:
* **For Local Testing:** Use [Ethereal Email](https://ethereal.email) (auto-generates disposable test accounts) or [Mailtrap](https://mailtrap.io).
* **For Production:** Use [Brevo](https://www.brevo.com), SendGrid, or AWS SES SMTP credentials.

