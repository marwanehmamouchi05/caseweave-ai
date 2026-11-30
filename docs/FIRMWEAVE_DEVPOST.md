# Firmweave

**Short description**

Private AI assistants for every department. Ask questions about approved files, check the sources, and share only the results you approve.

## Inspiration

Teams often need an answer from another department. Legal might need one client's unpaid balance, while Finance needs to keep its full billing file private. Firmweave makes that handoff clear and easy to review.

## What it does

A company sets up assistants and chooses which files each one can use. Our demo uses a fictional company with six departments. HR answers questions from its handbook and cites the relevant passage. Legal builds a case timeline from its records. Finance checks billing totals against the source rows.

Here is the main example. Legal asks for Northlake's unpaid balance. Finance sees the three rows behind the 60,000 total. The release preview shows the recipient, the exact total, and **0 source rows shared**. Legal receives the approved total and a receipt so it can prepare for the client call. Finance keeps the billing records.

## How we built it

The web app stores the workspace in the browser. It checks an assistant's file permissions before looking up sources. Firebase AI Logic runs private requests with Gemini Nano on the device. A separate public guidance demo can run in the cloud with a fixed public prompt. Firebase App Check protects that route. Finance totals are calculated directly from the CSV.

The demo shows department permissions inside one browser workspace. Use **Set up my company** to create your own assistants and assign PDF, TXT, or CSV files. The sample company and its files are fictional. The video shows the cited Gemini Nano handbook answer and the public cloud response from the hosted app.

## Try the demo

1. Open the live app in Chrome Desktop. Choose **Try the sample company**, then **Approve and turn on**.
2. Open **Legal**, expand **Department handoffs and access check**, and request the balance for **Northlake**.
3. Open **Finance → Department handoffs and access check → Preview aggregate release**. Check **three contributing rows**, **60,000** for Legal, and **0 source rows shared**.
4. Approve the release and return to **Legal** to open the receipt.
5. In **Privacy & Access**, select **Verify with fictional data** to test on-device AI on a supported device. Select **Try public guidance in cloud** to test cloud AI.

## Links

- Submitted entry: https://devpost.com/software/caseweave-ai
- Submitted demo video: https://youtu.be/N7tYn45vVqU

- Live demo: https://main.d3w4ijk6g2x80p.amplifyapp.com/firmweave.html
- Source code: https://github.com/marwanehmamouchi05/caseweave-ai
