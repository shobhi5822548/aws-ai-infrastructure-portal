from datetime import UTC, datetime
from typing import Any
from uuid import uuid4

from app.repositories.request_repository import RequestRepository, request_repository
from app.schemas.resources import ResourceRequestCreate


def _now() -> str:
    return datetime.now(UTC).isoformat()


class RequestService:
    def __init__(self, repository: RequestRepository = request_repository) -> None:
        self.repository = repository

    def create(self, payload: ResourceRequestCreate) -> dict[str, Any]:
        team = self.repository.get_team(payload.team_id)
        if team is None:
            raise TeamNotFoundError(payload.team_id)
        now = _now()
        record = {
            "request_id": f"req-{uuid4().hex}",
            "team_id": team["team_id"],
            "team_name": team["team_name"],
            "project_name": payload.project_name,
            "project_description": payload.project_description,
            "environment": payload.environment,
            "aws_account_id": payload.aws_account_id,
            "aws_region": payload.aws_region,
            "resources": {
                name: {
                    "enabled": resource.enabled,
                    "configuration": resource.configuration,
                    "status": "PENDING" if resource.enabled else "NOT_SELECTED",
                }
                for name, resource in payload.resources.items()
            },
            "iam_configuration": payload.iam_configuration.model_dump(),
            "logging_configuration": payload.logging_configuration.model_dump(),
            "request_status": "PENDING",
            "terraform_job_id": None,
            "terraform_outputs": {},
            "error_details": None,
            "created_at": now,
            "updated_at": now,
        }
        self.repository.create(record)
        return record

    def get(self, request_id: str) -> dict[str, Any] | None:
        return self.repository.get(request_id)

    def register_team(self, team_name: str) -> dict[str, Any]:
        return self.repository.create_team(team_name.strip())


class TeamNotFoundError(LookupError):
    pass


request_service = RequestService()

