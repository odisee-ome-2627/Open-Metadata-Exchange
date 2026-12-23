"""
The parts of seed_peers.py (#362) that need no INN: where each peer is reached, which
articles go in each batch and in what order, and when a peer is due again.

The sending itself (innxmit) is tested with real nodes in tests/peering/test_seeding.py.
"""

import importlib.util
import os
import sys
from pathlib import Path

_spec = importlib.util.spec_from_file_location(
    "seed_peers",
    Path(__file__).parent.parent / "server_config" / "news_server" / "seed_peers.py",
)
assert _spec is not None
assert _spec.loader is not None
seed_peers = importlib.util.module_from_spec(_spec)
sys.modules[_spec.name] = seed_peers  # dataclass looks its module up while it loads
_spec.loader.exec_module(seed_peers)

Peer = seed_peers.Peer
DAY = 86400


def article(spool: Path, name: str, mtime: float) -> Path:
    path = spool / name
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(f"Message-ID: <{name}@test.invalid>\n\nbody\n")
    os.utime(path, (mtime, mtime))
    return path


def test_peers_without_tls_are_reached_on_their_name_and_port() -> None:
    config = {
        "peers": [
            {"name": "a", "dns_name": "a.example"},
            {"name": "b", "dns_name": "b.example", "port": 1119},
        ]
    }
    assert seed_peers.read_peers(config) == [
        Peer("a", "a.example", 119),
        Peer("b", "b.example", 1119),
    ]


def test_peers_with_tls_go_through_the_sidecar_like_innfeed() -> None:
    """Peer N on 127.0.2.N:11901, as innfeed.conf.j2 and stunnel.conf.j2 have it."""
    config = {
        "tls": {"enabled": True},
        "peers": [{"name": "a", "dns_name": "a.example"},
                  {"name": "b", "dns_name": "b.example", "tls_port": 6119}],
    }  # fmt: skip
    assert seed_peers.read_peers(config) == [
        Peer("a", "127.0.2.1", 11901),
        Peer("b", "127.0.2.2", 11901),
    ]


def test_newgroups_oldest_first_by_article_number(tmp_path: Path) -> None:
    for number in (10, 2, 1):
        article(tmp_path, f"control/newgroup/{number}", mtime=1000)
    article(tmp_path, "control/cancel/1", mtime=1000)  # not a newgroup
    assert seed_peers.newgroup_batch(tmp_path) == [
        "control/newgroup/1",
        "control/newgroup/2",
        "control/newgroup/10",
    ]


def test_no_newgroups_on_a_fresh_node(tmp_path: Path) -> None:
    assert seed_peers.newgroup_batch(tmp_path) == []


def test_cards_once_oldest_first_without_control_or_junk(tmp_path: Path) -> None:
    article(tmp_path, "ome/test/2", mtime=3000)
    cross = article(tmp_path, "ome/odisee/math/1", mtime=1000)
    (tmp_path / "ome/iskme/oer").mkdir(parents=True)
    os.link(cross, tmp_path / "ome/iskme/oer/7")  # cross-posted: one file, two names
    article(tmp_path, "ome/test/1", mtime=2000)
    article(tmp_path, "control/newgroup/1", mtime=500)
    article(tmp_path, "junk/1", mtime=500)
    cards = seed_peers.card_batch(tmp_path)
    assert len(cards) == 3, cards
    assert cards[0] in ("ome/odisee/math/1", "ome/iskme/oer/7")
    assert cards[1:] == ["ome/test/1", "ome/test/2"]


def test_a_new_peer_is_due(tmp_path: Path) -> None:
    assert seed_peers.is_due(
        Peer("new", "h", 119), now=DAY, interval=DAY, state=tmp_path
    )


def test_a_peer_is_due_again_after_the_interval(tmp_path: Path) -> None:
    peer = Peer("b", "h", 119)
    seed_peers.mark_done(peer, now=1000, state=tmp_path)
    assert not seed_peers.is_due(peer, now=1000 + DAY - 1, interval=DAY, state=tmp_path)
    assert seed_peers.is_due(peer, now=1000 + DAY, interval=DAY, state=tmp_path)


def test_a_broken_state_file_means_send_again(tmp_path: Path) -> None:
    (tmp_path / "b").write_text("not a time\n")
    assert seed_peers.is_due(Peer("b", "h", 119), now=1, interval=DAY, state=tmp_path)
