"""
OAI-PMH data provider for this node (https://www.openarchives.org/OAI/2.0/).

A library that runs a harvester points it at ``/oai`` and never needs the frontend.
This module answers the verbs that describe the repository: Identify,
ListMetadataFormats and ListSets. The newsgroups (channels) of the node are the
sets, and ``oai_dc`` is the metadata format. The verbs that hand out records
(GetRecord, ListIdentifiers, ListRecords) follow in #359; until then they are
answered with badVerb.

Both GET and POST (application/x-www-form-urlencoded) are accepted, as the protocol
requires (section 3.1.1).
"""

import os
import re
import xml.etree.ElementTree as ET
from collections.abc import Callable, Iterator
from datetime import UTC, datetime
from types import ModuleType
from urllib.parse import parse_qsl

from fastapi import APIRouter, Request, Response

OAI_NAMESPACE = "http://www.openarchives.org/OAI/2.0/"
OAI_SCHEMA = "http://www.openarchives.org/OAI/2.0/OAI-PMH.xsd"
XSI_NAMESPACE = "http://www.w3.org/2001/XMLSchema-instance"
OAI_IDENTIFIER_NAMESPACE = "http://www.openarchives.org/OAI/2.0/oai-identifier"
OAI_IDENTIFIER_SCHEMA = "http://www.openarchives.org/OAI/2.0/oai-identifier.xsd"
OAI_DC_NAMESPACE = "http://www.openarchives.org/OAI/2.0/oai_dc/"
OAI_DC_SCHEMA = "http://www.openarchives.org/OAI/2.0/oai_dc.xsd"
DC_NAMESPACE = "http://purl.org/dc/elements/1.1/"

# Prefixes for the namespaces that are not the default one, so the XML reads well.
for _prefix, _uri in {
    "xsi": XSI_NAMESPACE,
    "oai-identifier": OAI_IDENTIFIER_NAMESPACE,
    "oai_dc": OAI_DC_NAMESPACE,
    "dc": DC_NAMESPACE,
}.items():
    ET.register_namespace(_prefix, _uri)

GRANULARITY = "YYYY-MM-DDThh:mm:ssZ"
DATESTAMP_FORMAT = "%Y-%m-%dT%H:%M:%SZ"
# Identify must give a lower limit for the datestamps of all records. Until records
# are served (#359) no datestamp exists, so this safe lower limit is announced.
EARLIEST_DATESTAMP = "1970-01-01T00:00:00Z"

# The metadata formats this node can disseminate: prefix -> (schema, namespace).
METADATA_FORMATS: dict[str, tuple[str, str]] = {
    "oai_dc": (OAI_DC_SCHEMA, OAI_DC_NAMESPACE),
}

# OAI-PMH error codes (section 3.6).
BAD_ARGUMENT = "badArgument"
BAD_RESUMPTION_TOKEN = "badResumptionToken"  # noqa: S105 - an error code, no secret
BAD_VERB = "badVerb"
ID_DOES_NOT_EXIST = "idDoesNotExist"
NO_SET_HIERARCHY = "noSetHierarchy"

# The repositoryIdentifier is the middle part of every oai:<repositoryIdentifier>:<id>,
# so it must not change once harvesters have seen it. Set it to the public domain name
# of the node; without it the host name of the request is used.
REPOSITORY_IDENTIFIER_ENV = "OAI_REPOSITORY_IDENTIFIER"
# repositoryIdentifierType in oai-identifier.xsd: a domain name with at least one dot.
REPOSITORY_IDENTIFIER_PATTERN = re.compile(
    r"[a-zA-Z][a-zA-Z0-9\-]*(\.[a-zA-Z][a-zA-Z0-9\-]*)+"
)
# For a host name the schema refuses, like localhost on the dev stack or an IP address.
FALLBACK_REPOSITORY_IDENTIFIER = "localhost.localdomain"

router = APIRouter()


class OAIError(Exception):
    """A request the protocol answers with an <error> element."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(f"{code}: {message}")
        self.code = code
        self.message = message


def _ome_node() -> ModuleType:
    """
    The ome_node module, imported only when a request needs it: importing it opens
    the connection to the NNTP server, so this module can be loaded (and tested)
    without one.
    """
    from server import ome_node  # noqa: PLC0415 - importing it connects to NNTP

    return ome_node


def _oai(tag: str) -> str:
    """
    An element of the OAI-PMH namespace. It is the default namespace of the answer
    (xmlns on the root), so its elements carry no prefix.
    """
    return tag


def _add(parent: ET.Element, tag: str, text: str | None = None) -> ET.Element:
    element = ET.SubElement(parent, tag)
    if text is not None:
        element.text = text
    return element


def _schema_location(namespace: str, schema: str) -> dict[str, str]:
    """The xsi:schemaLocation attribute that ties a namespace to its schema."""
    return {f"{{{XSI_NAMESPACE}}}schemaLocation": f"{namespace} {schema}"}


def _datestamp(moment: datetime) -> str:
    return moment.astimezone(UTC).strftime(DATESTAMP_FORMAT)


def _check_arguments(
    arguments: dict[str, str],
    *,
    optional: frozenset[str] = frozenset(),
    exclusive: str | None = None,
) -> None:
    """Refuse arguments that the verb does not know (badArgument, section 3.6)."""
    given = set(arguments) - {"verb"}
    if unknown := given - optional - ({exclusive} if exclusive else set()):
        msg = f"Illegal argument(s): {', '.join(sorted(unknown))}"
        raise OAIError(BAD_ARGUMENT, msg)
    if exclusive and exclusive in given and len(given) > 1:
        msg = f"{exclusive} is an exclusive argument: no other arguments are allowed"
        raise OAIError(BAD_ARGUMENT, msg)


def _base_url(request: Request) -> str:
    return str(request.url.replace(query="", fragment=""))


def _repository_identifier(request: Request) -> str:
    """
    The domain name of this node, the middle part of oai:<domain>:<local id>.

    OAI_REPOSITORY_IDENTIFIER wins, so identifiers stay the same whatever host name a
    harvester uses. Without it, the host name of the request is used when the schema
    accepts it, and FALLBACK_REPOSITORY_IDENTIFIER when it does not.
    """
    if configured := os.getenv(REPOSITORY_IDENTIFIER_ENV, "").strip():
        if not REPOSITORY_IDENTIFIER_PATTERN.fullmatch(configured):
            msg = (
                f"{REPOSITORY_IDENTIFIER_ENV}={configured!r} is not a domain name "
                "with a dot, such as ome.example.org"
            )
            raise ValueError(msg)
        return configured
    hostname = request.url.hostname or ""
    if REPOSITORY_IDENTIFIER_PATTERN.fullmatch(hostname):
        return hostname
    return FALLBACK_REPOSITORY_IDENTIFIER


def identify(request: Request, arguments: dict[str, str]) -> ET.Element:
    """verb=Identify: who this repository is (section 4.2)."""
    _check_arguments(arguments)
    plugin = _ome_node().plugin
    element = ET.Element(_oai("Identify"))
    _add(element, _oai("repositoryName"), plugin.site_name)
    _add(element, _oai("baseURL"), _base_url(request))
    _add(element, _oai("protocolVersion"), "2.0")
    _add(element, _oai("adminEmail"), plugin.librarian_contact)
    _add(element, _oai("earliestDatestamp"), EARLIEST_DATESTAMP)
    # A cancelled article simply disappears: no trace of it is kept (#359).
    _add(element, _oai("deletedRecord"), "no")
    _add(element, _oai("granularity"), GRANULARITY)

    # The oai-identifier description tells harvesters how items are identified.
    description = _add(element, _oai("description"))
    identifier = ET.SubElement(
        description,
        f"{{{OAI_IDENTIFIER_NAMESPACE}}}oai-identifier",
        _schema_location(OAI_IDENTIFIER_NAMESPACE, OAI_IDENTIFIER_SCHEMA),
    )
    repository_identifier = _repository_identifier(request)
    for tag, text in (
        ("scheme", "oai"),
        ("repositoryIdentifier", repository_identifier),
        ("delimiter", ":"),
        ("sampleIdentifier", f"oai:{repository_identifier}:ome.example/1"),
    ):
        _add(identifier, f"{{{OAI_IDENTIFIER_NAMESPACE}}}{tag}", text)
    return element


def list_metadata_formats(_request: Request, arguments: dict[str, str]) -> ET.Element:
    """verb=ListMetadataFormats: the formats records are available in (4.4)."""
    _check_arguments(arguments, optional=frozenset({"identifier"}))
    if identifier := arguments.get("identifier"):
        # No item can be addressed by an identifier until records are served (#359).
        msg = f"No item has the identifier {identifier}"
        raise OAIError(ID_DOES_NOT_EXIST, msg)
    element = ET.Element(_oai("ListMetadataFormats"))
    for prefix, (schema, namespace) in METADATA_FORMATS.items():
        metadata_format = _add(element, _oai("metadataFormat"))
        _add(metadata_format, _oai("metadataPrefix"), prefix)
        _add(metadata_format, _oai("schema"), schema)
        _add(metadata_format, _oai("metadataNamespace"), namespace)
    return element


def oai_sets() -> Iterator[tuple[str, str]]:
    """(setSpec, description) for every channel of this node: the newsgroups."""
    ome_node = _ome_node()
    for channel in ome_node.channels():
        if channel.name not in ome_node.DEFAULT_NEWSGROUP_NAMES:
            yield channel.name, channel.description


def list_sets(_request: Request, arguments: dict[str, str]) -> ET.Element:
    """verb=ListSets: the newsgroups of this node, each one a set (4.6)."""
    _check_arguments(arguments, exclusive="resumptionToken")
    if "resumptionToken" in arguments:
        # All sets fit in one answer, so this node never hands out a token.
        msg = "This repository does not issue resumption tokens for ListSets"
        raise OAIError(BAD_RESUMPTION_TOKEN, msg)
    # The schema wants at least one <set> in <ListSets>; a node without channels says
    # it has no sets with noSetHierarchy instead (section 3.6).
    if not (sets := list(oai_sets())):
        msg = "This node has no channels yet, so it has no sets"
        raise OAIError(NO_SET_HIERARCHY, msg)
    element = ET.Element(_oai("ListSets"))
    for set_spec, description in sets:
        oai_set = _add(element, _oai("set"))
        _add(oai_set, _oai("setSpec"), set_spec)
        _add(oai_set, _oai("setName"), set_spec)
        if description:
            set_description = _add(oai_set, _oai("setDescription"))
            dublin_core = ET.SubElement(
                set_description,
                f"{{{OAI_DC_NAMESPACE}}}dc",
                _schema_location(OAI_DC_NAMESPACE, OAI_DC_SCHEMA),
            )
            _add(dublin_core, f"{{{DC_NAMESPACE}}}description", description)
    return element


VERBS: dict[str, Callable[[Request, dict[str, str]], ET.Element]] = {
    "Identify": identify,
    "ListMetadataFormats": list_metadata_formats,
    "ListSets": list_sets,
}


def _read_arguments(pairs: list[tuple[str, str]]) -> dict[str, str]:
    """Turn the query into a dict, refusing a verb or argument that repeats."""
    arguments: dict[str, str] = {}
    for key, value in pairs:
        if key in arguments:
            code = BAD_VERB if key == "verb" else BAD_ARGUMENT
            raise OAIError(code, f"The argument {key} is given more than once")
        arguments[key] = value
    return arguments


def _verb(arguments: dict[str, str]) -> Callable[[Request, dict[str, str]], ET.Element]:
    """The function that answers the verb of the request, or badVerb."""
    verb = arguments.get("verb", "")
    if verb not in VERBS:
        msg = f"Illegal or missing verb: {verb!r}" if verb else "Missing verb"
        raise OAIError(BAD_VERB, msg)
    return VERBS[verb]


def answer(request: Request, pairs: list[tuple[str, str]]) -> ET.Element:
    """The whole <OAI-PMH> answer to one request (section 3.2)."""
    root = ET.Element(
        _oai("OAI-PMH"),
        {"xmlns": OAI_NAMESPACE} | _schema_location(OAI_NAMESPACE, OAI_SCHEMA),
    )
    _add(root, _oai("responseDate"), _datestamp(datetime.now(tz=UTC)))
    request_element = _add(root, _oai("request"), _base_url(request))
    arguments: dict[str, str] = {}
    try:
        arguments = _read_arguments(pairs)
        body = _verb(arguments)(request, arguments)
    except OAIError as error:
        # After badVerb or badArgument, <request> holds the base URL only (3.2).
        if error.code not in {BAD_VERB, BAD_ARGUMENT}:
            request_element.attrib.update(arguments)
        _add(root, _oai("error"), error.message).set("code", error.code)
    else:
        request_element.attrib.update(arguments)
        root.append(body)
    return root


def _xml_response(root: ET.Element) -> Response:
    content = ET.tostring(root, encoding="UTF-8", xml_declaration=True)
    return Response(content=content, media_type="text/xml; charset=UTF-8")


@router.get("/oai")
async def oai_get(request: Request) -> Response:
    return _xml_response(answer(request, list(request.query_params.multi_items())))


@router.post("/oai")
async def oai_post(request: Request) -> Response:
    body = (await request.body()).decode()
    return _xml_response(answer(request, parse_qsl(body, keep_blank_values=True)))
