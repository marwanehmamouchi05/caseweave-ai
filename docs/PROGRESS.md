# CaseWeave progress

## November 20 submission audit

- Rechecked the official deadline and deliverables. Updated the description, judge walkthrough and recording script to match the current navigation and privacy controls.
- Added direct case creation from case views without an open case. More tools now closes on an outside click. The disclosure preview distinguishes rejection before approval from stopping the wait after approval.
- Passed the type check, lint, artifact scans, **62 unit tests**, **18 development Chrome tests** and **one production offline test**. A clean source copy installed, passed the unit checks, built and ran the offline test.
- Reproduced on-device inference and the saved report in regular Chrome, cloud fallback and exact one-use disclosure in disposable Chrome, the 2-million-record CSV benchmark, and a new mixed-import exercise. The app is ready to record locally. Public source, judge access, YouTube and the Devpost entry remain pending. [Audit results](FINAL_REPORT.md#november-20-submission-audit)

## November 20 guided workspace

- Simplified desktop navigation to Dashboard, Documents, Investigation, Findings and Reports. More tools opens the five specialist views. The phone selector keeps the same groups. Analyze evidence opens the Investigation results from Documents.
- Added next-step tips that users can turn off from any page. The browser remembers the setting. Page help opens written instructions for all ten views and offers an optional AI explanation of the fixed public steps.
- Passed type checking, lint, production build and token scans, **62 unit tests**, **18 development Chrome tests**, and **one production offline test**. The full site fit desktop and phone widths. A live Firebase response returned `in_cloud` and the request matched the public steps. [Verification details](FINAL_REPORT.md#november-20-guided-workspace)

## November 20 final site audit

- Reviewed all ten workspace views at desktop and phone widths. Added a paper-colored header with horizontal navigation, a single view selector on phones and an original folded-file logo for the app and browser tab. The demo opens on the 20-hour reconciliation, and citations scroll to the exact passage or row.
- Verified the full case and export workflows, 61 unit tests, 17 Chrome tests and the separate production offline test. Impeccable found no primary issues in the final source scan or 20 rendered states.
- Repeated live Firebase verification. Six fictional documents returned `on_device`, with 13 selected passages checked and 12 review questions. The disposable Chrome run confirmed cloud fallback, exact disclosure and refusal. Repeated the 2-million-record local CSV benchmark.
- Ready to record on the verified Chrome setup. The judge-facing URL, App Check on that origin and submission steps remain pending. [Audit evidence](evidence/final-site-2026-11-20/README.md)

## November 20 Data workbench

- Added local CSV data quality checks, exact decimal summaries, repeated-key checks, and a separate cleaned copy with original source lines. Reviewers can preview cleanup and must approve omitting irregular records. Browser work is cancellable and requires no model setup.
- On the production build, Chrome scanned a **2,000,000-record, 238 MB** synthetic export in **6.4 seconds**, checked totals and repeated keys in **10.2 seconds**, and wrote the cleaned copy in **14.4 seconds**. The test observed zero external requests. [Benchmark and screenshots](evidence/csv-2026-11-20/README.md)
- Applied Impeccable's public design guidance and verified the populated layout at desktop and 390 px widths. Passed type checking, lint, **61 unit tests**, **14 development browser tests**, the separate offline browser test, and production artifact scanning. [Results and remaining work](FINAL_REPORT.md)

## November 19 rubric follow-up

- Added bounded, overlapping Nano comparison batches, resumable coverage, and device readiness controls inside the case view. A real Chrome run extracted six documents, included 13/13 selected passages across two on-device batches, and produced 12 source-linked questions.
- Added a follow-up brief for investigator-approved questions and reviewed comparisons. The export contains notes and source locations. New evidence moves the old review into history and clears the current brief. A live saved question and its note persisted after reload.
- The two fictional reviewer exercises passed in Chrome. The [pilot protocol](IMPACT_EVALUATION.md) is ready for independent reviewers. Human task accuracy and time savings remain unmeasured.
- [Current verification](evidence/rubric-2026-11-19/README.md) and the [earlier independent review](evidence/review-2026-11-19/README.md) have separate evidence records.

## November 19, 2026

The independent audit traced local import, source reading, reconciliation, Nano selection, comparison, review, persistence and export. It used the original build brief and official #BuildHybridAI 2026 rules. The branch started with an uncommitted CaseWeave workspace and an existing Spark project. [Requirements and evidence](HACKATHON_COMPLIANCE.md)

### Completed locally

- Reproduced the earlier baseline of 47 unit tests and eight browser tests before the review changes.
- Guarded duplicate IDs, malformed inputs, unit mismatches and older calculations. Kept prior review and AI output in history. Bound cloud dispatch to the current persisted case and checked stale previews from a second tab.
- Reworked the case views, source citations, manual comparison, keyboard focus, local model status and report export. Inspected desktop and 390 px Chrome screenshots. [Browser evidence](evidence/review-2026-11-19/README.md)
- Executed the updated type check, lint, **54 unit tests**, **18 frozen guard cases**, **10 development browser tests** and the separate **one-test production offline** run. Built production assets and verified the debug-token scanner and controls. The initial JavaScript chunk remains above Vite's 500 kB warning threshold. [Exact commands](FINAL_REPORT.md)
- Observed **six documents on-device, 14 linked selections and six questions** in regular Chrome, plus real hybrid local, hybrid fallback and approved cloud inference. The case kept a reviewed question and note after reload. The network check confirmed matched disclosure content and no protected test marker leaving through external POSTs. [Nano](evidence/review-2026-11-19/live-nano.json), [cloud](evidence/review-2026-11-19/live-cloud.json)
- Prepared the source ZIP, requirements matrix, judge walkthrough, English Devpost copy and recording plan. Preserved prior releases and validation results. [Submission draft](DEVPOST_DRAFT.md)

### Pending

Confirm entrant eligibility and ownership, authorize the public repository and judge test build when ready, verify deployment origin and App Check, record and approve the video, and submit through Devpost. The deadline is November 30 at 11:00 p.m. in Casablanca. [Official rules](https://firebasehybridaihackathon.devpost.com/rules)

Earlier runtime results are indexed in the [quality history](QUALITY_VALIDATION.md) and remain in the previous local release. This review used fictional fixtures and performed no model training.
