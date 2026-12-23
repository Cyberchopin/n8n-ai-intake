# N8N Ai Intake

Portfolio demo with synthetic inputs.

Import workflow.json into n8n. Assign separate Header Auth credentials to Receive and Classify (Authorization with Bearer plus your model key for Classify). Connect Google Sheets OAuth, replace the document ID and create Inbox with headers message, category, status. Test the POST webhook with sample.json. Acceptance confirms receipt only. Invalid input submits an Empty placeholder to the model and is marked invalid. Model failures go to review. Check execution history for Sheets failures and possible retry duplicates. Only send approved data. API charges may apply. Run node build.js to check four mocked cases and regenerate the workflow. Live connections require setup.
