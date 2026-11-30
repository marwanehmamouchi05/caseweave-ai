# Firmweave and CaseWeave AI

**#BuildHybridAI 2026 · Web (Chrome)**

[Devpost submission](https://devpost.com/software/caseweave-ai) · [Live workspace](https://main.d3w4ijk6g2x80p.amplifyapp.com/firmweave.html) · [1:40 demo video](https://youtu.be/N7tYn45vVqU) · [Judge walkthrough](docs/FIRMWEAVE_DEMO.md)

**Firmweave** gives each department an AI assistant with access to approved files. Finance can share a checked total while keeping its source rows in its workspace. Open the live workspace in Chrome Desktop and choose **Try the sample company**.

CaseWeave helps workplace investigators compare sensitive records, reconcile overtime hours and prepare a report with source citations. It runs in Chrome Desktop. A case brings statements, agreements and payroll records into the same workspace.

## Run locally

Requires Node.js 24+ and Chrome Desktop.

```sh
npm ci
npm run dev
```

Open `/firmweave.html` on the printed local URL and choose **Try the sample company** for Firmweave. For CaseWeave, open the root URL and choose **Load demo case**. The investigation opens with 35 recorded and 15 paid overtime hours from six fictional records. Follow the 20-hour difference back to the CSV rows, check Clause 8 and add a review note. The [judge walkthrough](docs/JUDGE_GUIDE.md) covers comparison, real local AI, privacy and report export.

Guided tips show a next step on each page. Choose **Turn off guided mode** to hide them, or re-enable **Show guided tips** in **More tools → Settings**. **Page help** opens instructions in any view. Choose **Explain with AI** for an explanation of those public instructions.

The workspace can read sources, reconcile records, save reviews and export reports without a Firebase configuration. See the [verification results](docs/FINAL_REPORT.md).

## Data workbench

Open **Data workbench** under **More tools**, or **Review a large CSV** from Documents. **Try example** loads a fictional expense export. Choose a numeric column for exact decimal totals and a key column to find repeated values and their original source lines. The cleaned copy retains repeated entries, removes blank records and adds a source-line column. Review irregular records before allowing their omission. Download an audit of the counts, analysis and export.

The workbench accepts UTF-8 comma-separated files up to 250 MiB, 2,000,000 data records plus the header, and 128 columns. It reads the file in chunks and the job can be canceled. Chrome Desktop can write the cleaned copy progressively with **Save cleaned CSV**. The download fallback handles up to 64 MiB of output. Key checks track up to 250,000 distinct values within a memory budget and show how many entries could be checked. [Large-file benchmark](docs/evidence/csv-2026-11-20/README.md)

Workbench processing runs on the device outside the case evidence index. It requires no AI model. The separate case import has its own limits below.

## Firebase AI Logic setup

1. Register a Web app in a free Firebase Spark project and enable AI Logic with the Gemini Developer API.
2. Configure Web App Check with a reCAPTCHA Enterprise site key. Ensure Firebase AI Logic has App Check enforcement enabled.
3. Copy `.env.example` to ignored `.env.local` and fill in the Firebase **web client** values. The default cloud model is `gemini-3.5-flash-lite`. Use the current Firebase model list for availability.
4. For a private localhost test with App Check enforcement, register a development debug token in the Firebase Console. Set `VITE_APPCHECK_DEBUG=true` and the registered `VITE_APPCHECK_DEBUG_TOKEN` in `.env.local` only. Restart Vite. Keep the token private. Hosted testing needs domain-appropriate App Check configuration.
5. In Chrome Desktop, follow Firebase's Nano requirements. Open **More tools → Privacy center**, select **Check device availability**, then **Prepare on-device model** if needed. Model delivery is managed by Chrome and the first download may take several minutes.

The protected path runs only when Firebase reports `on_device`. The generic checklist may use the cloud when the device model is unavailable. In CaseWeave, cloud help with case totals requires a separate, explicit approval. Firmweave’s cloud guidance uses a fixed public prompt without workspace content. [Firebase Web setup](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started), [supported models](https://firebase.google.com/docs/ai-logic/models), [supported devices](docs/SUPPORTED_DEVICES.md)

## Imports and reports

Import UTF-8 TXT, CSV or PDFs with text layers. Each file can be up to 15 MB. PDF import reads up to 150 pages and reports pages that lack a text layer. Keep the original file for layout and authenticity checks.

Payroll reconciliation reads these CSV headers. Header case and whitespace are normalized.

```csv
record_type,employee_id,period,date,overtime_hours,record_id
timesheet,CW-104,2026-09,2026-09-08,12.5,T-01
payroll,CW-104,2026-09,2026-10-02,5,P-01
```

- Use `timesheet` and `payroll` for record types, `YYYY-MM` for periods and nonnegative hours with up to four fractional digits. Dates and record IDs are optional.
- A timesheet date must fall in its listed work month. A payroll payment date can follow that work month. Matching uses the supplied employee ID and month. Verify identity separately.
- Use stable record IDs unique within each record type. Potential duplicates, missing sides, invalid dates and incompatible declared units withhold the affected difference. An unassigned ledger row requires review before any difference is available.
- Extra columns remain inspectable. If `unit` or `overtime_unit` is provided, it must denote hours for reconciliation. Generic CSV files remain available in the reader.

Export the review report as PDF or UTF-8 text. Text preserves scripts that the built-in PDF font cannot display. Reports also has a shorter **Follow-up brief** with accepted questions, investigator notes, and source locations. The JSON export contains the full case and review history, including original model proposals. Treat each export as confidential. [Privacy and deletion](docs/PRIVACY.md)

## Verification

```sh
npm run typecheck
npm run lint
npm test
npm run test:e2e
npm run build
node scripts/test-build-scan.mjs
```

For the separate production offline test, set `CASEWEAVE_PRODUCTION_TEST=true` and run `npm run test:e2e -- e2e/offline.spec.ts` after building. Development E2E uses a separate localhost port and excludes Firebase environment values. `npm test` checks all 18 frozen guard cases by default. The opt-in `node scripts/verify-live.mjs` uses the configured local app with a disposable Chrome profile and a fictional case. It writes a sanitized result under ignored `release/`. [Verification scope](docs/QUALITY_VALIDATION.md)

## Submission and limits

The Firmweave entry was submitted to #BuildHybridAI 2026 under Web (Chrome). See the [submitted entry](https://devpost.com/software/caseweave-ai), [judge walkthrough](docs/FIRMWEAVE_DEMO.md) and [submission audit](docs/FINAL_REPORT.md#november-30-submission-audit). The earlier CaseWeave materials include a [requirements matrix](docs/HACKATHON_COMPLIANCE.md), [submission draft](docs/DEVPOST_DRAFT.md) and [recording script](docs/VIDEO_SCRIPT.md). The [reviewer pilot](docs/IMPACT_EVALUATION.md) supports a comparison against a source-file workflow. Public repository, deployment, video publication and entry submission require owner authorization.

CaseWeave uses browser storage without app-level encryption. It supports human review of records and questions. Payroll totals describe the supplied rows. OCR, employment decisions and statutory analysis are outside the current product. No model training is performed.

Apache-2.0. [Third-party credits](docs/CREDITS.md)
