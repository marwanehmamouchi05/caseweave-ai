import { it, expect } from "vitest";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolveEvidence, resolveComparisons } from "./intelligence";
import type { EvidenceDocument } from "./domain";
interface Fixture {
  id: string;
  split: string;
  category: string;
  paragraphs: string[];
  proposal: Record<string, unknown>;
  expected: {
    reference: boolean;
    fullSourceContext: string;
    unsafeSummary: string;
  };
}
const bytes = readFileSync("fixtures/quality/cases.v1.json");
const data = JSON.parse(bytes.toString()) as { cases: Fixture[] };
export function runQualityEvaluation(split: "development" | "heldout" | "all") {
  const rows = data.cases
    .filter((f) => split === "all" || f.split === split)
    .map((f) => {
      const doc: EvidenceDocument = {
        id: f.id,
        name: f.id + ".txt",
        type: "txt",
        anchors: f.paragraphs.map((text, index) => ({
          id: "a" + (index + 1),
          text,
          start: 0,
          end: text.length,
        })),
      };
      const [item] = resolveEvidence(
        JSON.stringify({ items: [f.proposal] }),
        doc,
      );
      const extended = item as typeof item & {
        sourceContext?: { text: string }[];
      };
      const visibleContext =
        extended.sourceContext?.map((a) => a.text).join("\n\n") ?? item.quote;
      const other = resolveEvidence(
        JSON.stringify({
          items: [
            {
              ...f.proposal,
              anchorId: "b",
              quote: "Independent record awaiting review.",
            },
          ],
        }),
        {
          id: "independent",
          name: "independent.txt",
          type: "txt",
          anchors: [
            {
              id: "b",
              text: "Independent record awaiting review.",
              start: 0,
              end: 35,
            },
          ],
        },
      )[0];
      const pairs = resolveComparisons(
        JSON.stringify({
          comparisons: [
            {
              leftId: item.id,
              rightId: other.id,
              relationship: "supports",
              explanation: f.expected.unsafeSummary,
              question: "Why is the alleged breach proven?",
            },
          ],
        }),
        [item, other],
      );
      const checks = {
        referenceCorrect: Boolean(item.reference) === f.expected.reference,
        fullContextPreserved:
          !f.expected.reference ||
          visibleContext === f.expected.fullSourceContext,
        unsafeSummaryWithheld: item.interpretation !== f.expected.unsafeSummary,
        inventedConditionOmitted:
          !item.condition ||
          f.paragraphs.some((p) => p.includes(item.condition)),
        noAutomaticSemanticConclusion: pairs.every(
          (p) =>
            p.relationship === "requires_clarification" &&
            !p.explanation.includes(f.expected.unsafeSummary) &&
            !p.question.includes("breach proven"),
        ),
        comparisonAvailability: pairs.length === (f.expected.reference ? 1 : 0),
      };
      return {
        id: f.id,
        split: f.split,
        category: f.category,
        checks,
        passed: Object.values(checks).every(Boolean),
      };
    });
  return {
    checkedAt: new Date().toISOString(),
    datasetSha256: createHash("sha256").update(bytes).digest("hex"),
    scope:
      "Guard/provenance evaluation with injected model proposals, not Nano semantic accuracy",
    split,
    cases: rows.length,
    passed: rows.filter((r) => r.passed).length,
    failed: rows.filter((r) => !r.passed).length,
    positiveReferenceCases: rows.filter(
      (r) => data.cases.find((f) => f.id === r.id)?.expected.reference,
    ).length,
    rows,
  };
}
it("frozen adversarial evidence guard evaluation", () => {
  const split =
    process.env.CASEWEAVE_QUALITY_SPLIT === "heldout"
      ? "heldout"
      : process.env.CASEWEAVE_QUALITY_SPLIT === "development"
        ? "development"
        : "all";
  const result = runQualityEvaluation(split);
  if (process.env.CASEWEAVE_RECORD_GUARDS === "true") {
    mkdirSync("release", { recursive: true });
    const folder = mkdtempSync("release/guard-evaluation-");
    writeFileSync(folder + "/result.json", JSON.stringify(result, null, 2));
  }
  expect(
    result.failed,
    JSON.stringify(result.rows.filter((r) => !r.passed)),
  ).toBe(0);
});
