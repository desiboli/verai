from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """The backend's config, read from the environment that Varlock supplies."""

    model_config = SettingsConfigDict(extra="ignore")

    database_url: SecretStr


def load_settings() -> Settings:
    """Read the settings at startup, never at import, so importing the app needs no env."""
    # pydantic-settings fills the fields from the environment, which pyright can't see.
    return Settings()  # pyright: ignore[reportCallIssue]
