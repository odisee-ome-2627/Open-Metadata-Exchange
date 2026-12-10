#!/bin/sh
# Generate the self-signed certificates for the TLS peering test. Test use only.
#
#   <out>/node-a.crt, node-a.key   certificate and key of node-a (the name is also the SAN)
#   <out>/node-b.*, <out>/node-c.* the same for node-b and node-c
#   <out>/intruder.crt, .key       a certificate that nobody trusts (negative tests)
#   <out>/nobody.crt               pinned by the master service of every sidecar. Its key is
#                                  thrown away: it exists so that the master refuses everyone
#
# There is no CA: each node trusts exactly the certificates of its peers.
# Every sidecar can read every file here because the test uses one volume; a real node only
# has its own key. Usage: gen-certs.sh <output directory>
set -eu

out="${1:?usage: gen-certs.sh <output directory>}"
mkdir -p "${out}"

make_cert() { # name
	openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes \
		-keyout "${out}/$1.key" -out "${out}/$1.crt" \
		-days 30 -subj "/CN=$1" -addext "subjectAltName=DNS:$1" 2>/dev/null
	chmod 0644 "${out}/$1.crt"
	chmod 0600 "${out}/$1.key"
}

for name in node-a node-b node-c intruder nobody; do
	make_cert "${name}"
done
rm -f "${out}/nobody.key"
echo "Certificates written to ${out}"
