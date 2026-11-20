import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import { analyze } from "./analysis";
import { anchorClaims, createCase, validDate, appendDocuments } from "./domain";
import { demoCase } from "./demo";
import { csvRows, csvRecords, parseFile, textAnchors } from "./parsing";
import { PrivacyGateway, buildPayload, safeTasks } from "./ai/privacy";
import { toolViews, viewHelp, workflowViews, type Page } from "./workspace";
import { pdfCanRepresent, reportText } from "./reporting";
describe("Evidence and payroll", () => {
  it("reconciles the actual six demo documents and links all three domains", async () => {
    const expected = JSON.parse(
      readFileSync(
        new URL("../fixtures/expected-demo.json", import.meta.url),
        "utf8",
      ),
    );
    const c = analyze(await demoCase());
    expect(c.documents).toHaveLength(expected.documentCount);
    expect(c.reconciliation[0]).toMatchObject({
      recorded: expected.recordedHours,
      paid: expected.paidHours,
      difference: expected.differenceHours,
    });
    expect(c.findings.some((f) => f.domain === "Connected")).toBe(true);
    for (const f of c.findings)
      for (const r of f.references)
        expect(
          c.documents
            .find((d) => d.id === r.documentId)
            ?.anchors.some((a) => a.id === r.anchorId),
        ).toBe(true);
    expect(c.events.some((e) => e.date === "2026-10-08")).toBe(true);
    expect(c.findings.every((f) => f.review === "unresolved")).toBe(true);
    expect(reportText(c)).toContain("20 hours");
    expect(reportText(c)).toContain("employment-agreement.txt");
  });
  it("uses exact decimal sums and groups identifiers by normalized employee and month", async () => {
    const c = createCase("Decimals");
    c.documents = [
      await parseFile(
        new File(
          [
            "record_type,employee_id,period,overtime_hours\ntimesheet, X ,2026-09,0.1\ntimesheet,x,2026-09,0.2\npayroll,X,2026-09,0.1\npayroll,Y,2026-09,3",
          ],
          "data.csv",
        ),
      ),
    ];
    const result = analyze(c);
    expect(result.reconciliation[0].difference).toBe("0.2");
    expect(result.reconciliation[1].warnings.join()).toContain(
      "Missing timesheet",
    );
  });
  it("flags duplicate rows and withholds differences with unassigned input", async () => {
    const c = createCase("Duplicates");
    c.documents = [
      await parseFile(
        new File(
          [
            "record_type,employee_id,period,overtime_hours\ntimesheet,X,2026-09,2\ntimesheet,X,2026-09,2",
          ],
          "data.csv",
        ),
      ),
    ];
    expect(analyze(c).reconciliation[0].warnings.join()).toContain("duplicate");
    c.documents[0].anchors[0].text =
      '{"record_type":"timesheet","employee_id":"X","period":"2026-13","overtime_hours":"-3"}';
    const result = analyze(c);
    expect(result.recordIssues?.[0].message).toContain(
      "invalid payroll period",
    );
    expect(result.reconciliation[0]).toMatchObject({
      status: "withheld",
      difference: "",
    });
  });
  it("maps text source ranges and rejects nonexistent dates", () => {
    const anchors = textAnchors("First\n\nThird", 3);
    expect(anchors[1]).toMatchObject({
      text: "Third",
      start: 7,
      end: 12,
      page: 3,
    });
    expect(validDate("2026-02-30")).toBe(false);
    expect(validDate("2024-02-29")).toBe(true);
  });
  it("normalizes quoted CSV headers and rejects malformed files", () => {
    expect(csvRows(' Employee ID ,Overtime Hours\n"A, B",2')[0]).toEqual({
      employee_id: "A, B",
      overtime_hours: "2",
    });
    expect(() => csvRows("a,b\n1,2,3")).toThrow("Malformed");
    expect(() => csvRows("a,a\n1,2")).toThrow("unique");
  });
  it("preserves physical CSV source lines across blank lines and multiline records", () => {
    const text = 'name,hours\n\n"A\nB",2\nC,3';
    const rows = csvRecords(text);
    expect(rows[0]).toMatchObject({
      row: 3,
      data: { name: "A\nB", hours: "2" },
    });
    expect(rows[1].row).toBe(5);
    expect(text.slice(rows[0].start, rows[0].end)).toBe(rows[0].raw);
  });
  it("rejects unsupported and empty files", async () => {
    await expect(parseFile(new File(["x"], "file.exe"))).rejects.toThrow(
      "Supported",
    );
    await expect(parseFile(new File([""], "empty.txt"))).rejects.toThrow(
      "no extractable",
    );
  });
  it("marks unmatched AI quotes unverified and rejects invalid output", async () => {
    const d = await parseFile(new File(["A documented claim."], "test.txt"));
    const findings = anchorClaims(
      '{"claims":[{"quote":"invented","interpretation":"Unverified"},{"quote":"documented claim","interpretation":"Source-linked"}]}',
      d,
    );
    expect(findings[0].references).toHaveLength(0);
    expect(findings[1].references).toHaveLength(1);
    expect(() => anchorClaims('{"claims":[{"quote":""}]}', d)).toThrow();
  });
  it("preserves prior review and notes on reanalysis", async () => {
    const c = analyze(await demoCase());
    c.findings[0].review = "verified";
    c.findings[0].notes = "Checked source";
    c.findings[0].body = "Investigator correction retained";
    c.events[0].date = "2026-01-02";
    c.events[0].title = "Corrected event";
    expect(analyze(c).findings[0]).toMatchObject({
      review: "verified",
      notes: "Checked source",
      body: "Investigator correction retained",
    });
    expect(analyze(c).events[0].title).toBe("Corrected event");
  });
  it("preserves human notes as explicitly historical when new evidence invalidates analysis", async () => {
    const c = analyze(await demoCase());
    c.findings[0].notes = "Investigator observation";
    c.findings[0].review = "verified";
    const imported = appendDocuments(c, [
      await parseFile(new File(["Additional evidence"], "extra.txt")),
    ]);
    expect(imported.findings).toEqual([]);
    expect(imported.historicalFindings?.[0].notes).toBe(
      "Investigator observation",
    );
    expect(imported.historicalEvents).toHaveLength(c.events.length);
    expect(reportText(imported)).toContain("superseded, not current");
  });
});
describe("Privacy gateway", () => {
  const setup = () => {
    const run = vi
      .fn()
      .mockResolvedValue({ text: "result", source: "ON_DEVICE" });
    return { run, gateway: new PrivacyGateway({ run }) };
  };
  it("routes confidential content ONLY to local and never retries on failure", async () => {
    const { run, gateway } = setup();
    run.mockRejectedValue(new Error("Unavailable"));
    await expect(
      gateway.local("confidential witness statement"),
    ).rejects.toThrow();
    expect(run).toHaveBeenCalledExactlyOnceWith(
      "local",
      "confidential witness statement",
      undefined,
    );
  });
  it("sends only the fixed public instructions for each page to hybrid help", async () => {
    const { run, gateway } = setup();
    const { signal } = new AbortController();
    for (const page of [...workflowViews, ...toolViews]) {
      await gateway.explainView(page, signal);
      expect(run).toHaveBeenLastCalledWith(
        "hybrid",
        [
          `Explain how to use the CaseWeave ${page} view in at most three short sentences for a new user.`,
          "Use only these public instructions. Keep button labels and their meaning. Return plain text.",
          ...viewHelp[page].steps,
        ].join("\n"),
        undefined,
        { signal, task: "page-help" },
      );
    }
    run.mockClear();
    for (const unknown of [
      "confidential case title",
      "constructor",
      "__proto__",
    ])
      expect(() => gateway.explainView(unknown as Page, signal)).toThrow(
        "fixed public instructions",
      );
    expect(run).not.toHaveBeenCalled();
  });
  it("denies unapproved payloads before adapter invocation", () => {
    const { run, gateway } = setup();
    expect(() =>
      gateway.cloud(buildPayload("35", "15", "20"), "r1", "none"),
    ).toThrow("authorization");
    expect(run).not.toHaveBeenCalled();
  });
  it("rejects withdrawn approval", () => {
    const { run, gateway } = setup();
    const p = buildPayload("35", "15", "20");
    const t = gateway.approve(p, "r1");
    gateway.reject(t);
    expect(() => gateway.cloud(p, "r1", t)).toThrow();
    expect(run).not.toHaveBeenCalled();
  });
  it("binds authorization to exact payload and revision and consumes it", async () => {
    const { run, gateway } = setup();
    const p = buildPayload("35", "15", "20");
    let t = gateway.approve(p, "r1");
    expect(() =>
      gateway.cloud(buildPayload("36", "15", "21"), "r1", t),
    ).toThrow();
    t = gateway.approve(p, "r1");
    expect(() => gateway.cloud(p, "r2", t)).toThrow();
    t = gateway.approve(p, "r1");
    await gateway.cloud(p, "r1", t);
    expect(run).toHaveBeenCalledExactlyOnceWith("cloud", p);
    expect(() => gateway.cloud(p, "r1", t)).toThrow();
  });
  it("constructs only allowlisted numerical fields; identifying text cannot enter", () => {
    const p = buildPayload("35", "15", "20");
    for (const term of [
      "Avery",
      "Rowan",
      "Northline",
      "CW-104",
      "employment-agreement",
    ])
      expect(p).not.toContain(term);
    expect(() => buildPayload("35 Avery Rowan", "15", "20")).toThrow();
    const { gateway } = setup();
    expect(() => gateway.approve('{"name":"Avery"}', "r")).toThrow();
  });
  it("hybrid receives only immutable generic prompts and rejects arbitrary text", async () => {
    const { run, gateway } = setup();
    await gateway.hybrid("overtime");
    expect(run).toHaveBeenCalledExactlyOnceWith(
      "hybrid",
      safeTasks.overtime,
      undefined,
    );
    expect(() => gateway.hybrid("confidential" as "overtime")).toThrow();
  });
  it("does not log protected input on adapter failure", async () => {
    const log = vi.spyOn(console, "log"),
      error = vi.spyOn(console, "error");
    const { run, gateway } = setup();
    run.mockRejectedValue(new Error("Failure"));
    await gateway.local("PRIVATE-CANARY").catch(() => {});
    expect(log).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });
});

it("withholds differences for missing, duplicate, differently scoped and misdated records", async () => {
  const make = async (rows: string) =>
    analyze({
      ...createCase("Financial scope"),
      documents: [
        await parseFile(
          new File(
            ["record_type,employee_id,period,date,overtime_hours\n" + rows],
            "rows.csv",
          ),
        ),
      ],
    });
  for (const rows of [
    "timesheet,A,2026-09,2026-09-01,10",
    "timesheet,A,2026-09,2026-09-01,10\npayroll,B,2026-09,2026-09-30,15",
    "timesheet,A,2026-09,2026-09-01,10\npayroll,A,2026-10,2026-10-31,15",
    "timesheet,A,2026-09,2026-10-01,10\npayroll,A,2026-09,2026-09-30,15",
    "timesheet,A,2026-09,2026-09-01,10\ntimesheet,A,2026-09,2026-09-01,10\npayroll,A,2026-09,2026-09-30,15",
  ]) {
    const c = await make(rows);
    expect(
      c.reconciliation.every(
        (r) => r.status === "withheld" && r.difference === "",
      ),
    ).toBe(true);
    expect(reportText(c)).toContain("difference withheld");
    expect(
      c.findings
        .filter((f) => f.kind === "calculation")
        .every((f) => f.body.includes("withheld")),
    ).toBe(true);
  }
  const zero = await make(
    "timesheet,A,2026-09,2026-09-01,10\npayroll,A,2026-09,2026-10-01,0",
  );
  expect(zero.reconciliation[0]).toMatchObject({
    status: "calculated",
    paid: "0",
    difference: "10",
  });
});
it("preserves exact accepted decimal precision and rejects inconsistent disclosure arithmetic", async () => {
  const c = analyze({
    ...createCase("Exact decimal"),
    documents: [
      await parseFile(
        new File(
          [
            "record_type,employee_id,period,overtime_hours\ntimesheet,A,2026-09,999999999999.9999\ntimesheet,A,2026-09,0.0001\npayroll,A,2026-09,0.0001",
          ],
          "hours.csv",
        ),
      ),
    ],
  });
  expect(c.reconciliation[0].recorded).toBe("1000000000000");
  expect(c.reconciliation[0].difference).toBe("999999999999.9999");
  expect(() => buildPayload("35", "15", "999")).toThrow();
  expect(() =>
    new PrivacyGateway({ run: vi.fn() }).approve(
      JSON.stringify({
        purpose: "Suggest neutral next investigative steps",
        recordedHours: "35",
        paidHours: "15",
        differenceHours: "999",
      }),
      "r",
    ),
  ).toThrow();
});

it("withholds legacy model summaries from reports and preserves only sourced context", async () => {
  const c = createCase("Legacy safety");
  c.documents = [
    await parseFile(
      new File(
        ["Mira denies approving the payment. An exception requires review."],
        "source.txt",
      ),
    ),
  ];
  c.findings = [
    {
      id: "legacy",
      title: "MANAGER_IS_GUILTY",
      body: "MANAGER_IS_GUILTY",
      kind: "AI interpretation",
      domain: "HR",
      references: [
        {
          documentId: c.documents[0].id,
          anchorId: c.documents[0].anchors[0].id,
        },
      ],
      review: "unresolved",
      notes: "",
    },
  ];
  c.intelligence = {
    version: "evidence-review-v2",
    generatedAt: new Date().toISOString(),
    status: "complete",
    documents: [],
    comparisons: [],
    warnings: ["MANAGER_IS_GUILTY"],
  };
  expect(reportText(c)).not.toContain("MANAGER_IS_GUILTY");
  expect(reportText(c)).toContain("Mira denies approving the payment.");
  const [finding] = anchorClaims(
    JSON.stringify({
      claims: [
        {
          quote: "Mira denies approving the payment.",
          interpretation: "MANAGER_IS_GUILTY",
        },
      ],
    }),
    c.documents[0],
  );
  expect(finding.body).not.toContain("MANAGER_IS_GUILTY");
  expect(finding.body).toContain("exception");
});

it("detects equivalent duplicate records despite case, numeric formatting or extra columns", async () => {
  const c = analyze({
    ...createCase("Canonical duplicates"),
    documents: [
      await parseFile(
        new File(
          [
            "record_type,employee_id,period,date,overtime_hours,note\ntimesheet,A,2026-09,2026-09-01,2,first\nTIMESHEET,a,2026-09,2026-09-01,2.0000,second\npayroll,A,2026-09,2026-09-30,1,paid",
          ],
          "dups.csv",
        ),
      ),
    ],
  });
  expect(c.reconciliation[0].status).toBe("withheld");
  expect(c.reconciliation[0].warnings.join()).toContain("duplicate");
  expect(c.reconciliation[0].difference).toBe("");
});

it("accepting a protected legacy finding cannot resurrect a withheld model assertion", async () => {
  const { applyFindingReview } = await import("./evidence-safety");
  const c = createCase("Review migration");
  c.documents = [
    await parseFile(new File(["The witness denies approval."], "source.txt")),
  ];
  const f = {
    id: "old",
    kind: "AI interpretation" as const,
    domain: "HR" as const,
    title: "BAD_LEGACY_ASSERTION",
    body: "BAD_LEGACY_ASSERTION",
    references: [
      { documentId: c.documents[0].id, anchorId: c.documents[0].anchors[0].id },
    ],
    review: "verified" as const,
    statementStatus: "verified" as const,
    notes: "Preserved investigator observation",
  };
  expect(reportText({ ...c, findings: [f] })).not.toContain(
    "BAD_LEGACY_ASSERTION",
  );
  expect(reportText({ ...c, findings: [f] })).toContain(
    "review: unresolved; statement status: unresolved",
  );
  const accepted = applyFindingReview(f, c, { review: "accepted" });
  expect(accepted.body).not.toContain("BAD_LEGACY_ASSERTION");
  expect(accepted.body).toContain("denies approval");
  expect(accepted.legacyProposal?.body).toBe("BAD_LEGACY_ASSERTION");
  expect(accepted.legacyProposal?.review).toBe("verified");
  expect(accepted.notes).toBe("Preserved investigator observation");
  expect(reportText({ ...c, findings: [accepted] })).not.toContain(
    "BAD_LEGACY_ASSERTION",
  );
});

it("withholds both scopes when a record ID is reused with different hours and employee periods", async () => {
  const docs = await Promise.all(
    [
      [
        "export-a.csv",
        "timesheet,EMP-1,2026-09,2026-09-12,4.25,Shift-11,hours\npayroll,EMP-1,2026-09,2026-10-02,2,Shift-11,h",
      ],
      [
        "export-b.csv",
        "timesheet,EMP-2,2026-10,2026-10-12,6,shift-11,hrs\npayroll,EMP-2,2026-10,2026-11-02,2,Pay-12,hours",
      ],
      [
        "export-c.csv",
        "timesheet,EMP-3,2026-10,2026-10-12,1.125,T-13,hours\npayroll,EMP-3,2026-10,2026-11-03,2,P-13,h",
      ],
    ].map(([name, rows]) =>
      parseFile(
        new File(
          [
            "record_type,employee_id,period,date,overtime_hours,record_id,unit\n" +
              rows,
          ],
          name,
        ),
      ),
    ),
  );
  const result = analyze({
    ...createCase("Corrected rollups"),
    documents: docs,
  });
  expect(
    result.reconciliation.map((r) => [r.employee, r.status, r.difference]),
  ).toEqual([
    ["EMP-1", "withheld", ""],
    ["EMP-2", "withheld", ""],
    ["EMP-3", "calculated", "-0.875"],
  ]);
  expect(reportText(result)).toContain(
    "export-a.csv, line 2 and export-b.csv, line 2",
  );
});

it("surfaces unexpected record types and incompatible units without withholding an unrelated valid zero", async () => {
  const result = analyze({
    ...createCase("Units and scope"),
    documents: [
      await parseFile(
        new File(
          [
            "record_type,employee_id,period,overtime_hours,overtime_unit\ntimesheet,A,2026-10,30,minutes\npayroll,A,2026-10,30,hours\npayrol,A,2026-10,1,hours\ntimesheet,B,2026-10,0,hours\npayroll,B,2026-10,0,hours",
          ],
          "ledger.csv",
        ),
      ),
    ],
  });
  expect(result.reconciliation[0]).toMatchObject({
    status: "withheld",
    recorded: "Not supplied",
    paid: "30",
  });
  expect(result.reconciliation[0].warnings.join(" ")).toMatch(
    /unit other than hours.*identify a timesheet/,
  );
  expect(result.reconciliation[1]).toMatchObject({
    difference: "0",
    recorded: "0",
    paid: "0",
    status: "calculated",
  });
});

it("keeps adjacent denial and effective-date language with a documentary lead", async () => {
  const document = await parseFile(
    new File(
      [
        "This draft applies from 2027-02-01.\r\nClause 12: overtime requires supervisor sign-off.\r\nExceptions apply retroactively only if written in the final addendum. The supervisor denies signing it.",
      ],
      "draft.txt",
    ),
  );
  const result = analyze({
    ...createCase("Policy dates"),
    documents: [document],
  });
  expect(result.findings[0].body).toContain("denies signing it");
  expect(result.findings[0].body).toContain("applies from 2027-02-01");
  expect(result.findings[0].references).toHaveLength(3);
  expect(result.findings[0].review).toBe("unresolved");
});

it("keeps literal offsets for BOM and CR-only CSVs and rejects invalid UTF-8", async () => {
  const text = '\uFEFFname,hours\r"Name\rWith break",2\rSecond,4';
  const rows = csvRecords(text);
  expect(rows.map((r) => r.row)).toEqual([2, 4]);
  expect(rows.map((r) => text.slice(r.start, r.end))).toEqual([
    '"Name\rWith break",2\r',
    "Second,4",
  ]);
  await expect(
    parseFile(new File([new Uint8Array([0xe9, 0x0a])], "encoded.txt")),
  ).rejects.toThrow("UTF-8");
});

it("keeps source wording available when the report PDF font cannot represent it", () => {
  expect(pdfCanRepresent("Clause 8 — Congé · 20 h")).toBe(true);
  const c = createCase("Congé d’équipe – إفادة الموظف");
  expect(reportText(c)).toContain("إفادة الموظف");
  expect(pdfCanRepresent(reportText(c))).toBe(false);
});
