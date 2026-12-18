# OME Installation

## Before you install

You will need the following:

1. At least one OME peer node that has agreed to allow you to peer with them.
1. Make sure that the peer can access your node
   1. IP address reachable from the outside by the peer.
   1. Port 119 (and 563) is unblocked for the peer.
   1. Port 119 on the host forwarded to port 1119, where Docker is listening.
   1. Only your peers can reach that port. Docker publishes it past UFW and firewalld:
      see [FIREWALL.md](FIREWALL.md).

## Peering Configuration

Copy `config.json.example` to `config.json` and edit it. On a server, it goes next to `compose.yaml`
(see [Start the node](#start-the-node)); for development, in the root of the repository, next to
`docker-compose.yml`. It is not baked into the images:
Docker Compose mounts it at runtime as the `ome_config` secret, so after editing it you only need
to restart the containers, not rebuild them. The contents of the file should look as follows:

```json
{
    "organization": "ACME Org",
    "hostname": "nntp.ome.acme.org",
    "peers": [
        {
            "name": "widget",
            "dns_name": "nntp.ome.widget.org"
        }
    ],

    "nntp_user": {
        "username": "someusername",
        "password": "somepassword"
    },

    "nntp_debug_user": {
        "username": "debug_username",
        "password": "debug_password"
    },
    "cms_plugin": "server.plugins.qubes.plugin.QubesPlugin"
}
```

| **Variable**               | **Value type**                               | **Comment**                                                            |
|----------------------------|----------------------------------------------|------------------------------------------------------------------------|
| organization               | Name of your organization                    |                                                                        |
| hostname                   | publicly resolvable hostname                 |                                                                        |
| peers                      | List of peers                                | At least one, preferably two                                           |
| peers[i].name              | Short name of the peer                       | One word: letters, digits, `-`, `_` or `.`. INN refuses a space.       |
| peers[i].dns\_name         | hostname of the peer                         |                                                                        |
| peers[i].port              | optional                                     | Port to send articles to. Default 119                                  |
| peers[i].incoming\_ip      | optional, IP address                         | Only when the peer connects from another address than its `dns_name`, for example behind a NAT gateway. Ask the peer.[^1] |
| nntp\_user                 |                                              | The username/password that the FastAPI backend uses to connect to NNTP |
| nntp\_user.username        | username                                     |                                                                        |
| nntp\_user.password        | password                                     |                                                                        |
| nntp\_debug\_user          |                                              | you can use this with a NNTP reader to access the NNTP directly        |
| nntp\_debug\_user.username | debugging username                           |                                                                        |
| nntp\_debug\_user.password | debugging password                           |                                                                        |
| cms_plugin                 | optional, python classpath for the plugin for your CMS | e.g. server.plugins.qubes.plugin.QubesPlugin. Leave it out without a CMS |
| innfeed                    | optional                                     | How innfeed retries a peer that cannot be reached. Whole seconds, at least 1; initial not above max, or the NNTP container does not start |
| innfeed.initial\_reconnect\_time | seconds                                | First wait before a retry, doubled after each failure. Default 30      |
| innfeed.max\_reconnect\_time | seconds                                    | Longest wait between retries. Default 3600                             |
| tls                        | optional                                     | NNTP between peers over TLS. See [TLS between peers](#tls-between-peers-optional). Without it, peers use plain NNTP |
| tls.enabled                | `true` or `false`                            | Required in the `tls` block. `true` makes INN talk to the TLS container instead of directly to the peers |
| tls.port                   | optional                                     | The TLS port of this node, for all peers. Default 5119                 |
| tls.cert\_dir              | optional                                     | Folder of the certificates in the TLS container. Default `/certs`       |
| peers[i].tls\_port         | optional                                     | The TLS port of that peer, when it is not `tls.port`                   |
| libraries                  | optional list                                | The libraries whose signed newgroups this node accepts, your own included. See [Create a newsgroup](#create-a-newsgroup). Default: none |
| libraries[i].name          | name of the library                          |                                                                        |
| libraries[i].namespace     | such as `ome.odisee`                         | The library may create groups under it (`ome.odisee.*`) and nowhere else. Lower case, at least two parts, no overlap with another library |
| libraries[i].fingerprint   | 40 hexadecimal digits                        | Pins the key: a key with another fingerprint stops the NNTP container  |
| libraries[i].public\_key   | ASCII-armored PGP public key                 | One key, with exactly one user ID: the namespace                       |

[^1]: The IP address that is seen inside your Docker container might be NATted. e.g., 172.21.0.1, the gateway of the docker network.

## TLS between peers (optional)

By default nodes peer over plain NNTP: anybody on the way can read the articles, and only the
address of a peer tells who it is. With TLS, nodes peer through a small extra container (a
stunnel sidecar). Both sides show a certificate and accept only the certificate of the peer they
expect: mutual TLS with pinned, self-signed certificates. Only peering uses it: the web site, the
API and the readers are not changed. A peer that does not use TLS cannot peer with a node that does.

1. Make a key and a self-signed certificate for your node, with your `hostname` of `config.json`
   as name (also as subject alternative name):

   ```sh
   mkdir -p tls/peers
   openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -days 365 \
     -keyout tls/own.key -out tls/own.crt -subj "/CN=ome.acme.example" \
     -addext "subjectAltName=DNS:ome.acme.example"
   ```

1. Send `own.crt` (never `own.key`) to each peer, over a way you trust, and save the certificate
   you get from each peer as `tls/peers/<peer name>.crt`, with the `name` of that peer in
   `config.json`. The certificate must be for the `dns_name` of that peer.

1. Add `"tls": {"enabled": true}` to `config.json` (see the table above), and agree the TLS port
   with your peers. 5119 is the default for now. Not 563: INN uses that for NNTPS to readers.

1. Start the node with both compose files:

   ```sh
   docker compose -f compose.yaml -f compose.tls.yaml up -d
   ```

   [`deploy/compose.tls.yaml`](deploy/compose.tls.yaml) starts the TLS container and publishes
   only the TLS port (`OME_TLS_PORT`, default 5119) instead of the plain port. Put your peers in the
   firewall for that port (see [FIREWALL.md](FIREWALL.md)). The folder with the certificates is
   `./tls` or `OME_TLS_DIR`.

Each peer gets its own address inside the node, so INN can still tell the peers apart. The TLS
container stops at start with a message when a certificate is missing or is not for the right name.
A certificate is valid for the time you gave it: renew it before it ends and send the new one to
your peers, because they pin the old one. This is not automated yet.

## Start the node

[`deploy/compose.yaml`](deploy/compose.yaml) runs a node from the published images, so the server
needs no source code and builds nothing. (`docker-compose.yml` in the root is for development.)

1. Copy `deploy/compose.yaml` to a folder on the server and put your `config.json` next to it.
1. Start the node: `docker compose up -d`. The website and the API are on port 80,
   the peers connect to port 1119.
1. Update to the latest release: `docker compose pull && docker compose up -d`.
1. With TLS between peers, also use `-f compose.tls.yaml`: see [TLS between peers](#tls-between-peers-optional).

The images follow the tag `stable`, the latest release. Settings go in a `.env` file next to `compose.yaml`:

| **Variable**    | **Default**                | **Comment**                                       |
|-----------------|----------------------------|---------------------------------------------------|
| `OME_VERSION`   | `stable`                   | A release such as `2026.11.25` to stay on it       |
| `OME_REGISTRY`  | `ghcr.io/odisee-ome-2627`  | Where the images come from                        |
| `OME_CONFIG`    | `./config.json`            | Path to `config.json`                             |
| `OME_HTTP_PORT` | `80`                       | Port of the website and the API                   |
| `OME_NNTP_PORT` | `1119`                     | Port for the peers                                |

To update automatically, start the node with `docker compose --profile autoupdate up -d`.
[Watchtower](https://github.com/nicholas-fedor/watchtower) then checks every hour for a new `stable`
image. It is off by default: it needs access to the Docker socket (root on the host),
and it does not check who published an image.

## Create a newsgroup

A newsgroup reaches every node through a newgroup message that the library signs with its own
PGP key. Each node creates the group only when it trusts that key for that namespace
(`libraries` in `config.json`), so nobody can create groups in the name of another library.
Removing a group is never automatic: a signed `rmgroup` or `checkgroups` only reaches the admin.

Run these commands on the admin's machine, where the private key stays. They need GnuPG (`gpg`)
and the repository. The key never goes into a container or an image.

1. Make the key of your library, once:

   ```shell
   KEY="--homedir ~/.ome-key --namespace ome.odisee --name Odisee --mail ome@odisee.example"
   uv run python -m tools.ome_control $KEY make-key
   uv run python -m tools.ome_control $KEY fingerprint
   uv run python -m tools.ome_control $KEY public-key
   ```

2. Add the namespace, the fingerprint and the public key to `libraries` in the `config.json` of
   your node, and send them to the admins of the other nodes. Check the fingerprint with them over
   a second channel (a call, for example). Restart the NNTP container.

3. Create a group: sign the newgroup and hand it to your node, which sends it to its peers.

   ```shell
   uv run python -m tools.ome_control $KEY newgroup ome.odisee.physics "Odisee: Physics" \
     | docker compose exec -T -u news nntp-server /usr/lib/news/bin/rnews
   ```

   Create the group before you post in it: a node refuses an article for a group it does not
   know yet, and does not accept that article again later.

4. A node that missed a newgroup (it was down, or joined later) gets it when you send the
   newgroups of your groups again. A node that already has a group changes nothing, so it is
   safe to send all of them. It brings the groups, not the articles that were posted before.

   ```shell
   uv run python -m tools.ome_control $KEY resend \
     "ome.odisee.physics=Odisee: Physics" "ome.odisee.biology=Odisee: Biology" \
     | docker compose exec -T -u news nntp-server /usr/lib/news/bin/rnews
   ```

## Data

INN keeps its data in two Docker volumes, so a new image or `docker compose down` keeps it:

| Volume       | Folder in the container | What is in it                                                   |
|--------------|-------------------------|-----------------------------------------------------------------|
| `nntp-db`    | `/var/lib/news`         | The newsgroups (`active`) and the history of every article      |
| `nntp-spool` | `/var/spool/news`       | The articles, their overview, and the backlog for unreachable peers |

INN never removes an article of a newsgroup (`expire.ctl`). 100,000 metadata cards take about 1 GB.

The config is not in a volume: it is made again from `config.json` at every start.
`docker compose down --volumes` deletes all articles. To keep the data in a folder of your own
(for example on a NAS), use a host folder instead, such as `./data/nntp-db:/var/lib/news`:
an empty folder is filled at the first start.

## Backend

### Plugin

## Frontend

### Integration into your platform
