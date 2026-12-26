"""
Opt-in TLS between peers (#116): "tls": {"enabled": true} in config.json.

With TLS off, so without "tls" or with "enabled": false, the output of the INN
templates must not change at all: test_inn_config_examples.py and test_peer_fields.py
check that for config.json.example and the peer fields, and the first tests here for the
rest. With TLS on, innfeed talks to the stunnel sidecar of the node, innd accepts the
loopback address the sidecar connects from for each peer, and stunnel gets a service
for each peer.
"""

import copy
import json
import os
import re
import shutil
import subprocess
from pathlib import Path

import jinja2
import pytest

from .test_check_config import VALID, problems
from .test_deploy_compose import COMPOSE_FILE, DEPLOY, TEST_CONFIG
from .test_inn_config_examples import TEMPLATES, render_config

NEWS_SERVER = TEMPLATES.parents[1]
PRESEED = NEWS_SERVER / "preseed.sh.j2"
STUNNEL = NEWS_SERVER.parent / "stunnel" / "stunnel.conf.j2"
TLS_COMPOSE_FILE = DEPLOY / "compose.tls.yaml"
INN_TEMPLATES = [
    TEMPLATES / "innfeed.conf.j2",
    TEMPLATES / "incoming.conf.j2",
    TEMPLATES / "readers.conf.j2",
]
PEERS = [
    {"name": "widget", "dns_name": "ome.widget.example"},
    {"name": "gadget", "dns_name": "ome.gadget.example", "port": 1119},
]
CONFIG = {**VALID, "peers": PEERS}


def render(template: Path, tls: object = None, **config: object) -> str:
    """The template filled in for two peers, with or without a "tls" block."""
    full = {**copy.deepcopy(CONFIG), **config}
    if tls is not None:
        full["tls"] = tls
    return render_config.render(template, full)


def lines(text: str) -> list[str]:
    """The lines of a rendered file without the comments."""
    stripped = (line.split("#")[0].strip() for line in text.splitlines())
    return [line for line in stripped if line]


# --- TLS off: nothing changes


@pytest.mark.parametrize("template", [*INN_TEMPLATES, PRESEED], ids=lambda t: t.name)
@pytest.mark.parametrize("tls", [{"enabled": False}, {}])
def test_tls_off_changes_nothing(template: Path, tls: dict) -> None:
    assert render(template, tls=tls) == render(template)


def test_tls_off_still_uses_the_peers_own_address_and_port() -> None:
    innfeed = render(TEMPLATES / "innfeed.conf.j2", tls={"enabled": False})
    assert "ip-name: ome.widget.example" in innfeed
    assert "port-number: 1119" in innfeed
    assert "127.0.2" not in innfeed
    assert "127.0.1" not in render(TEMPLATES / "incoming.conf.j2")


# --- TLS on: the INN files


TLS_ON = {"enabled": True}


def test_innfeed_sends_to_the_sidecar_not_to_the_peer() -> None:
    peers = render(TEMPLATES / "innfeed.conf.j2", tls=TLS_ON).split("##  Peers.")[1]
    assert "ip-name: 127.0.2.1\n     port-number: 11901" in peers
    assert "ip-name: 127.0.2.2\n     port-number: 11901" in peers
    assert "ome.widget.example" not in peers
    assert "1119" not in peers


def test_innd_knows_each_peer_by_its_own_loopback_address() -> None:
    text = render(TEMPLATES / "incoming.conf.j2", tls=TLS_ON)
    assert re.search(r'peer widget \{[^}]*hostname: "127\.0\.1\.1"', text)
    assert re.search(r'peer gadget \{[^}]*hostname: "127\.0\.1\.2"', text)
    assert "ome.widget.example" not in text


def test_incoming_ip_is_not_used_with_tls() -> None:
    peers = [{**PEERS[0], "incoming_ip": "203.0.113.20"}]
    text = render(TEMPLATES / "incoming.conf.j2", tls=TLS_ON, peers=peers)
    assert "203.0.113.20" not in text


def test_readers_conf_lets_the_sidecar_addresses_read_like_peers() -> None:
    text = render(TEMPLATES / "readers.conf.j2", tls=TLS_ON)
    assert 'hosts: "172.21.0.1, 127.0.1.1, 127.0.1.2"' in text


def test_preseed_pulls_through_the_sidecar() -> None:
    text = render(PRESEED, tls=TLS_ON)
    assert "localhost 127.0.2.1:11901" in text
    assert "localhost 127.0.2.2:11901" in text
    assert 'print("127.0.2.2:11901")' in text
    assert "ome.widget.example" not in text


def test_innd_and_innfeed_use_the_same_address_for_a_peer() -> None:
    """innfeed sends to 127.0.2.N, which is the sidecar's service N, as is 127.0.1.N."""
    innfeed = render(TEMPLATES / "innfeed.conf.j2", tls=TLS_ON)
    stunnel = render(STUNNEL, tls=TLS_ON)
    for number in (1, 2):
        assert f"ip-name: 127.0.2.{number}" in innfeed
        assert f"accept = 127.0.2.{number}:11901" in stunnel
        assert f"local = 127.0.1.{number}" in stunnel


# --- TLS on: stunnel.conf


def sections(text: str) -> dict[str, dict[str, str]]:
    """stunnel.conf as {service: {option: value}}; options before a service: global."""
    result: dict[str, dict[str, str]] = {"global": {}}
    current = result["global"]
    for line in lines(text.replace(";", "#")):
        if line.startswith("["):
            current = result.setdefault(line.strip("[]"), {})
        else:
            key, _, value = line.partition("=")
            current[key.strip()] = value.strip()
    return result


def test_stunnel_has_a_client_and_a_server_service_for_each_peer() -> None:
    found = sections(render(STUNNEL, tls={"enabled": True, "cert_dir": "/c"}))
    assert set(found) == {
        "global",
        "to-peer-1",
        "to-peer-2",
        "tls-in",
        "from-peer-1",
        "from-peer-2",
    }
    assert found["global"]["foreground"] == "yes"
    assert found["global"]["sslVersionMin"] == "TLSv1.2"


def test_outgoing_service_pins_and_names_the_peer() -> None:
    found = sections(render(STUNNEL, tls={"enabled": True, "cert_dir": "/c"}))
    widget, gadget = found["to-peer-1"], found["to-peer-2"]
    assert widget["client"] == "yes"
    assert widget["connect"] == "ome.widget.example:5119"
    assert widget["CAfile"] == "/c/peers/widget.crt"
    assert widget["checkHost"] == "ome.widget.example"
    assert widget["verifyPeer"] == "yes"
    # The peer picks its service by the name we send: our own hostname.
    assert widget["sni"] == "ome.acme.example"
    assert gadget["CAfile"] == "/c/peers/gadget.crt"
    assert gadget["connect"] == "ome.gadget.example:5119"


def test_incoming_services_are_chosen_by_name_and_pin_one_certificate() -> None:
    found = sections(render(STUNNEL, tls={"enabled": True, "cert_dir": "/c"}))
    for number, name in ((1, "widget"), (2, "gadget")):
        service = found[f"from-peer-{number}"]
        assert service["sni"] == f"tls-in:ome.{name}.example"
        assert service["local"] == f"127.0.1.{number}"
        assert service["connect"] == "127.0.0.1:119"
        assert service["CAfile"] == f"/c/peers/{name}.crt"
        assert service["verifyPeer"] == "yes"


def test_the_service_that_takes_the_connection_refuses_everybody() -> None:
    master = sections(render(STUNNEL, tls=TLS_ON))["tls-in"]
    assert master["accept"] == "5119"
    assert master["verifyPeer"] == "yes"
    assert master["CAfile"] == "/tmp/nobody.crt"  # noqa: S108 - made by the entrypoint
    assert master["connect"] != "127.0.0.1:119", "never forward to innd"


def test_stunnel_never_publishes_a_plain_port() -> None:
    """The only address open to the world is the TLS port: the rest is loopback."""
    found = sections(render(STUNNEL, tls=TLS_ON))
    for name, service in found.items():
        accept = service.get("accept")
        if accept is not None and not name.startswith("to-peer"):
            assert accept == "5119", name
        if "connect" in service and name.startswith("from-peer"):
            assert service["connect"].startswith("127."), name


def test_ports_and_cert_dir_can_be_set() -> None:
    tls = {"enabled": True, "port": 6000, "cert_dir": "/etc/ome"}
    peers = [{**PEERS[0], "tls_port": 7000}, PEERS[1]]
    found = sections(render(STUNNEL, tls=tls, peers=peers))
    assert found["tls-in"]["accept"] == "6000"
    assert found["to-peer-1"]["connect"] == "ome.widget.example:7000"
    assert found["to-peer-2"]["connect"] == "ome.gadget.example:6000"
    assert found["tls-in"]["cert"] == "/etc/ome/own.crt"
    assert found["to-peer-2"]["key"] == "/etc/ome/own.key"


def test_no_peers_means_only_the_refusing_service() -> None:
    found = sections(render(STUNNEL, tls=TLS_ON, peers=[]))
    assert set(found) == {"global", "tls-in"}


@pytest.mark.parametrize("tls", [None, {"enabled": False}])
def test_stunnel_template_refuses_to_render_without_tls(tls: dict | None) -> None:
    with pytest.raises(jinja2.UndefinedError, match="tls_enabled_is_false"):
        render(STUNNEL, tls=tls)


# --- config.json


@pytest.mark.parametrize(
    "tls",
    [
        {"enabled": True},
        {"enabled": False},
        {"enabled": True, "port": 5119, "cert_dir": "/certs"},
    ],
)
def test_tls_block_is_accepted(tls: dict) -> None:
    assert problems({**VALID, "tls": tls}) == []


def test_peer_tls_port_is_accepted() -> None:
    peer = {**VALID["peers"][0], "tls_port": 5120}
    assert problems({**VALID, "peers": [peer]}) == []


@pytest.mark.parametrize(
    ("tls", "field"),
    [
        ({}, "tls.enabled is missing."),
        ({"enabled": "yes"}, "tls.enabled is not valid."),
        ({"enabled": True, "port": 0}, "tls.port is not valid."),
        ({"enabled": True, "port": "5119"}, "tls.port is not valid."),
        ({"enabled": True, "cert_dir": ""}, "tls.cert_dir is not valid."),
        ({"enabled": True, "certdir": "/x"}, 'tls has an unknown field "certdir".'),
    ],
)
def test_wrong_tls_block_is_reported(tls: dict, field: str) -> None:
    found = problems({**VALID, "tls": tls})
    assert len(found) == 1, found
    assert found[0].startswith(field)


@pytest.mark.parametrize("port", [0, 65536, "5119"])
def test_wrong_peer_tls_port_is_reported(port: object) -> None:
    peer = {**VALID["peers"][0], "tls_port": port}
    found = problems({**VALID, "peers": [peer]})
    assert len(found) == 1, found
    assert found[0].startswith("peers[0].tls_port is not valid.")


def test_example_has_tls_off() -> None:
    example = json.loads((NEWS_SERVER.parents[1] / "config.json.example").read_text())
    assert example["tls"] == {"enabled": False}


# --- deploy/compose.tls.yaml, read through "docker compose config"

DOCKER = shutil.which("docker")
needs_docker = pytest.mark.skipif(DOCKER is None, reason="needs Docker Compose")


def tls_compose(**settings: str) -> dict:
    env = {k: v for k, v in os.environ.items() if not k.startswith("OME_")}
    env |= {"OME_CONFIG": str(TEST_CONFIG)} | settings
    result = subprocess.run(  # noqa: S603 - fixed arguments, no shell
        [DOCKER, "compose", "-f", COMPOSE_FILE, "-f", TLS_COMPOSE_FILE, "config",
         "--format", "json"],
        capture_output=True, text=True, check=False, env=env, timeout=60,
    )  # fmt: skip
    assert result.returncode == 0, f"docker compose config failed: {result.stderr}"
    return json.loads(result.stdout)


PAUSE_IMAGE = (
    "registry.k8s.io/pause:3.10.1"
    "@sha256:278fb9dbcca9518083ad1e11276933a2e96f23de604a3a08cc3c80002767d24c"
)


@needs_docker
def test_a_holder_container_owns_the_network_of_the_node() -> None:
    """#510: INN and the sidecar share a network that survives a restart of either."""
    services = tls_compose()["services"]
    holder = services["nntp-net"]
    assert holder["image"] == PAUSE_IMAGE, "pinned by digest"
    assert holder["restart"] == "unless-stopped"
    # Updating it would take the network away from INN and the sidecar while they run.
    assert "labels" not in holder
    ome_net = holder["networks"]["ome_net"]
    # The API reaches INN by this name and address, as without TLS.
    assert ome_net["ipv4_address"] == "172.21.0.2"
    assert ome_net["aliases"] == ["nntp-server"]
    assert holder["hostname"] == "nntp-server"
    nntp = services["nntp-server"]
    assert nntp["network_mode"] == "service:nntp-net"
    assert not nntp.get("networks"), "network_mode and networks cannot be combined"
    assert not nntp.get("hostname"), "the holder has the name"


@needs_docker
def test_sidecar_shares_the_network_of_innd() -> None:
    sidecar = tls_compose()["services"]["nntp-tls"]
    assert sidecar["network_mode"] == "service:nntp-net"
    assert not sidecar.get("ports"), "ports belong to the service that owns the network"
    assert sidecar["image"] == "ghcr.io/odisee-ome-2627/ome-stunnel:stable"
    assert sidecar["depends_on"]["nntp-server"]["condition"] == "service_healthy"
    assert sidecar["restart"] == "unless-stopped"
    assert sidecar["labels"]["com.centurylinklabs.watchtower.enable"] == "true"


@needs_docker
def test_only_the_tls_port_is_published_by_the_node() -> None:
    services = tls_compose()["services"]
    assert not services["nntp-server"].get("ports"), "port 119 is not published"
    ports = services["nntp-net"]["ports"]
    assert [(p["host_ip"], p["published"], p["target"]) for p in ports] == [
        ("0.0.0.0", "5119", 5119)  # noqa: S104 - what the file publishes, like compose.yaml
    ]


@needs_docker
def test_tls_port_can_be_set() -> None:
    ports = tls_compose(OME_TLS_PORT="5200")["services"]["nntp-net"]["ports"]
    assert [(p["published"], p["target"]) for p in ports] == [("5200", 5200)]


@needs_docker
def test_the_certificates_are_mounted_read_only() -> None:
    volumes = tls_compose()["services"]["nntp-tls"]["volumes"]
    assert [(v["target"], v["read_only"]) for v in volumes] == [("/certs", True)]
