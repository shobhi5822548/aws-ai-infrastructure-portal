import json
from typing import Any

import boto3
from botocore.exceptions import ClientError

from app.core.settings import get_settings
from app.repositories.request_repository import RequestRepository, request_repository


class ProvisionQueueNotConfiguredError(RuntimeError):
    pass


class ProvisionRequestNotFoundError(LookupError):
    pass


class ProvisionStatusConflictError(RuntimeError):
    pass


class ProvisioningService:
    def __init__(self, repository: RequestRepository = request_repository) -> None:
        self.repository = repository

    def enqueue(self, request_id: str) -> dict[str, Any]:
        settings = get_settings()
        if not settings.sqs_queue_url:
            raise ProvisionQueueNotConfiguredError(
                "SQS_QUEUE_URL is required before provisioning can be queued."
            )

        record = self.repository.get(request_id)
        if record is None:
            raise ProvisionRequestNotFoundError(request_id)

        current_status = record["request_status"]
        if current_status in {"QUEUED", "PROVISIONING", "SUCCEEDED"}:
            return record
        if current_status != "PENDING":
            raise ProvisionStatusConflictError(
                f"Request cannot be queued from status {current_status}."
            )

        try:
            self.repository.update_status(
                request_id,
                "QUEUED",
                expected_status="PENDING",
            )
        except ClientError as exc:
            if exc.response.get("Error", {}).get("Code") == "ConditionalCheckFailedException":
                latest = self.repository.get(request_id)
                if latest and latest["request_status"] in {"QUEUED", "PROVISIONING", "SUCCEEDED"}:
                    return latest
                raise ProvisionStatusConflictError("Request status changed before it could be queued") from exc
            raise

        try:
            sqs = boto3.client("sqs", region_name=settings.aws_region)
            sqs.send_message(
                QueueUrl=settings.sqs_queue_url,
                MessageBody=json.dumps({"request_id": request_id, "action": "PROVISION"}),
            )
        except Exception as exc:
            self.repository.update_status(
                request_id,
                "PENDING",
                error_details="Provisioning queue submission failed; retry the request.",
                expected_status="QUEUED",
            )
            raise exc

        return self.repository.get(request_id) or record


provisioning_service = ProvisioningService()

