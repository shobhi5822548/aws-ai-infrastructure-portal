# AWS AI Infrastructure Self-Service Portal

Starter scaffold for an enterprise AWS AI infrastructure self-service portal. This repository contains a Vite/React frontend, FastAPI backend, Terraform module foundations, and Kubernetes manifest locations. Business logic and AWS resources are intentionally not implemented.

## Prerequisites

- Ubuntu Linux, Git, Python 3.11+, Node.js 20+ with npm
- Terraform and Docker are useful for later infrastructure work

## Frontend

```bash
cd frontend
npm install
npm run dev
```

Vite serves the starter app at http://localhost:5173. Set `VITE_API_BASE_URL` in `frontend/.env.local` if needed (Vite environment values are public).

## Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

FastAPI serves at http://localhost:8000; interactive API docs are at `/docs`. The API routes are placeholders and do not provision infrastructure. AWS SDK credentials, if needed later, should be supplied through a secure local AWS profile or workload identity, never committed to this repository.

## Configuration

Copy the root `.env.example` as a reference; configure environment-specific values outside version control. Terraform modules and environment directories are skeletons only. Review plans and security configuration before any future deployment.
