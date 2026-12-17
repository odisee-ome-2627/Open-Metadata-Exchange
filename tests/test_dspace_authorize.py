"""
The DSpace plugin checks a librarian's login with DSpace itself (#434).

A fake DSpace answers like DSpace 10.1 did in the test of 08-12-2026 (ADR 0011 §6):
`/authn/status` gives ``authenticated`` and the EPerson, and the authorization search
for ``canSubmit`` finds one result for a user who may add items, none otherwise.
"""

from collections.abc import Callable
from http import HTTPStatus

import httpx2
import pytest

from server.plugins.dspace import plugin as dspace_plugin
from server.plugins.dspace.authorize import AuthSettings, check_token
from server.plugins.dspace.plugin import DSpacePlugin
from server.plugins.ome_plugin import CMSUnreachableError, CMSUser

TOKEN = "eyJhbGciOiJIUzI1NiJ9.test.signature"  # noqa: S105
COLLECTION = "5d5a4c4a-0c6b-4c6e-9d0e-9b3b1c1f7a01"
SETTINGS = AuthSettings(
    server_url="http://dspace:8080/server",
    collection_handle="123456789/2",
    public_server_url="http://localhost:8080/server",
)
EMAIL = "librarian@odisee.be"


def fake_dspace(
    requests: list[httpx2.Request],
    *,
    authenticated: bool = True,
    granted: int = 1,
    answers: dict[str, httpx2.Response] | None = None,
) -> httpx2.MockTransport:
    """DSpace, with a librarian who may add items unless told otherwise."""

    def handle(request: httpx2.Request) -> httpx2.Response:
        requests.append(request)
        path = request.url.path.removeprefix("/server/api")
        if answers and path in answers:
            return answers[path]
        if path == "/authn/status":
            return httpx2.Response(
                200,
                json={
                    "okay": True,
                    "authenticated": authenticated,
                    "_embedded": {"eperson": {"email": EMAIL}} if authenticated else {},
                },
            )
        if path == "/pid/find":
            return httpx2.Response(200, json={"uuid": COLLECTION, "type": "collection"})
        if path == "/authz/authorizations/search/object":
            return httpx2.Response(
                200, json={"_embedded": {}, "page": {"totalElements": granted}}
            )
        return httpx2.Response(404)

    return httpx2.MockTransport(handle)


def test_a_librarian_who_may_add_items_is_let_through() -> None:
    requests: list[httpx2.Request] = []
    user = check_token(TOKEN, SETTINGS, fake_dspace(requests))
    assert user == CMSUser(name=EMAIL)


def test_dspace_gets_the_token_and_the_collection() -> None:
    requests: list[httpx2.Request] = []
    check_token(TOKEN, SETTINGS, fake_dspace(requests))
    status, find, search = requests
    assert status.url.path == "/server/api/authn/status"
    assert status.url.params["embed"] == "eperson"
    assert status.headers["Authorization"] == f"Bearer {TOKEN}"
    assert find.url.params["id"] == "hdl:123456789/2"
    assert search.headers["Authorization"] == f"Bearer {TOKEN}"
    assert search.url.params["feature"] == "canSubmit"
    # DSpace only knows the collection under its own dspace.server.url
    assert search.url.params["uri"] == (
        f"http://localhost:8080/server/api/core/collections/{COLLECTION}"
    )


def test_without_a_public_server_url_the_collection_uri_uses_server_url() -> None:
    requests: list[httpx2.Request] = []
    settings = AuthSettings("http://dspace:8080/server", "123456789/2")
    check_token(TOKEN, settings, fake_dspace(requests))
    assert requests[-1].url.params["uri"] == (
        f"http://dspace:8080/server/api/core/collections/{COLLECTION}"
    )


def test_a_wrong_or_expired_token_is_refused_without_asking_more() -> None:
    """DSpace answers 200 with "authenticated": false, not 401 (ADR 0011 §6)."""
    requests: list[httpx2.Request] = []
    assert (
        check_token(TOKEN, SETTINGS, fake_dspace(requests, authenticated=False)) is None
    )
    assert len(requests) == 1


def test_a_user_without_the_right_to_add_items_is_refused() -> None:
    assert check_token(TOKEN, SETTINGS, fake_dspace([], granted=0)) is None


@pytest.mark.parametrize(
    "answer",
    [
        httpx2.Response(HTTPStatus.NO_CONTENT),
        httpx2.Response(200, json={"_embedded": {"authorizations": []}}),
        httpx2.Response(HTTPStatus.UNAUTHORIZED, json={}),
        httpx2.Response(HTTPStatus.FORBIDDEN, json={}),
    ],
    ids=["204", "empty-list", "401", "403"],
)
def test_no_authorization_found_is_a_refusal(answer: httpx2.Response) -> None:
    transport = fake_dspace([], answers={"/authz/authorizations/search/object": answer})
    assert check_token(TOKEN, SETTINGS, transport) is None


def test_a_401_on_the_status_is_a_refusal() -> None:
    transport = fake_dspace(
        [], answers={"/authn/status": httpx2.Response(HTTPStatus.UNAUTHORIZED)}
    )
    assert check_token(TOKEN, SETTINGS, transport) is None


def refuse_connection(request: httpx2.Request) -> httpx2.Response:
    msg = "Name or service not known"
    raise httpx2.ConnectError(msg, request=request)


@pytest.mark.parametrize(
    "transport",
    [
        httpx2.MockTransport(refuse_connection),
        httpx2.MockTransport(lambda _request: httpx2.Response(503)),
    ],
    ids=["down", "503"],
)
def test_dspace_down_is_unreachable(transport: httpx2.MockTransport) -> None:
    with pytest.raises(CMSUnreachableError):
        check_token(TOKEN, SETTINGS, transport)


def test_an_unknown_collection_names_the_setting() -> None:
    transport = fake_dspace([], answers={"/pid/find": httpx2.Response(404)})
    with pytest.raises(RuntimeError, match=r"123456789/2: check config\.json"):
        check_token(TOKEN, SETTINGS, transport)


def test_known_collection_uris_save_a_call() -> None:
    """The UUID of the collection does not change (review of #511)."""
    known: dict[AuthSettings, str] = {}
    first: list[httpx2.Request] = []
    check_token(TOKEN, SETTINGS, fake_dspace(first), known)
    second: list[httpx2.Request] = []
    assert check_token(TOKEN, SETTINGS, fake_dspace(second), known) == CMSUser(
        name=EMAIL
    )
    assert len(first) == 3
    assert [request.url.path for request in second] == [
        "/server/api/authn/status",
        "/server/api/authz/authorizations/search/object",
    ]
    assert second[-1].url.params["uri"] == first[-1].url.params["uri"]


def test_an_unknown_collection_is_not_kept() -> None:
    known: dict[AuthSettings, str] = {}
    transport = fake_dspace([], answers={"/pid/find": httpx2.Response(404)})
    with pytest.raises(RuntimeError):
        check_token(TOKEN, SETTINGS, transport, known)
    assert known == {}


def test_the_collection_is_needed_to_check_a_login() -> None:
    with pytest.raises(RuntimeError, match="DSPACE_COLLECTION_HANDLE"):
        check_token(
            TOKEN, AuthSettings("http://dspace:8080/server", ""), fake_dspace([])
        )


@pytest.mark.thread_unsafe(reason="changes the environment and the plugin module")
def test_the_plugin_checks_with_the_settings_of_config_json(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    seen: list[tuple[str, AuthSettings, dict]] = []

    def fake_check(token: str, settings: AuthSettings, known: dict) -> CMSUser:
        seen.append((token, settings, known))
        return CMSUser(name=EMAIL)

    monkeypatch.setenv("DSPACE_SERVER_URL", "http://dspace:8080/server/")
    monkeypatch.setenv("DSPACE_COLLECTION_HANDLE", "123456789/2")
    monkeypatch.setenv("DSPACE_PUBLIC_SERVER_URL", "http://localhost:8080/server")
    monkeypatch.setattr(dspace_plugin, "check_token", fake_check)
    assert DSpacePlugin().authorize(TOKEN) == CMSUser(name=EMAIL)
    # The plugin keeps the collection URI between requests
    assert seen == [(TOKEN, SETTINGS, dspace_plugin.COLLECTION_URIS)]
    assert seen[0][2] is dspace_plugin.COLLECTION_URIS


@pytest.mark.thread_unsafe(reason="changes the environment of the process")
def test_the_plugin_needs_the_address_of_dspace(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    for name in ("DSPACE_SERVER_URL", "DSPACE_OAI_URL"):
        monkeypatch.delenv(name, raising=False)
    check: Callable = DSpacePlugin().authorize
    with pytest.raises(RuntimeError, match="DSPACE_SERVER_URL"):
        check(TOKEN)
