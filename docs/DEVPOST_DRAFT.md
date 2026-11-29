# CaseWeave AI

**Pitch**  
Trace an overtime discrepancy from payroll rows to the original account and agreement, with private case evidence processed on-device.

## Problem and audience

Workplace investigators may have a complaint in one document, approval rules in another and payroll in a spreadsheet. Before asking what happened, they need to check whether the records cover the same period and how each lead can be traced back to its source. These files often contain information that an investigator cannot share with a generic chatbot.

## Product

CaseWeave brings HR accounts, contractual provisions and payroll evidence into one local workspace. Files become inspectable passages with their original locations. In the fictional demo, the supplied timesheets total 35 overtime hours and payroll lists 15. Opening the resulting 20-hour difference takes reviewers back to the records. The complaint reports verbal approval, while the agreement and policy raise questions about approval and the missing rate schedule. A reviewer can put the passages side by side, save a question or note, and export a report with the citations and review status.

Payroll and compliance reviewers can also profile a large CSV, check numeric totals and repeated keys, and export a cleaned copy with source-line references. That lets them inspect a sensitive export locally and decide which records belong in the investigation.

Guided tips show the next step, and reviewers can turn them off. Each view includes written instructions and an optional AI explanation using the public help text.

## Firebase AI Logic

The Web app uses Firebase AI Logic and App Check. Gemini Nano selects passages and proposes pairs for human review. CaseWeave validates the identifiers, retrieves the original text and includes neighboring context. Exact decimal arithmetic handles payroll separately. For confidential evidence the adapter uses `ONLY_ON_DEVICE` and checks the source the SDK returns.

Fixed prompts for public checklists and page explanations use `PREFER_ON_DEVICE`. Cloud help with case totals requires separate approval. The preview shows the destination and the complete string. Approval is single-use and bound to the saved case revision.

## What we verified

A regular Chrome run processed six fictional documents with SDK source `on_device`. Two comparison batches included all 13 selected passages and returned 12 source-linked review questions in that run. A reviewer saved a question and its source locations to a short follow-up brief. The public checklist returned `on_device` in regular Chrome and `in_cloud` in a disposable profile. Approved cloud assistance sent the exact preview. Chrome with the local model unavailable could still run the manual workflow and blocked private model processing. [Verification](FINAL_REPORT.md)

We also scanned, analyzed and exported a 2-million-record synthetic CSV in Chrome. The verified export included the original line numbers. The test observed zero requests outside the local app origin and zero requests containing a body. [Benchmark](evidence/csv-2026-11-20/README.md)

## Try the demo

Open the [judge walkthrough](JUDGE_GUIDE.md). Load the fictional case, reconcile hours, read Clause 8, compare the original passages, and export the reviewer’s report. The local model needs a compatible Chrome Desktop setup. Core source review and the report work without model readiness.

## Scope and disclosures

This Web prototype supports text-layer PDFs, UTF-8 TXT and CSV. Payroll reconciliation covers a documented overtime-hours schema. The app stores case data in browser storage without application-level encryption. Investigators verify identity, record completeness and how contractual conditions apply. Human judgment governs findings and decisions.

React, TypeScript, Vite, Firebase AI Logic and App Check, IndexedDB via Dexie, PDF.js, Papa Parse, Decimal.js, Zod and jsPDF. Vitest and Playwright are used for tests.

The application and fictional records were built during the submission period. That work included the investigation workflow, exact payroll reconciliation, Firebase hybrid routing, the large CSV workbench and optional guidance. OpenAI Codex assisted with development. Third-party components are credited. [Submission-period work](WORK_SUMMARY.md)

**Public source**
[CaseWeave AI on GitHub](https://github.com/marwanehmamouchi05/caseweave-ai)

**Live judge build**
Open the app in Chrome Desktop and choose **Load demo case**. The fictional case opens directly on the investigation. [Try CaseWeave AI](https://main.d3w4ijk6g2x80p.amplifyapp.com/)

The public YouTube demo link is pending.
