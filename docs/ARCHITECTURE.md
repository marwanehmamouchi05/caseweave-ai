# Architecture

CaseWeave is a React and TypeScript single-page app. Dexie stores cases and extracted source passages in IndexedDB. Papa Parse reads CSV and PDF.js extracts PDF text in a bundled worker. Decimal.js handles hours. Zod validates structured AI output and the cloud payload. The app shells and static assets can be cached by the production service worker.

## Case records and review

| Entry point | Data and behavior |
| --- | --- |
| Import | Files are parsed in the browser. Text ranges, page numbers, physical CSV lines and raw CSV rows remain inspectable. Failed files stay out of the inventory. Valid files from the same import can still be saved. |
| Investigation | A keyword match produces a source lead with neighboring text. Dates are shown as dates in supplied sources. Payroll groups use the supplied employee ID and work month. Exact decimal arithmetic produces differences only for groups that pass record checks. |
| Source reader and comparison | The reader opens at the cited passage. Any two passages can be compared with adjacent context and saved to the review queue. It works independently of AI. |
| Persistence | Revision checks reject stale analysis commits. Transactional edits apply to the current record and cannot recreate a deleted case. The case list observes updates from other tabs. Imports supersede derived results and retain the prior findings, dates, runs and notes in history. |
| Report | The current record, citations, decisions, notes and limitations feed a local PDF or UTF-8 report. The JSON backup preserves original proposals and audit history. Older calculation outputs require a refresh before they can appear as current figures. |

## Data workbench

A dedicated browser worker scans UTF-8 CSV in 256 KiB reads. It tracks record boundaries across chunks and supplies complete batches to Papa Parse. Each preview row and anomaly preserves the physical starting line, including after a multiline field. Only the first 12 usable rows enter the UI preview. Decimal.js provides sums and extrema for canonical decimals with up to 24 whole digits and eight fractional digits. The displayed average is rounded to eight decimal places.

The optional key check trims outer ASCII spaces and tabs and compares values case-sensitively. It has limits on tracked distinct values and retained key size. Excluded entries are counted explicitly. Export reads the same file again, verifies record counts and writes a separate copy with a source-line column. It handles empty or duplicated headings, neutralizes formula-like values and requires a choice before omitting records with the wrong field count. Chrome Desktop writes each batch to a file handle selected by the user. The buffered download has a 64 MiB output limit. [Benchmark and checks](evidence/csv-2026-11-20/README.md)

## Firebase routing

| Request | Mode and controls |
| --- | --- |
| Protected passages | `ONLY_ON_DEVICE`. The adapter checks device availability and discards results without SDK `on_device` provenance. Nano proposes IDs and categories. The app validates IDs, retrieves original passages and exposes related questions for human review. |
| Public checklists and page help | `PREFER_ON_DEVICE` with fixed prompts for each supported action and view. The request contains only public instructions. Written page help works offline. AI explanations run on request and show the SDK's reported inference source. |
| Approved totals | `ONLY_IN_CLOUD`. Only a fixed purpose and three validated hour fields enter the request. The one-use approval binds the exact payload and persisted revision. They are checked again just before dispatch to the SDK. |

Firebase and App Check load on demand. The case parser and calculations are separate from model generation. Model setup can report download progress. Chrome manages downloads, so stopping the case request may leave the model download running. The engine reuses checked selections for unchanged files, limits local batches and surfaces partial coverage. Comparison decisions and notes follow a matching pair and question on refresh, regardless of the pair order. Earlier runs remain in history.

## Design and verification scope

The workspace uses a paper-colored case header, horizontal navigation tabs, plum actions and serif source text. Its folded-file mark shows two evidence strands woven into one case. Amber draws attention to a withheld or nonmatching ledger. The main tabs show the case workflow and More tools opens specialist views. The narrow layout uses a grouped view picker. Optional next-step tips and written help cover every view. Installed fonts avoid asset calls to remote font services. [Final screenshots](evidence/final-site-2026-11-20/README.md)

See [privacy](PRIVACY.md) for disclosure and export boundaries, the [quality results](QUALITY_VALIDATION.md) for provenance tests, and [Firebase's modes](https://firebase.google.com/docs/ai-logic/hybrid/web/configuration-options) for the SDK behavior.
