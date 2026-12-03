"""The channel of another library loads under its newsgroup name.

INN carries the group of another node, but no loaded plugin declares it (#413).
"""

from datetime import UTC, datetime
from http import HTTPStatus

import pytest
from fastapi.testclient import TestClient

from server import utils
from server.main import app
from server.schemas import Channel, ChannelSummary, Post

FOREIGN = "ome.another-library"
client = TestClient(app)


def a_post() -> Post:
    return Post(
        id=1,
        channels=[FOREIGN],
        admin_contact="librarian@ome.test",
        subject="A card from another library",
        body="Body",
        attachments=[],
        date=datetime(2026, 12, 3, tzinfo=UTC),
    )


@pytest.fixture
def foreign_group_on_inn(monkeypatch: pytest.MonkeyPatch) -> None:
    """INN has only the group of another node, with one article."""
    assert FOREIGN not in {slug for slug, _description, _plugin in utils.get_channels()}
    _slug, _description, plugin = next(iter(utils.get_channels()))
    monkeypatch.setattr(utils, "site_plugin", plugin)  # the site of this node
    monkeypatch.setattr(
        utils, "channels_on_inn", lambda: iter([Channel(name=FOREIGN, description="")])
    )
    monkeypatch.setattr(
        utils,
        "channel_summary",
        lambda slug: ChannelSummary(
            name=slug, estimated_total_articles=1, first_article=1, last_article=1
        ),
    )
    monkeypatch.setattr(utils, "get_last_n_posts", lambda _slug, _num=3: [a_post()])
    monkeypatch.setattr(utils, "get_latest_articles", lambda _num: [a_post()])


@pytest.mark.usefixtures("foreign_group_on_inn")
@pytest.mark.thread_unsafe(reason="replaces the INN calls in utils for every thread")
@pytest.mark.parametrize(
    "url", [f"/api/channel/{FOREIGN}", f"/api/imls/v2/collections/{FOREIGN}/0"]
)
def test_the_channel_summary_shows_the_newsgroup_name(url: str) -> None:
    response = client.get(url)
    assert response.status_code == HTTPStatus.OK
    collection = response.json()["collection"]
    assert collection["micrositeName"] == FOREIGN
    assert collection["channel"] == FOREIGN
    assert collection["thumbnail"] == ""


@pytest.mark.usefixtures("foreign_group_on_inn")
@pytest.mark.thread_unsafe(reason="replaces the INN calls in utils for every thread")
def test_a_channel_of_a_plugin_keeps_its_name_and_logo() -> None:
    slug, _description, plugin = next(iter(utils.get_channels()))
    assert plugin.logo  # else an empty logo would not tell the two cases apart
    response = client.get(f"/api/channel/{slug}")
    assert response.status_code == HTTPStatus.OK
    collection = response.json()["collection"]
    assert collection["micrositeName"] == plugin.site_name
    assert collection["thumbnail"] == plugin.logo


@pytest.mark.usefixtures("foreign_group_on_inn")
@pytest.mark.thread_unsafe(reason="replaces the INN calls in utils for every thread")
@pytest.mark.parametrize(
    "url",
    [
        f"/api/imls/v2/collections/{FOREIGN}/0/resources",
        f"/api/imls/v2/resources/?tenant={FOREIGN}",
    ],
)
def test_the_channel_resources_show_the_newsgroup_name(url: str) -> None:
    response = client.get(url)
    assert response.status_code == HTTPStatus.OK
    items = response.json()["resources"]["items"]
    assert [(item["site"], item["channel"]) for item in items] == [(FOREIGN, FOREIGN)]
    assert items[0]["thumbnail"] == ""


@pytest.mark.usefixtures("foreign_group_on_inn")
@pytest.mark.thread_unsafe(reason="replaces the INN calls in utils for every thread")
def test_browse_shows_an_article_of_another_library() -> None:
    response = client.get("/api/imls/v2/collections/browse/")
    assert response.status_code == HTTPStatus.OK
    items = response.json()["collections"]["items"]
    assert [(item["micrositeName"], item["thumbnail"]) for item in items] == [
        (FOREIGN, "")
    ]
