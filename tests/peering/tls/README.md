# TLS peering test (proof of concept)

Three INN nodes peer with each other over **mutual TLS**, with a stunnel sidecar next to each
node. It shows that NNTP peering can be encrypted and authenticated without changing INN or the
templates, that other containers cannot use the plain legs, and that INN can tell the peers apart.
It is a proof of concept, not a production setup (see "Limits").

```text
node-a --plain, loopback--> sidecar of a ==== TLS, mutual ====> sidecar of b --plain, loopback--> node-b
  innfeed connects to           one TLS port (5119), the name a peer sends (SNI)           connects to INN from
  127.0.0.22:11901              picks the service that accepts only its certificate        127.0.0.11 (its own
                                                                                           address for node-a)
```

- **The sidecar shares the network of its node** (`network_mode: service:node-a`). The plain legs
  (innfeed to the sidecar, and the sidecar to INN) only use the loopback of that container, so no
  other container can reach them. Only the TLS port is open to the network.
- **One TLS port for all peers.** A peer sends its own name as SNI. The sidecar has one service
  per peer. It pins the certificate of that peer, and it connects to INN from an address of its own
  (`127.0.0.11` for node-a, `.12` for node-b, `.13` for node-c). In `node-*.json` that address is
  the `incoming_ip` of the peer, so `incoming.conf` has one entry per peer again.
- **The master service refuses everyone.** A client with no name, or with an unknown name, ends up
  there. It pins `nobody.crt`, whose key is thrown away, and it connects to a port where nothing
  listens.
- **Self-signed, pinned certificates.** Each node trusts exactly the certificates of its peers. There
  is no CA. `gen-certs.sh` makes them per test run in a Docker volume; no keys are committed.
- **Outgoing.** `dns_name` of a peer in `node-*.json` is the loopback address where innfeed connects
  to the sidecar (`127.0.0.21` for node-a, `.22` for node-b, `.23` for node-c), and `port` is 11901.
  That way the templates need no change. The opt-in `tls` section of #116 replaces this.

## Run the test

Requirements: Docker with Docker Compose v2, and [uv](https://docs.astral.sh/uv/). From the root
of the repository:

```shell
uv run pytest tests/peering/tls -m peering -v
```

`uv run pytest tests/peering -m peering` runs this test and the plain peering test, each with its
own Docker network.

When a run fails, the message holds the logs of the nodes and the sidecars. In CI the logs of all
services are also saved in the `peering-logs` artifact, in the folder `tls/`, next to the logs of the
plain peering test.

## What the tests prove

| Test | Proves |
| ---- | ------ |
| `test_article_reaches_every_peer_over_tls` | An article from any node arrives on both others (6 directions). |
| `test_traffic_between_nodes_is_encrypted` | tcpdump on node-a: the article is readable on the loopback (innfeed to sidecar) and not on `eth0` (sidecar to peers). |
| `test_plain_legs_are_closed_to_other_containers` | From another container, port 11901 of a node is closed and an `IHAVE` gets no answer. |
| `test_a_stranger_cannot_feed_inn_directly` | INN refuses a feeder it does not know on port 119. |
| `test_trusted_certificate_with_its_own_name_is_let_in` | Control: the certificate of node-a with its own name gets the INN greeting. |
| `test_a_third_party_is_refused` | Refused: an unknown certificate (with or without a name), no certificate, the certificate of node-a with the name of node-c, no name, an unknown name. |
| `test_plain_nntp_on_the_tls_port_is_refused` | Plain NNTP on the TLS port gets no answer. |
| `test_a_sidecar_connects_to_inn_from_an_address_per_peer` | On node-c, node-a and node-b connect to INN from two addresses. |

## Files

| File | Purpose |
| ---- | ------- |
| `compose.yaml` | Nodes, sidecars (sharing the network of their node), `certgen`, `intruder` and `sniffer` |
| `Dockerfile` | One image for the sidecars and the tools: stunnel, openssl, netcat, tcpdump |
| `gen-certs.sh` | Makes the certificates of the nodes, the `intruder` and `nobody` in the shared volume |
| `stunnel-a.conf`, `stunnel-b.conf`, `stunnel-c.conf` | One client service per peer, a master service and one server service per peer |
| `node-a.json`, `node-b.json`, `node-c.json` | INN config of each node, with the loopback addresses of the peers |
| `helpers.py`, `conftest.py`, `test_tls_peering.py` | `TlsNodes` helper, session fixture, tests |

## Limits (on purpose, for later)

- **INN's own view of the peers is not tested yet.** The test shows that a sidecar connects from a
  separate address per peer, and `incoming.conf` has an entry for each of them. innd now logs to
  `docker compose logs`, so a test can look for the name of the peer in those logs, once it is known
  which line innd writes for an incoming peer. A per-peer setting (for example `patterns`) would also do.
- **One volume holds all keys.** Every sidecar can read every key here; a real node only has its own.
- **Watchtower.** In a real deploy the sidecar must restart when Watchtower replaces the NNTP
  container, because it shares its network. This is not tested here.
- **The TLS port is published on the NNTP service**, since the sidecar cannot publish ports itself.
  In this test nothing is published: the nodes reach each other over the Docker network.
- **Certificates** are made per test run and thrown away. Exchange, renewal and revocation in
  production are not solved here.
- **Readers** (nnrpd, the API) are out of scope; only peering is encrypted.
