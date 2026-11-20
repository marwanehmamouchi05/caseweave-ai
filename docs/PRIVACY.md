# Privacy and data handling

CaseWeave handles confidential source material through local parsing, local browser storage and Firebase AI Logic `ONLY_ON_DEVICE`. If Nano is unavailable, source review, manual comparisons and deterministic calculations remain available. The fixed public checklist and optional AI explanations of public page instructions can fall back to the cloud.

Opening **Page help** reads bundled instructions. Choosing **Explain with AI** sends only the fixed public instructions for that view. The preference for guided tips is stored in the browser.

## Approved disclosure

The preview displays the complete string that will go through Firebase AI Logic to the Gemini Developer API. It includes a fixed purpose, recorded hours, paid hours and the calculated difference for one group. The allowlist excludes names, IDs, case titles, filenames and quotations. Check the totals in context before authorizing disclosure.

The approval is held in memory and consumed once. The exact string and case revision are bound together. The app checks the stored revision and recomputes the allowed payload immediately before handing it to the SDK. Closing or rejecting a preview before dispatch leaves it unsent. A request already sent cannot be recalled.

## Browser storage and deletion

IndexedDB retains extracted passages, findings, notes and activity. The original PDF file remains with the investigator. Browser storage has no extra encryption at the application layer. Case deletion removes the local record. Exported files, browser data copies, OS backups and previously sent disclosures remain outside that deletion. JSON case backups contain audit history and raw model proposals. All export formats contain case data.

## Large CSV processing

The Data workbench reads the selected CSV in a browser worker. Processing stays on-device and uses deterministic analysis. The file and preview are held for the current visit to the workbench. Save creates a separate cleaned copy at the destination you choose. Use a local folder if your Downloads folder or other directories sync with a cloud service.

The JSON audit contains filenames, headings, counts, selected summaries, line locations and any export receipt. It excludes sampled cell values. Treat the cleaned copy and the audit as sensitive. [Network checks](evidence/csv-2026-11-20/README.md)

## Network boundary and verification

Case processing without AI makes no external requests. When configured, Firebase App Check can contact Google and Chrome may need to download its model. The app initializes no analytics, remote case store or error reporting. The app rejects protected inference unless the SDK confirms `on_device`.

Regular Chrome returned `on_device` for the private workflow and public hybrid checklist. Disposable Chrome returned `in_cloud` for the same safe checklist and an authorized set of fictional totals. The disposable run matched the exact preview in the SDK request, recorded no external POST on rejection, and observed no synthetic protected marker or fictional name in external POST data when local processing was unavailable. The capture stored booleans and counts without raw requests, headers or tokens. [Local verification](evidence/review-2026-11-19/live-nano.json), [cloud and refusal verification](evidence/review-2026-11-19/live-cloud.json)

## Inputs and limits

React renders source strings as text. Model instructions treat document text as evidence, and the output validator restricts model choices to known passages. Source material can still influence which passages the model selects. Human review covers credibility, identity, completeness and applicability. A compromised browser or OS is outside the app's security boundary. [SDK App Check setup](https://firebase.google.com/docs/ai-logic/app-check)
