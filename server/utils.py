import math
from collections.abc import Iterable
from datetime import UTC, datetime, timedelta
from operator import attrgetter

from pydantic import ValidationError

from server.get_ome_plugins import get_ome_plugins
from server.ome_node import channel_summary, get_last_n_posts
from server.ome_node import channels as channels_on_inn
from server.ome_node import plugin as site_plugin
from server.plugins.ome_plugin import EducationResource, OMEPlugin
from server.schemas import (
    BrowseResponse,
    ChannelResourcesResponse,
    ChannelSummaryData,
    ChannelSummaryResponse,
    ClientInfo,
    CollectionDetails,
    Collections,
    ExploreSection,
    ExploreSummary,
    Filter,
    FilterItem,
    PaginationOptions,
    Post,
    ResourceDetailData,
    ResourcePageData,
    ResourcePageResponse,
    ResourceSummaryData,
    ResponseCode,
    ResponseCodeExtended,
    SortOption,
    UserInfo,
)

sort_options = [
    SortOption(name="Relevance", slug="search"),
    SortOption(name="Title", slug="title"),
    SortOption(name="Title (DESC)", slug="-title"),
    SortOption(name="Most Popular", slug="visits"),
    SortOption(name="Date Updated", slug="timestamp"),
]


def get_channels() -> Iterable[tuple[str, str, OMEPlugin]]:
    for plugin in get_ome_plugins():
        for slug, description in plugin.newsgroups.items():
            yield slug, description, plugin


def get_channels_on_this_node() -> Iterable[tuple[str, str, OMEPlugin]]:
    """The channels of the plugins that exist as a group on INN.

    A group that is missing on this node is skipped, so one missing group does not
    break Explore and Browse for all the others.
    """
    on_inn = {channel.name for channel in channels_on_inn()}
    for slug, description, plugin in get_channels():
        if slug in on_inn:
            yield slug, description, plugin
        else:
            print(f"Skipping {slug}: no such group on this node", flush=True)


def get_channels_filters() -> Iterable[FilterItem]:
    for slug, description, plugin in get_channels_on_this_node():
        yield FilterItem(
            name=description,
            slug=slug,
            isSelected=False,
            numResources=channel_summary(slug).estimated_total_articles,
            level=0,
            icons=[plugin.logo],
        )


def get_latest_articles(num: int) -> list[Post]:
    """The `num` newest articles of all channels on this node, newest first."""
    articles = []
    for slug, _description, _plugin in get_channels_on_this_node():
        posts = get_last_n_posts(slug, num)
        articles.extend(posts)
    newest_first = sorted(articles, key=attrgetter("date"), reverse=True)
    return newest_first[:num]


def get_active_channels(num: int = -1) -> list[ChannelSummaryData]:
    """The `num` most recently active channels on this node, or all with -1."""
    channels = []
    for slug, description, plugin in get_channels_on_this_node():
        summary = channel_summary(slug)
        posts = list(get_last_n_posts(slug, 1))
        latest_post = posts[0] if posts else None
        channel = ChannelSummaryData(
            id=0,
            name=description,
            slug=slug,
            educationLevels=[],
            logo=plugin.logo,
            numCollections=summary.estimated_total_articles,
            lastModified=latest_post.date
            if latest_post
            else datetime.now(tz=UTC) - timedelta(days=365),
        )
        channels.append(channel)
    newest_first = sorted(channels, key=attrgetter("lastModified"), reverse=True)
    if num == -1:
        return newest_first
    return newest_first[:num]


def explore_summary() -> ExploreSummary:
    plugin = site_plugin
    resources = ExploreSection(type="Collections", name="All shared resources", data=[])
    channels = ExploreSection(type="Microsites", name="By Channels", data=[])

    channels.data.extend(get_active_channels())

    return ExploreSummary(
        clientInfo=ClientInfo(
            name=plugin.site_name, slug=next(iter(list(plugin.newsgroups.keys())))
        ),
        response=ResponseCode(code=200, message="Successful Operation"),
        sections=[resources, channels],
        userInfo=UserInfo(
            email=plugin.librarian_contact,
            isAuthenticated=True,
            name=f"{plugin.site_name} Librarian",
        ),
    )


def post_to_summary(post: Post) -> ResourceSummaryData:
    return ResourceSummaryData(
        id=post.id,
        name=post.subject,
        abstract=post.body,
        isShared=True,
        educationLevels=[],
        micrositeName=post.channels[0],
        micrositeSlug=post.channels[0],
        channel=post.channels[0],
        numAlerts=0,
        numResources=len(post.attachments),
        numSubscribers=0,
        subscribed=False,
        thumbnail="",
        updatedOn=post.date,
    )


def post_to_details(post: Post) -> ResourceDetailData:
    return ResourceDetailData(
        id=post.id,
        channel=post.channels[0],
        title=post.subject,
        abstract=post.body,
        source="Course Related Material",
        url=None,
        metadata=[],
        thumbnail=None,
        timestamp=post.date,
        updateDate=post.date,
        detailURL=f"/api/imls/v2/resources/{post.channels[0]}/materials/{post.id}",
        grade_sublevel=["High School"],
        accessibility=[],
        rating=0,
        ratings_number=0,
        site=post.channels[0],
        license="educational-use-permitted",
        license_cou_bucket="read-the-fine-print",
        license_types=["read-the-fine-print", "educational-use-permitted"],
        license_bucket_title="Read the Fine Print",
        visits=22,
        collections=post.channels,
    )


def browse_results(sortby: str = "timestamp", per_page: int = 10) -> BrowseResponse:
    plugin = site_plugin
    total_num_articles = 124
    plugin_by_slug = {slug: plugin for slug, _description, plugin in get_channels()}
    latest = [post_to_summary(x) for x in get_latest_articles(per_page)]
    for item in latest:
        # A group of another node has no plugin here
        channel_plugin = plugin_by_slug.get(item.micrositeSlug)
        item.thumbnail = channel_plugin.logo if channel_plugin else ""

    tenant_slug = next(iter(plugin.newsgroups.keys()))
    return BrowseResponse(
        collections=Collections(
            items=latest,
            filters=[
                Filter(name="Channel", keyword="channel", items=get_channels_filters())
            ],
            sortBy=sortby,
            sortByOptions=sort_options,
            pagination=PaginationOptions(
                count=total_num_articles,  # TODO(anooparyal): get the
                # total count of articles
                # available
                numPages=math.ceil(total_num_articles / per_page),
                page=1,
                perPage=per_page,
                perPageOptions=[10, 30, 50],
            ),
        ),
        response=ResponseCodeExtended(
            code=200,
            message="Successful operation",
            tenant=tenant_slug,
            request_schema=tenant_slug,
            all_tenants=True,
            shared_only=True,
        ),
        userInfo=UserInfo(
            email=plugin.librarian_contact, isAuthenticated=True, name=""
        ),
        clientInfo=ClientInfo(name=plugin.site_name, slug=tenant_slug),
    )


def get_channel_summary(
    channel_slug: str, _per_page: int = 3, _sortby: str = "timestamp"
) -> ChannelSummaryResponse:
    plugin = site_plugin
    plugin_by_slug = {slug: plugin for slug, _description, plugin in get_channels()}

    # Raises ChannelNotFoundError for a group that is not on INN
    channel_summary(channel_slug)
    # A group of another node has no plugin here: show its newsgroup name
    channel_plugin = plugin_by_slug.get(channel_slug)

    tenant_slug = next(iter(plugin.newsgroups.keys()))
    return ChannelSummaryResponse(
        collection=ResourceSummaryData(
            id=0,
            name="",
            abstract="",
            isShared=True,
            educationLevels=[
                "College / Upper Division",
                "Community College / Lower Division",
                "High School",
            ],
            micrositeName=channel_plugin.site_name if channel_plugin else channel_slug,
            micrositeSlug=channel_slug,
            channel=channel_slug,
            numAlerts=0,
            numResources=100,
            numSubscribers=0,
            subscribed=False,
            thumbnail=channel_plugin.logo if channel_plugin else "",
            updatedOn=datetime.now(tz=UTC),
        ),
        response=ResponseCode(code=200, message="Successful operation"),
        userInfo=UserInfo(
            email=plugin.librarian_contact, isAuthenticated=True, name=""
        ),
        clientInfo=ClientInfo(name=plugin.site_name, slug=tenant_slug),
    )


def get_channel_resources(
    channel_slug: str, per_page: int = 10, sortby: str = "timestamp"
) -> ChannelResourcesResponse:
    plugin = site_plugin
    total_num_articles = 124
    plugin_by_slug = {slug: plugin for slug, _description, plugin in get_channels()}
    latest = [post_to_details(x) for x in get_last_n_posts(channel_slug, per_page)]
    for item in latest:
        # A group of another node has no plugin here
        channel_plugin = plugin_by_slug.get(item.site)
        item.thumbnail = channel_plugin.logo if channel_plugin else ""

    tenant_slug = next(iter(plugin.newsgroups.keys()))
    return ChannelResourcesResponse(
        resources=CollectionDetails(
            items=latest,
            filters=[
                Filter(
                    name="Subject Area",
                    keyword="subject",
                    items=[
                        FilterItem(
                            name="Applied Science",
                            slug="applied-science",
                            isSelected=False,
                            numResources=10,
                            level=0,
                            icons=[],
                        ),
                        FilterItem(
                            name="Life Science",
                            slug="life-science",
                            isSelected=False,
                            numResources=10,
                            level=0,
                            icons=[],
                        ),
                    ],
                ),
                Filter(
                    name="Education Level",
                    keyword="education-level",
                    items=[
                        FilterItem(
                            name="High School",
                            slug="high-school",
                            isSelected=False,
                            numResources=11,
                            level=0,
                            icons=[],
                        ),
                        FilterItem(
                            name="College / Upper Division",
                            slug="college-upper-division",
                            isSelected=False,
                            numResources=12,
                            level=0,
                            icons=[],
                        ),
                    ],
                ),
            ],
            sortBy=sortby,
            sortByOptions=sort_options,
            pagination=PaginationOptions(
                count=total_num_articles,  # TODO(anooparyal): get the
                # total count of articles
                # available
                numPages=math.ceil(total_num_articles / per_page),
                page=1,
                perPage=per_page,
                perPageOptions=[3, 9, 30, 90],
            ),
        ),
        response=ResponseCode(code=200, message="Successful operation"),
        userInfo=UserInfo(
            email=plugin.librarian_contact, isAuthenticated=True, name=""
        ),
        clientInfo=ClientInfo(name=plugin.site_name, slug=tenant_slug),
    )


# A search reads at most this many of the newest cards of each channel, one NNTP call
# per card. Older cards are not found.
SEARCH_DEPTH = 100
DEFAULT_PER_PAGE = 30


def dated(posts: Iterable[Post], channel: str) -> list[Post]:
    """The posts with a date, as a card without one cannot show when it was updated."""
    with_date = []
    for post in posts:
        if post.date:
            with_date.append(post)
        else:
            print(f"Skipping card {post.id} of {channel}: it has no date", flush=True)
    return with_date


def matches(post: Post, words: list[str]) -> bool:
    """True when each word is in the title or text, also inside a word, in any case."""
    text = f"{post.subject} {post.body}".casefold()
    return all(word in text for word in words)


def search_resources(
    query: str, selected_channels: list[str], per_page: int = DEFAULT_PER_PAGE
) -> ChannelResourcesResponse:
    """The cards of every channel that match the query, newest first.

    The channel filter counts the matches of each channel before the selected channels
    narrow them down, so a reader sees what another channel would give. Without a query
    every card matches: only the newest per_page are read, and the counts come from INN.
    """
    plugin = site_plugin
    words = query.casefold().split()
    found: dict[str, list[Post]] = {}
    counts: dict[str, int] = {}
    logos: dict[str, str] = {}
    channel_filter = []
    for slug, description, channel_plugin in get_channels_on_this_node():
        logos[slug] = channel_plugin.logo
        if words:
            newest = dated(get_last_n_posts(slug, SEARCH_DEPTH), slug)
            found[slug] = [post for post in newest if matches(post, words)]
            counts[slug] = len(found[slug])
        else:
            found[slug] = dated(get_last_n_posts(slug, per_page), slug)
            counts[slug] = channel_summary(slug).estimated_total_articles
        channel_filter.append(
            FilterItem(
                name=description,
                slug=slug,
                isSelected=slug in selected_channels,
                numResources=counts[slug],
                level=0,
                icons=[channel_plugin.logo],
            )
        )
    shown_channels = [
        slug for slug in found if not selected_channels or slug in selected_channels
    ]
    shown = [post for slug in shown_channels for post in found[slug]]
    total = sum(counts[slug] for slug in shown_channels)
    newest_first = sorted(shown, key=attrgetter("date"), reverse=True)
    items = [post_to_details(post) for post in newest_first[:per_page]]
    for item in items:
        item.thumbnail = logos.get(item.channel)
    return ChannelResourcesResponse(
        resources=CollectionDetails(
            items=items,
            filters=[Filter(name="Channel", keyword="channel", items=channel_filter)],
            sortBy="timestamp",
            sortByOptions=[],
            pagination=PaginationOptions(
                count=total,
                numPages=max(1, math.ceil(total / per_page)),
                page=1,
                perPage=per_page,
                perPageOptions=[per_page],
            ),
        ),
        response=ResponseCode(code=200, message="Successful operation"),
        userInfo=UserInfo(
            email=plugin.librarian_contact, isAuthenticated=True, name=""
        ),
        clientInfo=ClientInfo(
            name=plugin.site_name, slug=next(iter(plugin.newsgroups.keys()), "")
        ),
    )


def card_from_headers(post: Post) -> EducationResource:
    """What the article itself says, for a post without a readable card."""
    return EducationResource(title=post.subject, description=post.body or "")


def card_of(post: Post) -> EducationResource:
    """The card in the `metadata.json` attachment, or what the headers give.

    Strict on purpose: a `metadata.json` this version cannot read raises
    `ValidationError`, so the save route (#229) never stores a half-empty item.
    """
    for attachment in post.attachments:
        if attachment.filename == "metadata.json":
            return EducationResource.model_validate_json(attachment.data)
    return card_from_headers(post)


def post_to_page(post: Post) -> ResourcePageResponse:
    """The resource page of one card."""
    channel = post.channels[0]
    try:
        card = card_of(post)
    except ValidationError:
        # A card from another node that this version cannot read: still show it
        print(f"Unreadable metadata.json in {channel}/{post.id}", flush=True)
        card = card_from_headers(post)
    plugin_by_slug = {slug: plugin for slug, _description, plugin in get_channels()}
    channel_plugin = plugin_by_slug.get(channel)
    return ResourcePageResponse(
        clientInfo=ClientInfo(
            name=channel_plugin.site_name if channel_plugin else channel, slug=channel
        ),
        resource=ResourcePageData(
            id=post.id,
            channel=channel,
            title=card.title or post.subject,
            abstract=card.description,
            authors=card.authors,
            generalSubjects=card.subject_tags,
            collections_titles=[channel],
            # A card without a date would show "Jan 01 1970" on the page
            createDate=card.creation_date or post.date,
            updateDate=card.last_modified_date or post.date,
            license_title=card.spdx_license_expression,
            micrositeResourceURL=card.source_url,
            thumbnail=channel_plugin.logo if channel_plugin else "",
        ),
    )
