# Firmweave judge walkthrough

**Firmweave is a prototype for creating private department assistants from company documents and plain-English instructions.** The build includes CaseWeave at the original root and Firmweave at `/firmweave.html`.

[Devpost submission](https://devpost.com/software/caseweave-ai) · [Live workspace](https://main.d3w4ijk6g2x80p.amplifyapp.com/firmweave.html) · [1:40 demo video](https://youtu.be/N7tYn45vVqU)

## Try the submitted workflow

1. Open the live workspace in Chrome Desktop, choose **Try the sample company**, then **Approve and turn on**.
2. Open **Legal → Department handoffs and access check**, enter **Northlake**, and select **Request client balance**.
3. Open **Finance → Department handoffs and access check → Preview aggregate release**. Finance sees **three contributing rows** and **60,000** for Legal. The preview shows **0 source rows shared**.
4. Select **Approve aggregate release**. Open **Legal → Department handoffs and access check → View release receipt** to verify the approved total and that no source material was shared.
5. Open **Privacy & Access**. On a supported Chrome desktop, use **Check model** and **Prepare model** if needed, then **Verify with fictional data**. A successful run shows a handbook citation and `on_device`. **Try public guidance in cloud** verifies `in_cloud` with a fixed public prompt. **Try public guidance** allows automatic routing.

Firmweave stores workspace data in the browser. Private AI requests use approved source passages with Gemini Nano on the device and stop when Nano is unavailable. The cloud route sends a fixed public question without workspace content. Department permissions are enforced inside the single-browser prototype.

## Open the release

- Local development: `npm run dev`, then open `/firmweave.html` on the printed URL.
- Production rehearsal: `npm run preview`, then open `/firmweave.html` on the printed URL.
- Hosted release: [Open Firmweave](https://main.d3w4ijk6g2x80p.amplifyapp.com/firmweave.html) in Chrome Desktop.

## Aster Vale Group

The fictional multi-department enterprise has nine sample files and six assistants. All sample documents are fictional. The preset proposes file scopes for the owner to approve.

| Department | Useful task |
| --- | --- |
| Legal | Build a dated, cited supply-dispute timeline, inspect passages, review and export the brief. |
| Finance | Confirm the column mapping and calculate a billing dashboard. Open Show proof to trace the number to CSV rows. |
| HR | Find the planned-leave rule in the handbook and inspect the original text. |
| Operations | Find the delivery-review procedure and try the restricted Legal request. |
| IT | Find how staff request approved account access. |
| Client Services | Find the kickoff checklist and inspect the intake guide. |

## Recording flow

1. Start in a fresh Firmweave workspace. Choose **Try the sample company**. Briefly show the company description and its six proposed assistants. Expand Legal and Finance and show their different file selections. Choose **Approve and turn on**.
2. Open **Legal**. Choose **Build cited timeline** and open a source in **Show proof**. The sample warehouse log records receipt on May 18 and the contract lists a May 15 deadline. Legal still checks the notice exception and missing acceptance. If local inference works in the recording browser, run **Run on-device AI** and capture the result with its actual route.
3. Open **Finance**. Choose **Calculate dashboard**. Expected totals are **280,000 billed, 187,000 collected, and 93,000 outstanding**. Open **Show proof** and click a month to filter source rows.
4. In Legal, request the balance for Northlake. Open it from Pending approvals on Home. In Finance, check the contributing rows and preview the 60,000 release. Approve it and open the receipt in Legal.
5. Open **Privacy & Access** and show the local activity. Use **Try public guidance** only to demonstrate a route that actually returns a response. A supported device can use **Check model** and **Prepare model** before recording.

## November 29 regression checks

- Type checking and lint passed. 67 unit tests passed.
- 20 development browser tests passed. The two production-only tests ran separately and passed.
- The automated walkthrough approved six assistants, built a cited timeline, calculated the exact billing totals, verified the access denial, previewed and released only the Finance aggregate, and verified persisted workspace state. A separate 390 px test created an assistant from a blank workspace, imported a private handbook, explicitly assigned it and checked its citation.
- The production build and positive and negative debug-token scanner controls passed. Firmweave reopened offline and calculated its dashboard. CaseWeave’s existing offline workflow also passed.
- A separate configured-browser smoke check used a disposable Chrome profile and synthetic data. The private task was blocked with zero observed external model POSTs. No synthetic protected marker was found in the captured request URLs, headers or bodies. The public task made one model POST and returned an error. A successful Firmweave model response needs a prepared Chrome profile and working App Check on the approved judge origin.

## Reproducing the AI checks

### Verify Firebase on the candidate

1. On a supported Chrome Desktop profile, complete the [Firebase Chrome setup](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started).
2. Open **Privacy & Access**, choose **Check model**, and use **Prepare model** if the browser offers a download.
3. Choose **Verify with fictional data**. A pass requires a real Firebase `on_device` result, the expected answer about planned leave, and a citation to the supporting handbook passage. The check uses the built-in fixture and keeps the real workspace untouched.
4. Choose **Try public guidance** and record the actual Firebase route. This sends only the fixed public prompt. Verify App Check on the intended judge origin.

For request-level evidence, the opt-in `node scripts/verify-firmweave-live.mjs` run records the actual route, generation POST counts, citation count and a marker check. It never saves prompts or response text. Set `FIRMW_EVIDENCE_URL` for the authorized origin, or use its default production preview at `http://127.0.0.1:4173/firmweave.html`. For a local success run, set `FIRMW_CHROME_TEST_PROFILE` to a dedicated, prepared Chrome profile that is closed before launch. Exit code zero requires the private on-device citation check, zero private generation POSTs, no observed fixture marker in outbound bodies, and a successful public route.

**Short description:** Firmweave helps a business set up private AI assistants that can only use the documents approved for them. Weave proposes a company profile and assistants, a person approves their access, and results link to original passages or exact calculations.

**What to claim:** This is a local browser prototype with in-app scoping and human-reviewed outputs. It supports document sources, deterministic timelines, a local billing dashboard and a single-workspace aggregate handoff. Confidential AI is wired for Firebase AI Logic on-device processing. The baseline release retains the existing CaseWeave investigation, export and privacy features.

The November 30 audit confirmed the Devpost entry was submitted under Web (Chrome), the linked video was playable, and the Northlake handoff reproduced on the hosted app. [Submission audit](FINAL_REPORT.md#november-30-submission-audit)
