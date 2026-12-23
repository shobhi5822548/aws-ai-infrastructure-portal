from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


Environment = Literal["DEV", "QA", "UAT", "PROD"]


class ResourceSelection(BaseModel):
    model_config = ConfigDict(extra="forbid")

    enabled: bool = True
    configuration: dict[str, Any] = Field(default_factory=dict)


class IAMConfiguration(BaseModel):
    model_config = ConfigDict(extra="forbid")

    create_service_roles: bool = True


class LoggingConfiguration(BaseModel):
    model_config = ConfigDict(extra="forbid")

    cloudwatch: bool = True
    cloudtrail: bool = True
    vpc_flow_logs: bool = False
    bedrock_invocation_logging: bool = False


class TeamCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    team_name: str = Field(min_length=2, max_length=80, pattern=r"^[a-zA-Z0-9][a-zA-Z0-9 ._-]*$")


class ResourceRequestCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    project_name: str = Field(min_length=2, max_length=80, pattern=r"^[a-zA-Z0-9][a-zA-Z0-9._-]*$")
    team_id: str = Field(pattern=r"^team-\d{2,}$")
    project_description: str | None = Field(default=None, max_length=500)
    environment: Environment
    aws_account_id: str | None = Field(default=None, pattern=r"^\d{12}$")
    aws_region: str = Field(min_length=3, max_length=32, pattern=r"^[a-z]{2}(-gov)?-[a-z]+-\d+$")
    resources: dict[str, ResourceSelection] = Field(min_length=1)
    iam_configuration: IAMConfiguration = Field(default_factory=IAMConfiguration)
    logging_configuration: LoggingConfiguration = Field(default_factory=LoggingConfiguration)

    @field_validator("resources")
    @classmethod
    def resource_keys_are_supported(cls, resources: dict[str, ResourceSelection]) -> dict[str, ResourceSelection]:
        supported = {
            "bedrock",
            "sagemaker",
            "s3",
            "dynamodb",
            "rds_aurora",
            "opensearch",
            "lambda",
            "ec2",
            "vpc",
            "kms",
            "iam",
            "secretsmanager",
        }
        unknown = set(resources) - supported
        if unknown:
            raise ValueError(f"Unsupported resource types: {', '.join(sorted(unknown))}")
        return resources

    @model_validator(mode="after")
    def require_an_enabled_resource(self) -> "ResourceRequestCreate":
        if not any(resource.enabled for resource in self.resources.values()):
            raise ValueError("At least one resource must be enabled")
        for resource_name, resource in self.resources.items():
            sensitive_key = _find_sensitive_input(resource.configuration)
            if sensitive_key:
                raise ValueError(
                    f"Do not submit {sensitive_key} in request configuration. "
                    "Use AWS Secrets Manager for secret values."
                )
        return self


def _find_sensitive_input(value: Any) -> str | None:
    forbidden_keys = {
        "password",
        "master_password",
        "db_password",
        "secret_value",
        "secret_string",
        "secret_access_key",
        "aws_secret_access_key",
        "access_key",
        "aws_access_key_id",
        "client_secret",
        "credentials",
    }
    if isinstance(value, dict):
        for key, child in value.items():
            normalized_key = str(key).lower().replace("-", "_")
            if normalized_key in forbidden_keys:
                return str(key)
            match = _find_sensitive_input(child)
            if match:
                return match
    elif isinstance(value, list):
        for child in value:
            match = _find_sensitive_input(child)
            if match:
                return match
    return None


class ResourceStatus(BaseModel):
    enabled: bool
    status: str
    configuration: dict[str, Any]


class ResourceRequestRecord(BaseModel):
    request_id: str
    project_name: str
    project_description: str | None
    environment: Environment
    aws_account_id: str | None
    aws_region: str
    resources: dict[str, ResourceStatus]
    iam_configuration: IAMConfiguration
    logging_configuration: LoggingConfiguration
    request_status: str
    terraform_job_id: str | None
    terraform_outputs: dict[str, Any]
    error_details: str | None
    created_at: str
    updated_at: str

