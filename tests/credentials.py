"""
One credential for the tests of the routes that write (#434).

`tests/conftest.py` sets the node's API key to TEST_TOKEN, and `LibrarianPlugin`
accepts it as the login of a librarian. So the one AUTH header passes both checks of
`server/auth.py`, and the tests go through the real checks, not around them.
"""

from typing import override

from server.plugins.ome_plugin import CMSUser, OMEPlugin

TEST_TOKEN = "test-token-long-enough-for-an-api-key"  # noqa: S105
AUTH = {"Authorization": f"Bearer {TEST_TOKEN}"}
LIBRARIAN = CMSUser(name="librarian@ome.test")


class LibrarianPlugin(OMEPlugin):
    """A plugin whose CMS knows one librarian: the one who logs in with TEST_TOKEN."""

    @override
    def authorize(self, token: str) -> CMSUser | None:
        return LIBRARIAN if token == TEST_TOKEN else None
