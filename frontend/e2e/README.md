# Flow tests

Playwright tests for today's user flow: every kept page loads, its links and buttons lead to the
same pages, and search, Explore Microsite and Save to my library behave as they do now. Each test
runs on a desktop and on a phone (Pixel 7). The first test of each page attaches a full-page
screenshot to the report.
The new frontend has to keep them passing. CI runs them on every pull request
of the Odisee fork that changes `frontend/` (`.github/workflows/e2e.yml`).

The tests do not need a node. Each test plays back the API answers in `har/<project>/`, recorded
from a local node with the cards of `seed_cards.py`. Requests to other sites are blocked.

## Run

```sh
cd frontend
npm run build:prod             # the tests serve the production build in build/
npx playwright install chromium
npm run e2e
npx playwright show-report     # screenshots and traces
```

`serve.mjs` serves `build/` the way the node does: `/static/` from the build, every other path
gets `index.html`.

## Record the API answers again

Record when a test needs an answer the recordings do not have, or when the API changes.

1. Start a node without cards and post them, from the repository root. The tests expect the ids
   1 and 2 in each channel, so the channels must be empty first.

   ```sh
   docker compose up -d nntp-server ome-db fastapi-server
   API=$(docker compose ps -q fastapi-server)
   docker cp frontend/e2e/seed_cards.py $API:/app/seed_cards.py
   docker exec -w /app $API uv run python seed_cards.py
   ```

2. Remove the recordings of the tests to record, then run them against the node:

   ```sh
   cd frontend
   rm -r e2e/har
   E2E_API_URL=http://localhost:5001 npm run e2e
   ```

   With `E2E_API_URL` set, `serve.mjs` passes `/api/` on to the node and Playwright writes every
   answer to the test's HAR file.

   A test fails when the node answers with a server error, so no such answer is recorded.

3. Check the new HAR files before committing. No entry may have `"status": -1`: that request
   got no answer and would hang on playback.

Saving needs a CMS behind the node, so the Save test answers the save route itself with the
example `SaveResponse` of the API.
