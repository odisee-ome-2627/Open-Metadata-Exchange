"""
Tests for the OAI-PMH endpoint /oai of this node (Identify, ListMetadataFormats and
ListSets), read with our own OAI-PMH client in server/oai_pmh.py.

The tests run a small app with only the OAI-PMH router, and replace ome_node (which
connects to the NNTP server as soon as it is imported) by a fake node with a fixed
list of channels, so no INN is needed.
"""

import re
import xml.etree.ElementTree as ET
from collections.abc import Iterator
from types import SimpleNamespace

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from server import oai_pmh, server_oai_endpoint
from server.plugins.ome_plugin import OMEPlugin
from server.schemas import Channel

BASE_URL = "http://ome.test/oai"
OAI = "{http://www.openarchives.org/OAI/2.0/}"
OAI_DC = "{http://www.openarchives.org/OAI/2.0/oai_dc/}"
DC = "{http://purl.org/dc/elements/1.1/}"
OAI_ID = "{http://www.openarchives.org/OAI/2.0/oai-identifier}"
# repositoryIdentifierType in oai-identifier.xsd, copied so the test checks the code.
DOMAIN = r"[a-zA-Z][a-zA-Z0-9\-]*(\.[a-zA-Z][a-zA-Z0-9\-]*)+"
CHANNELS = [
    Channel(name="control", description="Various control messages (no posting)"),
    Channel(name="junk", description="Unfiled articles (no posting)"),
    Channel(name="local.test", description="Local test group"),
    Channel(name="ome.eric", description="ERIC: Education Resources"),
    Channel(name="ome.oercommons", description=""),
]
PLUGIN = OMEPlugin()


@pytest.fixture
def node(monkeypatch: pytest.MonkeyPatch) -> SimpleNamespace:
    """A fake ome_node: the generic plugin, the channels above and INN's defaults."""
    fake = SimpleNamespace(
        plugin=PLUGIN,
        channels=lambda: iter(CHANNELS),
        DEFAULT_NEWSGROUP_NAMES={"control", "junk", "local.test"},
    )
    monkeypatch.setattr(server_oai_endpoint, "_ome_node", lambda: fake)
    # Start from the host name of the request, whatever the shell running pytest sets.
    monkeypatch.delenv(server_oai_endpoint.REPOSITORY_IDENTIFIER_ENV, raising=False)
    return fake


@pytest.fixture
def client(node: SimpleNamespace) -> TestClient:  # noqa: ARG001 - for its fake
    """A test client for an app with only the OAI-PMH router, on the fake node."""
    app = FastAPI()
    app.include_router(server_oai_endpoint.router)
    return TestClient(app, base_url="http://ome.test")


@pytest.fixture
def harvester(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    """Let our own OAI-PMH client send its requests to the app."""

    def fetch(base_url: str, params: dict[str, str]) -> bytes:
        return client.get(base_url, params=params).raise_for_status().content

    monkeypatch.setattr(oai_pmh, "_fetch", fetch)
    return client


def oai(client: TestClient, query: str) -> ET.Element:
    """GET /oai?<query> and parse the answer, which must be OAI-PMH XML."""
    response = client.get(f"/oai?{query}")
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/xml")
    root = ET.fromstring(response.content)  # noqa: S314 - our own answer
    assert root.tag == f"{OAI}OAI-PMH"
    return root


def request_attributes(root: ET.Element) -> dict[str, str]:
    """The arguments the answer echoes in its <request> element."""
    request = root.find(f"{OAI}request")
    assert request is not None
    return request.attrib


def error_code(root: ET.Element) -> str | None:
    error = root.find(f"{OAI}error")
    return None if error is None else error.get("code")


# Identify


@pytest.mark.usefixtures("harvester")
def test_identify() -> None:
    identify = oai_pmh.identify(BASE_URL)
    ns = oai_pmh.OAI_NS
    assert identify.findtext("oai:repositoryName", "", ns) == PLUGIN.site_name
    assert identify.findtext("oai:baseURL", "", ns) == BASE_URL
    assert identify.findtext("oai:protocolVersion", "", ns) == "2.0"
    assert identify.findtext("oai:adminEmail", "", ns) == (PLUGIN.librarian_contact)
    assert identify.findtext("oai:deletedRecord", "", ns) == "no"
    assert identify.findtext("oai:granularity", "", ns) == "YYYY-MM-DDThh:mm:ssZ"
    assert identify.findtext("oai:earliestDatestamp", "", ns)


@pytest.mark.usefixtures("harvester")
def test_identify_announces_repository_identifier() -> None:
    assert oai_pmh.repository_identifier(BASE_URL) == "ome.test"


@pytest.mark.usefixtures("harvester")
def test_repository_identifier_can_be_configured(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("OAI_REPOSITORY_IDENTIFIER", "ome.example.org")
    assert oai_pmh.repository_identifier(BASE_URL) == "ome.example.org"


def test_configured_repository_identifier_must_be_valid(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("OAI_REPOSITORY_IDENTIFIER", "localhost")
    with pytest.raises(ValueError, match="OAI_REPOSITORY_IDENTIFIER"):
        client.get("/oai?verb=Identify")


@pytest.mark.parametrize("host", ["localhost", "172.21.0.3"])
def test_repository_identifier_falls_back_for_an_invalid_host(
    client: TestClient, host: str
) -> None:
    """The schema refuses these host names, so the fallback is announced instead."""
    local_client = TestClient(client.app, base_url=f"http://{host}")
    root = oai(local_client, "verb=Identify")
    found = root.findtext(f".//{OAI_ID}repositoryIdentifier")
    assert found == "localhost.localdomain"


def test_identifiers_match_the_oai_identifier_schema(client: TestClient) -> None:
    """The patterns of repositoryIdentifierType and sampleIdentifierType."""
    root = oai(client, "verb=Identify")
    repository = root.findtext(f".//{OAI_ID}repositoryIdentifier", "")
    sample = root.findtext(f".//{OAI_ID}sampleIdentifier", "")
    assert re.fullmatch(DOMAIN, repository)
    local_id = r"[a-zA-Z0-9\-_\.!~\*'\(\);/\?:@&=\+$,%]+"
    assert re.fullmatch(rf"oai:{DOMAIN}:{local_id}", sample)


def test_identify_echoes_the_request(client: TestClient) -> None:
    root = oai(client, "verb=Identify")
    request = root.find(f"{OAI}request")
    assert request is not None
    assert request.text == BASE_URL
    assert request.attrib == {"verb": "Identify"}
    assert root.findtext(f"{OAI}responseDate", "").endswith("Z")


def test_post_is_answered_like_get(client: TestClient) -> None:
    response = client.post(
        "/oai",
        content="verb=Identify",
        headers={"Content-Type": "application/x-www-form-urlencoded"},
    )
    assert response.status_code == 200
    root = ET.fromstring(response.content)  # noqa: S314 - our own answer
    assert root.find(f"{OAI}Identify") is not None


def test_identify_takes_no_arguments(client: TestClient) -> None:
    root = oai(client, "verb=Identify&set=ome.eric")
    assert error_code(root) == "badArgument"
    assert root.find(f"{OAI}Identify") is None


# ListMetadataFormats


@pytest.mark.usefixtures("harvester")
def test_list_metadata_formats_offers_oai_dc() -> None:
    assert oai_pmh.list_metadata_formats(BASE_URL) == {
        "oai_dc": "http://www.openarchives.org/OAI/2.0/oai_dc/"
    }


def test_list_metadata_formats_gives_the_schema(client: TestClient) -> None:
    root = oai(client, "verb=ListMetadataFormats")
    schema = root.findtext(f"{OAI}ListMetadataFormats/{OAI}metadataFormat/{OAI}schema")
    assert schema == "http://www.openarchives.org/OAI/2.0/oai_dc.xsd"


@pytest.mark.usefixtures("harvester")
def test_list_metadata_formats_of_an_unknown_item() -> None:
    with pytest.raises(oai_pmh.OAIPMHError) as error:
        oai_pmh.list_metadata_formats(BASE_URL, "oai:ome.test:ome.eric/1")
    assert error.value.code == "idDoesNotExist"


def test_list_metadata_formats_refuses_other_arguments(client: TestClient) -> None:
    root = oai(client, "verb=ListMetadataFormats&metadataPrefix=oai_dc")
    assert error_code(root) == "badArgument"


# ListSets


@pytest.mark.usefixtures("harvester")
def test_list_sets_are_the_channels() -> None:
    assert list(oai_pmh.list_sets(BASE_URL)) == [
        ("ome.eric", "ome.eric"),
        ("ome.oercommons", "ome.oercommons"),
    ]


def test_list_sets_describes_a_channel_in_dublin_core(client: TestClient) -> None:
    root = oai(client, "verb=ListSets")
    sets = {
        oai_set.findtext(f"{OAI}setSpec"): oai_set.findtext(
            f"{OAI}setDescription/{OAI_DC}dc/{DC}description"
        )
        for oai_set in root.iterfind(f"{OAI}ListSets/{OAI}set")
    }
    assert sets == {"ome.eric": "ERIC: Education Resources", "ome.oercommons": None}


def test_list_sets_without_channels(client: TestClient, node: SimpleNamespace) -> None:
    def no_channels() -> Iterator[Channel]:
        yield from ()

    node.channels = no_channels
    root = oai(client, "verb=ListSets")
    # An empty <ListSets/> breaks the schema, so the node answers noSetHierarchy.
    assert error_code(root) == "noSetHierarchy"
    assert root.find(f"{OAI}ListSets") is None
    assert request_attributes(root) == {"verb": "ListSets"}


def test_list_sets_with_only_inn_default_groups(
    client: TestClient, node: SimpleNamespace
) -> None:
    node.channels = lambda: iter(CHANNELS[:3])  # control, junk, local.test
    assert error_code(oai(client, "verb=ListSets")) == "noSetHierarchy"


def test_list_sets_refuses_a_resumption_token(client: TestClient) -> None:
    root = oai(client, "verb=ListSets&resumptionToken=abc")
    assert error_code(root) == "badResumptionToken"
    # Not badVerb or badArgument, so the request is echoed with its arguments.
    assert request_attributes(root) == {
        "verb": "ListSets",
        "resumptionToken": "abc",
    }


def test_resumption_token_is_exclusive(client: TestClient) -> None:
    root = oai(client, "verb=ListSets&resumptionToken=abc&set=ome.eric")
    assert error_code(root) == "badArgument"


# Errors for any verb


@pytest.mark.parametrize(
    "query",
    [
        "",
        "verb=",
        "verb=Explode",
        "verb=identify",  # verbs are case sensitive
        "verb=Identify&verb=ListSets",
        "verb=ListRecords&metadataPrefix=oai_dc",  # not served yet, see #359
    ],
)
def test_bad_verb(client: TestClient, query: str) -> None:
    root = oai(client, query)
    assert error_code(root) == "badVerb"
    # After badVerb, the request element holds the base URL and no attributes.
    request = root.find(f"{OAI}request")
    assert request is not None
    assert request.text == BASE_URL
    assert request.attrib == {}


def test_repeated_argument_is_bad(client: TestClient) -> None:
    root = oai(client, "verb=ListMetadataFormats&identifier=a&identifier=b")
    assert error_code(root) == "badArgument"
    assert request_attributes(root) == {}


@pytest.mark.usefixtures("harvester")
def test_client_raises_the_error_of_the_endpoint() -> None:
    with pytest.raises(oai_pmh.OAIPMHError) as error:
        oai_pmh.get_record(BASE_URL, "oai:ome.test:ome.eric/1", "oai_dc")
    assert error.value.code == "badVerb"
