"""
Helpers for the TLS peering test: the Docker Compose project in compose.yaml.

TlsNodes reuses everything of the plain peering test (compose, post, find, header, ...)
and only points it at the TLS compose file.
"""

from dataclasses import dataclass
from pathlib import Path

from tests.peering.nodes import PeeringNodes

TLS_COMPOSE_FILE = Path(__file__).parent / "compose.yaml"
TLS_NODES = ("node-a", "node-b", "node-c")
SIDECARS = ("tls-a", "tls-b", "tls-c")
TLS_PORT = 5119  # the port the peers use; plain NNTP to INN is refused for strangers
PLAIN_PORT = 11901  # where innfeed connects to its sidecar, on the loopback of the node
# The address INN sees for a peer: its sidecar connects from it.
# See "local" in stunnel-*.conf.
PEER_SOURCES = {"node-a": "127.0.0.11", "node-b": "127.0.0.12", "node-c": "127.0.0.13"}


@dataclass(frozen=True)
class TlsNodes(PeeringNodes):
    """Three INN nodes with their stunnel sidecars, plus an intruder and a sniffer."""

    files: tuple[Path, ...] = (TLS_COMPOSE_FILE,)

    def run_in(self, service: str, script: str, timeout: float = 60) -> str:
        """Run a shell script in a service (intruder, sniffer, ...): stdout + stderr."""
        result = self.compose(
            "exec", "-T", service, "sh", "-c", script, check=False, timeout=timeout
        )
        return result.stdout + result.stderr

    def tls_probe(
        self,
        target: str,
        identity: str | None = None,
        servername: str | None = None,
        payload: str = "DATE\\r\\nQUIT\\r\\n",
    ) -> str:
        """Open a TLS connection to the TLS port of a node, from the intruder container.

        identity is the node whose certificate and key to show (None: no certificate),
        servername the name to send as SNI (None: no name at all).
        Returns what came back: the NNTP greeting of INN if the sidecar let us in,
        otherwise only an error from the handshake.
        """
        client = (
            f"-cert /certs/{identity}.crt -key /certs/{identity}.key"
            if identity
            else ""
        )
        name = f"-servername {servername}" if servername else "-noservername"
        return self.run_in(
            "intruder",
            f"printf '{payload}' | timeout 15 openssl s_client -quiet -tls1_2 "
            f"-connect {target}:{TLS_PORT} -CAfile /certs/{target}.crt "
            f"{client} {name} 2>&1",
            timeout=30,
        )

    def sidecar_diagnostics(self) -> str:
        """The innfeed logs of the nodes and the compose logs of nodes and sidecars."""
        parts = [self.diagnostics(*TLS_NODES)]
        for service in (*TLS_NODES, *SIDECARS):
            logs = self.compose(
                "logs", "--no-color", "--tail", "30", service, check=False
            )
            parts.append(
                f"===== {service}: docker compose logs =====\n"
                f"{logs.stdout}{logs.stderr}"
            )
        return "\n".join(parts)
