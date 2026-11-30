#!/bin/sh

set -e

# Render .env from the runtime config so credentials never end up in the image.
OME_CONFIG="${OME_CONFIG:-/run/secrets/ome_config}"
if [ ! -f "${OME_CONFIG}" ]; then
	echo "Config not found at ${OME_CONFIG}; mount config.json there." >&2
	exit 1
fi
# The image's venv (uv venv in /) has Jinja2, through FastAPI.
/.venv/bin/python /usr/local/lib/ome/render_config.py "${OME_CONFIG}" /app/.env.j2

exec "$@"
