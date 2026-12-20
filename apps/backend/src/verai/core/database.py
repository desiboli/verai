"""The database engine and the readiness probe."""

import asyncio
from typing import Any
from uuid import uuid4

import structlog
from pydantic import SecretStr
from sqlalchemy import text
from sqlalchemy.engine import make_url
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine

DATABASE_READINESS_TIMEOUT_SECONDS = 5

ASYNC_DRIVER_NAME = "postgresql+asyncpg"

LIBPQ_ONLY_QUERY_PARAMETERS = ("sslmode", "channel_binding")

CERTIFICATE_VERIFYING_SSL_MODES = frozenset({"require", "verify-ca", "verify-full"})
PASSED_THROUGH_SSL_MODES = frozenset({"disable", "allow", "prefer"})

logger = structlog.get_logger(__name__)


def create_database_engine(database_url: SecretStr) -> AsyncEngine:
    url = make_url(database_url.get_secret_value()).set(drivername=ASYNC_DRIVER_NAME)
    ssl_mode = url.query.get("sslmode")
    connect_args: dict[str, Any] = {
        "prepared_statement_name_func": lambda: f"__asyncpg_{uuid4()}__",
        "ssl": _get_ssl_connect_argument(ssl_mode),
    }

    return create_async_engine(
        url.difference_update_query(LIBPQ_ONLY_QUERY_PARAMETERS),
        connect_args=connect_args,
        pool_pre_ping=True,
    )


def _get_ssl_connect_argument(ssl_mode: str | tuple[str, ...] | None) -> bool | str:
    if ssl_mode is None or ssl_mode in CERTIFICATE_VERIFYING_SSL_MODES:
        return True
    if isinstance(ssl_mode, str) and ssl_mode in PASSED_THROUGH_SSL_MODES:
        return ssl_mode
    raise ValueError("DATABASE_URL has an unsupported sslmode")


async def is_database_reachable(engine: AsyncEngine) -> bool:
    try:
        async with asyncio.timeout(DATABASE_READINESS_TIMEOUT_SECONDS):
            async with engine.connect() as connection:
                await connection.execute(text("SELECT 1"))
    except (OSError, SQLAlchemyError, TimeoutError) as error:
        logger.error("database_unreachable", error_type=type(error).__name__)
        return False
    return True
