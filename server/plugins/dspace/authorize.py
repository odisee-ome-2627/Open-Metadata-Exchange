"""
Check the DSpace login of a librarian before the node saves or subscribes (#434).

The frontend sends the JWT of the librarian's DSpace login as a Bearer token (ADR
0011 §6). DSpace checks it, so the node needs no secret of DSpace:

1. ``GET /api/authn/status`` with the token answers ``"authenticated": true`` and the
   EPerson. A wrong or expired token gets 200 with ``"authenticated": false``.
2. ``GET /api/authz/authorizations/search/object`` with ``feature=canSubmit`` on the
   collection the node saves into: no result means the user may not add items.

The token is the librarian's full DSpace login, not only the right to submit: whoever
reads it can act as that librarian in DSpace until it expires. So the node never logs
it or puts it in an error message, and it only goes to DSpace. Until the node has
HTTPS, the frontend sends it over plain HTTP: see "Who may save and subscribe" in the
README.
"""

import os
from dataclasses import dataclass

import httpx2

from server.plugins.ome_plugin import CMSUnreachableError, CMSUser
from server.sword import UNREACHABLE_STATUSES

# A librarian waits for the answer, and DSpace answers in about 60 ms (ADR 0011 §6).
TIMEOUT = 5  # seconds, per call


@dataclass(frozen=True)
class AuthSettings:
    """Where to check a token. From the `dspace` block in config.json."""

    server_url: str  # where this node reaches DSpace, e.g. http://dspace:8080/server
    collection_handle: str  # the collection the node saves into, e.g. 123456789/2
    # DSpace's own dspace.server.url, when it is not server_url. DSpace only knows the
    # collection URI under that name.
    public_server_url: str = ""

    @classmethod
    def from_env(cls, server_url: str) -> "AuthSettings":
        return cls(
            server_url=server_url.rstrip("/"),
            collection_handle=os.getenv("DSPACE_COLLECTION_HANDLE", ""),
            public_server_url=os.getenv("DSPACE_PUBLIC_SERVER_URL", "").rstrip("/"),
        )


def _get(client: httpx2.Client, url: str, **kwargs: object) -> httpx2.Response:
    """GET, with CMSUnreachableError when DSpace does not answer or fails."""
    try:
        response = client.get(url, **kwargs)
    except httpx2.TransportError as error:
        msg = f"DSpace at {url} did not answer: {error}"
        raise CMSUnreachableError(msg) from error
    if response.status_code in UNREACHABLE_STATUSES:
        msg = f"DSpace at {url} answered {response.status_code}"
        raise CMSUnreachableError(msg)
    return response


def collection_uri(
    client: httpx2.Client,
    settings: AuthSettings,
    known: dict[AuthSettings, str] | None = None,
) -> str:
    """The REST URI of the collection, as DSpace names it in an authorization.

    The UUID of a collection does not change, so a URI in `known` is used without
    asking DSpace, and a URI DSpace gives is added to it. An error is never kept.
    """
    if known is not None and (uri := known.get(settings)):
        return uri
    if not (settings.server_url and settings.collection_handle):
        msg = (
            "DSPACE_SERVER_URL and DSPACE_COLLECTION_HANDLE are needed to check a login"
        )
        raise RuntimeError(msg)
    find = f"{settings.server_url}/api/pid/find"
    # DSpace answers with a redirect to /api/core/collections/<uuid>.
    response = _get(
        client,
        find,
        params={"id": f"hdl:{settings.collection_handle}"},
        follow_redirects=True,
    )
    if response.is_error or not (uuid := response.json().get("uuid")):
        msg = (
            f"DSpace has no collection {settings.collection_handle}: check config.json"
        )
        raise RuntimeError(msg)
    base = settings.public_server_url or settings.server_url
    uri = f"{base}/api/core/collections/{uuid}"
    if known is not None:
        known[settings] = uri
    return uri


def _eperson_name(status: dict) -> str:
    eperson = status.get("_embedded", {}).get("eperson") or {}
    return eperson.get("email") or eperson.get("name") or ""


def _count(found: httpx2.Response) -> int:
    """The number of authorizations a search found."""
    if found.status_code == httpx2.codes.NO_CONTENT:
        return 0
    body = found.json()
    if (total := body.get("page", {}).get("totalElements")) is not None:
        return total
    return len(body.get("_embedded", {}).get("authorizations", []))


def check_token(
    token: str,
    settings: AuthSettings,
    transport: httpx2.BaseTransport | None = None,
    known: dict[AuthSettings, str] | None = None,
) -> CMSUser | None:
    """The user of a DSpace token, when the user may add items to the collection.

    `known` keeps the collection URI between calls: see `collection_uri()`.
    """
    api = f"{settings.server_url}/api"
    login = {"Authorization": f"Bearer {token}"}
    with httpx2.Client(transport=transport, timeout=TIMEOUT) as client:
        # Without embed=eperson DSpace only links to the EPerson (DSpace 10.1)
        status = _get(
            client, f"{api}/authn/status", params={"embed": "eperson"}, headers=login
        )
        if status.is_error or status.json().get("authenticated") is not True:
            return None
        found = _get(
            client,
            f"{api}/authz/authorizations/search/object",
            params={
                "uri": collection_uri(client, settings, known),
                "feature": "canSubmit",
            },
            headers=login,
        )
        if found.is_error or _count(found) == 0:
            return None
        return CMSUser(name=_eperson_name(status.json()))
