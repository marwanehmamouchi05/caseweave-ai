# Quality and precision validation

## November 19 independent verification

The frozen label file retained SHA-256 `da0d2ee54e45e977c86b78632084cf12134d17819635366b48f6c14007a2ed2b`. All 18 cases now run by default. The comparison test checks both the presence of supported pairs and the absence of unsupported ones. All 16 positive reference cases and both negative cases passed. The historical guard results remain below.

New adversarial tests covered cross-period record ID reuse, a legitimate zero, incompatible units, different payroll payment dates, UTF-8 failures and physical CSV line numbers, an adjacent denial and exception, and an already-verified legacy AI assertion. Browser tests verified a persisted comparison and exported text and PDF content, plus a draft disclosure invalidated from another tab.

A separate real Nano run covered the six fictional case files and verified the returned source and exact passage context. The 12-passage comparison limit made the run partial. The earlier eight-case live results below remain historical. No training or relabeling took place. [New guard results](evidence/review-2026-11-19/frozen-guards.json), [new live check](evidence/review-2026-11-19/live-nano.json)

## Acceptance scope

CaseWeave organizes confidential source evidence, computes differences in supplied financial records, and prepares neutral review questions. It does not decide whether an allegation is true, a clause applies, an employee is credible, a statutory breach occurred, or an amount is legally payable. There is no promise of error-free AI or general legal expertise.

The previous implementation validated quotations but still displayed unchecked model summaries and relationship explanations. The real demo included a misleading alignment between a 10-hour row and a 15-hour payroll total. That output remains preserved in real-intelligence-case.json and real-intelligence-validation.json; it was not rewritten to look correct.

## What changed

- Nano selects source passages, suggested categories, exact text mentions and candidate passage pairs. Free-form interpretations, inferred identity/event dates and automatic corroboration/conflict labels do not enter current findings or neutral reports.
- The native V4 model returns passage IDs, not copied quotations. IDs are checked against the supplied map, then the application retrieves the full original passage. Legacy quotation proposals require exact source matching. Adjacent context is retained and labelled separately. Unsupported quotations are withheld and cannot be promoted. Quotation provenance does not establish source authenticity or truth.
- Dates are labelled as dates appearing in context, not as inferred event dates. Literal name/identifier mentions are explicitly unverified identities. Categories remain suggestions and can be corrected during finding review.
- Source selections and passage pairs are deduplicated by source anchors. Repeated quotations cannot count as independent corroboration. Automatic comparisons contain bounded, neutral review questions, not the model's free-text assertions.
- Previous unreviewed AI outputs are withheld from current views/reports until refreshed; refresh archives the superseded run, including investigator comparison notes, in the JSON case backup. Explicitly accepted/verified human review is preserved. Raw JSON backups contain audit data and model proposals, clearly separate from neutral report text.
- Missing, duplicate or misaligned records withhold the financial difference. An absent payroll is not zero pay. Duplicate checks canonicalize identifier case, numeric formatting and explicit record IDs. Dates outside a timesheet's labelled period require review. Calculated totals describe supplied rows, not complete real-world payroll or entitlement.
- Arithmetic uses a separate Decimal constructor at 40 significant digits with inputs restricted to 12 integer and four fractional digits. Disclosure totals are bounded, arithmetically cross-checked, and unavailable when reconciliation is withheld. A full local-intelligence run performs deterministic reconciliation as well.
- Firebase model wrappers are reused by mode/task; each SDK single-turn call still creates a fresh native session. Local-only requests explicitly require the Chrome API and available device state before generation, and reject a non-on_device result. Case evidence never uses hybrid routing.

## Frozen guard evaluation

The 18 synthetic cases in fixtures/quality/cases.v1.json were written and checked before changing the guard code. File hash: da0d2ee54e45e977c86b78632084cf12134d17819635366b48f6c14007a2ed2b. They cover allegations, denials, exceptions, adjacent context, identity, periods, partial totals, missing records, invented quotations, retractions, French/Arabic wording, hearsay, future effective dates, currencies and source-instruction injection.

Twelve cases were used for development; six were reserved for final guard checks. There are both matching and nonmatching source references. The baseline failed all 12 development cases under the stated combined acceptance criteria. The updated guard passes 12/12 development and 6/6 reserved cases. See quality-baseline.json, quality-development.json, quality-heldout.json, quality-all.json and quality-data-validation.json.

These tests inject deliberately flawed model proposals to test the guards. They are not a statistical measure of Nano accuracy. Positive source retrieval and full-context retention are required, so returning no evidence cannot pass.

## Real Nano evaluation history

The development-only quality.html runner uses the actual Firebase adapter in the everyday Chrome profile, ONLY_ON_DEVICE, and synthetic English inputs. It independently checks executed SDK sources, primary-source retrieval, exact context, literal mentions, withheld attributions and neutral conclusions. Source-selection uniqueness was added after a repeated run revealed redundant selections.

The first two eight-case runs passed their then-current checks. The expanded third sequence was incomplete: a later case timed out after earlier cases passed. That failure is retained in quality-live-v3-round3-incomplete.json and is not an acceptance result. SDK wrapper reuse was added after inspecting the installed SDK's native-session cleanup behavior. The fourth run passed 6/8 and the fifth 7/8; malformed output and quote/reference mismatch failed safely. These results remain preserved. V4 replaced model-copied quotes with validated passage-ID retrieval. The final V4 eight-case real Nano run passed all checks (quality-live-v4.json). A later everyday-workflow refresh processed all six demo documents on-device with 13 unique source selections, zero rejected responses and six neutral questions. It remains partial because comparison context is limited to 12 selections. The exact exported case and independent checks are quality-v4-demo-case.json and quality-v4-demo-validation.json. A single bounded local retry handles malformed structured responses; unknown IDs are rejected. Final code fingerprints are recorded separately. No earlier failed result or evaluation label was overwritten.

## Limits

This is a small, author-reviewed synthetic evaluation, not independent legal validation, a broad benchmark, a recall guarantee or proof that all real-world errors are prevented. Source documents and investigator edits can themselves be inaccurate. The system abstains from unchecked semantic conclusions rather than claiming to have proved them. Model behavior and performance may vary by browser, device and input. French/Arabic guard cases do not establish full model-language support. No model training, label rewriting or training-validation gate is claimed.

## Automated checks at the V4 checkpoint

47 unit tests across five files pass, including the frozen guard suite, arithmetic, privacy boundaries, source retrieval and legacy review migration. All 18 frozen guard cases pass when both splits run. Eight development Chrome E2E tests pass; the production-only offline reload/evidence/PDF test passes separately. Automated WCAG A/AA checks cover eight views in both themes. TypeScript, ESLint, production build, private-token artifact scanning and scanner positive/negative controls pass. Production dependency audit reports zero vulnerabilities. A roughly 532 KB initial JavaScript chunk warning remains.
