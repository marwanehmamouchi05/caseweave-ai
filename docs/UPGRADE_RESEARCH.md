# Research and intelligence upgrade

Checked 2026-11-18. This is an implementation and verification record, not a claim of successful on-device execution.

## Design decisions

The [GOV.UK task list](https://design-system.service.gov.uk/components/task-list/) informed the investigation readiness checklist: task labels and actual completion states remain visible. Its [summary list](https://design-system.service.gov.uk/components/summary-list/) informed the compact processing record. No design-system code or branding was copied. The workspace adds a case intelligence view with source quotations, statements, contract conditions, parties, questions, side-by-side comparison, human review notes and a review queue. Keyboard tab navigation supports arrows, Home and End; narrow screens keep the comparison controls in view. Existing case screens retain the established visual language with larger evidence text.

[Acas investigation guidance](https://www.acas.org.uk/investigations-for-discipline-and-grievance-step-by-step/step-3-carrying-out-an-investigation) informed the workflow of considering evidence supporting and opposing a position and documenting review. This is a workflow reference, not a statement of law applicable to every case. No jurisdiction-specific statutory conclusions, credibility scores or automatic employment decisions are generated.

## Local AI architecture

[Firebase Web hybrid inference](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started) and current Context7 Firebase references informed explicit inference modes and user-initiated initialization. Source evidence uses ONLY_ON_DEVICE throughout extraction and semantic comparison. Each returned result must independently report the actual on_device SDK source. Schema validation checks structured output; quotations must match source anchors exactly. Party names and ISO dates must be exact documented matches. An exact quotation proves source linkage, not the truth of an allegation or the accuracy of an interpretation.

Documents are processed in bounded packets and cached by SHA-256 of engine version and source anchor contents. Quote validation checks the complete original passage so packet boundaries cannot hide conditions. English, French and Arabic exception markers trigger a context warning when omitted from a quote; this is a limited heuristic, not complete multilingual semantic validation. Comparison context includes at most 12 eligible interpretations and explicitly reports that limit when reached. Questions remain unresolved until human review. Source inspection highlights the exact quote and retains the full passage. Reports include processing source, hashes, conditions, warnings, comparison notes and review state. New evidence marks previous intelligence stale.

The inference timeout bounds the UI wait. Stopping prevents accepting the result and sending further evidence. Chrome owns model delivery; a stopped case request no longer supplies an abort signal that cancels its download. Firebase's current local prompt wrapper does not expose native prompt cancellation in its TypeScript options; an already started local generation may finish internally after its result is discarded.

## Nano investigation and limits

[Chrome model management](https://developer.chrome.com/docs/ai/understand-built-in-model-management) documents browser-managed delivery, model eligibility and download lifecycle. [Chrome CPU support](https://developer.chrome.com/blog/gemini-nano-cpu-support) describes a CPU path on qualifying machines. Hardware eligibility does not establish installation or successful generation.

The everyday profile still reported downloading in the final read-only app probe. A separate persistent headed Chrome test profile remained unavailable and returned AI/api-not-enabled. The test removed Playwright's default background-network/component-update suppression, enabled the documented Chromium model/runtime features, and waited for eligibility; it did not produce an on_device response. This does not diagnose the everyday profile's download. Automated internal browser diagnostics were rejected by browser security policy and were not bypassed. Chrome Downloads is separate from Nano's browser-managed model delivery.

## Verification boundaries

Unit tests mock the SDK and explicitly label that fact. The rich intelligence browser test uses an explicit UI fixture displaying TEST_FIXTURE_NO_MODEL_EXECUTION and a visible no-inference warning. It verifies interaction, review, provenance display and report inclusion; it is not model-quality or real-inference evidence. The real-device script saves actual failures separately. No model was trained. No label rewriting, training acceptance or training validation gate is claimed.

## Actual on-device follow-up — 2026-11-19

The owner restarted Chrome. Download progress advanced through 100 percent, and availability became available. Real local-only and hybrid SDK calls returned on_device. A local response also succeeded under app-tab offline emulation, after which networking was restored. See evidence/real-device-inference.json and offline-device-inference.json.

The real intelligence run processed six fictional documents, retaining 14 source-linked interpretations and marking three unmatched quotations unverified. A first comparison request was slow; hard schema item limits and short identifiers made the bounded retry complete. Duplicate-quote support is discarded, and contract-clause corroboration is downgraded. Five unresolved relationships were exported. Semantic accuracy is not accepted: some classifications are imprecise, and a numerical relationship is misleading. Source linkage does not establish correct interpretation. Preserve the actual run as evidence rather than rewriting it to look better.
