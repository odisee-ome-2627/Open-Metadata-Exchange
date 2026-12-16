# Image for the sidecars and the tools of the TLS peering test: stunnel, plus openssl to make
# certificates and try handshakes, netcat for a plain connection, and tcpdump for the sniffer.
FROM debian:stable

RUN apt-get update \
    && apt-get install --yes --no-install-recommends stunnel4 openssl netcat-openbsd tcpdump \
    && rm -rf /var/lib/apt/lists/*

ENTRYPOINT ["stunnel4"]
CMD ["/etc/stunnel/stunnel.conf"]
