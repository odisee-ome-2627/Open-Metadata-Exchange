"""Settings every test shares. Imports nothing that connects to INN."""

import os

from tests.credentials import TEST_TOKEN

# The node's API key (#434), set before any test runs, so the routes that write
# accept tests.credentials.AUTH on every thread.
os.environ["OME_API_KEY"] = TEST_TOKEN
