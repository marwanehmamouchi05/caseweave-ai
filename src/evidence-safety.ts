import type {
  Anchor,
  EvidenceDocument,
  Reference,
  Finding,
  CaseFile,
} from "./domain";
export const SAFETY_VERSION = "source-review-v4";
export const RECORD_CHECK_VERSION = "records-v2";
export function currentReconciliation(c: CaseFile) {
  return c.analysisVersion === RECORD_CHECK_VERSION
    ? c.reconciliation
    : c.reconciliation.map((r) => ({
        ...r,
        status: "withheld" as const,
        recorded: "Recalculate",
        paid: "Recalculate",
        difference: "",
        warnings: [
          "Run evidence analysis to recalculate these records with the current checks.",
        ],
      }));
}
export function resolveReference(
  c: Pick<CaseFile, "documents">,
  ref: Reference,
) {
  const document = c.documents.find((d) => d.id === ref.documentId);
  const anchor = document?.anchors.find((a) => a.id === ref.anchorId);
  return document && anchor ? { document, anchor } : undefined;
}
export function passageLocation(a: Anchor) {
  if (a.page !== undefined) return `Page ${a.page}`;
  if (a.row !== undefined) return `CSV line ${a.row}`;
  return `Characters ${a.start}–${a.end}`;
}
export function sourceKey(ref: Reference) {
  return JSON.stringify([ref.documentId, ref.anchorId]);
}
export interface SourceContext extends Reference {
  text: string;
}
export function candidateMentions(
  values: string[],
  context: SourceContext[],
): string[] {
  const nonNames = new Set(
    "the employee manager witness approval prior written effective signed source document record records synthetic overtime compensation payroll timesheet policy agreement clause september october november december january february march april may june july august".split(
      " ",
    ),
  );
  const wholeMention = (text: string, value: string) => {
    for (
      let at = text.indexOf(value);
      at >= 0;
      at = text.indexOf(value, at + 1)
    ) {
      const before = Array.from(text.slice(0, at)).at(-1) ?? "",
        after = Array.from(text.slice(at + value.length))[0] ?? "";
      if (!/[\p{L}\p{N}_-]/u.test(before) && !/[\p{L}\p{N}_-]/u.test(after))
        return true;
    }
    return false;
  };
  return [...new Set(values)].filter((value) => {
    const id = /^(?=.*\p{L})(?=.*\d)[\p{L}\d_-]{2,40}$/u.test(value);
    const name =
      /^\p{Lu}[\p{L}'’.-]*(?:\s+\p{Lu}[\p{L}'’.-]*){0,3}$/u.test(value) &&
      !nonNames.has(value.toLowerCase());
    return (id || name) && context.some((a) => wholeMention(a.text, value));
  });
}
export function groundSource(
  document: EvidenceDocument,
  anchorId: string,
  quote: string,
) {
  if (!quote.trim()) return undefined;
  const index = document.anchors.findIndex(
    (a) => a.id === anchorId && a.text.includes(quote),
  );
  if (index < 0) return undefined;
  const anchor = document.anchors[index];
  return {
    anchor,
    reference: {
      documentId: document.id,
      anchorId: anchor.id,
      quote: anchor.text,
    },
    context: document.anchors
      .slice(Math.max(0, index - 1), index + 2)
      .map((a) => ({ documentId: document.id, anchorId: a.id, text: a.text })),
  };
}
export function documentedDates(context: SourceContext[]): string[] {
  return [
    ...new Set(
      context.flatMap((a) =>
        [...a.text.matchAll(/\b\d{4}-\d{2}-\d{2}\b/g)].map((m) => m[0]),
      ),
    ),
  ].filter((value) => {
    const d = new Date(value + "T00:00:00Z");
    return (
      Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value
    );
  });
}
export function sourceFindingBody(context: SourceContext[]): string {
  return context.length
    ? "Quoted source context — the account and applicability have not been independently verified:\n\n" +
        context.map((a) => a.text).join("\n\n")
    : "Model proposal withheld: no matching source passage. Inspect the original document.";
}
export function findingDisplay(
  f: Finding,
  c: Pick<CaseFile, "documents">,
): Finding {
  const staleCalculation =
    (f.kind === "calculation" || f.title === "Cross-domain review question") &&
    f.calculationVersion !== RECORD_CHECK_VERSION;
  if (!staleCalculation && f.kind !== "AI interpretation") return f;
  const context = new Map<string, SourceContext>();
  let matched = 0;
  for (const ref of f.references) {
    const source = resolveReference(c, ref);
    if (!source) continue;
    const grounded = groundSource(
      source.document,
      source.anchor.id,
      ref.quote ?? source.anchor.text,
    );
    if (!grounded) continue;
    matched++;
    for (const passage of grounded.context)
      context.set(sourceKey(passage), passage);
  }
  if (
    !staleCalculation &&
    f.safetyVersion === SAFETY_VERSION &&
    matched > 0 &&
    matched === f.references.length
  )
    return f;
  return {
    ...f,
    title: staleCalculation
      ? "Older calculation requires reanalysis"
      : "Older analysis — source review required",
    body: staleCalculation
      ? "Run evidence analysis to recompute this result. Prior review notes remain in the case backup."
      : sourceFindingBody([...context.values()]),
    review: f.review === "rejected" ? "rejected" : "unresolved",
    statementStatus: "unresolved",
    wordingEdited: false,
  };
}
export function applyFindingReview(
  f: Finding,
  c: Pick<CaseFile, "documents">,
  patch: Partial<Finding>,
): Finding {
  const displayed = findingDisplay(f, c);
  const migrated =
    displayed === f
      ? f
      : {
          ...displayed,
          safetyVersion: SAFETY_VERSION,
          legacyProposal: f.legacyProposal ?? {
            title: f.title,
            body: f.body,
            review: f.review,
            statementStatus: f.statementStatus,
          },
        };
  const updated = { ...migrated, ...patch };
  if (
    updated.kind === "AI interpretation" &&
    !updated.references.some((ref) => {
      const source = resolveReference(c, ref);
      return source && (!ref.quote || source.anchor.text.includes(ref.quote));
    })
  ) {
    updated.review = updated.review === "rejected" ? "rejected" : "unresolved";
    updated.statementStatus = "unresolved";
  }
  return updated;
}
