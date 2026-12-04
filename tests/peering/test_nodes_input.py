"""
compose() must hand its input to Docker as bytes, not as text.

In text mode Python on Windows turns every "\\n" into "\\r\\n". inews then reads the
empty line between the headers and the body of an article as a header field and
refuses the article. On Linux the bug cannot show, so this test checks the input
itself, on every OS, without Docker.
"""

import subprocess
from pathlib import Path

import pytest

from .nodes import PeeringNodes

# It replaces subprocess.run for the whole process.
pytestmark = pytest.mark.thread_unsafe

CRLF = b"\r\n"


class RecordedRun:
    """Stand-in for subprocess.run: remembers how it was called."""

    def __init__(self) -> None:
        self.kwargs: dict[str, object] = {}

    def __call__(
        self, command: list[str], **kwargs: object
    ) -> subprocess.CompletedProcess[bytes]:
        self.kwargs = kwargs
        return subprocess.CompletedProcess(command, 0, stdout=b"out\r\n", stderr=b"")


def test_input_goes_to_docker_as_bytes(monkeypatch: pytest.MonkeyPatch) -> None:
    run = RecordedRun()
    monkeypatch.setattr(subprocess, "run", run)
    article = "Newsgroups: ome.test\nSubject: x\n\nBody\n"

    PeeringNodes("docker").compose("exec", "node-a", "inews", "-h", input_text=article)

    sent = run.kwargs["input"]
    assert isinstance(sent, bytes)
    assert sent == article.encode()
    assert CRLF not in sent


def test_no_input_stays_none(monkeypatch: pytest.MonkeyPatch) -> None:
    run = RecordedRun()
    monkeypatch.setattr(subprocess, "run", run)

    PeeringNodes("docker").compose("ps")

    assert run.kwargs["input"] is None


def test_output_comes_back_as_text(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(subprocess, "run", RecordedRun())

    result = PeeringNodes("docker").compose("ps")

    assert result.stdout == "out\r\n"
    assert result.stderr == ""


def test_a_timeout_gives_exit_code_124_and_the_partial_output(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def hang(
        command: list[str], **_kwargs: object
    ) -> subprocess.CompletedProcess[bytes]:
        raise subprocess.TimeoutExpired(command, 1, output=b"partial")

    monkeypatch.setattr(subprocess, "run", hang)

    result = PeeringNodes("docker").compose("ps", check=False, timeout=1)

    assert result.returncode == 124
    assert result.stdout == "partial"
    assert "Timed out after 1 s" in result.stderr


def test_the_compose_file_can_be_chosen(monkeypatch: pytest.MonkeyPatch) -> None:
    run = RecordedRun()
    seen: list[list[str]] = []

    def record(
        command: list[str], **kwargs: object
    ) -> subprocess.CompletedProcess[bytes]:
        seen.append(command)
        return run(command, **kwargs)

    monkeypatch.setattr(subprocess, "run", record)

    PeeringNodes("docker", compose_file=Path("other.yaml")).compose("ps")

    assert seen[0][:5] == ["docker", "compose", "-f", str(Path("other.yaml")), "ps"]
