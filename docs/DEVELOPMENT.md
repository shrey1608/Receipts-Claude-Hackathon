# Developing Receipts

[Back to Receipts](../README.md) · [Demo walkthrough](../PITCH.md)

The app uses browser JavaScript, CSS and a Node.js HTTP server. It has no runtime package dependencies. Use Node.js 22.13 or later. The only npm development dependency is Playwright Core.

## Hosting

[The public app](https://shrey1608.github.io/Receipts-Claude-Hackathon/app/) runs entirely in the browser. The Pages workflow runs the tests, then `npm run build:pages` copies the presentation and the app into `dist/`. The presentation keeps the site root. The app under `app/` uses the saved packet and supports manual Claude imports. It never asks for a key or calls an API.

For a Vercel deployment, use this repository as the project root. `vercel.json` serves `public/` and the two functions in `api/`. Each investigation uses only keys explicitly supplied by the visitor for that request. The functions ignore server credentials and disable the local Claude Code integration. Keep private keys out of the deployment.

## Local server

Run `npm start` from the repository root and open [127.0.0.1:4174](http://127.0.0.1:4174). Set the process variable `PORT` to change the port. Restart after editing static files because the server loads them into memory on startup.

| File | Responsibility |
| --- | --- |
| [server.mjs](../server.mjs) | Loopback HTTP server, PDF byte ranges, provider configuration and streamed investigation responses |
| [assets.mjs](../assets.mjs) | Shared list of browser files and PDFs for the source server and portable build |
| [public/app.js](../public/app.js) | Search, navigation, document viewer, questions, comment drafts and exports |
| [public/model.js](../public/model.js) | Contract calculations, agenda changes, saved answers and quote matching |
| [public/places.js](../public/places.js) and [public/map.js](../public/map.js) | Neighborhood groups, search aliases and approximate project locations |
| [investigate.mjs](../investigate.mjs) | Source selection, Tavily, Claude, manual import and fallback to the saved packet |
| [build.mjs](../build.mjs) | Builds the standalone Node.js file from the same code and assets |

If you add an asset, register it in `assets.mjs`. The list of PDFs comes from [records.json](../public/records.json). The portable build embeds the records and the app. It reads credentials at runtime.

## Research settings

Use the [settings panel](http://127.0.0.1:4174/#settings) for a single tab. To keep settings across restarts, copy the example file if you do not already have a local configuration.

```sh
cp -n .env.example .env
```

| Variable | Purpose |
| --- | --- |
| `TAVILY_API_KEY` | Enables agency search and document extraction. |
| `ANTHROPIC_API_KEY` | Enables the Claude Messages API. |
| `ANTHROPIC_MODEL` | Sets the API model. The default is `claude-sonnet-4-6`. |
| `RECEIPTS_CLAUDE_CLI` | Set to `1` to use a locally authenticated Claude Code CLI when no Anthropic API key is set. |

Nonempty keys entered in the tab take precedence over process variables, which take precedence over `.env`. The CLI option runs Claude Code with tools and session persistence disabled in a temporary directory. The API and CLI can each use account credits.

**Investigate** sends the question and relevant records to the configured services. Tavily Search filters results to the agency domains in [investigate.mjs](../investigate.mjs). Tavily Extract retries missing documents with advanced extraction. For Item 34, Receipts looks for the proposed total, estimated services and the limit per contract. A missing text match calls for a manual check.

Claude receives excerpts with source IDs and, for Item 34, the independently calculated totals. The app checks every returned quote against the corresponding excerpt, normalizing whitespace, case and quotation marks. It rejects an answer if even one citation fails.

If Claude is unavailable, select **Use Claude in browser** after an investigation. Review the packet, paste it into a new Claude chat, then paste the JSON back into the app and select **Check citations**. The same validator runs on imported replies. The label identifies the import, without verifying who wrote it.

### Local data and privacy

- The server listens on `127.0.0.1`. It is intended for one local user. Public hosting would need access controls, rate limits and separate credential management.
- Browser keys stay in tab memory until reload and travel through the local server to the corresponding provider. Keep `.env` out of Git.
- The browser stores bookmarked item IDs in local storage. Questions and answers stay in page memory. Draft comments leave the page only when you choose to copy them or open your email client.
- Place search uses text and requires no location permission. Roads and terrain on the map are illustrative.

## Tests and portable build

```sh
npm test
npm run build
```

The Node tests cover the SHA-256 hashes and page anchors of the 22 PDFs, the six contract amendments, all 12 project estimates, search behavior, agenda changes, provider failures and rejected citations. GitHub Actions also starts the portable server in a separate directory and compares its home page and Attachment H with the originals.

To run the browser tests, install Google Chrome and start the app in one terminal. In another terminal, run the following from the repository root.

```sh
npm ci
npm run test:ui
```

The suite checks keyboard navigation, bookmarks, document links, settings, downloads, comment drafts and layouts from 320 to 1440 pixels wide. It simulates paid provider responses. Set `RECEIPTS_URL` if the app uses a different port. Set `EXPORT_PDF=1` to write a new brief to `output/pdf/Receipts-brief.pdf`. Review it before replacing the [published brief](demo/item-34.pdf).

## Rebuild the meeting snapshot

The [saved index](../tools/meeting.html) and [public records](../public/papers) capture a single meeting. The extraction scripts depend on its specific item numbers, PDF layout and contract identifiers. Live investigations leave this snapshot unchanged.

Use a fresh checkout with Python 3, curl and Poppler’s `pdftotext`. The fetch script reuses cached files, and ingestion writes to `public/papers` and `public/records.json`. Review upstream changes before committing regenerated records.

```sh
mkdir -p tools/cache
(cd tools/cache && python3 ../fetch.py)
python3 tools/ingest.py tools/cache
npm test
npm run build
git diff --stat
```

[fetch.py](../tools/fetch.py) downloads the county index, selected staff reports, Item 34 attachments and final agenda. [ingest.py](../tools/ingest.py) extracts text by page, stores hashes and checks that contract IDs and totals agree. Neighborhood labels and approximate coordinates are curated separately.

The browser assets are already included. To refresh them, see the package names in [fonts.cjs](../tools/fonts.cjs) and install the optional font, icon and geographic data packages before running `node tools/fonts.cjs`. Check [the license notices](../public/licenses.txt) after updating assets.

### Browser-only smoke test

Run `npm run build:pages`, then `python3 -m http.server 43980 --bind 127.0.0.1 --directory dist`. With Chrome and the development dependency installed, run `node test/pages.mjs` in another terminal. The test exercises the public app at desktop and phone widths and checks that no API requests are made.
