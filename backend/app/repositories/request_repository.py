from datetime import UTC, datetime
from typing import Any

import boto3
from boto3.dynamodb.conditions import Attr

from app.core.settings import get_settings


class PortalTableNotConfiguredError(RuntimeError):
    pass


class RequestRepository:
    def __init__(self) -> None:
        self._table: Any | None = None

    @property
    def table(self) -> Any:
        if self._table is not None:
            return self._table

        settings = get_settings()
        table_name = settings.effective_table_name
        if not table_name:
            raise PortalTableNotConfiguredError(
                "Portal DynamoDB table is not configured. Set PORTAL_REQUESTS_TABLE."
            )

        dynamodb = boto3.resource(
            "dynamodb",
            region_name=settings.aws_region,
            endpoint_url=settings.aws_endpoint_url_dynamodb,
        )
        self._table = dynamodb.Table(table_name)
        return self._table

    def create(self, item: dict[str, Any]) -> None:
        self.table.put_item(
            Item=item,
            ConditionExpression=Attr("request_id").not_exists(),
        )

    def create_team(self, team_name: str) -> dict[str, Any]:
        counter = self.table.update_item(
            Key={"request_id": "TEAM#COUNTER"},
            UpdateExpression="ADD team_sequence :one",
            ExpressionAttributeValues={":one": 1},
            ReturnValues="UPDATED_NEW",
        )
        sequence = int(counter["Attributes"]["team_sequence"])
        team_id = f"team-{sequence:02d}"
        item = {
            "request_id": f"TEAM#{team_id}",
            "record_type": "TEAM",
            "team_id": team_id,
            "team_name": team_name,
            "created_at": datetime.now(UTC).isoformat(),
        }
        self.table.put_item(Item=item, ConditionExpression=Attr("request_id").not_exists())
        return item

    def get_team(self, team_id: str) -> dict[str, Any] | None:
        response = self.table.get_item(
            Key={"request_id": f"TEAM#{team_id}"},
            ConsistentRead=True,
        )
        return response.get("Item")

    def get(self, request_id: str) -> dict[str, Any] | None:
        response = self.table.get_item(Key={"request_id": request_id}, ConsistentRead=True)
        return response.get("Item")

    def update_status(
        self,
        request_id: str,
        request_status: str,
        *,
        error_details: str | None = None,
        expected_status: str | None = None,
    ) -> None:
        condition = "attribute_exists(request_id)"
        values: dict[str, Any] = {
            ":request_status": request_status,
            ":updated_at": datetime.now(UTC).isoformat(),
            ":error_details": error_details,
        }
        if expected_status:
            condition += " AND request_status = :expected_status"
            values[":expected_status"] = expected_status

        self.table.update_item(
            Key={"request_id": request_id},
            UpdateExpression=(
                "SET request_status = :request_status, updated_at = :updated_at, "
                "error_details = :error_details"
            ),
            ConditionExpression=condition,
            ExpressionAttributeValues=values,
        )


request_repository = RequestRepository()

