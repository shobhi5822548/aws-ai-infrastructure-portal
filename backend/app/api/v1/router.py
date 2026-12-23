from botocore.exceptions import BotoCoreError, ClientError
from fastapi import APIRouter, HTTPException, status

from app.repositories.request_repository import PortalTableNotConfiguredError
from app.schemas.resources import ResourceRequestCreate, TeamCreate
from app.services.provisioning_service import (
    ProvisionQueueNotConfiguredError,
    ProvisionRequestNotFoundError,
    ProvisionStatusConflictError,
    provisioning_service,
)
from app.services.request_service import TeamNotFoundError, request_service

router = APIRouter()

RESOURCE_CATALOG = [
    {"id": "bedrock", "name": "Amazon Bedrock", "category": "AI & ML"},
    {"id": "sagemaker", "name": "SageMaker AI", "category": "AI & ML"},
    {"id": "s3", "name": "Amazon S3", "category": "Storage & Database"},
    {"id": "dynamodb", "name": "Amazon DynamoDB", "category": "Storage & Database"},
    {"id": "rds_aurora", "name": "RDS Aurora PostgreSQL", "category": "Storage & Database"},
    {"id": "opensearch", "name": "OpenSearch Serverless", "category": "Storage & Database"},
    {"id": "lambda", "name": "AWS Lambda", "category": "Compute"},
    {"id": "ec2", "name": "Amazon EC2", "category": "Compute"},
    {"id": "vpc", "name": "Amazon VPC", "category": "Networking"},
    {"id": "kms", "name": "AWS KMS", "category": "Security"},
    {"id": "iam", "name": "IAM roles & policies", "category": "Security"},
    {"id": "secretsmanager", "name": "AWS Secrets Manager", "category": "Security"},
]


def _storage_error(exc: Exception) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail="Portal request storage is unavailable. Check the DynamoDB table configuration and AWS permissions.",
    )


@router.get("/resources")
def list_resources() -> dict[str, list[dict[str, str]]]:
    return {"resources": RESOURCE_CATALOG}


@router.post("/teams/register", status_code=status.HTTP_201_CREATED)
def register_team(payload: TeamCreate) -> dict:
    try:
        team = request_service.register_team(payload.team_name)
    except (PortalTableNotConfiguredError, BotoCoreError, ClientError) as exc:
        raise _storage_error(exc) from exc
    return {
        "team_id": team["team_id"],
        "team_name": team["team_name"],
        "created_at": team["created_at"],
    }


@router.post("/resources/save", status_code=status.HTTP_201_CREATED)
def save_resource_request(payload: ResourceRequestCreate) -> dict:
    try:
        return request_service.create(payload)
    except TeamNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Team is not registered") from exc
    except (PortalTableNotConfiguredError, BotoCoreError, ClientError) as exc:
        raise _storage_error(exc) from exc


@router.get("/resources/{request_id}/config")
def get_resource_config(request_id: str) -> dict:
    try:
        record = request_service.get(request_id)
    except (PortalTableNotConfiguredError, BotoCoreError, ClientError) as exc:
        raise _storage_error(exc) from exc
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Request not found")
    return record


@router.post("/provision/{request_id}", status_code=status.HTTP_202_ACCEPTED)
def provision_request(request_id: str) -> dict:
    try:
        record = provisioning_service.enqueue(request_id)
    except ProvisionRequestNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Request not found") from exc
    except ProvisionQueueNotConfiguredError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except ProvisionStatusConflictError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except (PortalTableNotConfiguredError, BotoCoreError, ClientError) as exc:
        raise _storage_error(exc) from exc
    return {
        "request_id": record["request_id"],
        "request_status": record["request_status"],
        "terraform_job_id": record.get("terraform_job_id"),
        "updated_at": record["updated_at"],
    }


@router.get("/provision/{request_id}/status")
def get_provision_status(request_id: str) -> dict:
    try:
        record = request_service.get(request_id)
    except (PortalTableNotConfiguredError, BotoCoreError, ClientError) as exc:
        raise _storage_error(exc) from exc
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Request not found")
    return {
        "request_id": record["request_id"],
        "request_status": record["request_status"],
        "resources": record["resources"],
        "terraform_job_id": record["terraform_job_id"],
        "terraform_outputs": record["terraform_outputs"],
        "error_details": record["error_details"],
        "updated_at": record["updated_at"],
    }
