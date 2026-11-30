# CaseWeave AI independent review

## November 30 submission audit

Devpost showed **Submitted**, 5/5 submission steps complete, and **Web (Chrome)**. The project linked the hosted workspace, GitHub repository and Apache-2.0 license. The revised 1:40 demo survived reopening the submission editor and played in the in-app browser. The final video includes hosted app captures of a cited Gemini Nano handbook answer labeled `on_device` and the fixed public question returning `in_cloud` when Nano was unavailable. The hosted Northlake workflow reproduced: Finance saw three contributing rows and approved 60,000, and Legal's receipt confirmed no source material was shared.

[Devpost submission](https://devpost.com/software/caseweave-ai) · [Live workspace](https://main.d3w4ijk6g2x80p.amplifyapp.com/firmweave.html) · [1:40 demo video](https://youtu.be/N7tYn45vVqU)

## November 29 Firmweave design release

The new dashboard shows department assistants, recent work and pending approvals. Finance reviewers can open an approval from Home and see the contributing rows next to the exact payload. The release preview retains no source rows in Legal's receipt.

Amplify reported that the design build was deployed. On the public site, a Northlake request went from Home to Finance review. Finance saw three contributing rows and approved 60,000. Legal's receipt showed the amount and confirmed that no source material was shared. The updated test also checks that the approval screen fits a 390 px phone viewport. Type checking, lint, 69 unit tests, the Chrome workflows and two production offline checks passed.

The Devpost story and links are prepared in plain English. The Devpost draft editor requires a public demo video URL to save the changes.

## November 29 Firmweave public deployment

The verified `Firmweave_Judge_Build.zip` was deployed to the existing Amplify `main` branch. Amplify reported Deployed. The public page opened in desktop Chrome with both AI checks enabled.

- **Private:** Firebase returned `on_device`. The fictional handbook check passed with five working days, the team lead and a citation to passage 1.
- **Public cloud:** Firebase returned `in_cloud` for the fixed public guidance question from the deployed origin, verifying App Check for that request.
- **Automatic routing:** With Nano available in desktop Chrome, the automatic public check returned `on_device`.
- **Handoff:** Finance previewed the fictional Northlake balance of 60,000 and three contributing rows. Legal received the approved amount and a receipt showing that no source material was shared.
- **Disposable Chrome:** The command-line browser did not reach the hosted verification workflow. Automatic cloud fallback on an unsupported device still needs a hosted success run.

[Public Firmweave judge URL](https://main.d3w4ijk6g2x80p.amplifyapp.com/firmweave.html)

## November 29 Firmweave judge rehearsal

| Check | Observed result |
| --- | --- |
| Production private inference | Desktop Chrome showed `on_device`. The fictional handbook verification reproduced the expected five working days and team-lead answer with a cited passage. |
| Explicit public cloud check | Firebase returned `in_cloud` in desktop Chrome using the local development App Check configuration. The production loopback run was rejected with HTTP 401 and an invalid App Check token. |
| Fallback without Nano | The disposable headless browser reported the model unavailable. The private check sent zero generation POSTs. The fixed public prompt attempted one fallback generation POST, blocked by the browser's network access. Captured outbound bodies contained no fictional handbook marker. |
| Finance release | The browser test verified the preview showed Legal as the recipient and three contributing rows. Legal's receipt showed the approved 60,000, while the source file, row count and company totals stayed out of the recipient view. |
| Regression checks | Type checking, lint, 69 unit tests, 22 browser tests, two production offline tests, build and artifact scanner controls passed. |
| Hosted deployment | The current AWS CLI identity received `AccessDeniedException` from `CreateDeployment`. Chrome reached AWS sign-in. No deployment succeeded through that identity. |

The judge-origin preflight first needs a deployment-capable AWS session. Test the deployed build with the reCAPTCHA Enterprise key registered for its production hostname, then repeat the private and both public checks. Keep App Check enforced and the development token out of the deployable build. [Firebase App Check configuration](https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider)

## November 29 Firmweave desktop verification

| Workflow | Observed result on the local production candidate |
| --- | --- |
| Private Firebase inference | After the prompt change, the fictional handbook verification passed twice, then passed again on the final build with SDK route `on_device`. It cited passage 1 of the People handbook and gave the correct deadline and recipient. The previous prompt passed in the HR workflow and failed one built-in verification. |
| Public Firebase guidance | The fixed, public-only prompt returned a live response with SDK route `on_device`. |
| Custom company setup | The corrected on-device draft proposed Client Services with Client onboarding, Operations with Project review and HR with Policy Q&A for a fictional marketing agency. All three started with zero assigned files. |
| Regression checks | Type checking, lint, 69 unit tests, 22 browser tests, two production offline tests and the production build and scanner passed. |
| Publication and pilot | Public judge-origin testing, cloud fallback for the current Firmweave build, and independent user outcomes are pending. Department permissions apply within one browser workspace. |

Testing used fictional or public input. The existing hosted CaseWeave site has a separate verification history. The configured AWS CLI identity lacked permission to read the Amplify app with `amplify:GetApp` during the release preflight.

## Firmweave deployment candidate preflight

The production ZIP was extracted and served over loopback with the same four Amplify response headers. The smoke test opened the Legal timeline and Finance dashboard, observed zero browser JavaScript errors or CSP violations, confirmed the Firebase diagnostic was enabled, and reloaded Firmweave offline. The preflight initially exposed Zod's optional runtime code-generation probe. Both app entry points now opt into its runtime validator and the hosting policy remains strict.

The source archive rebuilt all 31 production files byte-for-byte with the existing pinned dependency tree. A fresh offline npm install could not complete because a registry package was absent from the sandbox cache. Typecheck, lint, 69 unit tests, 22 browser tests, two production offline tests, build, scanner controls and the archive integrity checks passed.

The configured host simulation reported Chrome device model unavailable, zero private generation POSTs, no synthetic handbook marker in observed outbound bodies, and no recorded CSP violation. Public guidance timed out without an observed generation POST. The updated build and source are ready for a permitted deployment rehearsal. Successful inference, real hosted App Check, public source and video publication, and submission remain pending.

## Firmweave technical verification

The private route now fails explicitly when Chrome reports the device model unavailable. The public hybrid route waits for initialization when a local model is ready, and proceeds without waiting for a model download when it is unavailable. Firmweave can verify the private route using a fictional handbook question and an exact answer-plus-citation check. The opt-in browser runner records sanitized timing, SDK route, generation-request counts and the outbound fixture check.

Typecheck, lint, 69 unit tests, 22 browser tests, two production offline tests, build and both debug-token scan controls passed. In disposable Chrome, the real development attempt observed zero private generation POSTs and no synthetic handbook marker in outbound bodies. The public action attempted one generation POST with no successful result. In the production preview, Chrome reported the model unavailable and the private check again had zero generation POSTs. Waiting for the public result timed out without an observed generation POST. No successful live Firmweave inference or public judge-origin attestation is claimed. [Technical verification steps](FIRMWEAVE_DEMO.md#verify-firebase-on-the-candidate)

## Firmweave client-scoped release

Legal can request a client balance and Finance can approve the previewed client-only amount or decline. The browser walkthrough verified that Legal received Northlake’s 60,000 balance and receipt. The company-wide 93,000 total and source rows stayed with Finance. A different client request was declined with no amount released. The existing company-total flow continues to work.

Type checking, lint, 67 unit tests, production build, scanner controls, the client-scope workflow and both production offline tests passed. Live Nano results and independent reviewer results are still pending.

## November 28 Firmweave judging improvements

Firmweave now sends purpose-specific structured output constraints through the Firebase AI Logic SDK for Blueprint synthesis and cited findings. The existing app validation still checks the response and citation bounds. The private result indicates that the reviewer must validate the interpretation against its citations. A Finance handoff receipt displays the releasing and receiving departments, approved payload, timestamp and scope. The browser test checks that the receipt omits the billing source rows and component amounts.

Type checking, lint, 67 unit tests, the production build and debug-token scan controls passed. The final browser suite passed 21 tests. Both production-only tests passed separately. Automated WCAG checks passed on Blueprint, Legal and sources, Finance, and Privacy and Access. An independent reviewer task is documented; no human pilot results are claimed.

The live test used isolated headless and desktop Chrome with local model components present. Both reported Nano unavailable and made zero model POSTs. There is no new successful Firmweave inference result or hosted proof. [Judging evidence](FIRMWEAVE_JUDGING.md)

## November 28 submission preparation

Prepared `release/Firmweave_Submission_Package.zip` with the existing hashed hosting build, publication-ready source archive, Devpost draft, a 55-second English-captioned recording of the running workspace, and a sanitized live check. The recording exercises the fictional Blueprint, cited Legal timeline, Finance calculation, access denial and approved handoff. Type checking, lint, 67 unit tests, two targeted workflow tests, the targeted production offline test, and the build scanner and its controls passed.

The dedicated Chrome profile reported the model unavailable. Neither AI action returned a successful response, and zero model POSTs were observed in the retry. A prepared Chrome run on the judge origin remains pending. Publication of source, hosting, video upload, and Devpost remain pending. [Firmweave submission draft](FIRMWEAVE_DEVPOST.md)

## November 28 Firmweave demo candidate

Firmweave is implemented at `/firmweave.html`. Aster Vale Group is a fictional company with six department assistants, a Company Blueprint, a cited Legal timeline, exact Finance totals, an access-denial demonstration and a previewed aggregate handoff. The existing CaseWeave remains available at the root.

Type check, lint, 67 unit tests, 20 development browser tests, two separate production offline tests, production build and debug-token scanner controls passed. In disposable Chrome the configured private task was blocked with zero observed external inference POSTs and no synthetic marker in observed outbound requests. The fixed public request made one model POST and returned an error. A successful Firmweave model response on a prepared device and the judge origin remains to be verified during demo rehearsal. The build was packaged locally. [Demo and submission handoff](FIRMWEAVE_DEMO.md)

## November 28 status audit

Type check, lint, 62 unit tests, production build and the debug-token scan and its controls passed. Fresh development and production offline Playwright runs were blocked before browser assertions by localhost connection restrictions in this environment. The November 20 browser and offline passes below are historical.

The public judge build showed the fictional 35 recorded, 15 paid and 20 hours to review, opened the original Clause 8 passage, and returned `in_cloud` for a fixed public checklist. The prepared-device Nano run and exact approved disclosure checks below are from November 20. GitHub `main` is public and matches the source commit in the Amplify manifest. Before this documentation update, all 78 source manifest entries and both release ZIP hashes matched.

The public YouTube demo and final Devpost submission are unverified. The independent reviewer pilot has no completed results in the project records. Best Web/Chrome is the strongest prize target. Prioritize the English demo and submission, then collect reviewer results if participants are available. The deadline is **November 30 at 11:00 p.m. Casablanca time**. [Official rules](https://firebasehybridaihackathon.devpost.com/rules) · [Schedule](https://firebasehybridaihackathon.devpost.com/details/dates)

## November 20 AWS launch and verification

The published source built successfully with production App Check debug mode disabled. The production debug-token scan and scanner controls passed, and the offline Playwright spec passed in Chrome. The AWS Amplify ZIP contains the verified static build with the existing response headers. [Amplify manual deployment](https://docs.aws.amazon.com/amplify/latest/userguide/manual-deploys.html) · [Amplify custom headers](https://docs.aws.amazon.com/amplify/latest/userguide/setting-custom-headers.html)

The signed-in AWS console identified the separately hosted TasteKey relay and its static IP. After owner confirmation, AWS reported successful deletion and release. Follow-up checks confirmed both resources were absent. Nodum was running with its disk and static IP attached.

The reviewed static ZIP from commit `351aeeda2d5d2225133737f818536c76a7ab8397` was deployed manually to the separate CaseWeave Amplify app in US East (N. Virginia). The site is public and uses the existing Firebase Spark project. Google saved the assigned Amplify hostname on the existing reCAPTCHA Enterprise key. [Open the judge build](https://main.d3w4ijk6g2x80p.amplifyapp.com/)

| Hosted check | Result |
| --- | --- |
| Public access and offline workflow | A new unsigned-in Chrome profile loaded the fictional case, traced the 20-hour finding to its source, downloaded a valid PDF and reopened the case after an offline reload. The CSV sample totaled 326 offline. The HTTPS site served its security headers and service worker. |
| Production App Check and cloud inference | A fresh in-app browser without Nano observed two HTTP 200 reCAPTCHA Enterprise exchanges and zero debug exchanges. Firebase AI Logic returned `in_cloud` for the public checklist and for the approved fictional hour totals. Both successful AI requests carried App Check. |
| Disclosure and protected processing | Approval made one AI request and sent the exact displayed payload. Rejection made zero AI requests. The browser without Nano reported that local analysis was unavailable and made zero AI requests for protected processing. |
| On-device inference | On the same public URL, a prepared Chrome Desktop profile returned `on_device`, checked 13 of 13 selected passages across two comparison batches and suggested 11 review questions. |

App Check rejected cloud calls from disposable Playwright Chrome profiles. Real cloud inference succeeded in regular Chrome and the fresh independent browser. Local AI requires a prepared Chrome profile. [Firebase's production App Check configuration](https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider)

## November 20 submission audit

**Ready to record and prepare the public handoff.** The current app, source package and English submission drafts are ready for owner review. A reviewer can start a case from Documents and the other case views. More tools closes when the user clicks outside. After cloud approval, the dialog offers to stop waiting and explains that the approved totals may already have been sent.

| Verification | Result |
| --- | --- |
| Required checks | Type check, lint and build passed. 62 unit tests passed, including 18 unchanged frozen guards. 18 development Chrome tests and the separate production offline test passed. The debug-token scanner and its controls passed. The package registry reported zero production dependency vulnerabilities. |
| Independent mixed import | Chrome imported two valid files from a three-file batch and reported the malformed CSV. It calculated a six-hour difference and matched explicit zeroes, withheld the group with incompatible units, and preserved a nearby approval exception and CSV citations in the export. |
| Real Firebase AI Logic | A prepared Chrome profile returned `on_device` on the six-document demo. It checked 13 of 13 selected passages across two batches and suggested 12 questions. An accepted question, reviewer note and two source links persisted in the report after reload. Disposable Chrome returned `in_cloud` for the fixed public checklist and separately approved fictional hours. The approved request matched the preview. Rejection sent zero requests and the protected route withheld processing on that profile. |
| Data workbench | The production run checked 2,000,000 synthetic records in a 238 MB CSV. It verified the exact 2,500,000 total, 1,900,000 repeated entries, output count and source lines. Profiling took 8.0 s, analysis 11.3 s and export 13.3 s on this device. The run observed zero external requests. |
| Layout and accessibility | All ten views fit at 1440, 390 and 320 px. The source and 20 rendered Impeccable scans returned zero findings. Automated WCAG A/AA checks passed in both themes. |
| Clean source | A fresh copy with no private environment file passed package installation, lint, 62 unit tests, a production build and the offline browser test. The archive retains the verified source, Apache-2.0 license, fixtures, setup and current handoff documents. |

The initial script still triggers a size advisory at about 559 kB minified. Live Nano depends on Chrome model availability. The two-million-row benchmark and investigation checks use fictional inputs. Human reviewer time and accuracy remain unmeasured. [Current screenshots and run records](evidence/submission-2026-11-20/README.md)

The public source and judge build are now live. The remaining work is to record and publish the English demo, confirm eligibility and submit in Devpost. The deadline is **November 30, 2026 at 2:00 p.m. PST / 11:00 p.m. Casablanca time**. [Submission checklist](HACKATHON_COMPLIANCE.md#before-submitting) · [Official rules](https://firebasehybridaihackathon.devpost.com/rules)

## November 20 guided workspace

The desktop header keeps the five core views visible and groups the other tools under More tools. Phones use a grouped view selector. Analyze evidence in Documents opens Investigation. Guided mode shows a next step by default, can be turned off from any page, and stores that choice in the browser. Page help remains available for all ten views.

| Verification | Result |
| --- | --- |
| Type check, lint, build and artifact scans | Passed. The debug-token scan and its controls passed. The main JavaScript chunk is 558.8 kB minified, 176.2 kB gzip. Vite reports its existing size advisory. |
| Unit and Chrome tests | 62 unit tests and 18 development Chrome tests passed. Coverage includes the fixed public prompts for all ten views, keyboard navigation, a persistent opt-out, desktop and 320 px help, and WCAG A/AA checks in both themes. |
| Production offline test | Passed. The guide preference persisted, written help opened, the demo calculation and PDF export worked, and the CSV example still totaled 326. |
| Design scan | Impeccable reported zero issues in the source and 20 rendered scans. All ten views fit 1440, 390 and 320 px widths, with zero page errors. |
| Live page explanation | A disposable Chrome run on configured localhost returned Firebase `in_cloud` for Documents help. The browser made zero external POSTs before clicking Explain with AI, then one generation request with the exact public instructions. The synthetic marker in the case title, filename and document was absent from the observed external POSTs. The guide-specific run verified cloud fallback. |

The guide checks cover automated browser behavior. First-time usability remains unmeasured with independent participants. Written help works offline and AI explanation availability depends on the model.

## November 20 final site audit

**Ready for demo recording on the verified local Chrome setup.** The final case workspace uses a paper-colored header, horizontal tabs and an original folded-file logo. The audit covered all ten workspace views and the source reader and disclosure dialogs. The demo shows **35 recorded minus 15 paid equals 20 hours** in one click. Phone navigation exposes all views in one menu. Citations open at the highlighted evidence and return focus when closed. Privacy controls distinguish device setup, public hybrid prompts and approved totals. [Screen captures and audit details](evidence/final-site-2026-11-20/README.md)

| Verification | Result |
| --- | --- |
| Impeccable and accessibility | No primary findings in the source or 20 rendered scans. All ten views fit 1440, 390 and 320 px widths without page-level horizontal overflow. Automated WCAG A/AA checks passed in both themes. |
| Code and browser checks | Type check, lint and production build passed. 61 unit tests passed, including the 18 frozen guards. 17 development Chrome tests passed, plus the separate production offline test. Token scan and its controls passed. The registry reported zero production dependency vulnerabilities during this audit. |
| Real local AI | Firebase reported `on_device` for all six fictional documents. Both comparison batches finished, covering 13 of 13 selected passages and producing 12 questions. An accepted question and its note appeared in Reports after a reload. |
| Real cloud privacy | The fixed public checklist and a separate, approved synthetic totals request returned `in_cloud`. The authorized request matched the exact preview. Rejecting it sent no request. The private-source test failed closed on the profile without Nano. |
| Large CSV | The production workbench scanned, analyzed and wrote a 2,000,000-record, 238 MB synthetic CSV using a Chrome file handle. It returned the exact total and repeat count, kept the tested source lines and observed zero external requests. |

Recording can use the configured localhost build. Before submission, verify Firebase App Check and inference on the judge-facing origin and confirm that judges can access the build. The public source, demo video and Devpost submission are pending owner authorization. Model availability remains browser- and device-dependent. The build emits a size advisory for its roughly 551 kB main JavaScript chunk. [Recording script](VIDEO_SCRIPT.md) · [Requirements matrix](HACKATHON_COMPLIANCE.md)

## November 20 Data workbench

**Conditionally ready for recording and judge-access setup.** CaseWeave can now profile and clean large confidential CSVs outside the case evidence index. The user selects a numeric or key column, reviews data quality and source lines, and saves a separate cleaned copy with an audit. The build preserves physical source lines across quoted multiline fields. The approval for omitting irregular records is explicit. Repeated keys stay in the output.

| Verified check | Result |
| --- | --- |
| `npm run typecheck`, `npm run lint`, `npm run build` | Passed. Production debug-token scan and its controls passed. The initial JavaScript chunk is about 551.3 kB, 173.8 kB gzip, and still triggers Vite's 500 kB advisory. |
| `npm test` | 61 passed across six files, including six CSV checks and the 18 unchanged frozen guards. |
| `npm run test:e2e` | 14 passed in Chrome. The production-only test skipped as expected. The new coverage includes audit and cleaned CSV downloads, no external requests in the CSV workflow, error recovery, narrow table keyboard scrolling and automated accessibility checks in both themes. |
| Production offline spec | One passed. The built app reopened offline, exported the existing case report, scanned the fictional CSV and calculated its expected total. |
| Production large-file benchmark | 2,000,000 records in 238,000,033 bytes. Profiling took 6.4 s, numeric and key checks took 10.2 s, and the cleaned copy took 14.4 s. A real Chrome file handle exercised the streaming writer. The run verified the exact total, repeated keys, record count, output size, first and last row provenance, cancellation and zero external requests. |

The workbench supports comma-separated UTF-8 with a 250 MiB input cap. The duplicate check has a bounded key budget and reports partial coverage when it reaches that budget. Large-output streaming was exercised through a test-selected Chrome file handle. The maximum-size result is for one synthetic data shape on one machine. Firebase inference results below are from November 19. The independent user pilot still has zero participants, and the required public repository, judge access, App Check verification on the chosen origin and video remain pending. [Benchmark, reproduction and screenshots](evidence/csv-2026-11-20/README.md)

## Rubric follow-up

The updated build adds local model setup in Case intelligence, resumable comparison batches, and a follow-up brief containing reviewed questions and their source locations. The stored case revision governs the brief. The browser regression confirms that new evidence sends prior review notes into history and clears the previous brief.

| Verified check | Result |
| --- | --- |
| TypeScript, lint and production build | Passed. Production token scan and its controls passed. The main JavaScript chunk is about 550.6 kB, 173.6 kB gzip. |
| Unit checks | 55 passed, including the 18 frozen guards and a mocked 42-passage comparison that resumes and keeps an accepted decision. |
| Chrome browser checks | 12 passed, including both fictional reviewer exercises. The separate production offline test passed. |
| Regular Chrome with real Firebase AI Logic | Six documented extractions returned `on_device`. Two verified on-device comparison batches included all 13 selected passages and returned 12 distinct questions, ten across documents. A handoff persisted after reload. The public hybrid query returned `on_device`. |
| Disposable Chrome with real Firebase AI Logic | The public hybrid request and approved cloud request returned `in_cloud`. The exact preview matched the submitted payload. Rejection sent no external POST, and protected processing failed closed. |

The two automated exercises verified the supported totals, withheld duplicate groups, preserved the approval exceptions, and exported source locations. The human pilot can measure whether the workflow yields faster and more accurate cited follow-ups than using source files alone. It has zero participants so far. [Pilot protocol](IMPACT_EVALUATION.md) · [Screenshots and verification](evidence/rubric-2026-11-19/README.md)

## Initial independent audit

**November 19, 2026 · Conditionally ready for recording and judge-access setup.** The local workflow and Firebase routes were exercised with fictional or public inputs. Final entry still depends on eligible ownership, a public repository, judge access, hosted App Check verification where applicable, and the public demo video.

## What the audit found and fixed

| Finding | Change and evidence |
| --- | --- |
| A corrected payroll record could reuse an ID and silently change the difference. A misspelled record type could disappear. Invalid rows could block all analysis. | Reused IDs, duplicate rows, unsupported units, mismatched periods and malformed ledger records now withhold affected differences. Rows with unknown scope are cited and block numerical comparison. A valid unrelated group still produces exact totals. Tested with moved employee IDs, decimal values, later payroll dates, explicit zero and invalid units. |
| Older accepted AI assertions could appear as current. User edits and older calculations could make a superseded version look current. | Legacy AI text is replaced with grounded wording for review. The original proposal and prior review status remain in the backup. Old calculation results require reanalysis. Source leads keep nearby context. New imports supersede derived findings, dates and AI runs. |
| Refresh and concurrent edits could lose review decisions or authorize an outdated cloud preview. | Transactional local edits preserve newer state. Comparison review follows the same passage pair and question even when refreshed in the opposite order. A second-tab edit invalidates the preview. The adapter rechecks the persisted revision and exact payload before dispatch. |
| The source reader and report hid practical limits. | The reader opens at a citation and supports two-source comparisons without AI. The ledger exposes record warnings. Local processing shows readiness, progress, partial coverage and recovery. PDF export gives way to a UTF-8 text report when the font cannot represent a source character. |

The case workspace now brings import, reconciliation, review and report actions into the same workflow. The six fictional records still yield **35 recorded − 15 paid = 20 hours**. The report shows both the review decision and the signed-approval/rate-schedule question alongside source citations. [Desktop, source reader, comparison and 390 px screenshots](evidence/review-2026-11-19/README.md)

## Executed verification

| Check | Result |
| --- | --- |
| `npm run typecheck` and `npm run lint` | Passed. |
| `npm test` | **54 passed** across five files. The frozen guard suite passed **18/18** with 16 positive source-reference cases and two withheld cases. The held-out labels and fixture SHA-256 are unchanged. |
| `npm run test:e2e` | **10 passed** and one production-only test skipped in development. Covers PDF import, citation reading, manual comparison, exported text and PDF content, persistence, cross-tab invalidation and Axe checks of eight views in both themes. The isolated fixture test exercises AI-result presentation. |
| `CASEWEAVE_PRODUCTION_TEST=true npm run test:e2e -- e2e/offline.spec.ts` | **1 passed**. Built app reloaded offline with retained evidence and exported a PDF. |
| `npm run build` and `node scripts/test-build-scan.mjs` | Passed. Production debug-token scan and raw, encoded, process-env and clean controls passed. |
| `npm audit --omit=dev --json` | Zero production vulnerabilities reported by the registry at the time of the check. |
| Fresh source-package extraction | Verified archive entries and scanned payloads, then ran `npm ci`, `npm test` and `npm run build` in the extracted copy without a populated environment file. See the release manifest. |

### Real Firebase runs

- **Regular Chrome:** a six-document synthetic run returned SDK `on_device`. It produced 14 distinct, source-linked passages and six review questions, five of them across documents. All selected passages and adjacent text matched the local inputs. Comparison coverage was partial at the 12-passage limit. A saved question, reviewer note and source persisted after reload. The fixed public hybrid checklist also returned `on_device`. [Live Nano proof](evidence/review-2026-11-19/live-nano.json)
- **Disposable Chrome:** the public hybrid checklist and the separately approved fictional totals returned `in_cloud`. The actual request contained the exact preview, rejection produced zero external POSTs, and the private source attempt failed closed with no synthetic canary or fictional name observed in external POST data. [Cloud proof](evidence/review-2026-11-19/live-cloud.json)
- The prior eight-sample Nano suite and tab-offline live model result are historical. This pass executed a fresh live case, a hybrid routing check, and a separate production offline application test. [Historical evaluation](QUALITY_VALIDATION.md)

## Limits and submission blockers

- Nano availability depends on Chrome Desktop, model readiness and profile. Local AI reviews selected passages and proposes questions. Broad extraction recall, multilingual model accuracy and real-world impact remain unmeasured.
- PDFs require a text layer. CSV reconciliation covers supplied overtime hours for a documented schema. File completeness, identity, approvals, rates and any amount payable require review. Browser storage lacks application-level encryption.
- Vite still warns about the initial 546.6 kB JavaScript chunk, about 172.4 kB gzip. Firebase, PDF parsing and PDF export load separately. Large-file responsiveness was not benchmarked.
- The latest history-safe tests write browser and evaluation captures to separate output locations. A baseline test run overwrote six legacy generated artifacts before those changes. Their bytes were restored from the prior archive after checking its SHA-256.
- The release ZIP uses the current sanitized routing evidence and excludes the older capture that embeds the local Firebase app identifier. The historical capture remains available in the local project.
- Owner actions remain for eligibility, public GitHub/GitLab, a functioning judge-accessible test build, App Check verification on the chosen judge origin, recording and publishing a public YouTube video, and Devpost submission. Existing live checks used the configured Spark project.

[Progress log](PROGRESS.md) · [Requirements matrix](HACKATHON_COMPLIANCE.md) · [Judge walkthrough](JUDGE_GUIDE.md) · [Devpost draft](DEVPOST_DRAFT.md) · [Recording script](VIDEO_SCRIPT.md) · [Architecture](ARCHITECTURE.md) · [Privacy](PRIVACY.md)
