import shutil
import subprocess
from collections.abc import AsyncIterator, Iterator
from pathlib import Path
from tempfile import TemporaryDirectory

import asyncpg
import pytest
import pytest_asyncio
from sqlalchemy import URL
from sqlalchemy.exc import DBAPIError
from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine
from test_isolation import require_test_database

pytestmark = pytest.mark.asyncio(loop_scope="module")
DATABASE = "test_isolation"
POLICY = """
    CREATE POLICY tenant ON app.records TO app_svc
    USING (organization_id = current_setting('app.org_id'))
    WITH CHECK (organization_id = current_setting('app.org_id'));
"""


@pytest.fixture(scope="module")
def socket_directory() -> Iterator[str]:
    pg_config = shutil.which("pg_config")
    assert pg_config, "Install the PostgreSQL server tools"
    binaries = Path(
        subprocess.check_output(
            [pg_config, "--bindir"], text=True, env={"LC_ALL": "C"}
        ).strip()
    )
    with TemporaryDirectory(prefix="verai-pg-", dir="/tmp") as directory:
        data = Path(directory) / "data"

        def run(program: str, *args: str) -> None:
            subprocess.run(
                [binaries / program, "-D", data, *args],
                env={"LC_ALL": "C", "HOME": directory},
                check=True,
            )

        run(
            "initdb",
            "-U",
            "postgres",
            "-E",
            "UTF8",
            "--auth-local=trust",
            "--auth-host=reject",
        )
        options = (
            f"-c listen_addresses='' -k {directory} -c unix_socket_permissions=0700"
        )
        try:
            run("pg_ctl", "-l", f"{directory}/server.log", "-o", options, "-w", "start")
            yield directory
        finally:
            if (data / "postmaster.pid").exists():
                run("pg_ctl", "-m", "fast", "-w", "stop")


@pytest_asyncio.fixture(scope="module", loop_scope="module")
async def database(
    socket_directory: str,
) -> AsyncIterator[tuple[asyncpg.Connection, AsyncEngine]]:
    address = {"host": socket_directory, "port": 5432, "ssl": False, "password": ""}
    bootstrap = await asyncpg.connect(database="postgres", user="postgres", **address)
    try:
        assert await bootstrap.fetchval("SHOW listen_addresses") == ""
        await bootstrap.execute("CREATE ROLE app_svc LOGIN")
        await bootstrap.execute(f"CREATE DATABASE {DATABASE}")
    finally:
        await bootstrap.close()
    admin = await asyncpg.connect(database=DATABASE, user="postgres", **address)
    url = URL.create("postgresql+asyncpg", username="app_svc", database=DATABASE)
    engine = create_async_engine(url, connect_args=address)
    try:
        await admin.execute("""
            CREATE SCHEMA app;
            CREATE TABLE app.records (organization_id text NOT NULL, label text);
            INSERT INTO app.records VALUES ('a', 'first'), ('b', 'second');
            GRANT USAGE ON SCHEMA app TO app_svc;
            GRANT SELECT, INSERT ON app.records TO app_svc;
            ALTER TABLE app.records ENABLE ROW LEVEL SECURITY;
        """)
        await admin.execute(POLICY)
        yield admin, engine
    finally:
        await engine.dispose()
        await admin.close()


async def test_tenant_role_is_limited_on_reads_and_writes(
    database: tuple[asyncpg.Connection, AsyncEngine],
) -> None:
    _, engine = database
    await require_test_database(engine)
    async with engine.begin() as connection:
        await connection.exec_driver_sql("SET LOCAL app.org_id = 'a'")
        rows = await connection.exec_driver_sql("SELECT label FROM app.records")
        assert rows.scalars().all() == ["first"]
        await connection.exec_driver_sql(
            "INSERT INTO app.records VALUES ('a', 'permitted')"
        )
        with pytest.raises(DBAPIError) as denied:
            async with connection.begin_nested():
                await connection.exec_driver_sql(
                    "INSERT INTO app.records VALUES ('b', 'denied')"
                )
        assert getattr(denied.value.orig, "sqlstate", None) == "42501"


@pytest.mark.parametrize("column", ["label text", "organization_id integer NOT NULL"])
async def test_one_valid_table_does_not_hide_an_unsafe_table(
    database: tuple[asyncpg.Connection, AsyncEngine], column: str
) -> None:
    admin, engine = database
    await admin.execute(f"CREATE TABLE app.extra ({column})")
    try:
        await admin.execute("ALTER TABLE app.extra ENABLE ROW LEVEL SECURITY")
        with pytest.raises(AssertionError, match="app.extra"):
            await require_test_database(engine)
    finally:
        await admin.execute("DROP TABLE app.extra")


@pytest.mark.parametrize(
    "change",
    [
        "ALTER TABLE app.extra DISABLE ROW LEVEL SECURITY",
        "ALTER TABLE app.extra ALTER COLUMN organization_id DROP NOT NULL",
        "ALTER TABLE app.extra FORCE ROW LEVEL SECURITY; ALTER TABLE app.extra OWNER TO app_svc",
        "DROP POLICY tenant ON app.extra",
        "ALTER POLICY tenant ON app.extra TO postgres",
        "ALTER POLICY tenant ON app.extra USING (true)",
        "ALTER POLICY tenant ON app.extra WITH CHECK (true)",
        "CREATE POLICY extra_access ON app.extra FOR SELECT USING (true)",
    ],
)
async def test_tenant_table_must_be_guarded_on_reads_and_writes(
    database: tuple[asyncpg.Connection, AsyncEngine], change: str
) -> None:
    admin, engine = database
    await admin.execute("CREATE TABLE app.extra (organization_id text NOT NULL)")
    try:
        await admin.execute("ALTER TABLE app.extra ENABLE ROW LEVEL SECURITY")
        await admin.execute(POLICY.replace("app.records", "app.extra"))
        await require_test_database(engine)
        await admin.execute(change)
        with pytest.raises(AssertionError, match="app.extra"):
            await require_test_database(engine)
    finally:
        await admin.execute("DROP TABLE app.extra")
