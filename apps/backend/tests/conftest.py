import pytest


def pytest_addoption(parser: pytest.Parser) -> None:
    parser.addoption(
        "--require-all",
        action="store_true",
        help="Require every collected test to pass without skips or expected failures.",
    )


def pytest_sessionfinish(session: pytest.Session, exitstatus: int) -> None:
    if exitstatus != pytest.ExitCode.OK or not session.config.getoption(
        "--require-all"
    ):
        return
    reporter = session.config.pluginmanager.getplugin("terminalreporter")
    if not isinstance(reporter, pytest.TerminalReporter):
        raise pytest.UsageError("--require-all needs the pytest terminal reporter")
    excluded = ("skipped", "xfailed", "xpassed", "deselected")
    if not reporter.getreports("passed") or any(
        reporter.getreports(key) for key in excluded
    ):
        reporter.write_line(
            "Incomplete pytest run. Resolve skipped, expected-failure or deselected tests.",
            red=True,
        )
        session.exitstatus = pytest.ExitCode.TESTS_FAILED
