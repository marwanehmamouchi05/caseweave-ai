import { describe, expect, it } from "vitest";
import Papa from "papaparse";
import { cleanCsv, profileCsv } from "./csv-analysis";
import { CSV_LIMITS } from "./csv-contract";
import { scanCsv } from "./csv-stream";

const controls = () => ({ signal: new AbortController().signal });

describe("local CSV workbench", () => {
  it("keeps UTF-8, escaped quotes and physical line numbers across read boundaries", async () => {
    const file = new Blob([
      '\uFEFFid,note\r\n1,"José,\r\nالعربية 🙂 and ""quotes"""\r2,second\n3,\uFEFFthird\r\n',
    ]);
    const rows: unknown[] = [];
    await scanCsv(
      file,
      (records) => {
        rows.push(...records);
      },
      controls().signal,
      undefined,
      2,
    );
    expect(rows).toEqual([
      { line: 1, cells: ["id", "note"] },
      { line: 2, cells: ["1", 'José,\r\nالعربية 🙂 and "quotes"'] },
      { line: 4, cells: ["2", "second"] },
      { line: 5, cells: ["3", "\uFEFFthird"] },
    ]);
  });

  it("counts quality issues, computes exact decimals and gives line-level examples", async () => {
    const file = new Blob([
      " ID ,Amount,amount,,caseweave_source_line\n",
      '001,0.1,," note ",original\n',
      ' 001 ,0.2,,"＝1+1",original\n',
      "002,-0.031,,-0.031,original\n",
      "003,N/A,,@text,original\n",
      "004,,,,original\n",
      ",,,,\n",
      "005,12\n",
    ]);
    const profile = await profileCsv(file, { key: 0, numeric: 1 }, controls());
    expect(profile.columns.map((col) => col.cleaned)).toEqual([
      "ID",
      "Amount",
      "amount_2",
      "column_4",
      "caseweave_source_line",
    ]);
    expect(profile).toMatchObject({
      headerLine: 1,
      sourceLineColumn: "caseweave_source_line_2",
      rows: 7,
      usable: 5,
      blank: 1,
      spaces: 2,
      formulas: 2,
      irregular: 1,
      irregularExamples: [{ line: 8, fields: 2 }],
      numeric: {
        count: 3,
        sum: "0.269",
        minimum: "-0.031",
        maximum: "0.2",
        mean: "0.08966667",
        missing: 1,
        skipped: 1,
      },
      key: {
        checked: 5,
        repeats: 1,
        outsideBudget: 0,
        examples: [{ firstLine: 2, line: 3 }],
      },
    });
    expect(profile.preview[0]).toEqual({
      line: 2,
      cells: ["001", "0.1", "", " note ", "original"],
    });

    await expect(
      cleanCsv(
        file,
        { trim: true, omitIrregular: false },
        profile,
        controls(),
        () => {},
      ),
    ).rejects.toThrow("permission to omit irregular records");

    const chunks: string[] = [];
    const receipt = await cleanCsv(
      file,
      { trim: true, omitIrregular: true },
      profile,
      controls(),
      (output) => {
        chunks.push(output);
      },
    );
    const exported = chunks.join("");
    expect(receipt).toMatchObject({
      outputRows: 5,
      blankRowsOmitted: 1,
      irregularRowsOmitted: 1,
      cellsTrimmed: 2,
      cellsProtected: 2,
      bytes: new TextEncoder().encode(exported).byteLength,
    });
    expect(
      Papa.parse<string[]>(exported, { skipEmptyLines: true }).data,
    ).toEqual([
      [
        "ID",
        "Amount",
        "amount_2",
        "column_4",
        "caseweave_source_line",
        "caseweave_source_line_2",
      ],
      ["001", "0.1", "", "note", "original", "2"],
      ["001", "0.2", "", "'＝1+1", "original", "3"],
      ["002", "-0.031", "", "-0.031", "original", "4"],
      ["003", "N/A", "", "'@text", "original", "5"],
      ["004", "", "", "", "original", "6"],
    ]);
  });

  it("names absent and duplicate headings without taking a later reserved name", async () => {
    const file = new Blob(["\n,,column_1,A,a,a_2\n12,13,14,15,16,17\n"]);
    const profile = await profileCsv(file, {}, controls());
    expect(profile.headerLine).toBe(2);
    expect(profile.columns.map((col) => col.cleaned)).toEqual([
      "column_1_2",
      "column_2",
      "column_1",
      "A",
      "a_3",
      "a_2",
    ]);
    expect(profile.preview[0].line).toBe(3);
    const unnamed = await profileCsv(new Blob([",,\n1,2,3\n"]), {}, controls());
    expect(unnamed.columns.map((col) => col.cleaned)).toEqual([
      "column_1",
      "column_2",
      "column_3",
    ]);
  });

  it("normalizes risky headings and can preserve surrounding data spaces", async () => {
    const file = new Blob([
      '=heading,notes\n0001," \u200B  =1+2 "\n0002," French, český "\n',
    ]);
    const profile = await profileCsv(file, {}, controls());
    const output: string[] = [];
    await cleanCsv(
      file,
      { trim: false, omitIrregular: false },
      profile,
      controls(),
      (chunk) => {
        output.push(chunk);
      },
    );
    expect(
      Papa.parse<string[]>(output.join(""), { skipEmptyLines: true }).data,
    ).toEqual([
      ["'=heading", "notes", "caseweave_source_line"],
      ["0001", "' \u200B  =1+2 ", "2"],
      ["0002", " French, český ", "3"],
    ]);
  });

  it("rejects malformed quoting, invalid UTF-8 and oversize records early", async () => {
    await expect(
      profileCsv(new Blob(['a,b\n1,"unfinished']), {}, controls()),
    ).rejects.toThrow("line 2");
    await expect(
      profileCsv(new Blob(['a,b\n3,un"quoted']), {}, controls()),
    ).rejects.toThrow("line 2");
    await expect(
      profileCsv(new Blob([new Uint8Array([0xc3, 0x28])]), {}, controls()),
    ).rejects.toThrow("valid UTF-8");
    await expect(
      profileCsv(new Blob([",".repeat(CSV_LIMITS.columns)]), {}, controls()),
    ).rejects.toThrow("exceeds 128 columns");
    await expect(
      profileCsv(
        new Blob(["id\n", "a".repeat(CSV_LIMITS.recordCharacters + 1)]),
        {},
        controls(),
      ),
    ).rejects.toThrow("line 2");
    await expect(profileCsv(new Blob([]), {}, controls())).rejects.toThrow(
      "header and data",
    );
  });

  it("stops before the next chunk after cancellation", async () => {
    const controller = new AbortController();
    let batches = 0;
    await expect(
      scanCsv(
        new Blob(["a,b\n".repeat(20)]),
        () => {
          batches++;
        },
        controller.signal,
        () => controller.abort(),
        8,
      ),
    ).rejects.toMatchObject({ name: "AbortError" });
    expect(batches).toBe(1);
  });
});
