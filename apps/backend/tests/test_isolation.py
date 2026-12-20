from collections.abc import Callable
from contextlib import AbstractAsyncContextManager
from dataclasses import dataclass

import pytest
from fastapi import FastAPI
from fastapi.routing import iter_route_contexts
from httpx import ASGITransport, AsyncClient
from pydantic import SecretStr
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine
from starlette.routing import compile_path

from verai.api.health import health
from verai.api.main import app

type Operation = tuple[str, str]
ORG_PATH = "/api/v1/orgs/{org_id}"
PUBLIC = {
    ("GET", "/health"),
    ("GET", "/health/ready"),
    ("GET", "/scalar"),
    *{
        (method, path)
        for method in ("GET", "HEAD")
        for path in ("/openapi.json", "/docs", "/docs/oauth2-redirect", "/redoc")
    },
}


@dataclass(frozen=True)
class Actor:
    subject: str
    token: SecretStr


@dataclass(frozen=True)
class IsolationCase:
    engine: AsyncEngine
    path: str
    authorized: Actor
    other_organization: Actor
    outside_project: Actor
    reader: Actor | None = None
    body: object = None


CASES: dict[Operation, Callable[[], AbstractAsyncContextManager[IsolationCase]]] = {}
TENANT_CONDITIONS = {
    "(organization_id = current_setting('app.org_id'::text))",
    "(organization_id = current_setting('app.org_id'::text, true))",
}
TENANT_POLICIES = text("""
    SELECT c.relname,
           row_security_active(c.oid) AND NOT pg_has_role(c.relowner, 'USAGE')
             AND a.attnotnull AND a.atttypid = 'text'::regtype
             AND p.polcmd = '*' AND (0 = ANY(p.polroles) OR current_user::regrole = ANY(p.polroles)),
           pg_get_expr(p.polqual, c.oid), pg_get_expr(p.polwithcheck, c.oid)
    FROM pg_class c
    LEFT JOIN pg_attribute a ON c.oid = a.attrelid
      AND a.attname = 'organization_id' AND NOT a.attisdropped
    LEFT JOIN pg_policy p ON c.oid = p.polrelid AND p.polpermissive
    WHERE c.relnamespace = 'app'::regnamespace AND c.relkind IN ('r', 'p')
""")


def tenant_operations(api: FastAPI) -> set[Operation]:
    operations: set[Operation] = set()
    for route in iter_route_contexts(api.routes):
        path = route.path_format
        assert path, f"Review isolation for {route.path}"
        assert route.methods, f"Review isolation for {path}"
        for method in route.methods:
            operation = (method, path)
            assert operation not in operations, f"Duplicate operation {operation}"
            operations.add(operation)
    tenant = operations - PUBLIC
    for _, path in tenant:
        assert path == ORG_PATH or path.startswith(f"{ORG_PATH}/"), path
    return tenant


async def require_test_database(engine: AsyncEngine) -> None:
    assert engine.dialect.name == "postgresql"
    database = engine.url.database
    assert database
    assert database.startswith("test_"), "Use a dedicated test database"
    async with engine.connect() as connection:
        row = await connection.execute(
            text(
                "SELECT current_database(), current_user, current_setting('row_security'), "
                "rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user"
            )
        )
        assert tuple(row.one()) == (database, "app_svc", "on", False, False)
        policies = (await connection.execute(TENANT_POLICIES)).all()
        assert policies, "Seed the tenant schema"
        for table, protected, using, with_check in policies:
            assert protected, f"Check app.{table} owner, tenant column and RLS policy"
            assert using in TENANT_CONDITIONS, f"Check app.{table} USING"
            assert with_check in TENANT_CONDITIONS, f"Check app.{table} WITH CHECK"


def assert_access(method: str, statuses: dict[str, int]) -> None:
    assert 200 <= statuses.get("authorized", 0) < 300
    denied = {"other_organization": 404, "outside_project": 404}
    if method not in {"GET", "HEAD"}:
        denied["reader"] = 403
    assert statuses == {**denied, "authorized": statuses["authorized"]}


async def exercise_operation(operation: Operation, case: IsolationCase) -> None:
    method, template = operation
    assert compile_path(template)[0].fullmatch(case.path), operation
    assert "{" not in case.path, "Provide a concrete resource path"
    actors = {
        "other_organization": case.other_organization,
        "outside_project": case.outside_project,
    }
    if method not in {"GET", "HEAD"}:
        assert case.reader, f"Missing reader for {operation}"
        actors["reader"] = case.reader
    actors["authorized"] = case.authorized
    assert all(actor.subject and actor.token for actor in actors.values())
    assert len({actor.subject for actor in actors.values()}) == len(actors)
    assert len({actor.token for actor in actors.values()}) == len(actors)
    assert app.state.database_engine is case.engine
    await require_test_database(case.engine)
    statuses: dict[str, int] = {}
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as client:
        for name, actor in actors.items():
            client.cookies.clear()
            response = await client.request(
                method,
                case.path,
                headers={"Authorization": f"Bearer {actor.token.get_secret_value()}"},
                json=case.body,
            )
            statuses[name] = response.status_code
    assert_access(method, statuses)


@pytest.mark.asyncio
async def test_api_inventory_requires_executable_isolation_cases() -> None:
    assert tenant_operations(app) == set(CASES), "Register each operation in CASES"
    for operation, provision in CASES.items():
        async with provision() as case:
            await exercise_operation(operation, case)


def test_hidden_routes_also_require_isolation_cases() -> None:
    api = FastAPI()
    path = f"{ORG_PATH}/probe"
    api.add_api_route(path, health, methods=["GET", "POST"], include_in_schema=False)
    assert tenant_operations(api) == {("GET", path), ("POST", path)}


def test_routes_without_an_explicit_tenant_fail_closed() -> None:
    api = FastAPI()
    api.add_api_route("/api/v1/probe", health)
    with pytest.raises(AssertionError, match="/api/v1/probe"):
        tenant_operations(api)


def test_authorized_access_and_all_denials_are_required() -> None:
    statuses = {"authorized": 200, "outside_project": 404, "other_organization": 404}
    assert_access("GET", statuses)
    with pytest.raises(AssertionError):
        assert_access("POST", statuses)
    assert_access("POST", {**statuses, "reader": 403})


@pytest.mark.parametrize(
    ("actor", "wrong_status"),
    [
        ("authorized", 404),
        ("other_organization", 200),
        ("outside_project", 403),
        ("reader", 200),
    ],
)
def test_incorrect_access_fails_the_guard(actor: str, wrong_status: int) -> None:
    statuses = {
        "authorized": 201,
        "other_organization": 404,
        "outside_project": 404,
        "reader": 403,
    }
    with pytest.raises(AssertionError):
        assert_access("POST", {**statuses, actor: wrong_status})
