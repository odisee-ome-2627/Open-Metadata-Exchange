from collections.abc import Iterator
from types import TracebackType
from typing import ClassVar

import pytest
from nntp import NNTPTemporaryError

from server import ome_node

ARTICLE = {"Subject": "A card", "Newsgroups": "ome.test", "From": "ome@test.org"}


class FakeNntp:
    failure: NNTPTemporaryError | None = None
    last = 5
    gone: frozenset[int] = frozenset({4})
    # Listed by OVER, but gone by the time ARTICLE asks for it
    gone_after_listing: frozenset[int] = frozenset()
    # Goes up when the group is removed and created again, so its numbers start over
    generation = 1
    articles_read: ClassVar[list[int]] = []

    def group(self, _name: str) -> tuple[int, int, int, str]:
        return self.last - len(self.gone), 1, self.last, "ome.test"

    def message_id(self, number: int) -> str:
        return f"<{self.generation}.{number}@ome.test>"

    def over(self, numbers: tuple[int, int]) -> Iterator[tuple[int, dict[str, str]]]:
        first, last = numbers
        existing = [n for n in range(first, last + 1) if n not in self.gone]
        # As INN does: a range without any article is a 423, not an empty list
        if not existing:
            raise NNTPTemporaryError(423, f"No articles in {first}-{last}")
        return ((n, {"Message-ID": self.message_id(n)}) for n in existing)

    def stat(self, number: int) -> tuple[int, str]:
        if number in self.gone:
            raise NNTPTemporaryError(423, "No such article")
        return number, self.message_id(number)

    def article(self, number: int) -> tuple[int, dict, str]:
        if self.failure:
            raise self.failure
        if number in self.gone | self.gone_after_listing:
            raise NNTPTemporaryError(423, "No such article")
        FakeNntp.articles_read.append(number)
        headers = {**ARTICLE, "Message-ID": self.message_id(number)}
        return number, headers, f"Card {number} of generation {self.generation}"


class FakeClient:
    def __enter__(self) -> FakeNntp:
        return FakeNntp()

    def __exit__(
        self,
        _type: type[BaseException] | None,
        _error: BaseException | None,
        _traceback: TracebackType | None,
    ) -> None:
        return None


@pytest.fixture(autouse=True)
def fake_nntp(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(ome_node, "ClientContextManager", FakeClient)
    monkeypatch.setattr(FakeNntp, "articles_read", [])
    ome_node.post_cache.clear()


def newest_ids(num: int) -> list[int | None]:
    return [post.id for post in ome_node.get_last_n_posts("ome.test", num)]


def test_reads_the_newest_num_articles_newest_first() -> None:
    assert newest_ids(1) == [5]


def test_skips_an_article_that_is_gone_and_goes_on_down() -> None:
    assert newest_ids(3) == [5, 3, 2]


def test_skips_an_article_that_goes_between_the_listing_and_the_read(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(FakeNntp, "gone_after_listing", frozenset({3}))
    assert newest_ids(3) == [5, 2, 1]


def test_stops_at_the_first_article() -> None:
    assert newest_ids(10) == [5, 3, 2, 1]


def test_an_empty_group_gives_no_articles(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(FakeNntp, "last", 0)
    monkeypatch.setattr(FakeNntp, "gone", frozenset())
    assert newest_ids(3) == []


def test_another_error_of_the_server_is_not_skipped(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(FakeNntp, "failure", NNTPTemporaryError(403, "Internal fault"))
    with pytest.raises(NNTPTemporaryError):
        newest_ids(3)


def test_a_second_read_asks_inn_for_no_article_again() -> None:
    newest_ids(10)
    FakeNntp.articles_read.clear()
    assert newest_ids(10) == [5, 3, 2, 1]
    assert FakeNntp.articles_read == []


def test_a_new_article_shows_and_is_the_only_one_read(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    newest_ids(10)
    FakeNntp.articles_read.clear()
    monkeypatch.setattr(FakeNntp, "last", 6)
    assert newest_ids(10) == [6, 5, 3, 2, 1]
    assert FakeNntp.articles_read == [6]


def test_a_cancelled_article_in_the_cache_no_longer_shows(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    newest_ids(10)
    monkeypatch.setattr(FakeNntp, "gone", frozenset({4, 3}))
    assert newest_ids(10) == [5, 2, 1]


def test_get_post_reads_a_card_once() -> None:
    assert ome_node.get_post("ome.test", 5).id == 5
    assert ome_node.get_post("ome.test", 5).id == 5
    assert FakeNntp.articles_read == [5]


def test_get_post_of_a_cancelled_article_in_the_cache_is_missing(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    ome_node.get_post("ome.test", 5)
    monkeypatch.setattr(FakeNntp, "gone", frozenset({4, 5}))
    with pytest.raises(NNTPTemporaryError) as raised:
        ome_node.get_post("ome.test", 5)
    assert raised.value.code == 423


def test_a_group_created_again_does_not_show_the_old_cards_of_its_numbers(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    newest_ids(10)
    ome_node.get_post("ome.test", 5)
    monkeypatch.setattr(FakeNntp, "generation", 2)
    FakeNntp.articles_read.clear()
    bodies = [post.body for post in ome_node.get_last_n_posts("ome.test", 10)]
    assert bodies == [f"Card {n} of generation 2" for n in (5, 3, 2, 1)]
    assert ome_node.get_post("ome.test", 5).body == "Card 5 of generation 2"
    assert FakeNntp.articles_read == [5, 3, 2, 1]


def test_a_cancelled_newest_article_gives_the_one_below_it(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(FakeNntp, "gone", frozenset({5}))
    assert newest_ids(1) == [4]


def test_all_posts_reads_every_article_down_to_the_first() -> None:
    assert [post.id for post in ome_node.get_all_posts("ome.test")] == [5, 3, 2, 1]


def test_all_posts_reads_down_to_the_first_of_many_articles(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(
        FakeNntp, "group", lambda _self, _name: (150, 1, 150, "ome.test")
    )
    ids = [post.id for post in ome_node.get_all_posts("ome.test")]
    assert len(ids) == 149
    assert ids[-1] == 1
