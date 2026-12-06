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
        self.command: list[str] = []
        self.kwargs: dict[str, object] = {}

    def __call__(
        self, command: list[str], **kwargs: object
    ) -> subprocess.CompletedProcess[bytes]:
        self.command = command
        self.kwargs = kwargs
        return subprocess.CompletedProcess(command, 0, stdout=b"out\r\n", stderr=b"")


def test_input_goes_to_docker_as_bytes(monkeypatch: pytest.MonkeyPatch) -> None:
    """The article reaches Docker as bytes, with its line endings unchanged."""
    run = RecordedRun()
    monkeypatch.setattr(subprocess, "run", run)
    article = "Newsgroups: ome.test\nSubject: x\n\nBody\n"

    PeeringNodes("docker").compose("exec", "node-a", "inews", "-h", input_text=article)

    sent = run.kwargs["input"]
    assert isinstance(sent, bytes)
    assert sent == article.encode()
    assert CRLF not in sent


def test_no_input_stays_none(monkeypatch: pytest.MonkeyPatch) -> None:
    """Without input nothing is sent to the command."""
    run = RecordedRun()
    monkeypatch.setattr(subprocess, "run", run)

    PeeringNodes("docker").compose("ps")

    assert run.kwargs["input"] is None


def test_output_comes_back_as_text(monkeypatch: pytest.MonkeyPatch) -> None:
    """The output is text again, as the other helpers expect."""
    monkeypatch.setattr(subprocess, "run", RecordedRun())

    result = PeeringNodes("docker").compose("ps")

    assert result.stdout == "out\r\n"
    assert result.stderr == ""


def test_a_timeout_gives_exit_code_124_and_the_partial_output(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """A hanging command counts as a failed attempt, with its partial output."""

    def hang(
        command: list[str], **_kwargs: object
    ) -> subprocess.CompletedProcess[bytes]:
        raise subprocess.TimeoutExpired(command, 1, output=b"partial")

    monkeypatch.setattr(subprocess, "run", hang)

    result = PeeringNodes("docker").compose("ps", check=False, timeout=1)

    assert result.returncode == 124
    assert result.stdout == "partial"
    assert "Timed out after 1 s" in result.stderr


def test_the_compose_files_can_be_chosen(monkeypatch: pytest.MonkeyPatch) -> None:
    """Every file in files becomes a -f, in the same order."""
    run = RecordedRun()
    monkeypatch.setattr(subprocess, "run", run)
    files = (Path("one.yaml"), Path("two.yaml"))

    PeeringNodes("docker", files=files).compose("ps")

    expected = ["docker", "compose", "-f", str(files[0]), "-f", str(files[1]), "ps"]
    assert run.command == expected
