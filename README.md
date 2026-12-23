<div align="center">

# n8n AI Intake

### Route customer messages to Google Sheets with a review queue.

**n8n · Webhook · Sheets** &nbsp; · &nbsp; 9 simulated cases · 3 routes

[Demo](#demo) &nbsp; / &nbsp; [Architecture](#architecture) &nbsp; / &nbsp; [Run locally](#run-locally) &nbsp; / &nbsp; [Limits](#limits)

</div>

![9 simulated cases · 3 routes from synthetic sample data](overview.svg)

## Demo

Each request produces a proposed Inbox row. The matrix shows how the local replay handles accepted labels, invalid messages and unusable model replies. [View the nine rows](replay.json).

| Incoming message | Model path | category | status |
|---|---|---|---|
| 物流 | Returns delivery | delivery | ready |
| Refund please | Returns billing | billing | ready |
| Empty or over 2,000 characters | Skipped | review | invalid |
| hi | No label | review | check model |
| =1 | Unknown label | review | check model |

Filter **status** in Sheets to isolate exceptions. Invalid input is stored as a blank message. Formula-like prefixes are escaped before export.

## Architecture

```mermaid
flowchart TD
 A[POST with header authentication] --> B[Validate message]
 B --> C{Valid?}
 C -->|Yes| D[Classify with OpenAI]
 C -->|No| E[Map row]
 D -->|Label or error| E
 E --> F[Append to Inbox]
```

## Run locally

```sh
node build.js
```

[build.js](build.js) regenerates [workflow.json](workflow.json) and [replay.json](replay.json). It runs the two Code nodes against simulated webhook and model data and checks routing, output labels and formula escaping.

### Connect the services

1. Import **workflow.json** into n8n. Keep it inactive during setup.
2. On **Receive**, configure Header Auth with a private header such as X-Intake-Key.
3. On **Classify**, use a separate Header Auth credential named Authorization with value `Bearer YOUR_API_KEY`. Confirm access to gpt-4o-mini. Calls may incur charges.
4. Create a sheet tab called **Inbox** with headers `message`, `category`, `status`. Connect Google Sheets OAuth on **Append**, replace REPLACE_SHEET_ID and refresh the column mapping.
5. Listen for a test event. POST [sample.json](sample.json) to the test URL with your private header and Content-Type application/json. Check the execution and the actual sheet row. Repeat with an empty message and verify Classify was skipped.

## Limits

The n8n engine, live model and Google Sheets write have not been tested together. The webhook acknowledges receipt immediately. Check execution history for failed writes. A retry may duplicate a row. Only submit data approved for external processing.
