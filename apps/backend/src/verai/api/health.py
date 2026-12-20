from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncEngine

from verai.core.database import is_database_reachable

PROBLEM_JSON_MEDIA_TYPE = "application/problem+json"

router = APIRouter()


class LivenessStatus(BaseModel):
    status: Literal["ok"]


class ReadinessStatus(BaseModel):
    status: Literal["ready"]


class ProblemDetails(BaseModel):
    """An error answer as RFC 9457 problem details, with Verai's stable `code`."""

    type: str
    title: str
    status: int
    code: str


DATABASE_UNAVAILABLE_PROBLEM = ProblemDetails(
    type="about:blank",
    title="Service Unavailable",
    status=503,
    code="database_unavailable",
)


def get_database_engine(request: Request) -> AsyncEngine:
    return request.app.state.database_engine


@router.get("/health", response_model=LivenessStatus)
async def health() -> LivenessStatus:
    return LivenessStatus(status="ok")


@router.get(
    "/health/ready",
    response_model=ReadinessStatus,
    responses={
        503: {
            "description": "The database can't be reached: `database_unavailable`.",
            "model": ProblemDetails,
            "content": {
                PROBLEM_JSON_MEDIA_TYPE: {
                    "schema": {"$ref": "#/components/schemas/ProblemDetails"}
                }
            },
        }
    },
)
async def get_readiness(
    engine: Annotated[AsyncEngine, Depends(get_database_engine)],
) -> ReadinessStatus | JSONResponse:
    if await is_database_reachable(engine):
        return ReadinessStatus(status="ready")
    return JSONResponse(
        DATABASE_UNAVAILABLE_PROBLEM.model_dump(),
        status_code=503,
        media_type=PROBLEM_JSON_MEDIA_TYPE,
    )
