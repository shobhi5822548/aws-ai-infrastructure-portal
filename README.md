# AWS AI Infrastructure Self-Service Portal

The repository is organized into three areas: the React frontend, FastAPI
backend, and Terraform provisioning foundation. Each area has its own `docker/`
and `k8s/` directories for its container and Kubernetes deployment files.

```text
frontend/
├── docker/       # Vite build and Nginx image
├── k8s/          # Frontend Deployment and Service manifests
└── src/           # React and TypeScript application

backend/
├── docker/       # FastAPI image
├── k8s/          # API Deployment, Service, and runtime configuration
└── app/            # FastAPI routes, schemas, services, and repositories

terraform/
├── bootstrap/    # Shared EKS, portal table, queue, KMS, logs, and state
├── docker/       # Terraform execution image (to be implemented)
├── k8s/          # Terraform worker and Job manifests
├── environments/ # DEV, QA, and PROD compositions
└── modules/      # Reusable AWS resource modules
```

## Local development

Frontend:

```bash
cd frontend
npm ci
npm run dev
```

FastAPI backend:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

The frontend is served at `http://localhost:5173`; FastAPI and Swagger are at
`http://localhost:8000` and `http://localhost:8000/docs`. Without
`VITE_API_BASE_URL`, the selector uses local preview state. When configured,
Submit calls `POST /resources/save`, then `POST /provision/{request_id}`. The
status page polls `GET /provision/{request_id}/status` every three seconds.

The save and queue APIs require a deployed portal DynamoDB table and SQS queue.
The Terraform bootstrap has not been applied. The queue worker and Terraform
Job execution are still pending, so a live request can be saved and queued but
will not yet provision resources.

For local integration, create `frontend/.env.local` with
`VITE_API_BASE_URL=http://localhost:8000/api/v1`. Configure `PORTAL_REQUESTS_TABLE`
and `SQS_QUEUE_URL` for FastAPI only after the portal table and queue exist.
Neither application creates AWS resources when it starts.

## Build container images

Run these commands from the repository root. Each command uses its component
folder as the Docker build context:

```bash
docker build -f frontend/docker/Dockerfile -t aws-ai-portal-frontend:local frontend
docker build -f backend/docker/Dockerfile -t aws-ai-portal-backend:local backend
```

## Kubernetes manifests

The namespace manifest is in `terraform/k8s/namespace.yaml`; frontend and API
workloads have their own manifests under `frontend/k8s/` and `backend/k8s/`.
The provisioner workload and its namespace-scoped Job permissions are under
`terraform/k8s/workers/`. Its Terraform Job template is still pending the
provisioner implementation.

These manifests are deployment templates. Before applying them to EKS, build
and push the images to ECR, replace the placeholder image references, set the
actual region/table/queue values, and create the required EKS Pod Identity
associations. The provisioner image and worker code do not exist yet.

## Terraform bootstrap

The bootstrap configuration is under `terraform/bootstrap`. It requires an
explicit admin/VPN CIDR for public EKS API access. Review its README and cost
implications. No Terraform apply has been run, and no AWS resources are created
when the frontend or backend starts.

Use AWS profiles or temporary credentials. Never commit credentials or local
Terraform variables.
