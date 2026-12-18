import re
from collections.abc import Iterator
from http import HTTPStatus

import nntp
import pytest
from fastapi.testclient import TestClient

from server import ome_node, utils
from server.main import NEWSGROUP_NAME, NEWSGROUP_NAME_MAX_LENGTH, app, current_plugin
from tests.credentials import AUTH, LibrarianPlugin

UNKNOWN = "ome.does-not-exist"
LONGEST = "ome." + "a" * (NEWSGROUP_NAME_MAX_LENGTH - len("ome."))
SUBSCRIBE = "/api/imls/v2/channels/{channel}/subscribe"
CHANNEL_ROUTES = [SUBSCRIBE, "/api/imls/v2/channels/{channel}/unsubscribe"]
client = TestClient(app)


def test_a_missing_group_on_inn_raises_channel_not_found() -> None:
    with pytest.raises(ome_node.ChannelNotFoundError) as caught:
        ome_node.channel_summary(UNKNOWN)
    assert caught.value.code == ome_node.NO_SUCH_GROUP
    # The save route and the resource page catch this one: they keep their 404
    assert isinstance(caught.value, nntp.NNTPTemporaryError)


def test_a_group_on_inn_gives_its_summary() -> None:
    assert ome_node.channel_summary("local.test").name == "local.test"


@pytest.fixture
def librarian() -> Iterator[None]:
    app.dependency_overrides[current_plugin] = LibrarianPlugin
    yield
    app.dependency_overrides.pop(current_plugin, None)


@pytest.mark.usefixtures("librarian")
@pytest.mark.parametrize("path", CHANNEL_ROUTES)
@pytest.mark.parametrize(
    "name", ["ome..dspace", ".ome", "ome dspace", "ome.*", f"{LONGEST}a"]
)
def test_a_bad_name_gives_422(path: str, name: str) -> None:
    response = client.post(path.format(channel=name), headers=AUTH)
    assert response.status_code == HTTPStatus.UNPROCESSABLE_ENTITY


def test_every_channel_of_a_plugin_is_a_good_name() -> None:
    for slug, _description, _plugin in utils.get_channels():
        assert re.fullmatch(NEWSGROUP_NAME, slug), slug


def test_the_404_is_in_the_openapi_docs_with_an_example() -> None:
    responses = client.get("/openapi.json").json()["paths"][SUBSCRIBE]["post"][
        "responses"
    ]
    assert {"200", "404", "422"} <= set(responses)
    example = responses["404"]["content"]["application/json"]["example"]
    assert example == {"detail": f"Channel {UNKNOWN} not found"}
