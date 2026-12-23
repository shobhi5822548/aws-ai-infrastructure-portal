import os
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    aws_region: str = "us-east-1"
    portal_requests_table: str | None = None
    aws_endpoint_url_dynamodb: str | None = None
    sqs_queue_url: str | None = None
    cors_allowed_origins: str = "http://localhost:5173"

    @property
    def effective_table_name(self) -> str | None:
        return self.portal_requests_table or os.getenv("DYNAMODB_TABLE_NAME")


@lru_cache
def get_settings() -> Settings:
    return Settings()

