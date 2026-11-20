export const workflowViews = [
  "Dashboard",
  "Documents",
  "Investigation",
  "Findings",
  "Reports",
] as const;

export const toolViews = [
  "Case intelligence",
  "Evidence graph",
  "Data workbench",
  "Privacy center",
  "Settings",
] as const;

export type Page = (typeof workflowViews)[number] | (typeof toolViews)[number];

export const viewHelp: Record<
  Page,
  { tip: string; steps: readonly string[]; needsCase?: boolean }
> = {
  Dashboard: {
    tip: "Choose Load demo case to follow an example, or New case to use your own records.",
    steps: [
      "Choose Load demo case to practice with fictional overtime records, or choose New case to start with your own documents.",
      "Open Documents to import records, then use Analyze evidence to see what the records show.",
      "Check the original sources in Investigation, save your review in Findings, and export from Reports.",
    ],
  },
  Documents: {
    needsCase: true,
    tip: "Open an imported document to read it, or choose Analyze evidence to check the records.",
    steps: [
      "Select a current case or choose New case, then use Import evidence to add TXT, CSV or PDF files.",
      "Open an imported document to check its passages and source locations.",
      "Choose Analyze evidence to open Investigation and check what the records show.",
    ],
  },
  Investigation: {
    needsCase: true,
    tip: "Open a source beside a result to check the original record, then record your review in Findings.",
    steps: [
      "Choose Analyze evidence when you have added or changed documents.",
      "Inspect the sources beside a discrepancy or timeline entry to check the original wording or rows.",
      "Open Findings to record which results you verified and which need more evidence.",
    ],
  },
  Findings: {
    needsCase: true,
    tip: "Open a source for each finding before saving your decision and notes.",
    steps: [
      "Open a finding’s linked sources and check whether the records support it.",
      "Save a review decision and add investigator notes to explain it.",
      "Use Reports to preview your findings and check what still needs follow-up.",
    ],
  },
  Reports: {
    needsCase: true,
    tip: "Read the report preview and check the unresolved findings before exporting.",
    steps: [
      "Review the report preview, including unresolved findings and their source references.",
      "Choose Export PDF or Export text to save the investigation report.",
      "Choose Export follow-up brief if you need a separate list of questions to resolve.",
    ],
  },
  "Case intelligence": {
    needsCase: true,
    tip: "Choose Generate local intelligence to look for leads, then verify suggestions against the source passages.",
    steps: [
      "Choose Generate local intelligence to look for statements, clauses and questions in the case documents on this device.",
      "Open the original passages and check their context before using an AI suggestion.",
      "Use Compare passage to select two passages and review them side by side.",
    ],
  },
  "Evidence graph": {
    needsCase: true,
    tip: "Open a card to trace a review question back to a source.",
    steps: [
      "Run Analyze evidence in Investigation to populate the graph from the case records.",
      "Open a card under HR, Legal or Finance to read its source.",
      "Review the unified question for leads to check across records.",
    ],
  },
  "Data workbench": {
    tip: "Choose Try example to practice with a CSV, or open your own file to check its columns and rows.",
    steps: [
      "Open a CSV file or choose Try example to preview the columns and data quality.",
      "Choose the columns you want to summarize or check for repeated IDs.",
      "Check the preview under Cleaned copy before writing a separate CSV.",
    ],
  },
  "Privacy center": {
    tip: "Check whether this browser can run AI on your device.",
    steps: [
      "Use Device controls to check availability or prepare the on-device model.",
      "Try Generate safe hybrid checklist to see where a generic prompt ran.",
      "Use Prepare disclosure to review the exact case totals before deciding whether to share them with cloud AI.",
    ],
  },
  Settings: {
    tip: "Change Appearance or turn Show guided tips on or off for this browser.",
    steps: [
      "Change Appearance to set the workspace theme.",
      "Use Show guided tips to control whether CaseWeave shows a next step on each page.",
      "Select a case to see options to rename, archive, export or delete it.",
    ],
  },
};
