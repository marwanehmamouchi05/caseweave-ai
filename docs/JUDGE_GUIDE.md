# Judge walkthrough

Start with **Load demo case** in Chrome Desktop. The demo uses six fictional records and opens without a sign-in. **Page help** gives the steps for each view. Next-step tips can be turned off on any page. Prepare the Chrome model before the AI portion. Manual source review, calculations and export work while the device prepares the model. [Open the judge build](https://main.d3w4ijk6g2x80p.amplifyapp.com/)

| Step | What to do | What to look for |
| --- | --- | --- |
| 1. Open the file | From **Dashboard**, select **Load demo case**. The investigation opens with the fictional records already analyzed. | The ledger shows 35 recorded hours minus 15 paid hours. The highlighted 20 hours are a difference across supplied rows. |
| 2. Read the record | Open a timesheet row, then select the Clause 8 citation under **Source leads**. | Each opens at the cited passage or row. Clause 8 mentions approval and points to a rate schedule outside the file. |
| 3. Compare independently | In **Documents**, use **Inspect source** on the employee complaint. Select passage 2 and close the reader. Repeat for the agreement, then choose **Compare selected passages**. Open **Adjacent source context**. | The employee reports verbal approval. The agreement and adjacent context leave approval and the rate to check. Enter “Request signed approval and the applicable rate schedule” and choose **Save comparison to findings**. |
| 4. Try local AI | Under **More tools**, open **Case intelligence**. Select **Check device availability**, then **Generate local intelligence**. Open **Questions** when the run finishes. | Inspect both sources of a suggested pair. The coverage bar shows the selected passages included in completed batches. Choose **Accept as a review question** and enter comparison notes. |
| 5. Inspect routing | Open **More tools → Privacy center**. Select **Generate safe hybrid checklist**. Then choose **Prepare disclosure** and read the complete fictional payload. | `on_device` or `in_cloud` is the source returned by Firebase. Choose **Reject and keep local**, or authorize one request with the displayed fictional totals. |
| 6. Review and export | In **Findings**, expand **Review finding** on the saved comparison and set **Review status** to Accepted. In **Reports**, export the follow-up brief and investigation report. | The brief carries reviewed follow-ups, notes and source locations. The full report includes the reconciliation and quoted evidence. Reload and select the case to check persistence. |

If Nano needs a download, select **Prepare on-device model** in Case intelligence or Privacy center and check readiness again. If the device is unavailable, steps 1–3 and 6 still work. A case intelligence run on a supported device can take a few minutes, so record its start and completed result separately if needed. [Firebase Web requirements](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started)

## Data workbench demonstration

Open **More tools → Data workbench** and select **Try example**. The fictional expenses include a repeated ID, a blank record and a record with a missing field. Look at physical source line 7 in **Data quality**. Under **Analyze columns**, select `amount` and `entry_id`, then run the analysis. The four usable entries total 326 and the repeated ID points to lines 3 and 4. Review **Cleaned copy**, authorize omission of the irregular record and save. The output keeps both repeated entries and carries the source line of each row. [Synthetic large-file benchmark](evidence/csv-2026-11-20/README.md)

For local install and app configuration, see the [README](../README.md).
