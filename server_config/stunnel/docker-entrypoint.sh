#!/bin/sh

# Render stunnel.conf from the runtime config, check the certificates and start stunnel
# in the foreground.
OME_CONFIG="${OME_CONFIG:-/run/secrets/ome_config}"
if [ ! -f "${OME_CONFIG}" ]; then
	echo "Config not found at ${OME_CONFIG}; mount config.json there." >&2
	exit 1
fi
python3 /usr/local/lib/ome/check_config.py "${OME_CONFIG}" || exit 1

# Reads one thing from config.json: enabled, cert_dir, hostname, or the peers as "name dns_name".
config() {
	python3 -c '
import json, sys
config = json.load(open(sys.argv[1]))
tls = config.get("tls", {})
what = sys.argv[2]
if what == "enabled":
    print("yes" if tls.get("enabled") else "no")
elif what == "cert_dir":
    print(tls.get("cert_dir", "/certs"))
elif what == "hostname":
    print(config["hostname"])
else:
    for peer in config["peers"]:
        print(peer["name"], peer["dns_name"])
' "${OME_CONFIG}" "$1"
}

if [ "$(config enabled)" != yes ]; then
	echo '"tls": {"enabled": true} is not set in config.json: this container is only for nodes that use TLS between peers.' >&2
	exit 1
fi

cert_dir=$(config cert_dir)
hostname=$(config hostname)

# Stop with a clear message here, not with a TLS error later in the log of stunnel.
for file in "${cert_dir}/own.crt" "${cert_dir}/own.key"; do
	if [ ! -r "${file}" ]; then
		echo "Certificate file ${file} not found." >&2
		exit 1
	fi
done
if ! openssl x509 -in "${cert_dir}/own.crt" -noout -checkhost "${hostname}" | grep -q 'does match'; then
	echo "${cert_dir}/own.crt is not a certificate for ${hostname} (the hostname in config.json)." >&2
	exit 1
fi
config peers | while read -r name dns_name; do
	file="${cert_dir}/peers/${name}.crt"
	if [ ! -r "${file}" ]; then
		echo "Certificate ${file} of peer ${name} not found." >&2
		exit 1
	fi
	if ! openssl x509 -in "${file}" -noout -checkhost "${dns_name}" | grep -q 'does match'; then
		echo "${file} is not a certificate for ${dns_name} (the dns_name of peer ${name})." >&2
		exit 1
	fi
done || exit 1

# The service that takes every connection from a peer without a service of its own refuses
# them all: it only trusts a certificate of which the key is thrown away right here.
openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -days 3650 \
	-subj "/CN=nobody" -keyout /dev/null -out /tmp/nobody.crt 2>/dev/null || exit 1

python3 /usr/local/lib/ome/render_config.py "${OME_CONFIG}" /etc/stunnel/stunnel.conf.j2 || exit 1

# The watchdog. This container shares the network of the NNTP container. When Docker
# restarts that container itself (a crash under its restart policy, or "docker restart"),
# Compose does not restart this one, and it stays behind in the old network: innfeed can no
# longer reach stunnel and the published TLS port leads nowhere. So once innd listens on port
# 119 here, check that it still does; when it stops, stop stunnel and exit. The restart policy
# of this container then starts it again, in the new network of the NNTP container.
interval="${OME_TLS_WATCHDOG_INTERVAL:-5}"
misses_allowed="${OME_TLS_WATCHDOG_MISSES:-3}"

innd_listens() {
	# Port 119 is 0077 in hex, and 0A is the state LISTEN.
	grep -qE '^ *[0-9]+: [0-9A-F]+:0077 [0-9A-F]+:[0-9A-F]+ 0A ' /proc/net/tcp /proc/net/tcp6 2>/dev/null
}

stunnel4 /etc/stunnel/stunnel.conf &
stunnel_pid=$!
trap 'kill -TERM "${stunnel_pid}" 2>/dev/null; wait "${stunnel_pid}"; exit 0' TERM INT

armed=no
misses=0
while kill -0 "${stunnel_pid}" 2>/dev/null; do
	sleep "${interval}" &
	wait $!
	if innd_listens; then
		armed=yes
		misses=0
	elif [ "${armed}" = yes ]; then
		misses=$((misses + 1))
		if [ "${misses}" -ge "${misses_allowed}" ]; then
			echo "Watchdog: innd no longer listens on port 119 in this network, so the NNTP container restarted. Stopping stunnel; the restart policy starts the sidecar again in the new network." >&2
			kill -TERM "${stunnel_pid}" 2>/dev/null
			wait "${stunnel_pid}"
			exit 1
		fi
	fi
done
# stunnel stopped by itself: exit with its exit code.
wait "${stunnel_pid}"
