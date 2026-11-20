import { z } from "zod";
import type { CaseIntelligence } from "./intelligence";
import { SAFETY_VERSION, sourceFindingBody } from "./evidence-safety";
export interface Anchor {
  id: string;
  text: string;
  page?: number;
  row?: number;
  start: number;
  end: number;
  sourceText?: string;
}
export interface EvidenceDocument {
  id: string;
  name: string;
  type: "txt" | "csv" | "pdf";
  anchors: Anchor[];
  warnings?: string[];
}
export type Review = "unresolved" | "accepted" | "rejected" | "verified";
export interface Reference {
  documentId: string;
  anchorId: string;
  quote?: string;
}
export type StatementStatus =
  "allegation" | "corroborated" | "contradicted" | "unresolved" | "verified";
export interface Finding {
  legacyProposal?: {
    title: string;
    body: string;
    review?: Review;
    statementStatus?: StatementStatus;
  };
  safetyVersion?: string;
  calculationVersion?: string;
  wordingEdited?: boolean;
  id: string;
  originKey?: string;
  title: string;
  body: string;
  kind: "documentary" | "calculation" | "AI interpretation";
  domain: "HR" | "Legal" | "Finance" | "Connected";
  references: Reference[];
  review: Review;
  statementStatus?: StatementStatus;
  notes: string;
}
export interface Event {
  id: string;
  originDate?: string;
  date: string;
  title: string;
  reference: Reference;
  review: Review;
}
export interface Reconciliation {
  status?: "calculated" | "withheld";
  employee: string;
  period: string;
  recorded: string;
  paid: string;
  difference: string;
  references: Reference[];
  warnings: string[];
}
export interface CaseFile {
  id: string;
  title: string;
  status: "active" | "archived";
  synthetic: boolean;
  created: string;
  revision: string;
  documents: EvidenceDocument[];
  findings: Finding[];
  historicalFindings?: Finding[];
  historicalEvents?: Event[];
  events: Event[];
  reconciliation: Reconciliation[];
  analysisVersion?: string;
  recordIssues?: { message: string; reference: Reference }[];
  activity: { date: string; text: string }[];
  intelligence?: CaseIntelligence;
  historicalIntelligence?: CaseIntelligence[];
}
export function attachIntelligence(
  c: CaseFile,
  intelligence: CaseIntelligence,
): CaseFile {
  return {
    ...c,
    intelligence,
    historicalIntelligence: [
      ...(c.historicalIntelligence ?? []),
      ...(c.intelligence ? [c.intelligence] : []),
    ],
  };
}
export function createCase(title: string, synthetic = false): CaseFile {
  return {
    id: crypto.randomUUID(),
    title,
    status: "active",
    synthetic,
    created: new Date().toISOString(),
    revision: crypto.randomUUID(),
    documents: [],
    findings: [],
    events: [],
    reconciliation: [],
    activity: [],
  };
}
export function recordActivity(c: CaseFile, text: string): CaseFile {
  return {
    ...c,
    revision: crypto.randomUUID(),
    activity: [{ date: new Date().toISOString(), text }, ...c.activity].slice(
      0,
      100,
    ),
  };
}
export function appendDocuments(
  c: CaseFile,
  documents: EvidenceDocument[],
): CaseFile {
  return recordActivity(
    {
      ...c,
      documents: [...c.documents, ...documents],
      historicalFindings: [...(c.historicalFindings ?? []), ...c.findings],
      historicalEvents: [...(c.historicalEvents ?? []), ...c.events],
      findings: [],
      events: [],
      reconciliation: [],
      analysisVersion: undefined,
      recordIssues: [],
      intelligence: undefined,
      historicalIntelligence: [
        ...(c.historicalIntelligence ?? []),
        ...(c.intelligence ? [c.intelligence] : []),
      ],
    },
    `Imported ${documents.length} documents; prior findings and notes retained in history for renewed review`,
  );
}
export const aiClaimsSchema = z.object({
  claims: z
    .array(
      z.object({
        quote: z.string().min(1),
        interpretation: z.string().min(1).max(2000),
        domain: z.enum(["HR", "Legal", "Finance"]).optional(),
      }),
    )
    .max(20),
});
export function anchorClaims(raw: string, doc: EvidenceDocument): Finding[] {
  return aiClaimsSchema.parse(JSON.parse(raw)).claims.map((claim) => {
    const anchor = doc.anchors.find((a) => a.text.includes(claim.quote));
    return {
      id: crypto.randomUUID(),
      title: anchor
        ? "Source-linked AI interpretation"
        : "Unverified AI interpretation",
      body: sourceFindingBody(
        anchor
          ? [{ documentId: doc.id, anchorId: anchor.id, text: anchor.text }]
          : [],
      ),
      safetyVersion: SAFETY_VERSION,
      kind: "AI interpretation",
      domain: claim.domain ?? "HR",
      references: anchor
        ? [{ documentId: doc.id, anchorId: anchor.id, quote: anchor.text }]
        : [],
      review: "unresolved",
      notes: "",
    };
  });
}
export function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}
