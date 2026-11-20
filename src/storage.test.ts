import "fake-indexeddb/auto";
import { afterEach, describe, it, expect } from "vitest";
import { db, commitIfCurrent, deleteCase } from "./storage";
import { createCase, recordActivity } from "./domain";
afterEach(async () => {
  await db.cases.clear();
});
describe("transactional case storage", () => {
  it("removes all nested evidence and refuses to resurrect a deleted case", async () => {
    const c = createCase("Deletion test");
    c.documents = [
      {
        id: "document",
        name: "private.txt",
        type: "txt",
        anchors: [{ id: "source", text: "PRIVATE-CANARY", start: 0, end: 14 }],
      },
    ];
    await db.cases.put(c);
    await deleteCase(c.id);
    expect(await db.cases.get(c.id)).toBeUndefined();
    await expect(
      commitIfCurrent(recordActivity(c, "Late analysis"), c.revision),
    ).rejects.toThrow("deleted");
    expect(await db.cases.toArray()).toEqual([]);
  });
  it("rejects stale analysis after a human edit and accepts a current revision", async () => {
    const c = createCase("Revision test");
    await db.cases.put(c);
    const edited = recordActivity(
      { ...c, title: "Human correction" },
      "Corrected title",
    );
    await db.cases.put(edited);
    await expect(
      commitIfCurrent({ ...c, title: "Stale" }, c.revision),
    ).rejects.toThrow("changed");
    expect((await db.cases.get(c.id))?.title).toBe("Human correction");
    await commitIfCurrent(
      recordActivity({ ...edited, status: "archived" }, "Archived"),
      edited.revision,
    );
    expect((await db.cases.get(c.id))?.status).toBe("archived");
  });
});
