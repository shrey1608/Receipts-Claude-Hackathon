<h1 align="center">
  <img src="public/logo.svg" alt="" width="32" height="35"> Receipts
</h1>

<p align="center">
  <strong>Find the project on your street. Check the county’s numbers. Ask a question before the vote.</strong>
</p>

<p align="center">
  <strong><a href="https://shrey1608.github.io/Receipts-Claude-Hackathon/app/">Open Receipts</a></strong> ·
  <strong><a href="https://shrey1608.github.io/Receipts-Claude-Hackathon/">▶ Watch the final presentation (2 min)</a></strong> ·
  <a href="docs/demo/item-34.pdf">Two-page brief</a> ·
  <a href="#run-locally">Run locally</a> ·
  <a href="docs/DEVELOPMENT.md">Developer guide</a>
</p>

[![Watch the two-minute Receipts presentation about a family’s drive to school](docs/demo/Receipts-Finals-cover.jpg)](https://shrey1608.github.io/Receipts-Claude-Hackathon/)

<p align="center"><a href="docs/demo/transcript.txt">Read the transcript</a> · <a href="https://shrey1608.github.io/Receipts-Claude-Hackathon/demo/Receipts-Finals.mp4">Open the 1080p video</a></p>

**What would a $14.4 million contract increase mean for the bridge you cross every morning?** Receipts helps Orange County residents follow a proposal from a familiar place to the exact line in a public record. If the record leaves a question open, you can draft a comment for the Board of Supervisors.

Built for the Claude Hackathon, this independent prototype covers **one meeting** on December 15, 2026. It uses a December 12 snapshot of **56 agenda entries, 22 PDFs and 77 pages**. Item 34 is the detailed investigation. The snapshot contains no final vote results.

[Try the public app](https://shrey1608.github.io/Receipts-Claude-Hackathon/app/) to explore the packet, check estimates and draft comments without signing in. The public edition processes questions in your browser and can check quotes in a manually imported Claude response. Run the app locally to connect Claude and Tavily directly.

## Run locally

With **Node.js 22.13 or newer**, the saved guide runs without an install, account or API key.

```sh
git clone https://github.com/shrey1608/Receipts-Claude-Hackathon.git
cd Receipts-Claude-Hackathon
npm start
```

Open [127.0.0.1:4174](http://127.0.0.1:4174) and select **Silverado Canyon**. The app serves the records, fonts and map from your computer.

![Receipts home page with a neighborhood search over an illustration of the Orange County coast](docs/images/home.jpg)

## Follow a bridge estimate

The county lists three possible bridge replacements along Silverado Canyon Road. Receipts adds their estimates to get **$3,158,000** for construction management and inspection. Construction costs are separate.

![Silverado Canyon receipt showing three bridge estimates of $826,000, $1,507,000 and $825,000](docs/images/silverado.png)

Select **Bridge 0174** to highlight its **$1,507,000** estimate in [Attachment H](public/papers/34-8.pdf). Open **Project map** to compare all 12 potential projects. The markers show approximate locations.

| County source | Project map |
| --- | --- |
| [![Attachment H with the Bridge 0174 estimate highlighted](docs/images/source.png)](docs/images/source.png) | [![Orange County project map with the OC Loop at Coyote Creek selected](docs/images/projects.png)](docs/images/projects.png) |

The project list gives no start date. Open **When would work start? → Ask about timing** to draft a question about scheduling and closures. You can edit the text, copy it or open your email app. Receipts never sends a comment.

## What would the vote change?

[Item 34](https://ocagendaext.oc.gov/MeetingItemFiles/43df282e-4003-42ca-9fba-7b3e08625f40) proposes adding $2.4 million to each of six contracts. That would raise the combined limit from **$3.6 million to $18 million**. The [staff report](public/papers/34-0.pdf) explains how the county would order individual jobs. To establish actual spending, a resident would need work orders and paid invoices.

![Item 34 summary and itemized receipt showing the current limit, proposed increase and new maximum](docs/images/proposal.png)

You can also check the numbers and agenda changes directly.

- **Check the math** compares the $18 million ceiling with $17,914,000 in estimated services across 12 projects. The $86,000 difference is between two planning figures.
- **Agenda → Agenda changes** flags three revised titles and two deletions. For example, Item 29 appears in the [meeting index](https://ocagendaext.oc.gov/MeetingItem/19dd7b1f-363d-4652-ac81-c902490aea63), but the [final agenda](public/papers/board.pdf) marks it deleted on page 7. Receipts keeps the record visible and removes the comment shortcut.

## Ask Receipts

Try **Coyote Creek → Ask about this**. The saved guide explains what the $6 million estimate covers. Choose **Investigate** to use any services you have connected.

| Component | What it does |
| --- | --- |
| Local guide | Searches the saved packet, calculates totals in JavaScript and links common questions to source pages. |
| Tavily · optional | Searches selected public agency domains, extracts county documents and checks three Item 34 figures against the text. |
| Claude · optional | Reads the question, calculated totals and indexed passages, then returns an answer, supporting quotes and a follow-up question. |

Every quote has to match the text for its source ID. If a quote fails, Receipts falls back to the local records. Matching the words does not establish that the interpretation is correct. Open the cited page to read the context.

To enable live research in the local app, open **Research settings** and enter your own keys for the tab, or configure [a local `.env` file](docs/DEVELOPMENT.md#research-settings). Live requests can use provider credits. Keep personal information out of questions. Research does not update the saved meeting snapshot.

## Build and verify

```sh
npm test        # Check the records, calculations, search and citations
npm run build   # Package the server and its assets into Receipts.mjs
```

For a portable demo, copy the generated `Receipts.mjs` to a machine with Node.js and run `node Receipts.mjs`. Stop the source server first if both use the same port.

[Browser tests and data pipeline](docs/DEVELOPMENT.md) · [75-second walkthrough](PITCH.md) · [Original county documents](public/papers) · [Fonts, icons and map credits](public/licenses.txt)
