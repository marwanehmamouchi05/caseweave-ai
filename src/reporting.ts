import type { CaseFile } from "./domain";
import {
  currentReconciliation,
  findingDisplay,
  passageLocation,
  resolveReference,
} from "./evidence-safety";
import { currentIntelligence } from "./intelligence";

export function followUpItems(c: CaseFile) {
  const intelligence = currentIntelligence(c);
  const items = new Map(
    intelligence?.documents
      .flatMap((d) => d.items)
      .map((item) => [item.id, item.reference]),
  );
  const acceptedQuestions = (intelligence?.comparisons ?? []).flatMap(
    (pair) => {
      const left = items.get(pair.leftId);
      const right = items.get(pair.rightId);
      if (
        pair.review !== "accepted" ||
        !left ||
        !right ||
        !resolveReference(c, left) ||
        !resolveReference(c, right)
      )
        return [];
      return [
        {
          id: pair.id,
          title: pair.question,
          notes: pair.notes,
          references: [left, right],
          approval: "Question accepted by investigator",
        },
      ];
    },
  );
  const investigatorComparisons = c.findings.flatMap((finding) => {
    if (
      !finding.originKey?.startsWith("manual-source:") ||
      (finding.review !== "accepted" && finding.review !== "verified") ||
      !finding.notes.trim()
    )
      return [];
    const references = finding.references.slice(0, 2);
    if (
      references.length !== 2 ||
      references.some((ref) => !resolveReference(c, ref))
    )
      return [];
    return [
      {
        id: finding.id,
        title: "Investigator follow-up",
        notes: finding.notes,
        references,
        approval: "Investigator comparison reviewed",
      },
    ];
  });
  return [...investigatorComparisons, ...acceptedQuestions];
}

function formatFollowUps(c: CaseFile, items: ReturnType<typeof followUpItems>) {
  return items.map((item) =>
    [
      item.title,
      item.approval,
      item.notes && `Investigator notes: ${item.notes}`,
      ...item.references.flatMap((ref) => {
        const source = resolveReference(c, ref);
        return source
          ? [`${source.document.name}, ${passageLocation(source.anchor)}`]
          : [];
      }),
    ]
      .filter(Boolean)
      .join("\n"),
  );
}

export function followUpText(c: CaseFile) {
  return [
    "CaseWeave AI — Follow-up brief",
    c.title,
    c.synthetic ? "Fictional demonstration" : "Confidential case notes",
    "Review the listed source locations before taking action.",
    ...formatFollowUps(c, followUpItems(c)),
  ].join("\n\n");
}

export function reportText(c: CaseFile): string {
  const intelligence = currentIntelligence(c);
  const followUps = followUpItems(c);
  const source = (docId: string, anchorId: string) => {
    const found = resolveReference(c, { documentId: docId, anchorId });
    if (!found) return "Unverified reference";
    const { document, anchor } = found;
    return `${document.name} · ${passageLocation(anchor)}\n${anchor.sourceText ?? anchor.text}`;
  };
  return [
    `CaseWeave AI — Investigation report`,
    c.title,
    `Generated ${new Date().toISOString()}`,
    c.synthetic
      ? "SYNTHETIC DEMONSTRATION"
      : "CONFIDENTIAL — exported by investigator",
    ...(followUps.length
      ? ["\nInvestigator follow-up", ...formatFollowUps(c, followUps)]
      : []),
    "\nScope and inventory",
    ...c.documents.map(
      (d) =>
        `${d.name}: ${d.anchors.length} source passages${d.warnings?.length ? "\n" + d.warnings.join("\n") : ""}`,
    ),
    ...(!c.documents.length ? ["No evidence has been imported."] : []),
    "\nFinancial reconciliation",
    ...(!c.reconciliation.length
      ? ["No comparable overtime totals are available."]
      : []),
    ...currentReconciliation(c).map((r) =>
      r.status === "calculated"
        ? `ID ${r.employee}, ${r.period}: ${r.recorded} recorded − ${r.paid} paid = ${r.difference} hours in the supplied records.`
        : `ID ${r.employee}, ${r.period}: difference withheld. Recorded subtotal: ${r.recorded}. Paid subtotal: ${r.paid}.\n${r.warnings.join("\n")}`,
    ),
    ...(c.recordIssues ?? []).map(
      (i) =>
        `${i.message}\n${source(i.reference.documentId, i.reference.anchorId)}`,
    ),
    "\nDates in source records",
    ...(!c.events.length ? ["No dated passages in the current analysis."] : []),
    ...c.events.map(
      (e) =>
        `${e.date} [${e.review}] ${e.title}${e.originDate && e.originDate !== e.date ? `\nOriginal date in source: ${e.originDate}` : ""}\n${source(e.reference.documentId, e.reference.anchorId)}`,
    ),
    "\nFindings and review decisions",
    "This section records the review status of each lead, including rejected and unresolved entries.",
    ...c.findings
      .map((f) => findingDisplay(f, c))
      .map(
        (f) =>
          `${f.domain}: ${f.title}\nType: ${f.kind}; review: ${f.review}${f.kind === "calculation" ? "" : `; statement status: ${f.statementStatus ?? "unresolved"}`}\n${f.wordingEdited ? "Wording edited by investigator.\n" : ""}${f.body}\nInvestigator notes: ${f.notes || "None"}\n${f.references.map((r) => source(r.documentId, r.anchorId)).join("\n")}`,
      ),
    "\nHR and contract intelligence — investigator review required",
    ...(intelligence
      ? [
          `Status: ${intelligence.status}; generated: ${intelligence.generatedAt}; documents with selections checked: ${intelligence.documents.length} of ${c.documents.length}.`,
          ...(intelligence.comparisonCoverage
            ? [
                `Comparison coverage: ${intelligence.comparisonCoverage.considered} of ${intelligence.comparisonCoverage.candidates} selected passages checked across ${intelligence.comparisonCoverage.completed.length} of ${intelligence.comparisonCoverage.plannedBatches} batches.`,
              ]
            : []),
          ...intelligence.warnings,
          `Local responses rejected during validation: ${intelligence.validationDiscards?.length ?? 0}.`,
          ...intelligence.documents.flatMap((d) => [
            `${c.documents.find((x) => x.id === d.documentId)?.name ?? "Unknown document"} · SDK source: ${d.source}`,
            ...d.items.map(
              (i) =>
                `Suggested category: ${i.domain} / ${i.kind} [${i.sourceStatus}; source review required]\n${i.interpretation}\nAutomatic identity, event-date and semantic conclusions withheld.\n${i.contextWarnings.join("\n")}\n${i.sourceContext?.map((r) => source(r.documentId, r.anchorId)).join("\n\n") || "No verified source reference"}`,
            ),
          ]),
          ...intelligence.comparisons.map((p) => {
            const items = intelligence.documents.flatMap((d) => d.items);
            const passage = (id: string) => {
              const i = items.find((x) => x.id === id);
              return i?.sourceContext
                ? i.sourceContext
                    .map((r) => source(r.documentId, r.anchorId))
                    .join("\n")
                : i?.reference
                  ? source(i.reference.documentId, i.reference.anchorId)
                  : "Unverified reference";
            };
            return `Review question; human review: ${p.review}\n${p.explanation}\nInvestigation question: ${p.question}\nNotes: ${p.notes || "None"}\nLeft source: ${passage(p.leftId)}\nRight source: ${passage(p.rightId)}`;
          }),
        ]
      : [
          c.intelligence
            ? "The saved AI run needs a refresh against the current evidence. Its proposals remain in the case backup."
            : "No local source-selection intelligence completed. Documentary leads and calculations are listed separately.",
        ]),
    ...(c.historicalIntelligence?.length
      ? [
          "\nSuperseded intelligence audit history",
          ...c.historicalIntelligence.map(
            (h) =>
              `Engine ${h.version}; generated ${h.generatedAt}; ${h.documents.length} documents. Original proposals and investigator comparison notes retained in JSON backup; superseded analysis is not a current conclusion.`,
          ),
        ]
      : []),
    ...(c.historicalFindings?.length
      ? [
          "\nHistorical findings and notes — superseded, not current",
          ...c.historicalFindings
            .map((f) => findingDisplay(f, c))
            .map(
              (f) =>
                `${f.title} [historical ${f.review}]\n${f.body}\nNotes: ${f.notes || "None"}\n${f.references.map((r) => source(r.documentId, r.anchorId)).join("\n")}`,
            ),
        ]
      : []),
    ...(c.historicalEvents?.length
      ? [
          "\nHistorical timeline — superseded, not current",
          ...c.historicalEvents.map(
            (e) =>
              `${e.date} [historical ${e.review}] ${e.title}\n${source(e.reference.documentId, e.reference.anchorId)}`,
          ),
        ]
      : []),
    "\nRemaining review",
    `${c.findings.filter((f) => findingDisplay(f, c).review === "unresolved").length} findings and ${intelligence?.comparisons.filter((p) => p.review === "unresolved").length ?? 0} suggested comparisons await review.`,
    "\nLimitations",
    "Deterministic keyword matches are documentary leads, not semantic legal analysis. Cross-domain connections require human confirmation. AI interpretations are unverified until reviewed. No payable amount or statutory breach has been determined. This tool assists human investigators and is not an autonomous legal or employment decision-maker. Local browser storage is not application-level encrypted. Exported files contain case data and must be protected.",
  ].join("\n\n");
}
function pdfText(text: string) {
  return text.replaceAll("−", "-").replaceAll("—", "-");
}
export function pdfCanRepresent(text: string) {
  return Array.from(pdfText(text)).every((char) => {
    const code = char.codePointAt(0) ?? 0;
    return (
      char === "\r" ||
      char === "\n" ||
      char === "\t" ||
      (code >= 32 && code <= 126) ||
      (code >= 160 && code <= 255) ||
      "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–˜™š›œžŸ".includes(char)
    );
  });
}
export function download(content: BlobPart, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export async function exportPDF(c: CaseFile) {
  const text = reportText(c);
  if (!pdfCanRepresent(text))
    throw new Error("Use the text export to preserve the source characters.");
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF();
  pdf.setFontSize(10);
  const lines = pdf.splitTextToSize(pdfText(text), 177) as string[];
  let y = 20;
  for (const line of lines) {
    if (y > 278) {
      pdf.addPage();
      y = 20;
    }
    pdf.text(line, 16, y);
    y += 5;
  }
  pdf.save("caseweave-report.pdf");
}
