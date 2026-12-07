"""
Helpers for the TLS peering test: the Docker Compose project in compose.yaml.

TlsNodes reuses everything of the plain peering test (compose, post, find, header, ...)
and only points it at the TLS compose file.
"""

from dataclasses import dataclass
from pathlib import Path

from tests.peering.nodes import PeeringNodes

TLS_COMPOSE_FILE = Path(__file__).parent / "compose.yaml"
SIDECARS = ("tls-a", "tls-b")
TLS_PORT = 5119  # the port of the sidecars, between the nodes (see stunnel-*.conf)


@dataclass(frozen=True)
class TlsNodes(PeeringNodes):
    """The two INN nodes with their stunnel sidecars, plus an intruder and a sniffer."""

    files: tuple[Path, ...] = (TLS_COMPOSE_FILE,)

    def run_in(self, service: str, script: str, timeout: float = 60) -> str:
        """Run a shell script in a service (intruder, sniffer, ...): stdout + stderr."""
        result = self.compose(
            "exec", "-T", service, "sh", "-c", script, check=False, timeout=timeout
        )
        return result.stdout + result.stderr

    def tls_probe(
        self, client_args: str = "", payload: str = "DATE\\r\\nQUIT\\r\\n"
    ) -> str:
        """Open a TLS connection to the sidecar of node-b from the intruder container.

        client_args are extra openssl s_client options, normally -cert and -key.
        Returns what came back: the NNTP greeting of INN if the sidecar let us in,
        otherwise only an error from the handshake.
        """
        return self.run_in(
            "intruder",
            f"printf '{payload}' | timeout 15 openssl s_client -quiet -tls1_2 "
            f"-connect tls-b:{TLS_PORT} -CAfile /certs/tls-b.crt {client_args} 2>&1",
            timeout=30,
        )

    def sidecar_diagnostics(self) -> str:
        """Sidecar logs and innfeed logs of both nodes, for a failure message."""
        parts = [self.diagnostics("node-a", "node-b")]
        for sidecar in SIDECARS:
            logs = self.compose(
                "logs", "--no-color", "--tail", "30", sidecar, check=False
            )
            parts.append(
                f"===== {sidecar}: stunnel log =====\n{logs.stdout}{logs.stderr}"
            )
        return "\n".join(parts)
