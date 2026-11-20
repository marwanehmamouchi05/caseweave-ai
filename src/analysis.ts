import Decimal from "decimal.js";
import type { CaseFile, Finding, Reference, Reconciliation } from "./domain";
import { recordActivity, validDate } from "./domain";
import {
  groundSource,
  RECORD_CHECK_VERSION,
  SAFETY_VERSION,
  sourceKey,
} from "./evidence-safety";
const HoursDecimal = Decimal.clone({
  precision: 40,
  toExpNeg: -40,
  toExpPos: 40,
});
const normalize = (s: string) => s.trim().toLowerCase();
type RecordType = "timesheet" | "payroll";
interface PayGroup {
  employee: string;
  period: string;
  recorded: Decimal;
  paid: Decimal;
  references: Reference[];
  warnings: string[];
  counts: Record<RecordType, number>;
  seen: Map<string, string>;
}
export function analyze(c: CaseFile): CaseFile {
  const findings: Finding[] = [];
  const events: CaseFile["events"] = [];
  const groups = new Map<string, PayGroup>();
  const recordIds = new Map<string, { group: PayGroup; location: string }>();
  const recordIssues: NonNullable<CaseFile["recordIssues"]> = [];
  const add = (
    title: string,
    body: string,
    domain: Finding["domain"],
    kind: Finding["kind"],
    references: Reference[],
    calculationVersion?: string,
  ) =>
    findings.push({
      id: crypto.randomUUID(),
      safetyVersion: SAFETY_VERSION,
      calculationVersion,
      originKey: JSON.stringify([domain, title, references.map(sourceKey)]),
      title,
      body,
      domain,
      kind,
      references,
      review: "unresolved",
      notes: "",
    });
  for (const d of c.documents)
    for (const a of d.anchors) {
      const ref = { documentId: d.id, anchorId: a.id };
      if (d.type === "csv") {
        const row = JSON.parse(a.text) as Record<string, string>;
        // Generic CSVs remain source evidence. A malformed row within the
        // reconciliation schema must never disappear from the calculation.
        const type = normalize(row.record_type ?? "");
        const hasLedgerColumns =
          "record_type" in row &&
          "employee_id" in row &&
          "period" in row &&
          "overtime_hours" in row;
        if (!hasLedgerColumns && type !== "timesheet" && type !== "payroll")
          continue;
        const location = `${d.name}, line ${a.row ?? "unknown"}`;
        if (
          !row.employee_id?.trim() ||
          !/^\d{4}-\d{2}$/.test(row.period ?? "") ||
          Number(row.period.slice(5)) < 1 ||
          Number(row.period.slice(5)) > 12
        ) {
          recordIssues.push({
            message: `${location} has a missing employee ID or invalid payroll period. Its hours cannot be assigned to a comparison.`,
            reference: ref,
          });
          continue;
        }
        const key = JSON.stringify([normalize(row.employee_id), row.period]);
        const g = groups.get(key) ?? {
          employee: row.employee_id.trim(),
          period: row.period,
          recorded: new HoursDecimal(0),
          paid: new HoursDecimal(0),
          references: [],
          warnings: [],
          counts: { timesheet: 0, payroll: 0 },
          seen: new Map<string, string>(),
        };
        groups.set(key, g);
        g.references.push(ref);
        if (type !== "timesheet" && type !== "payroll") {
          g.warnings.push(
            `${location} must identify a timesheet or payroll record.`,
          );
          continue;
        }
        const recordId = normalize(row.record_id ?? "");
        if (recordId) {
          const idKey = JSON.stringify([type, recordId]);
          const prior = recordIds.get(idKey);
          if (prior) {
            const warning = `Repeated ${type} record ID at ${prior.location} and ${location}. Check which version belongs in the ledger.`;
            prior.group.warnings.push(warning);
            if (prior.group !== g) g.warnings.push(warning);
          } else recordIds.set(idKey, { group: g, location });
        }
        const units = [row.overtime_unit, row.unit].map((value) =>
          normalize(value ?? ""),
        );
        if (
          units.some(
            (unit) =>
              unit && !["h", "hr", "hrs", "hour", "hours"].includes(unit),
          )
        ) {
          g.warnings.push(
            `${location} declares a unit other than hours. Convert and confirm the source before reconciling.`,
          );
          continue;
        }
        if (!/^\d{1,12}(\.\d{1,4})?$/.test(row.overtime_hours ?? "")) {
          g.warnings.push(
            `${location} needs nonnegative overtime hours with up to four decimal places.`,
          );
          continue;
        }
        const fingerprint = JSON.stringify([
          type,
          normalize(row.employee_id),
          row.period,
          row.date ?? "",
          new HoursDecimal(row.overtime_hours).toString(),
        ]);
        const earlierId = g.seen.get(fingerprint);
        if (earlierId !== undefined && (!earlierId || !recordId))
          g.warnings.push(
            `Possible duplicate at ${location}. The matching rows remain in the supplied total for review.`,
          );
        if (earlierId === undefined || !recordId)
          g.seen.set(fingerprint, recordId);
        g.counts[type]++;
        g[type === "timesheet" ? "recorded" : "paid"] = g[
          type === "timesheet" ? "recorded" : "paid"
        ].plus(row.overtime_hours);
        if (row.date?.trim()) {
          if (!validDate(row.date)) {
            g.warnings.push(
              `${location} needs a valid date in YYYY-MM-DD format.`,
            );
            continue;
          }
          if (type === "timesheet" && row.date.slice(0, 7) !== row.period)
            g.warnings.push(
              `Timesheet date ${row.date} falls outside its labelled period ${row.period}; period alignment needs review.`,
            );
          events.push({
            id: crypto.randomUUID(),
            originDate: row.date,
            date: row.date,
            title: `${type === "timesheet" ? "Timesheet" : "Payroll"} row lists ${row.overtime_hours} overtime hours for ID ${row.employee_id.trim()}.`,
            reference: ref,
            review: "unresolved",
          });
        }
      } else {
        if (/\bovertime\b/i.test(a.text)) {
          const provision = /^\s*(clause\s+\d+|overtime policy\s*:)/i.test(
            a.text,
          );
          const context = groundSource(d, a.id, a.text)?.context ?? [];
          add(
            provision
              ? "Overtime provision for review"
              : "Overtime statement for review",
            context.map((p) => p.text).join("\n\n"),
            provision ? "Legal" : "HR",
            "documentary",
            [
              ref,
              ...context
                .filter((p) => p.anchorId !== a.id)
                .map((p) => ({
                  documentId: p.documentId,
                  anchorId: p.anchorId,
                })),
            ],
          );
        }
        for (const mention of new Set(
          a.text.match(/\b\d{4}-\d{2}-\d{2}\b/g) ?? [],
        ))
          if (validDate(mention))
            events.push({
              id: crypto.randomUUID(),
              originDate: mention,
              date: mention,
              title: a.text,
              reference: ref,
              review: "unresolved",
            });
      }
    }
  const legal = findings.filter((f) => f.domain === "Legal");
  const hr = findings.filter((f) => f.domain === "HR");
  const reconciliation: Reconciliation[] = [...groups.values()].map((g) => {
    if (!g.counts.timesheet)
      g.warnings.push(
        "Missing timesheet records; absence is not evidence of zero hours.",
      );
    if (!g.counts.payroll)
      g.warnings.push(
        "Missing payroll records; absence is not evidence of zero hours.",
      );
    if (recordIssues.length)
      g.warnings.push(
        "Review unassigned payroll or timesheet rows before relying on any difference.",
      );
    const withheld = g.warnings.length > 0;
    const result: Reconciliation = {
      status: withheld ? "withheld" : "calculated",
      employee: g.employee,
      period: g.period,
      recorded: g.counts.timesheet ? g.recorded.toString() : "Not supplied",
      paid: g.counts.payroll ? g.paid.toString() : "Not supplied",
      difference: withheld ? "" : g.recorded.minus(g.paid).toString(),
      references: g.references,
      warnings: g.warnings,
    };
    add(
      "Overtime reconciliation",
      withheld
        ? `Difference withheld for ID ${g.employee} in ${g.period}. Check the cited rows and the warnings in Financial reconciliation.`
        : `${result.recorded} recorded − ${result.paid} paid = ${result.difference} hours in the supplied records for ID ${g.employee} in ${g.period}. Check identity, record completeness, approval and rates separately.`,
      "Finance",
      "calculation",
      g.references,
      RECORD_CHECK_VERSION,
    );
    if (!withheld && legal.length && hr.length)
      add(
        "Cross-domain review question",
        "Do the cited accounts and provisions concern the same employee ID and period as these payroll records? Review the complete sources and request approval and rate records where relevant.",
        "Connected",
        "documentary",
        [
          ...new Map(
            [
              ...g.references,
              ...hr.flatMap((f) => f.references),
              ...legal.flatMap((f) => f.references),
            ].map((r) => [sourceKey(r), r]),
          ).values(),
        ],
        RECORD_CHECK_VERSION,
      );
    return result;
  });
  // Re-running analysis preserves the review history of unchanged derived findings.
  const matched = new Set<string>();
  const retained = findings.map((f) => {
    const old = c.findings.find(
      (o) =>
        o.originKey === f.originKey ||
        (o.kind === f.kind &&
          o.title === f.title &&
          o.references[0] &&
          f.references[0] &&
          sourceKey(o.references[0]) === sourceKey(f.references[0])),
    );
    if (!old) return f;
    if (
      old.originKey === f.originKey &&
      old.calculationVersion === f.calculationVersion
    ) {
      matched.add(old.id);
      return old;
    }
    // Older or changed results keep their prior review in history.
    return { ...f, notes: old.notes };
  });
  const retainedEvents = events.map(
    (e) =>
      c.events.find(
        (old) =>
          old.reference.documentId === e.reference.documentId &&
          old.reference.anchorId === e.reference.anchorId &&
          (old.originDate ?? old.date) === e.originDate,
      ) ?? e,
  );
  const investigatorEntries = c.findings.filter(
    (f) =>
      f.kind === "AI interpretation" ||
      f.originKey?.startsWith("manual-source:"),
  );
  for (const finding of investigatorEntries) matched.add(finding.id);
  return recordActivity(
    {
      ...c,
      findings: [...retained, ...investigatorEntries],
      events: retainedEvents.sort((a, b) => a.date.localeCompare(b.date)),
      reconciliation,
      analysisVersion: RECORD_CHECK_VERSION,
      recordIssues,
      historicalFindings: [
        ...(c.historicalFindings ?? []),
        ...c.findings.filter((f) => !matched.has(f.id)),
      ],
    },
    "Completed deterministic evidence analysis",
  );
}
