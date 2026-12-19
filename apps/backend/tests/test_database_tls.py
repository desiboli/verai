"""The backend sends database credentials only over TLS to a server it has verified.

A local listener stands in for a Postgres server. It answers the client's
SSLRequest and records what the client sends next.

- Without TLS it answers `N`. A client that requires TLS closes the connection
  at once. A client that falls back to plaintext sends its StartupMessage,
  which holds the user name.
- With TLS it answers `S` and presents a self-signed certificate made at test
  time. A client that verifies the certificate aborts the handshake. One that
  doesn't completes it and sends its StartupMessage inside TLS.
"""

import ipaddress
import socket
import socketserver
import ssl
import struct
import threading
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import cast

import httpx
import pytest
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.x509.oid import NameOID
from fastapi.testclient import TestClient

from verai.api.main import app

# The 8-byte SSLRequest: its length, then the code 80877103.
SSL_REQUEST = struct.pack("!ii", 8, 80877103)
TLS_NOT_SUPPORTED = b"N"
TLS_SUPPORTED = b"S"

# Well below the readiness timeout, so a client that waits for an answer after a
# StartupMessage is disconnected before readiness gives up.
LISTENER_READ_TIMEOUT_SECONDS = 0.5
RECEIVE_CHUNK_BYTES = 4096

# Synthetic. The user name and password must reach only a verified server over TLS.
CREDENTIALS = (b"verai", b"not-a-secret")

# asyncpg reads the PG variables and OpenSSL the SSL_CERT ones, so the shell could
# otherwise choose the TLS mode or what is trusted.
TLS_ENVIRONMENT_VARIABLES = (
    "PGSSLMODE",
    "PGSSLNEGOTIATION",
    "PGSSLROOTCERT",
    "SSL_CERT_FILE",
    "SSL_CERT_DIR",
)

# Fixed, so the certificate is valid whenever the test runs without reading a clock.
CERTIFICATE_VALID_FROM = datetime(2000, 1, 1, tzinfo=UTC)
CERTIFICATE_VALID_UNTIL = datetime(2100, 1, 1, tzinfo=UTC)

# Synthetic and never resolvable: RFC 6761 reserves `.invalid`.
UNREACHABLE_DATABASE_URL = "postgresql://verai:not-a-secret@unreachable.invalid/verai"
CONNECTION_DETAILS = ("unreachable.invalid", "not-a-secret", "verai:", "postgresql://")


@dataclass(frozen=True)
class RecordedConnection:
    asked_for_tls: bool
    sent_without_tls: bytes = b""
    handshake_failed: bool = False
    sent_inside_tls: bytes = b""


class PostgresStandIn(socketserver.ThreadingTCPServer):
    """A Postgres stand-in on 127.0.0.1 that records what clients send.

    Without a TLS context it refuses TLS. With one it completes the handshake
    for any client that accepts the certificate.
    """

    def __init__(self, server_tls_context: ssl.SSLContext | None) -> None:
        super().__init__(("127.0.0.1", 0), RecordWhatFollowsSslRequest)
        self.server_tls_context = server_tls_context
        self._lock = threading.Lock()
        self._connections: list[RecordedConnection] = []

    @property
    def port(self) -> int:
        return self.socket.getsockname()[1]

    @property
    def connections(self) -> list[RecordedConnection]:
        with self._lock:
            return list(self._connections)

    def record_connection(self, connection: RecordedConnection) -> None:
        with self._lock:
            self._connections.append(connection)

    def stop(self) -> None:
        """Stop serving. It waits for every open connection, so the record is complete."""
        self.shutdown()
        self.server_close()


class RecordWhatFollowsSslRequest(socketserver.BaseRequestHandler):
    def handle(self) -> None:
        listener = cast(PostgresStandIn, self.server)
        client = cast(socket.socket, self.request)
        client.settimeout(LISTENER_READ_TIMEOUT_SECONDS)
        listener.record_connection(record_client(client, listener.server_tls_context))


def record_client(
    client: socket.socket, server_tls_context: ssl.SSLContext | None
) -> RecordedConnection:
    first_message = receive_up_to(client, len(SSL_REQUEST))
    if first_message != SSL_REQUEST:
        sent_without_tls = first_message + receive_until_closed_or_quiet(client)
        return RecordedConnection(
            asked_for_tls=False, sent_without_tls=sent_without_tls
        )

    if server_tls_context is None:
        client.sendall(TLS_NOT_SUPPORTED)
        sent_without_tls = receive_until_closed_or_quiet(client)
        return RecordedConnection(asked_for_tls=True, sent_without_tls=sent_without_tls)

    client.sendall(TLS_SUPPORTED)
    try:
        tls_client = server_tls_context.wrap_socket(client, server_side=True)
    except (ssl.SSLError, ConnectionResetError):
        # Expected from a client that verifies the certificate: it aborts the handshake.
        return RecordedConnection(asked_for_tls=True, handshake_failed=True)
    with tls_client:
        sent_inside_tls = receive_until_closed_or_quiet(tls_client)
    return RecordedConnection(asked_for_tls=True, sent_inside_tls=sent_inside_tls)


def receive_up_to(client: socket.socket, size_bytes: int) -> bytes:
    received = b""
    while len(received) < size_bytes:
        chunk = receive_chunk(client, size_bytes - len(received))
        if not chunk:
            break
        received += chunk
    return received


def receive_until_closed_or_quiet(client: socket.socket) -> bytes:
    received = b""
    while chunk := receive_chunk(client, RECEIVE_CHUNK_BYTES):
        received += chunk
    return received


def receive_chunk(client: socket.socket, size_bytes: int) -> bytes:
    # A quiet or reset client has nothing more to send, so it reads as the end.
    try:
        return client.recv(size_bytes)
    except (TimeoutError, ConnectionResetError):
        return b""


def write_self_signed_certificate(directory: Path) -> tuple[Path, Path]:
    """Write a certificate for localhost and 127.0.0.1 that no trusted CA signed.

    Only trust can fail: the names match the host the client connects to.
    """
    private_key = ec.generate_private_key(ec.SECP256R1())
    subject = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "localhost")])
    subject_alternative_names = x509.SubjectAlternativeName(
        [
            x509.DNSName("localhost"),
            x509.IPAddress(ipaddress.IPv4Address("127.0.0.1")),
        ]
    )
    certificate = (
        x509.CertificateBuilder()
        .subject_name(subject)
        .issuer_name(subject)
        .public_key(private_key.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(CERTIFICATE_VALID_FROM)
        .not_valid_after(CERTIFICATE_VALID_UNTIL)
        .add_extension(subject_alternative_names, critical=False)
        .sign(private_key, hashes.SHA256())
    )
    certificate_path = directory / "server-certificate.pem"
    private_key_path = directory / "server-private-key.pem"
    certificate_path.write_bytes(certificate.public_bytes(serialization.Encoding.PEM))
    private_key_path.write_bytes(
        private_key.private_bytes(
            serialization.Encoding.PEM,
            serialization.PrivateFormat.PKCS8,
            serialization.NoEncryption(),
        )
    )
    return certificate_path, private_key_path


def remove_tls_environment(monkeypatch: pytest.MonkeyPatch) -> None:
    for name in TLS_ENVIRONMENT_VARIABLES:
        monkeypatch.delenv(name, raising=False)


@contextmanager
def serving(listener: PostgresStandIn) -> Iterator[PostgresStandIn]:
    serving_thread = threading.Thread(target=listener.serve_forever, daemon=True)
    serving_thread.start()
    try:
        yield listener
    finally:
        listener.stop()
        serving_thread.join()


@pytest.fixture
def tls_refusing_listener(
    monkeypatch: pytest.MonkeyPatch,
) -> Iterator[PostgresStandIn]:
    remove_tls_environment(monkeypatch)
    with serving(PostgresStandIn(server_tls_context=None)) as listener:
        yield listener


@pytest.fixture
def untrusted_tls_listener(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> Iterator[PostgresStandIn]:
    remove_tls_environment(monkeypatch)
    # tmp_path lies outside the repo, so the synthetic key is never committed.
    certificate_path, private_key_path = write_self_signed_certificate(tmp_path)
    server_tls_context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    server_tls_context.load_cert_chain(certificate_path, private_key_path)
    with serving(PostgresStandIn(server_tls_context)) as listener:
        yield listener


def get_readiness_through_listener(
    monkeypatch: pytest.MonkeyPatch, listener: PostgresStandIn, query: str
) -> httpx.Response:
    monkeypatch.setenv(
        "DATABASE_URL",
        f"postgresql://verai:not-a-secret@127.0.0.1:{listener.port}/verai{query}",
    )
    with TestClient(app) as client:
        response = client.get("/health/ready")
    # The engine is disposed by now. Stopping waits until each connection is recorded.
    listener.stop()
    return response


def assert_client_reached_listener_and_asked_for_tls(
    connections: list[RecordedConnection],
) -> None:
    # Without a connection the test would pass vacuously, for example on a wrong port.
    assert connections, "the client never reached the listener"
    assert all(connection.asked_for_tls for connection in connections)


def assert_client_asked_for_tls_and_sent_nothing_else(
    listener: PostgresStandIn,
) -> None:
    connections = listener.connections
    assert_client_reached_listener_and_asked_for_tls(connections)
    sent_without_tls = b"".join(
        connection.sent_without_tls for connection in connections
    )
    for credential in CREDENTIALS:
        assert credential not in sent_without_tls
    assert sent_without_tls == b""


def test_readiness_never_sends_credentials_in_plaintext_when_sslmode_is_require(
    monkeypatch: pytest.MonkeyPatch, tls_refusing_listener: PostgresStandIn
) -> None:
    response = get_readiness_through_listener(
        monkeypatch, tls_refusing_listener, "?sslmode=require"
    )

    assert response.status_code == 503
    assert response.json()["code"] == "database_unavailable"
    assert_client_asked_for_tls_and_sent_nothing_else(tls_refusing_listener)


def test_readiness_requires_tls_when_sslmode_is_absent(
    monkeypatch: pytest.MonkeyPatch, tls_refusing_listener: PostgresStandIn
) -> None:
    response = get_readiness_through_listener(monkeypatch, tls_refusing_listener, "")

    assert response.status_code == 503
    assert response.json()["code"] == "database_unavailable"
    assert_client_asked_for_tls_and_sent_nothing_else(tls_refusing_listener)


def test_readiness_rejects_a_server_certificate_it_cannot_verify(
    monkeypatch: pytest.MonkeyPatch, untrusted_tls_listener: PostgresStandIn
) -> None:
    response = get_readiness_through_listener(
        monkeypatch, untrusted_tls_listener, "?sslmode=require"
    )

    assert response.status_code == 503
    assert response.json()["code"] == "database_unavailable"
    connections = untrusted_tls_listener.connections
    assert_client_reached_listener_and_asked_for_tls(connections)
    sent_inside_tls = b"".join(connection.sent_inside_tls for connection in connections)
    for credential in CREDENTIALS:
        assert credential not in sent_inside_tls
    assert all(connection.handshake_failed for connection in connections)


def get_startup_error(monkeypatch: pytest.MonkeyPatch, query: str) -> ValueError:
    monkeypatch.setenv("DATABASE_URL", f"{UNREACHABLE_DATABASE_URL}{query}")
    # The message names the parameter, so an unrelated ValueError can't pass.
    with pytest.raises(ValueError, match="sslmode") as startup_error, TestClient(app):
        pass
    return startup_error.value


def assert_reveals_no_connection_details(error: ValueError) -> None:
    for detail in CONNECTION_DETAILS:
        assert detail not in str(error)


def test_startup_rejects_a_repeated_sslmode(monkeypatch: pytest.MonkeyPatch) -> None:
    error = get_startup_error(monkeypatch, "?sslmode=require&sslmode=disable")

    assert_reveals_no_connection_details(error)


def test_startup_rejects_an_unknown_sslmode(monkeypatch: pytest.MonkeyPatch) -> None:
    error = get_startup_error(monkeypatch, "?sslmode=bogus")

    assert_reveals_no_connection_details(error)
