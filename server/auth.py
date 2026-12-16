"""
Who may call the routes that write (ADR 0011 §6, #434).

Every route that writes depends on one of two checks. Routes that only read stay open.

- `require_librarian`: save, subscribe and unsubscribe, which the frontend calls for
  a librarian. The frontend sends the token of the librarian's login in the CMS, and
  the plugin asks the CMS whether that user may add items. So the rights in the CMS
  decide, and OME has no login of its own.
- `require_api_key`: publish_url and import, which scripts on the server call. They
  send the node's API key, `api_key` in config.json (a Docker secret).

Both read ``Authorization: Bearer <token>``. A header, not a cookie, so another site
cannot make the browser send it. Without the header the route answers 401, with a
token or key that is refused 403.
"""

import asyncio
import hmac
import os
from typing import Annotated

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from server import ome_node
from server.plugins.ome_plugin import CMSUnreachableError, CMSUser, OMEPlugin

bearer = HTTPBearer(
    auto_error=False,
    description=(
        "The librarian's login token of the CMS (save, subscribe), or the node's API"
        " key (publish_url, import)"
    ),
)
Credentials = Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]
AUTH_RESPONSES = {
    401: {
        "description": "No Authorization: Bearer header",
        "content": {"application/json": {"example": {"detail": "Not authenticated"}}},
    },
    403: {
        "description": "The token or API key is refused",
        "content": {
            "application/json": {"example": {"detail": "Not allowed to write"}}
        },
    },
}
LIBRARIAN_RESPONSES = {
    **AUTH_RESPONSES,
    502: {
        "description": "The CMS did not answer",
        "content": {
            "application/json": {"example": {"detail": "The CMS is unreachable"}}
        },
    },
}


def current_plugin() -> OMEPlugin:
    """The plugin of this node. Later a middleware picks it per library (ADR 0011)."""
    return ome_node.plugin


def _token(credentials: HTTPAuthorizationCredentials | None) -> str:
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            401, detail="Not authenticated", headers={"WWW-Authenticate": "Bearer"}
        )
    return credentials.credentials


def api_key() -> str:
    """The node's API key, from `api_key` in config.json. Empty when it has none."""
    return os.getenv("OME_API_KEY", "")


def require_api_key(credentials: Credentials) -> None:
    """Let a script on the server through with the node's API key.

    A node without an API key refuses every call. The comparison takes the same time
    for every wrong key, so the time of an answer does not give the key away.
    """
    token = _token(credentials)
    expected = api_key()
    if not expected or not hmac.compare_digest(token.encode(), expected.encode()):
        raise HTTPException(403, detail="Not allowed to write")


async def require_librarian(
    credentials: Credentials,
    plugin: Annotated[OMEPlugin, Depends(current_plugin)],
) -> CMSUser:
    """The CMS user of the request, when the CMS lets that user add items."""
    token = _token(credentials)
    try:
        # The plugin calls the CMS and blocks: keep it off the event loop.
        user = await asyncio.to_thread(plugin.authorize, token)
    except CMSUnreachableError as error:
        raise HTTPException(502, detail="The CMS is unreachable") from error
    if user is None:
        raise HTTPException(403, detail="Not allowed to write")
    return user
