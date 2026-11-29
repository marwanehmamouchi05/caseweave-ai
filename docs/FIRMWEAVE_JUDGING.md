# Firmweave judging evidence and reviewer pilot

The strongest workflow is a client-scoped handoff. Legal asks for Northlake’s balance, Finance reviews and releases 60,000, and Legal sees the approved amount and receipt. The company-wide balance of 93,000 and all source rows stay with Finance. Finance can decline a request and return no amount. The demo uses fictional records. Firmweave simulates department access within one browser workspace.

## What the Northlake demonstration measures

The audience is client-services firms whose Legal and Finance teams need to coordinate on matters involving several customers in one billing system. In the sample, the shortest useful answer for Legal is the outstanding balance for one client. Finance's six-row source covers three clients. Three Northlake rows contribute 20,000, 25,000 and 15,000. Finance sees a preview identifying Legal as the recipient, the 60,000 amount, and the three contributing rows' count. An automated browser check verifies that Legal's receipt displays the approved total and omits the source file, row count and company-wide totals.

| Approach for this fictional handoff | Client balance delivered | Billing rows exposed to Legal | Evidence of approval |
| --- | ---: | ---: | --- |
| Forward the full sample billing export | 60,000 after filtering and calculating | 6 across 3 clients | Forwarding record if retained |
| Finance calculates the amount and sends it in a message | 60,000 if calculated correctly | 0 when the sender shares only the result | Sender, text and timestamp if retained |
| Firmweave reviewed release | 60,000 verified in the browser | 0 | Exact payload, departments and approval time |

The first two rows are worked examples. The comparison demonstrates the disclosure difference in this sample. Human completion time and real adoption remain unmeasured.

| Criterion | Evidence now | What would support top marks |
| --- | --- | --- |
| Technical Implementation | Firebase SDK constraints for Blueprint and cited findings, output validation, source permissions, approval preview, local receipt, and regression tests | A judge can reproduce successful on-device inference with a useful cited result and see the supported public route while restricted material stays scoped |
| Design | Guided setup, source proof, access denial, preview and release receipt, plus automated accessibility coverage of the core views | An independent first-time reviewer completes the task without coaching and accurately explains which data crossed departments |
| Potential Impact | Fictional case with a reconciled outstanding balance and a scoped exchange | Compare timing, accuracy, and unnecessary disclosure when real reviewers perform the same workflow with and without Firmweave on equivalent fictional packs |
| Quality of the Idea | Legal receives a useful result after Finance approves an exact payload. The receipt shows who released and received it while the detailed rows stay with Finance | A successful live demo connects this handoff to a substantive local AI task and explains why the narrow transfer is useful in practice |

## A five-minute reviewer task

Give the participant the fictional Aster Vale sample. Ask the participant to set up the company, build a Legal timeline, open one cited source, and get Northlake’s outstanding balance from Finance to Legal without allowing Legal to inspect the billing rows. Stop the timer when they show the release receipt in Legal. Ask them what crossed departments, who approved it and whether it contained source rows. The correct client balance is 60,000. The company-wide balance is 93,000 and must stay with Finance for this task. Observe whether the participant sees it in Legal, checks the citation and identifies that the underlying rows stayed in Finance.

For a baseline, ask a second reviewer to complete equivalent tasks with a spreadsheet, a source document viewer and a written message. To make a time-savings claim, use equivalent cases and counterbalance the order across reviewers. Configure a prepared device before timing. Record setup time separately if needed.

| Participant code | Condition | Time | Timeline citation correct | Balance correct | Source rows avoided | Needed coaching |
| --- | --- | --- | --- | --- | --- | --- |

Browser tests are engineering evidence. No independent human pilot was run for this revision.
