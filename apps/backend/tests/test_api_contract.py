from collections.abc import Iterator

import pytest
from fastapi.routing import APIRoute, RouteContext, iter_route_contexts
from pydantic import BaseModel

from verai.api.main import app


def documented_routes() -> Iterator[RouteContext]:
    for route in iter_route_contexts(app.routes):
        if isinstance(route.original_route, APIRoute) and route.include_in_schema:
            yield route


def test_operation_ids_are_unique_route_function_names() -> None:
    paths = app.openapi()["paths"]
    operation_ids: set[str] = set()
    for route in documented_routes():
        assert route.endpoint
        assert route.path_format
        assert route.methods
        for method in route.methods:
            operation = paths[route.path_format][method.lower()]
            operation_id = operation["operationId"]
            assert operation_id == route.endpoint.__name__
            assert operation_id not in operation_ids
            operation_ids.add(operation_id)
    assert operation_ids


def test_api_responses_have_pydantic_models() -> None:
    for route in documented_routes():
        model = route.response_model
        assert isinstance(model, type), route.path
        assert issubclass(model, BaseModel), route.path


@pytest.mark.parametrize(
    ("path", "status"),
    [("/health", "ok"), ("/health/ready", "ready")],
)
def test_health_contract_requires_the_service_status(path: str, status: str) -> None:
    contract = app.openapi()
    response = contract["paths"][path]["get"]["responses"]["200"]
    schema = response["content"]["application/json"]["schema"]
    assert "$ref" in schema
    model = contract["components"]["schemas"][schema["$ref"].split("/")[-1]]
    assert model["required"] == ["status"]
    assert model["properties"]["status"]["const"] == status
