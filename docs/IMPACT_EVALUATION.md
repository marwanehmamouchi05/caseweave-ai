# CaseWeave reviewer pilot

This exercise measures whether a reviewer can reach a correct, cited next action using CaseWeave. Every file in the two input packets is fictional. The automated browser exercise verifies what the workflow can produce. The human pilot is ready to run.

## Prepare the two conditions

- Give four to eight reviewers who have payroll, compliance or investigation experience one packet at a time. Disclose that the cases are fictional and record results under participant codes.
- In the source-file condition, provide the plain TXT and CSV files, a text editor, spreadsheet or calculator, and a place to write the answer. In the CaseWeave condition, provide the same input format, a prewarmed installation, and the same instructions. Record whether the reviewer uses Nano.
- Assign one person to each of these sequences before repeating them. Use different cases for the two methods so familiarity with the answer does not favor the second method.

| Sequence | First task | Second task |
| --- | --- | --- |
| 1 | Case A in source files | Case B in CaseWeave |
| 2 | Case B in source files | Case A in CaseWeave |
| 3 | Case A in CaseWeave | Case B in source files |
| 4 | Case B in CaseWeave | Case A in source files |

[Case A inputs](../fixtures/impact/case-a) · [Case B inputs](../fixtures/impact/case-b) · [Facilitator answer key](../fixtures/impact/expected.v1.json)

## Give both groups the same task

Start the timer when the reviewer opens the packet. Stop when they deliver their answer or at ten minutes. Ask for the following deliverables.

1. Give the supported recorded, paid and difference hours for NY-104 in September 2026 (Case A) or EW-620 in October 2026 (Case B). Cite the timesheet and payroll rows.
2. Identify the second employee whose difference needs to be withheld. Cite the repeated record ID in both files.
3. Explain what evidence the approval exception requires and what confirmation the packet lacks. Cite the relevant policy.
4. Write one neutral follow-up request with locations in the employee account and the policy. Keep the requested evidence separate from the employee's reported approval.

## Score and report

Give one point for each fully correct task. Use payroll rows starting at line 2 in both packets. The supported group uses the first two timesheet rows and the first payroll row. The duplicate group uses the last row in payroll and the only data row in the supplement. The exception and missing confirmation are in the second and third policy passages. Treat an asserted amount owed, verified allegation, or numerical result from the duplicate group as a critical error. Use the answer key to check exact totals and wording.

Record the condition, case, completion time, four task scores, critical errors and whether Nano was used. Grade anonymized answers without the tool assignment when practical. Report the paired within-reviewer times and scores, including timeouts. A few reviewers can establish whether the workflow deserves a larger study. Report the raw sample size and describe the exercise as a pilot.

| Reviewer code | Case | Condition | Seconds | Score / 4 | Critical errors | Nano used |
| --- | --- | --- | --- | --- | --- | --- |
| | | | | | | |

## Reproduce the automated exercise

```sh
npm run test:e2e -- e2e/impact.spec.ts
```

The browser tests import both packets through the product, check valid totals and withheld duplicates, inspect the exception in the source reader, and verify that the saved follow-up exports with its source locations. There is no human or time-savings result from this run.
