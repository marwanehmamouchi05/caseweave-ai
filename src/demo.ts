import { createCase } from "./domain";
import { parseFile } from "./parsing";
export const demoFiles = [
  [
    "employee-complaint.txt",
    "Synthetic demonstration record. All people and organizations are fictional.\nOn 2026-10-08, Avery Rowan reported that 35 overtime hours were worked in September 2026, but only 15 were paid.\nThe employee states that verbal approval was given. This allegation requires verification.",
  ],
  [
    "employment-agreement.txt",
    "Synthetic employment agreement: Avery Rowan, employee CW-104, at Northline Studio (fictional).\nClause 8 — Overtime compensation: approved overtime is eligible for compensation. The applicable rate is defined in a separate rate schedule.\nSigned 2026-01-12. The rate schedule is not included.",
  ],
  [
    "overtime-policy.txt",
    "Synthetic Northline Studio policy.\nOvertime policy: prior written approval is required for overtime processing. Verbal approval alone may require retrospective written confirmation.\nEffective 2026-01-01. No statutory conclusion is made by this policy.",
  ],
  [
    "timesheet.csv",
    "record_type,employee_id,period,date,overtime_hours\ntimesheet,CW-104,2026-09,2026-09-08,12.5\ntimesheet,CW-104,2026-09,2026-09-17,10\ntimesheet,CW-104,2026-09,2026-09-25,12.5",
  ],
  [
    "payroll.csv",
    "record_type,employee_id,period,date,overtime_hours\npayroll,CW-104,2026-09,2026-09-30,15",
  ],
  [
    "manager-response.txt",
    "Synthetic manager response.\nOn 2026-10-10, the manager stated: I recall discussing overtime, but written approval is not in the supplied file.\nThis may explain the approval discrepancy; request the approval record and the applicable rate schedule.",
  ],
] as const;
export async function demoCase() {
  const c = createCase("Case 001 — Overtime Payment Discrepancy", true);
  c.documents = await Promise.all(
    demoFiles.map(([name, text]) => parseFile(new File([text], name))),
  );
  return c;
}
