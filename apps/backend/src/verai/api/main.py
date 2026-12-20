from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.routing import APIRoute
from scalar_fastapi import add_scalar_reference

from verai.api.health import router as health_router
from verai.core.config import load_settings
from verai.core.database import create_database_engine


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    settings = load_settings()
    database_engine = create_database_engine(settings.database_url)
    app.state.database_engine = database_engine
    try:
        yield
    finally:
        await database_engine.dispose()


def operation_id(route: APIRoute) -> str:
    return route.endpoint.__name__


app = FastAPI(
    title="Verai API", lifespan=lifespan, generate_unique_id_function=operation_id
)

add_scalar_reference(app)

app.include_router(health_router)
