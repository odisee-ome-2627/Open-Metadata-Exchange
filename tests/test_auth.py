"""
Every route that writes checks who calls it (ADR 0011 §6, #434, #435).

The walk over the routes fails as soon as someone adds a route that writes without a
check, so CI turns red before such a route is merged. That the routes still work
with the right credentials is in their own tests, which send tests.credentials.AUTH.
"""

from collections.abc import Callable, Iterator
from http import HTTPStatus
from typing import Annotated, override

import pytest
from fastapi import Depends, FastAPI
from fastapi.dependencies.models import Dependant
from fastapi.routing import APIRoute
from fastapi.testclient import TestClient

from server.auth import current_plugin, require_api_key, require_librarian
from server.main import app
from server.plugins.ome_plugin import CMSUnreachableError, CMSUser, OMEPlugin
from tests.credentials import AUTH, LibrarianPlugin

WRITES = frozenset({"POST", "PUT", "PATCH", "DELETE"})
CHECKS = frozenset({require_librarian, require_api_key})
# Every route that writes, with a path and a body to call it. The routes for a
# librarian get the login token of the CMS, the routes for scripts the API key.
FOR_A_LIBRARIAN = {
    "/api/channel/{name}/save": ("/api/channel/ome.test/save", {"id": 1}),
    "/api/imls/v2/collections/{channel}/{_id}/subscribe": (
        "/api/imls/v2/collections/ome.test/0/subscribe",
        None,
    ),
    "/api/imls/v2/collections/{channel}/{_id}/unsubscribe": (
        "/api/imls/v2/collections/ome.test/0/unsubscribe",
        None,
    ),
}
FOR_A_SCRIPT = {
    "/api/publish_url": (
        "/api/publish_url",
        {"url": "http://localhost:4001/handle/1/1"},
    ),
    "/api/channel/{name}/import": ("/api/channel/ome.test/import", {"id": 1}),
}
EVERY_ROUTE = {**FOR_A_LIBRARIAN, **FOR_A_SCRIPT}
client = TestClient(app)


# ---------- the walk over the routes ----------


def calls(dependant: Dependant) -> set[Callable]:
    """Every dependency of a route, also the dependencies of its dependencies."""
    found: set[Callable] = set()
    for sub in dependant.dependencies:
        if sub.call is not None:
            found.add(sub.call)
        found |= calls(sub)
    return found


def routes_that_write(application: FastAPI) -> list[APIRoute]:
    return [
        route
        for route in application.routes
        if isinstance(route, APIRoute) and route.methods & WRITES
    ]


def unchecked(application: FastAPI) -> list[str]:
    """The routes that write without one of the checks of server/auth.py."""
    return [
        f"{','.join(sorted(route.methods))} {route.path}"
        for route in routes_that_write(application)
        if not calls(route.dependant) & CHECKS
    ]


def test_every_route_that_writes_checks_the_caller() -> None:
    assert unchecked(app) == []


def test_the_walk_finds_every_route_that_writes() -> None:
    """So the walk above cannot pass on a list that is empty by mistake."""
    assert {route.path for route in routes_that_write(app)} == set(EVERY_ROUTE)


def test_the_walk_finds_a_new_route_without_a_check() -> None:
    other = FastAPI()

    @other.post("/checked", dependencies=[Depends(require_api_key)])
    def checked() -> None: ...

    @other.delete("/forgotten")
    def forgotten() -> None: ...

    @other.get("/reads")
    def reads() -> None: ...

    assert unchecked(other) == ["DELETE /forgotten"]


def test_a_check_inside_another_dependency_counts() -> None:
    other = FastAPI()

    def wrapped(_user: Annotated[CMSUser, Depends(require_librarian)]) -> None: ...

    @other.post("/wrapped", dependencies=[Depends(wrapped)])
    def route() -> None: ...

    assert unchecked(other) == []


# ---------- the answers ----------


@pytest.mark.parametrize(("url", "body"), EVERY_ROUTE.values(), ids=list(EVERY_ROUTE))
@pytest.mark.parametrize(
    "headers",
    [{}, {"Authorization": "Bearer "}, {"Authorization": "Basic dXNlcjpwYXNz"}],
    ids=["no-header", "empty-token", "other-scheme"],
)
def test_without_credentials_a_route_that_writes_answers_401(
    url: str, body: dict | None, headers: dict[str, str]
) -> None:
    response = client.post(url, json=body, headers=headers)
    assert response.status_code == HTTPStatus.UNAUTHORIZED
    assert response.headers["WWW-Authenticate"] == "Bearer"


@pytest.mark.parametrize(("url", "body"), FOR_A_SCRIPT.values(), ids=list(FOR_A_SCRIPT))
def test_a_wrong_api_key_gives_403(url: str, body: dict) -> None:
    response = client.post(url, json=body, headers={"Authorization": "Bearer wrong"})
    assert response.status_code == HTTPStatus.FORBIDDEN
    assert response.json() == {"detail": "Not allowed to write"}


@pytest.mark.parametrize(("url", "body"), FOR_A_SCRIPT.values(), ids=list(FOR_A_SCRIPT))
@pytest.mark.thread_unsafe(reason="changes the environment of the process")
def test_a_node_without_an_api_key_refuses_every_key(
    url: str, body: dict, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.delenv("OME_API_KEY", raising=False)
    for headers in (AUTH, {"Authorization": "Bearer x"}):
        assert client.post(url, json=body, headers=headers).status_code == 403


@pytest.mark.parametrize("key", ["change-me", "a-long-random-key", "x" * 31])
@pytest.mark.thread_unsafe(reason="changes the environment of the process")
def test_a_node_with_a_short_api_key_refuses_it(
    key: str, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    """A placeholder copied from an example must not open the node (review of #511)."""
    monkeypatch.setenv("OME_API_KEY", key)
    url, body = FOR_A_SCRIPT["/api/publish_url"]
    response = client.post(url, json=body, headers={"Authorization": f"Bearer {key}"})
    assert response.status_code == HTTPStatus.FORBIDDEN
    assert "shorter than 32 characters" in caplog.text


class UnreachableCMS(LibrarianPlugin):
    @override
    def authorize(self, token: str) -> CMSUser | None:
        raise CMSUnreachableError


def use(plugin: type[LibrarianPlugin]) -> Iterator[None]:
    app.dependency_overrides[current_plugin] = plugin
    yield
    app.dependency_overrides.pop(current_plugin, None)


@pytest.fixture
def cms_with_one_librarian() -> Iterator[None]:
    yield from use(LibrarianPlugin)


@pytest.fixture
def cms_down() -> Iterator[None]:
    yield from use(UnreachableCMS)


@pytest.mark.parametrize(
    ("url", "body"), FOR_A_LIBRARIAN.values(), ids=list(FOR_A_LIBRARIAN)
)
@pytest.mark.usefixtures("cms_with_one_librarian")
@pytest.mark.thread_unsafe(reason="dependency_overrides belongs to the one app")
def test_a_token_the_cms_refuses_gives_403(url: str, body: dict | None) -> None:
    response = client.post(url, json=body, headers={"Authorization": "Bearer wrong"})
    assert response.status_code == HTTPStatus.FORBIDDEN
    assert response.json() == {"detail": "Not allowed to write"}


@pytest.mark.parametrize(
    ("url", "body"), FOR_A_LIBRARIAN.values(), ids=list(FOR_A_LIBRARIAN)
)
@pytest.mark.usefixtures("cms_down")
@pytest.mark.thread_unsafe(reason="dependency_overrides belongs to the one app")
def test_a_cms_that_does_not_answer_gives_502(url: str, body: dict | None) -> None:
    response = client.post(url, json=body, headers=AUTH)
    assert response.status_code == HTTPStatus.BAD_GATEWAY
    assert response.json() == {"detail": "The CMS is unreachable"}


def test_the_default_plugin_refuses_every_token() -> None:
    """A plugin without a CMS login cannot let anyone save or subscribe."""
    assert OMEPlugin().authorize("any-token") is None


@pytest.mark.parametrize("path", sorted(EVERY_ROUTE))
def test_the_openapi_docs_name_401_and_403(path: str) -> None:
    operation = client.get("/openapi.json").json()["paths"][path]["post"]
    assert {"401", "403"} <= set(operation["responses"])
    assert operation["security"] == [{"HTTPBearer": []}]
