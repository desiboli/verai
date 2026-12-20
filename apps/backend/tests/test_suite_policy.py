import subprocess
import sys
from pathlib import Path

import pytest


@pytest.mark.parametrize(
    "incomplete",
    [
        "pytest.skip('unavailable', allow_module_level=True)",
        "@pytest.mark.xfail\ndef test_expected_failure(): assert False",
        "@pytest.mark.xfail\ndef test_unexpected_pass(): assert True",
        "def test_skipped(): pytest.skip('unavailable')",
    ],
)
def test_full_run_rejects_missing_evidence(tmp_path: Path, incomplete: str) -> None:
    policy = Path(__file__).with_name("conftest.py")
    (tmp_path / "conftest.py").write_text(policy.read_text())
    (tmp_path / "test_complete.py").write_text("def test_ok(): assert True")
    (tmp_path / "test_incomplete.py").write_text("import pytest\n" + incomplete)
    command = [sys.executable, "-m", "pytest", "-q"]
    unchecked = subprocess.run(command, cwd=tmp_path, capture_output=True, check=False)
    assert unchecked.returncode == pytest.ExitCode.OK
    full = subprocess.run(
        [*command, "--require-all"], cwd=tmp_path, capture_output=True, check=False
    )
    assert full.returncode == pytest.ExitCode.TESTS_FAILED
    assert b"Incomplete pytest run" in full.stdout
