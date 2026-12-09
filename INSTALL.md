# Install an OME node

This guide installs one OME node on a Linux server, from an empty server to the first peer.
Every step says what you do, the commands, and what you should see.

It uses [`deploy/compose.yaml`](deploy/compose.yaml): the node runs from the published images,
so the server needs no source code and builds nothing. To work on the code of OME, see
[README.md](README.md) instead (`docker-compose.yml` in the root is for development only).

Other platforms (Kubernetes, a NAS) and tools (Ansible, OpenTofu, cloud-init) are in
[Other platforms and tools](#other-platforms-and-tools).

## 0. What you need

1. **A Linux server** with:
   - Debian 13 or Ubuntu 24.04 or later. We test on Debian 13.
   - An x86-64 (amd64) processor. The images do not exist for ARM yet.
   - At least 2 GB of memory and 20 GB of disk.
   - A user that can run `sudo`.

   A small virtual machine at a cloud provider is enough. The server must stay on: your peers
   send articles to it at any time.

2. **A DNS name** for the node, such as `ome.your-library.example`, that points to the public
   IPv4 address of the server. Your peers use this name to reach you, and to recognise you. Give the
   record a short TTL (about 5 minutes), so a new address reaches your peers quickly.

3. **The network:**

   | Port | Direction | Open for | Why |
   |---|---|---|---|
   | 119/tcp | In | Your peers only | Your peers send articles to your node (NNTP) |
   | 80/tcp | In | Your library's own network only, never the internet | The website and the API |
   | 22/tcp | In | You | SSH, to manage the server |
   | 119/tcp | Out | Your peers | Your node sends articles to its peers |
   | 443/tcp | Out | `ghcr.io`, `github.com`, `download.docker.com` | Docker and the OME images |

   Port 80 serves the website over plain HTTP, without encryption, and the API has no login of
   its own yet. So do not open it to the internet. HTTPS is planned.

   Is the server behind a router (in your own building)? Then the router must forward port 119
   to the server. Step 4 explains how to let only your peers in.

4. **A peer**, to exchange metadata with: another OME node that agrees to peer with you. You can
   install the node first and add peers later (step 7).

## 1. Install Docker

Install Docker Engine and its Compose plugin from Docker's own package repository. The Docker
packages of Debian and Ubuntu (`docker.io`) can be too old for `compose.yaml`.

These commands are for **Debian**. On Ubuntu, replace `debian` by `ubuntu` in both URLs, or
follow [Docker's guide for Ubuntu](https://docs.docker.com/engine/install/ubuntu/).

```shell
sudo apt-get update
sudo apt-get install -y ca-certificates curl openssl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/debian/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
sudo tee /etc/apt/sources.list.d/docker.sources > /dev/null <<EOF
Types: deb
URIs: https://download.docker.com/linux/debian
Suites: $(. /etc/os-release && echo "$VERSION_CODENAME")
Components: stable
Signed-By: /etc/apt/keyrings/docker.asc
EOF
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
```

Check it:

```shell
sudo docker run --rm hello-world
sudo docker compose version
```

You should see `Hello from Docker!` and `Docker Compose version v2.` followed by a number.

This guide runs every `docker` command with `sudo`. You could add your user to the `docker`
group instead, but that group gives the same power as root on the server.

## 2. Get the compose file

All files of the node go in one folder, `/opt/ome`:

```shell
sudo mkdir -p /opt/ome
cd /opt/ome
sudo curl -fsSLO https://raw.githubusercontent.com/ISKME/Open-Metadata-Exchange/main/deploy/compose.yaml
```

Check it:

```shell
ls -l /opt/ome
```

You should see `compose.yaml`. The node needs no other file from the repository.

## 3. Write `config.json`

`config.json` holds the settings of your node and the passwords with which the API logs in to
INN. Docker gives it to the containers when they start; it is never part of an image.

Set the name of your organisation and the DNS name of your node (from step 0), then write the file.
The passwords are generated on the server; you never need to type them.

```shell
cd /opt/ome
OME_ORGANIZATION="ACME Library"
OME_HOSTNAME="ome.acme.example"
sudo tee config.json > /dev/null <<EOF
{
    "organization": "$OME_ORGANIZATION",
    "hostname": "$OME_HOSTNAME",
    "peers": [],
    "nntp_user": {
        "username": "ome-api",
        "password": "$(openssl rand -hex 20)"
    },
    "nntp_debug_user": {
        "username": "debugreader",
        "password": "$(openssl rand -hex 20)"
    }
}
EOF
sudo chmod 600 config.json
```

- `hostname` must be the DNS name from step 0: your peers put the same name in their own
  `config.json`.
- `peers` stays empty for now: the node starts without peers. You add them in step 7.
- `nntp_user` is the account with which the API reads and posts articles in INN.
- `nntp_debug_user` lets you read the articles with a newsreader, to look for problems.
- Without a CMS, leave out `cms_plugin`. To connect a CMS, see [Reference: the config file](#reference-the-config-file).

`chmod 600` lets only root read the file, because it holds the passwords.

Check it:

```shell
sudo ls -l /opt/ome
```

You should see `-rw------- 1 root root` in front of `config.json`. If a value in `config.json` is
wrong, the node says which one when it starts (step 5), and does not start.

## 4. Let only your peers reach port 119

Peering has no password: INN accepts articles from every address in its list of peers. So port
119 must be open for your peers, and closed for everyone else.

**Your firewall alone does not do that.** Docker opens the published ports of a container itself,
past UFW and firewalld: `ufw deny 119` has no effect. So the node needs one small extra rule.

1. **At your cloud provider** (if it has a firewall for the server): allow port 119 only from
   the IPv4 addresses of your peers. Without peers yet, keep it closed.
2. **Behind a router** (in your own building): forward port 119 of the router to port 119 of the
   server.
3. **On the server:** follow [FIREWALL.md](FIREWALL.md). It adds an nftables rule that lets only
   your peers through, and that is loaded at every boot before Docker. Without peers yet, it
   closes port 119 for everyone. Step 7 adds your peers.

## 5. Start the node

```shell
cd /opt/ome
sudo docker compose up -d
```

The first time, Docker downloads the three images (about 1 GB), so this takes a minute or two.
The node runs the latest release (`stable`), see [Update the node](#update-the-node).

Check it:

```shell
sudo docker compose ps
```

You should see three containers, all `Up`, and `nntp-server` with `(healthy)`. The API waits
until INN is healthy, so it can take half a minute before all three are up.

The containers start again by themselves after a reboot or a crash (`restart: unless-stopped`).

**A container keeps restarting?** Look at its log:

```shell
sudo docker compose logs nntp-server
sudo docker compose logs fastapi-server
```

When a value in `config.json` is wrong, the log starts with `config.json has a problem, so this
node does not start:`, followed by the field and what it expects. Fix `config.json` and start the
node again with `sudo docker compose up -d --force-recreate`.

## 6. Check the node

1. **The website and the API answer**, on the server itself:

   ```shell
   curl -s -o /dev/null -w "%{http_code}\n" http://localhost/imls/
   curl -s http://localhost/api/list
   ```

   You should see `200`, and a list of newsgroups between `[` and `]` (empty on a new node).

2. **The firewall rule is loaded:**

   ```shell
   sudo nft list table inet ome_nntp
   ```

   You should see the table with the set `peers`.

3. **Port 119 is closed for strangers.** Test from a computer **outside** your server and your
   network that is not one of your peers (replace the name by your own):

   ```shell
   curl -v --max-time 5 telnet://ome.acme.example:119
   ```

   You should see `Connection refused`. If you see `200 ... InterNetNews ... ready`, anyone can
   send articles to your node: check step 4. A time-out means something else blocks the port,
   such as the firewall of your cloud provider (fine without peers).

4. **Open the website.** It is not open to the internet (step 0). From a computer in your library's
   network, open `http://<address of the server>/imls/`. From anywhere else, use an SSH tunnel:

   ```shell
   ssh -L 8080:localhost:80 <you>@<address of the server>
   ```

   Keep that SSH session open and browse to `http://localhost:8080/imls/`.

## 7. Add a peer

A peer is another OME node that exchanges articles with yours. Both sides add each other, so
first exchange these details with the admin of the peer:

| You give | You get |
|---|---|
| The DNS name of your node (`hostname` in your `config.json`) | The DNS name of their node |
| The IPv4 address your node connects **from**, if it is not the address behind your DNS name | Their address, if it is not the one behind their DNS name |
| Your port for peers, if it is not 119 | Their port, if it is not 119 |

On a cloud server, the address behind your DNS name is almost always the one your node connects
from. Not sure? Run `curl -4 -s https://ifconfig.me` on the server and compare it with
`getent hosts ome.acme.example`.

Then, on your server:

1. **Add the peer to `config.json`.** Open it with `sudo nano /opt/ome/config.json` and put the
   peer between the `[` and `]` of `peers`:

   ```json
   "peers": [
       {
           "name": "widget",
           "dns_name": "ome.widget.example"
       }
   ],
   ```

   `name` is a short name of your choice, in one word (letters, digits, `-`, `_` or `.`). Add
   `"port"` or `"incoming_ip"` only when the peer gave you one, see
   [Reference: the config file](#reference-the-config-file). Separate two peers with a comma.

2. **Let the peer through the firewall:** add its IPv4 address to the rule, see "Change the peers" in
   [FIREWALL.md](FIREWALL.md), and to the firewall of your cloud provider.

3. **Restart the node,** so it reads `config.json` again:

   ```shell
   cd /opt/ome
   sudo docker compose up -d --force-recreate
   ```

   This keeps all articles: they are in volumes, see [Where the data is](#where-the-data-is).

4. **Check the connection both ways.** From your server, connect to the peer:

   ```shell
   curl -v --max-time 5 telnet://ome.widget.example:119
   ```

   You should see `200 ... InterNetNews ... ready` (stop `curl` with Ctrl+C). Ask the admin of
   the peer to run the same command towards your node. `Connection refused` means that the
   firewall of the other side does not let you in yet.

From then on, an article posted on one node reaches the other within a few minutes. When a peer
cannot be reached, your node keeps its articles for it and sends them later.

## Update the node

```shell
cd /opt/ome
sudo docker compose pull
sudo docker compose up -d
```

`pull` downloads the latest release and `up -d` restarts only the containers that have a new
image. The articles stay. Read the release notes first: they say when a release needs a change in
`config.json`.

To stay on one release instead of following `stable`, put it in a file `.env` next to
`compose.yaml`, such as `OME_VERSION=2026.11.25`. See [Settings](#settings).

To update automatically, start the node with `sudo docker compose --profile autoupdate up -d`.
[Watchtower](https://github.com/nicholas-fedor/watchtower) then checks every hour for a new `stable`
image. It is off by default: it needs access to the Docker socket (root on the host),
and it does not check who published an image.

## Where the data is

INN keeps its data in two Docker volumes, so a new image or `docker compose down` keeps it:

| Volume       | Folder in the container | What is in it                                                   |
|--------------|-------------------------|-----------------------------------------------------------------|
| `nntp-db`    | `/var/lib/news`         | The newsgroups (`active`) and the history of every article      |
| `nntp-spool` | `/var/spool/news`       | The articles, their overview, and the backlog for unreachable peers |

INN never removes an article of a newsgroup (`expire.ctl`). 100,000 metadata cards take about 1 GB.

The config is not in a volume: it is made again from `config.json` at every start. Keep a copy
of `config.json` in a safe place: it is the only file you need to rebuild the node.

`docker compose down --volumes` deletes all articles. To keep the data in a folder of your own
(for example on a NAS), use a host folder instead, such as `./data/nntp-db:/var/lib/news`:
an empty folder is filled at the first start.

## Other platforms and tools

This guide covers one way: a Linux server with Docker Compose. That is the way we test and
support. Other ways exist, and we add them to this guide when partners need them.

| Platform or tool | Status |
|---|---|
| **Kubernetes** | Experimental: tested on a local cluster only, the NNTP server only. See [deploy/kubernetes](deploy/kubernetes/README.md). |
| **NAS, Raspberry Pi** | Not supported yet: the images are for x86-64 only, and most NAS systems have no nftables for step 4. |
| **Docker Desktop** (Windows, macOS) | For development only, not for a node that peers: see [README.md](README.md). |
| **Ansible** | We run our own nodes with Ansible. The role is not part of this repository yet. |
| **OpenTofu** | We create our cloud servers with OpenTofu (server, fixed address, firewall). Not part of this repository yet. |
| **cloud-init** | We prepare new servers with cloud-init. A block to paste when you create a cloud server is planned. |

Ansible, OpenTofu and cloud-init are tested on our own nodes. If you would like to use one of
them, open an issue: we add them for partners who need them.

## Next steps

1. **Use the website:** `http://<address of the server>/imls/`, from your library's network
   (step 6).
2. **Connect your CMS:** set `cms_plugin` in `config.json`, see
   [Reference: the config file](#reference-the-config-file) and [the plugins](server/plugins/README.md).
   A guide per CMS follows.
3. **Create newsgroups** for your library: see [Create a newsgroup](#create-a-newsgroup).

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


## Reference: the config file

The node checks `config.json` at every start. A wrong value stops the node with a message that
names the field.

| **Field**                  | **Value**                                    | **Comment**                                                            |
|----------------------------|----------------------------------------------|------------------------------------------------------------------------|
| organization               | Name of your organisation                    |                                                                        |
| hostname                   | DNS name of your node                        | The name your peers put in `dns_name`                                  |
| peers                      | List of peers                                | `[]` while you have no peers yet                                       |
| peers[i].name              | Short name of the peer                       | One word: letters, digits, `-`, `_` or `.`; not `ME`                   |
| peers[i].dns\_name         | DNS name of the peer                         |                                                                        |
| peers[i].port              | optional, a number                           | The port to send articles to, without quotes. Default 119              |
| peers[i].incoming\_ip      | optional, an IP address                      | Only when the peer connects from another address than its `dns_name`, for example behind a NAT gateway. Ask the peer.[^1] |
| nntp\_user                 |                                              | The account with which the API reads and posts articles in INN         |
| nntp\_user.username        | One word                                     | Letters, digits, `-`, `_` or `.`                                       |
| nntp\_user.password        | Not empty, on one line                       | Make one with `openssl rand -hex 20`                                   |
| nntp\_debug\_user          |                                              | An account to read the articles with a newsreader, to look for problems |
| nntp\_debug\_user.username | One word                                     |                                                                        |
| nntp\_debug\_user.password | Not empty, on one line                       | Make one with `openssl rand -hex 20`                                   |
| cms\_plugin                | optional, Python class of the plugin for your CMS | Such as `server.plugins.qubes.plugin.QubesPlugin`. Leave it out without a CMS |
| innfeed                    | optional                                     | How innfeed retries a peer that cannot be reached. Whole seconds, at least 1; initial not above max, or the NNTP container does not start |
| innfeed.initial\_reconnect\_time | seconds                                | First wait before a retry, doubled after each failure. Default 30      |
| innfeed.max\_reconnect\_time | seconds                                    | Longest wait between retries. Default 3600                             |
| libraries                  | optional list                                | The libraries whose signed newgroups this node accepts, your own included. See [Create a newsgroup](#create-a-newsgroup). Default: none |
| libraries[i].name          | name of the library                          |                                                                        |
| libraries[i].namespace     | such as `ome.odisee`                         | The library may create groups under it (`ome.odisee.*`) and nowhere else. Lower case, at least two parts, no overlap with another library |
| libraries[i].fingerprint   | 40 hexadecimal digits                        | Pins the key: a key with another fingerprint stops the NNTP container  |
| libraries[i].public\_key   | ASCII-armored PGP public key                 | One key, with exactly one user ID: the namespace                       |

[^1]: On a Linux server, INN sees the real address of a peer: leave `incoming_ip` out. On Docker
    Desktop (Windows and macOS), INN sees every peer at the gateway of the Docker network,
    `172.21.0.1`. There, set `incoming_ip` of the peer to `172.21.0.1`. Use this for development
    only: anything that reaches the gateway then counts as that peer.

## Settings

Settings of `compose.yaml` go in a file `.env` next to it. All are optional.

| **Variable**    | **Default**                | **Comment**                                       |
|-----------------|----------------------------|---------------------------------------------------|
| `OME_VERSION`   | `stable`                   | A release such as `2026.11.25`, to stay on it     |
| `OME_REGISTRY`  | `ghcr.io/odisee-ome-2627`  | Where the images come from                        |
| `OME_CONFIG`    | `./config.json`            | Path to `config.json`                             |
| `OME_HTTP_PORT` | `80`                       | Port of the website and the API. An address in front, such as `127.0.0.1:80`, publishes it on that address only |
| `OME_NNTP_PORT` | `119`                      | Port for the peers. Open this port at your cloud provider or router instead of 119; the rule of [FIREWALL.md](FIREWALL.md) stays the same |

After a change in `.env`, run `sudo docker compose up -d`.
