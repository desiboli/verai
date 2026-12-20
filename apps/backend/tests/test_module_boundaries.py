import ast
from collections.abc import Iterator
from importlib.util import resolve_name
from pathlib import Path

import pytest

import verai

DOMAIN_MODULES = {
    "identity",
    "projects",
    "agreements",
    "ledger",
    "refdata",
    "documents",
    "extraction",
    "review",
    "outcomes",
    "reporting",
    "audit",
}
PROVIDER_ADAPTERS = {
    "documents.adapters": ("boto3", "botocore", "google.cloud.storage"),
    "ai.adapters": (
        "pydantic_ai",
        "vertexai",
        "google.genai",
        "google.cloud.aiplatform",
        "openai",
        "anthropic",
    ),
}
DOCUMENT_IO = (
    "verai.core.database",
    "asyncpg",
    "sqlalchemy",
    "sqlite3",
    "psycopg",
    "socket",
    "http.client",
    "urllib.request",
    "requests",
    "httpx",
    "aiohttp",
    "io.open",
    "os.open",
    "tempfile",
    "shutil",
)


def import_targets(node: ast.Import | ast.ImportFrom, package: str) -> Iterator[str]:
    if isinstance(node, ast.Import):
        for alias in node.names:
            yield alias.name
    else:
        base = resolve_name("." * node.level + (node.module or ""), package)
        for alias in node.names:
            yield f"{base}.{alias.name}"


def import_remedy(source: Path, target: str) -> str | None:
    owner = source.parts[0]
    root, _, path = target.partition(".")
    module, _, member = path.partition(".")
    if (
        root == "verai"
        and module in DOMAIN_MODULES
        and module != owner
        and member.partition(".")[0] != "api"
    ):
        return f"Use verai.{module}.api."

    for adapter, providers in PROVIDER_ADAPTERS.items():
        if source.with_suffix("").parts[:2] == tuple(adapter.split(".")):
            continue
        if any(target == name or target.startswith(name + ".") for name in providers):
            return f"Move the provider call to {adapter}."

    if owner == "docengine" and any(
        target == name or target.startswith(name + ".") for name in DOCUMENT_IO
    ):
        return "Keep docengine pure. Pass content into the document engine."
    return None


def is_file_access(call: ast.Call) -> bool:
    if isinstance(call.func, ast.Name):
        return call.func.id == "open"
    if not isinstance(call.func, ast.Attribute):
        return False
    if call.func.attr == "open":
        owner = call.func.value
        if isinstance(owner, ast.Call):
            owner = owner.func
        return isinstance(owner, ast.Name) and owner.id in {"io", "os", "Path"}
    return call.func.attr in {
        "read_bytes",
        "read_text",
        "write_bytes",
        "write_text",
    }


def boundary_violations(source: Path, code: str) -> Iterator[str]:
    package = ".".join(("verai", *source.parent.parts))
    for node in ast.walk(ast.parse(code, filename=str(source))):
        if isinstance(node, ast.Import | ast.ImportFrom):
            for target in import_targets(node, package):
                if remedy := import_remedy(source, target):
                    yield f"{source}:{node.lineno} {target} — {remedy}"
        elif (
            source.parts[0] == "docengine"
            and isinstance(node, ast.Call)
            and is_file_access(node)
        ):
            yield f"{source}:{node.lineno} Keep docengine pure. Pass in file content."


def test_backend_respects_public_interfaces_and_io_boundaries() -> None:
    root = Path(verai.__file__).parent
    violations = [
        violation
        for source in sorted(root.rglob("*.py"))
        for violation in boundary_violations(
            source.relative_to(root), source.read_text(encoding="utf-8")
        )
    ]
    assert not violations, "\n".join(violations)


@pytest.mark.parametrize(
    ("source", "statement", "remedy"),
    [
        ("api/routes.py", "import verai.ledger.tables as tables", "verai.ledger.api"),
        ("review/checks.py", "from verai import ledger", "verai.ledger.api"),
        ("review/__init__.py", "from ..ledger import tables", "verai.ledger.api"),
        (
            "review/rates/check.py",
            "from ...agreements.terms import Rate",
            "verai.agreements.api",
        ),
        ("docengine/load.py", "from ..core import database", "pure"),
        ("docengine/load.py", "from urllib.request import urlopen", "pure"),
        ("docengine/load.py", "import sqlalchemy", "pure"),
        ("docengine/load.py", "Path(filename).open('rb')", "pure"),
        ("docengine/load.py", "import io; io.open(filename)", "pure"),
        ("docengine/load.py", "from io import open as read_file", "pure"),
        ("docengine/load.py", "open(filename)", "pure"),
        ("docengine/load.py", "Path(filename).read_bytes()", "pure"),
        ("review/checks.py", "import pydantic_ai as ai", "ai.adapters"),
        ("ai/models.py", "from google import genai", "ai.adapters"),
        ("documents/api.py", "from google.cloud import storage", "documents.adapters"),
        ("ai/adapters/gcs.py", "import boto3", "documents.adapters"),
    ],
)
def test_boundary_violation_identifies_source_line_and_remedy(
    source: str, statement: str, remedy: str
) -> None:
    violations = list(boundary_violations(Path(source), f"\n{statement}"))
    assert len(violations) == 1
    assert f"{source}:2" in violations[0]
    assert remedy in violations[0]


@pytest.mark.parametrize(
    ("source", "statement"),
    [
        ("review/checks.py", "from verai.ledger.api import Invoice"),
        ("review/checks.py", "from ..ledger import api as ledger"),
        ("ledger/api.py", "from .tables import Invoice"),
        ("docengine/read.py", "from io import BytesIO"),
        ("docengine/read.py", "from ..core.money import Amount"),
        ("ai/adapters/vertex.py", "from pydantic_ai import Agent"),
        ("documents/adapters.py", "from google.cloud.storage import Client"),
    ],
)
def test_public_interfaces_and_local_implementations_are_allowed(
    source: str, statement: str
) -> None:
    assert not list(boundary_violations(Path(source), statement))
