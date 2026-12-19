import re

import httpx
import pytest
from fastapi.testclient import TestClient
from structlog.testing import capture_logs

from verai.api.main import app

# Synthetic and never resolvable: RFC 6761 reserves `.invalid`. The query keeps
# the libpq parameters Neon hands out, so a driver that rejects `sslmode` or
# `channel_binding` fails this test instead of reporting the database as down.
UNREACHABLE_DATABASE_URL = (
    "postgresql://verai:not-a-secret@unreachable.invalid/verai"
    "?sslmode=require&channel_binding=require"
)

DATABASE_UNAVAILABLE_PROBLEM = {
    "type": "about:blank",
    "title": "Service Unavailable",
    "status": 503,
    "code": "database_unavailable",
}

# backend.md adds `request_id` to every problem. Any other member, such as
# `detail`, is where exception text would leak.
PERMITTED_PROBLEM_MEMBERS = {*DATABASE_UNAVAILABLE_PROBLEM, "request_id"}

# `.invalid` also covers a host the driver rewrites, such as `api.invalid`.
CONNECTION_DETAILS = ("postgresql://", "verai:", "not-a-secret", ".invalid")

# A class name, optionally qualified. Error text, which can hold the host, has
# spaces or colons, so it can't pass as an error type even without a marker.
ERROR_TYPE_PATTERN = re.compile(r"[A-Za-z_][A-Za-z0-9_.]*")


def get_readiness_with_unreachable_database(
    monkeypatch: pytest.MonkeyPatch,
) -> httpx.Response:
    monkeypatch.setenv("DATABASE_URL", UNREACHABLE_DATABASE_URL)
    with TestClient(app) as client:
        return client.get("/health/ready")


def test_readiness_reports_database_unavailable_when_database_is_unreachable(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    response = get_readiness_with_unreachable_database(monkeypatch)

    assert response.status_code == 503
    assert response.headers["content-type"].split(";")[0] == "application/problem+json"
    problem = response.json()
    agreed_members = {name: problem.get(name) for name in DATABASE_UNAVAILABLE_PROBLEM}
    assert agreed_members == DATABASE_UNAVAILABLE_PROBLEM


def test_readiness_error_does_not_reveal_connection_details(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    response = get_readiness_with_unreachable_database(monkeypatch)

    # Without this a 404 or any other unrelated answer would pass vacuously.
    assert response.status_code == 503
    assert set(response.json()) <= PERMITTED_PROBLEM_MEMBERS
    for detail in CONNECTION_DETAILS:
        assert detail not in response.text
        assert not any(detail in value for value in response.headers.values())


def test_health_answers_while_database_is_unreachable(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("DATABASE_URL", UNREACHABLE_DATABASE_URL)
    with TestClient(app) as client:
        response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_readiness_failure_log_carries_only_the_error_type(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    with capture_logs() as captured_events:
        response = get_readiness_with_unreachable_database(monkeypatch)

    # Without this a readiness that never checked would pass vacuously.
    assert response.status_code == 503
    unreachable_events = [
        event for event in captured_events if event["event"] == "database_unreachable"
    ]
    assert len(unreachable_events) == 1
    assert set(unreachable_events[0]) == {"event", "log_level", "error_type"}
    error_type = unreachable_events[0]["error_type"]
    assert isinstance(error_type, str)
    assert ERROR_TYPE_PATTERN.fullmatch(error_type)
    for event in captured_events:
        for detail in CONNECTION_DETAILS:
            assert not any(detail in str(value) for value in event.values())
