# Receipts · 75-second walkthrough

[Home](README.md) · [Two-minute final presentation](https://shrey1608.github.io/Receipts-Claude-Hackathon/) · [Short demo](docs/demo/receipts.mp4) · [Two-page brief](docs/demo/item-34.pdf)

**What does a county vote mean for the bridge I drive over every day?**

Start with `npm start` and open [Receipts](http://127.0.0.1:4174). The main walkthrough works offline. For live research, set up [Tavily and Claude](docs/DEVELOPMENT.md#research-settings) in advance.

### 0–10 seconds · Home

“Imagine you live in Silverado Canyon. You hear the county is considering millions in public works contracts. You want to know just one thing. Is your bridge involved?”

### 10–24 seconds · Select Silverado Canyon

“The county lists three possible bridge replacements on Silverado Canyon Road. It estimates $3,158,000 to manage and inspect the work. Construction costs are separate.”

### 24–35 seconds · Select Bridge 0174

“Here’s the exact row in the county’s project list. Receipts adds three estimates, and each line takes you back to the original document.”

### 35–47 seconds · Close the source, expand When would work start? and select Ask about timing

“The packet doesn’t give a start date. We can ask the Board directly. The draft already includes the projects and the amount. You edit it and decide whether to send it.”

### 47–65 seconds · Return home, open Coyote Creek and select Ask about this

“Here’s a $6 million estimate along Coyote Creek. What does it cover?”

Choose **Investigate** if the services are connected. Describe the result shown on screen.

- **Claude API or Claude Code** with Tavily sources — “Tavily finds public records. Claude compares them. Receipts checks every quote against the source before showing the answer.”
- **Local records** — “The saved guide explains what the estimate covers. We can check the figure directly in Attachment H.”

### 65–75 seconds · Return home and select View proposal

“The vote would raise six contract limits by $14.4 million. That tells us what the county could pay. To see what it actually paid, we’d need invoices.”

## Three records to open during questions

| Question | Evidence |
| --- | --- |
| Why increase the limit? | The [staff report](public/papers/34-0.pdf), pages 2–4, explains the proposed amendments, task orders and funding split. |
| What accounts for the $86,000 difference? | [Attachment H](public/papers/34-8.pdf) lists $17,914,000 in potential work. The proposed ceiling is $18 million. The difference alone tells us nothing about payments. |
| How does Receipts handle a withdrawn proposal? | Open **Agenda → Agenda changes → Item 29 → See change**. Page 7 of the [final agenda](public/papers/board.pdf) marks it deleted. The app preserves the history and hides the comment shortcut. |

The prototype covers one meeting. Following the same contracts through later votes, work orders and payments would require additional records.
