# MarketIQ — Setup Guide

## Prerequisites

- **Python** 3.12+ (tested on Python 3.14.7)
- **Node.js** 20+ and **npm** 10+ (tested on Node 24.21.0)
- **PostgreSQL** 14+ (local binary installation or **Docker Compose**)
- *(Optional)* **Ollama** for local LLM narrative refinement

---

## Option A: Local Development (Windows / PowerShell)

### 1. Clone & Configure Environment

```powershell
git clone https://github.com/tuhin-hash/MarketIQ.git
cd MarketIQ
Copy-Item .env.example .env
```

Edit `.env` and set:
- A strong `POSTGRES_PASSWORD` (and update `DATABASE_URL` / `TEST_DATABASE_URL` to match).
- A randomly generated `SECRET_KEY`:
  ```powershell
  python -c "import secrets; print(secrets.token_urlsafe(48))"
  ```
- A local synthetic `DEMO_USER_PASSWORD` for the seeded demo account (`demo@marketiq.io`).

> **Never commit `.env` to Git.** It is already ignored in `.gitignore`.

### 2. Start PostgreSQL

**Using an existing PostgreSQL server**: create `marketiq_db` and `marketiq_test_db` and point `DATABASE_URL` / `TEST_DATABASE_URL` to your instance.

**Using the isolated local dev helper (no existing cluster modified)**:
```powershell
powershell -ExecutionPolicy Bypass -File .\database\init_local_pg.ps1 -Action start
```
To stop it later:
```powershell
powershell -ExecutionPolicy Bypass -File .\database\init_local_pg.ps1 -Action stop
```

### 3. Backend Setup, Migrations & Seed

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# Apply PostgreSQL migrations
alembic upgrade head

# Seed idempotent synthetic dataset (24 campaigns, 4,008 metrics, 600 customers, 3,076 orders)
python -m app.seed.seed_data

# Start FastAPI server
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

API docs available at `http://127.0.0.1:8000/docs`.

### 4. Frontend Setup

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://127.0.0.1:5173`. Sign in with `demo@marketiq.io` and the `DEMO_USER_PASSWORD` configured in your `.env`, or register a new analyst account directly from the sign-in screen.

---

## Option B: Docker Compose

Ensure Docker Desktop is running and `.env` is configured:

```bash
cp .env.example .env
# Edit .env with strong local values
docker compose up --build
```

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:8000`
- Swagger Docs: `http://localhost:8000/docs`
- PostgreSQL: `localhost:5435`
