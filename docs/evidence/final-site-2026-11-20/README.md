# Final CaseWeave site audit

The November 20 review covered the ten production views in Chrome at 1440, 390 and 320 px. It also exercised the source reader and cloud disclosure dialogs. The screenshots use built-in fictional evidence. The automated accessibility checks covered both color themes.

| Area | Verified behavior |
| --- | --- |
| Dashboard and navigation | The demo loads and opens directly on the 20-hour calculation. The paper-colored header uses horizontal tabs on desktop and one view picker on phones. All 30 view and width combinations fit without page-level horizontal scrolling. The folded-file mark loads after an offline reload. |
| Documents and Investigation | TXT, CSV and text-layer PDF import support source review. A citation to CSV line 31 opened with that record visible. Escape closed the source reader and returned focus to the original citation. |
| Evidence graph and Findings | A graph item opened its original source. Browser checks covered review and saved decisions, duplicate payroll records, and the two fictional review exercises. |
| Case intelligence and Reports | Real Chrome completed a Firebase on-device run and exposed the source for each phase. An accepted question and note persisted in the follow-up brief after reload. Browser checks covered PDF export and a UTF-8 report that preserved Arabic text. |
| Data workbench | The production run processed two million records and produced the expected decimal total and repeat count. Its cleaned output included the expected header, size and first and last source-line references. The run exercised cancellation and streamed output through a Chrome origin-private test file handle. |
| Privacy center and Settings | Real Firebase checks confirmed public cloud fallback, the exact preview for an approved synthetic disclosure, and no request on rejection. Unsupported local inference failed closed. Creation, renaming, archival, restore, theme persistence and deletion were exercised with fictional cases. |

Impeccable 4.10.0 scanned the application source and 20 rendered desktop and phone states. The final scans returned zero primary findings. The remaining advisories concern text wrapping. Browser measurements and detector results are in the [layout record](browser-layout.json). [Impeccable detector documentation](https://impeccable.style/docs/detector/)

The final CSV run measured 4.9 seconds for profiling, 7.6 seconds for the numeric and key checks, and 9.1 seconds for the cleaned export on the recorded Windows setup. The benchmark observed zero external requests and zero requests containing a body. Timings depend on the file and device. [Large CSV benchmark](large-csv.json)

## Screenshots and run records

- [First visit](desktop-first-visit.png) · [Desktop reconciliation](desktop-investigation.png) · [Phone reconciliation](phone-investigation.png) · [320 px dark theme](small-investigation.png)
- [Original source reader](desktop-source-reader.png) · [Evidence graph](desktop-evidence-graph.png)
- [Privacy center](desktop-privacy-center.png) · [Exact disclosure preview](desktop-disclosure.png)
- [Live on-device results](live-on-device.json) · [Live cloud verification](live-cloud.json) · [Production graph and persistence check](production-smoke.json)

The product is ready to record from the verified local setup. Judge-facing access and App Check require verification on the chosen hosted origin before submission. [Final report](../../FINAL_REPORT.md) · [Recording script](../../VIDEO_SCRIPT.md)
