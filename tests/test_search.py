from collections.abc import Iterator
from datetime import UTC, datetime
from http import HTTPStatus

import pytest
from fastapi.testclient import TestClient

from server import utils
from server.main import app
from server.schemas import ChannelSummary, Post

client = TestClient(app)
SEARCH = "/api/imls/v2/resources/"

# Channel slug -> its cards as (title, text, day of December 2026)
CARDS = {
    "ome.openstax": [
        ("Biology 2e", "A textbook on cells and genetics.", 3),
        ("Introduction to Python", "Programming for beginners.", 1),
    ],
    "ome.oapen_books": [("Think Python", "How to think like a computer scientist.", 2)],
    "ome.empty": [],
}


def a_post(channel: str, number: int, card: tuple[str, str, int]) -> Post:
    title, text, day = card
    return Post(
        id=number,
        channels=[channel],
        admin_contact="librarian@ome.test",
        subject=title,
        body=text,
        attachments=[],
        date=datetime(2026, 12, day, tzinfo=UTC),
    )


@pytest.fixture(autouse=True)
def three_channels(monkeypatch: pytest.MonkeyPatch) -> list[int]:
    """The channels of CARDS, and the num of every get_last_n_posts call."""
    _slug, _description, plugin = next(iter(utils.get_channels()))
    reads: list[int] = []

    def channels_on_this_node() -> Iterator[tuple[str, str, object]]:
        for slug in CARDS:
            yield slug, f"Channel {slug}", plugin

    def last_posts(slug: str, num: int = 3) -> list[Post]:
        reads.append(num)
        posts = [a_post(slug, i + 1, card) for i, card in enumerate(CARDS[slug])]
        return sorted(posts, key=lambda post: post.date, reverse=True)[:num]

    def summary(slug: str) -> ChannelSummary:
        total = len(CARDS[slug])
        return ChannelSummary(
            name=slug,
            estimated_total_articles=total,
            first_article=1,
            last_article=total,
        )

    monkeypatch.setattr(utils, "get_channels_on_this_node", channels_on_this_node)
    monkeypatch.setattr(utils, "get_last_n_posts", last_posts)
    monkeypatch.setattr(utils, "channel_summary", summary)
    monkeypatch.setattr(utils.site_plugin, "newsgroups", dict.fromkeys(CARDS, ""))
    return reads


def search(params: dict[str, str | list[str]]) -> dict:
    response = client.get(SEARCH, params=params)
    assert response.status_code == HTTPStatus.OK
    return response.json()["resources"]


def titles(resources: dict) -> list[str]:
    return [item["title"] for item in resources["items"]]


def counts(resources: dict) -> dict[str, int]:
    (channel_filter,) = resources["filters"]
    return {item["slug"]: item["numResources"] for item in channel_filter["items"]}


def test_without_a_query_every_card_shows_newest_first() -> None:
    resources = search({})
    assert titles(resources) == ["Biology 2e", "Think Python", "Introduction to Python"]
    assert resources["pagination"]["count"] == len(titles(resources))


def test_a_query_matches_title_and_text_in_any_case() -> None:
    assert titles(search({"f.search": "PYTHON"})) == [
        "Think Python",
        "Introduction to Python",
    ]
    assert titles(search({"f.search": "genetics"})) == ["Biology 2e"]


def test_every_word_of_the_query_must_match() -> None:
    assert titles(search({"f.search": "python beginners"})) == [
        "Introduction to Python"
    ]
    assert titles(search({"f.search": "python cells"})) == []


def test_the_channel_filter_counts_the_matches_of_every_channel() -> None:
    resources = search({"f.search": "python", "channel": "ome.openstax"})
    assert titles(resources) == ["Introduction to Python"]
    assert counts(resources) == {
        "ome.openstax": 1,
        "ome.oapen_books": 1,
        "ome.empty": 0,
    }
    selected = [
        item["slug"] for item in resources["filters"][0]["items"] if item["isSelected"]
    ]
    assert selected == ["ome.openstax"]


def test_more_than_one_channel_can_be_selected() -> None:
    params = {"f.search": "python", "channel": ["ome.openstax", "ome.oapen_books"]}
    assert len(titles(search(params))) == 2


def test_per_page_limits_the_cards_but_not_the_count() -> None:
    resources = search({"per_page": "1"})
    assert titles(resources) == ["Biology 2e"]
    assert resources["pagination"]["count"] == 3


def test_per_page_out_of_range_is_refused() -> None:
    response = client.get(SEARCH, params={"per_page": "0"})
    assert response.status_code == HTTPStatus.UNPROCESSABLE_ENTITY


def test_without_a_query_it_reads_only_a_page_and_counts_every_card(
    three_channels: list[int],
) -> None:
    resources = search({"per_page": "1"})
    assert three_channels == [1, 1, 1]
    assert counts(resources) == {
        "ome.openstax": 2,
        "ome.oapen_books": 1,
        "ome.empty": 0,
    }


def test_a_query_reads_the_newest_cards_up_to_the_search_depth(
    three_channels: list[int],
) -> None:
    search({"f.search": "python"})
    assert three_channels == [utils.SEARCH_DEPTH] * len(CARDS)
