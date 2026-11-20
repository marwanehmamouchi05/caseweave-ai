import Dexie, { type Table } from "dexie";
import type { CaseFile } from "./domain";
class CaseDatabase extends Dexie {
  cases!: Table<CaseFile, string>;
  constructor() {
    super("caseweave-local");
    this.version(1).stores({ cases: "id,status,created" });
  }
}
export const db = new CaseDatabase();
export async function updateCase(
  id: string,
  change: (current: CaseFile) => CaseFile,
) {
  await db.transaction("rw", db.cases, async () => {
    const current = await db.cases.get(id);
    if (!current)
      throw new Error(
        "This case has been deleted. Your change could not be saved.",
      );
    const updated = change(current);
    if (updated !== current) await db.cases.put(updated);
  });
}
export async function commitIfCurrent(c: CaseFile, expectedRevision: string) {
  await db.transaction("rw", db.cases, async () => {
    const current = await db.cases.get(c.id);
    if (!current || current.revision !== expectedRevision)
      throw new Error(
        "The case changed or was deleted while processing. Completed analysis was not saved. Run the operation again for the current evidence.",
      );
    await db.cases.put(c);
  });
}
export async function deleteCase(id: string) {
  await db.transaction("rw", db.cases, async () => {
    await db.cases.delete(id);
  });
}
