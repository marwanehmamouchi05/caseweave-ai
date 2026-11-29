import "fake-indexeddb/auto";
import { describe, expect, it, vi } from "vitest";
import { loadExample } from "./demo";
import {
  allowedFiles,
  approvedFile,
  calculateBilling,
  firmDb,
  fresh,
  generateBlueprint,
  runPrivateTask,
  saveWorkspace,
} from "./model";
import type { InferenceAdapter } from "../ai/firebase";

describe("Firmweave workspace", () => {
  it("activates six separately scoped departments and prevents access escalation via caller state", async () => {
    const { space, suggestions } = await loadExample();
    space.assistants = suggestions;
    const legal = suggestions[0];
    const finance = suggestions[1];
    const restricted = allowedFiles(space, legal).find(
      (file) => file.scope === "Legal",
    )!;
    const privilegedCopy = { ...finance, files: [restricted.id] };
    expect(approvedFile(space, privilegedCopy, restricted.id)).toBeUndefined();
    expect(approvedFile(space, legal, restricted.id)?.name).toBe(
      "Supply agreement.txt",
    );
    expect(
      allowedFiles(space, privilegedCopy).map((file) => file.scope),
    ).toEqual(["Company", "Finance"]);
    expect(suggestions).toHaveLength(6);
    expect(allowedFiles(space, { ...finance, id: "unpublished" })).toEqual([]);
  });

  it("dispatches approved text only through the private route and validates returned citations", async () => {
    const { space, suggestions } = await loadExample();
    space.assistants = suggestions;
    const hr = suggestions.find((item) => item.name === "HR")!;
    const run = vi.fn<InferenceAdapter["run"]>().mockResolvedValue({
      text: '{"findings":[{"text":"Ask the team lead five working days ahead.","cites":[1]}]}',
      source: "on_device",
    });
    const result = await runPrivateTask(
      space,
      hr,
      "planned leave",
      { run },
      new AbortController().signal,
    );
    const [mode, prompt] = run.mock.calls[0];
    expect(mode).toBe("local");
    expect(prompt).toContain("five working days");
    expect(prompt).not.toContain("1,000 replacement units");
    expect(result.citations[0].name).toBe("People handbook.txt");
    run.mockResolvedValue({
      text: '{"findings":[{"text":"Unverified","cites":[99]}]}',
      source: "on_device",
    });
    await expect(
      runPrivateTask(
        space,
        hr,
        "planned leave",
        { run },
        new AbortController().signal,
      ),
    ).rejects.toThrow("invalid citation");
    run.mockResolvedValue({ text: '{"findings":[]}', source: "in_cloud" });
    await expect(
      runPrivateTask(
        space,
        hr,
        "planned leave",
        { run },
        new AbortController().signal,
      ),
    ).rejects.toThrow("confirm on-device");
  });

  it("keeps restricted sample documents out of Blueprint generation", async () => {
    const { space } = await loadExample();
    const run = vi.fn<InferenceAdapter["run"]>().mockResolvedValue({
      text: '{"summary":"Draft","assistants":[{"name":"Finance","tool":"Billing dashboard"}]}',
      source: "on_device",
    });
    const result = await generateBlueprint(
      space,
      { run },
      new AbortController().signal,
    );
    expect(run.mock.calls[0][0]).toBe("local");
    expect(run.mock.calls[0][1]).not.toContain("1,000 replacement units");
    expect(result.proposal.assistants[0]).toEqual({
      name: "Finance",
      tool: "Billing dashboard",
    });
  });

  it("reconciles all billing rows and holds malformed rows for correction", async () => {
    const { space } = await loadExample();
    const file = space.files.find((item) => item.type === "csv")!;
    const mapping = { date: "date", billed: "billed", paid: "collected" };
    const data = calculateBilling(file, mapping);
    expect(data).toMatchObject({
      billed: "280000",
      paid: "187000",
      outstanding: "93000",
    });
    expect(data.months).toEqual([
      { month: "2026-01", billed: "90000", paid: "60000" },
      { month: "2026-02", billed: "95000", paid: "63000" },
      { month: "2026-03", billed: "95000", paid: "64000" },
    ]);
    expect(data.rows.map((row) => row.line)).toEqual([2, 3, 4, 5, 6, 7]);
    const bad = {
      ...file,
      anchors: [
        {
          ...file.anchors[0],
          text: '{"date":"2026-02-30","billed":"40","collected":"20"}',
        },
      ],
    };
    expect(() => calculateBilling(bad, mapping)).toThrow("line 2");
  });

  it("rejects stale writes and keeps approved work from concurrent edits", async () => {
    await firmDb.spaces.clear();
    const initial = await saveWorkspace(fresh(), undefined);
    const current = await saveWorkspace(
      { ...initial, company: "Approved" },
      initial.revision,
    );
    await expect(
      saveWorkspace({ ...initial, company: "Stale" }, initial.revision),
    ).rejects.toThrow("another tab");
    expect((await firmDb.spaces.get("workspace"))?.revision).toBe(
      current.revision,
    );
  });
});
