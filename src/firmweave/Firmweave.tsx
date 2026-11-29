import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowRight,
  Building2,
  Blocks,
  ChartNoAxesCombined,
  CircleHelp,
  ClipboardList,
  FilePlus2,
  Files,
  House,
  Handshake,
  Layers3,
  LockKeyhole,
  Monitor,
  Scale,
  ShieldCheck,
  Sparkles,
  UsersRound,
} from "lucide-react";
import {
  configured,
  deviceAvailability,
  firebaseAdapter,
  prepareDeviceModel,
} from "../ai/firebase";
import { parseFile } from "../parsing";
import { loadExample } from "./demo";
import {
  allowedFiles,
  approvedFile,
  buildTimeline,
  calculateBilling,
  firmDb,
  fresh,
  generateBlueprint,
  publicPrompt,
  runPrivateTask,
  saveWorkspace,
  searchSources,
  sourceReview,
  tools,
  withActivity,
  type Assistant,
  type Billing,
  type Citation,
  type Knowledge,
  type Work,
  type Workspace,
} from "./model";
import {
  BillingForm,
  BillingRows,
  Dashboard,
  Sources,
  WorkResult,
  suggestColumns,
  type ColumnMapping,
} from "./Results";

const pages = [
  ["Home", House],
  ["Weave", Sparkles],
  ["Departments", Layers3],
  ["Work", ClipboardList],
  ["Privacy & Access", ShieldCheck],
] as const;
type Page = (typeof pages)[number][0];
const tasks: Record<Assistant["tool"], string> = {
  "Case review":
    "Build a timeline of the delivery dispute. Identify missing evidence.",
  "Billing dashboard": "Calculate billed, collected and outstanding amounts.",
  "Policy Q&A": "How should a team member request planned leave?",
  "Project review":
    "What needs to happen before a project is ready for review?",
  "IT guidance": "How do staff request account access?",
  "Client onboarding": "What do we need before a client kickoff?",
};
const departmentIcons: Record<Assistant["tool"], typeof Scale> = {
  "Case review": Scale,
  "Billing dashboard": ChartNoAxesCombined,
  "Policy Q&A": UsersRound,
  "Project review": Blocks,
  "IT guidance": Monitor,
  "Client onboarding": Handshake,
};

export default function Firmweave() {
  const [space, setSpace] = useState<Workspace>();
  const [page, setPage] = useState<Page>("Home");
  const [draft, setDraft] = useState<Workspace>();
  const [suggestions, setSuggestions] = useState<Assistant[]>([]);
  const [blueprint, setBlueprint] = useState<{
    summary: string;
    citations: Citation[];
    route: string;
  }>();
  const [assistantId, setAssistantId] = useState("");
  const [query, setQuery] = useState("");
  const [resultId, setResultId] = useState("");
  const [billing, setBilling] = useState<{
    assistant: string;
    document: string;
    value: Billing;
  }>();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [readiness, setReadiness] = useState("");
  const [privateCheck, setPrivateCheck] = useState<Work>();
  const [publicAnswer, setPublicAnswer] = useState<{
    text: string;
    source: string;
  }>();
  const [scope, setScope] = useState("");
  const [requestClient, setRequestClient] = useState("");
  const [reviewRequestId, setReviewRequestId] = useState("");
  const reviewRequest = useRef<HTMLDivElement>(null);
  const handoffPanel = useRef<HTMLDetailsElement>(null);
  const [releasePreview, setReleasePreview] = useState<{
    id: string;
    revision: string;
    result: string;
    calculation: Billing;
  }>();
  const [revision, setRevision] = useState<string>();
  const [loaded, setLoaded] = useState(false);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    let active = true;
    void firmDb.spaces
      .get("workspace")
      .then((saved) => {
        if (!active) return;
        const initial = saved ?? fresh();
        setSpace(initial);
        setDraft(initial);
        setRevision(saved?.revision);
        setSuggestions(saved?.assistants ?? []);
        setLoaded(true);
      })
      .catch(() => {
        if (active)
          setError(
            "Local storage could not be opened. Check your browser’s storage settings.",
          );
      });
    return () => {
      active = false;
      controller.current?.abort();
    };
  }, []);

  const assistant = space?.assistants.find((item) => item.id === assistantId);
  const output = space?.work.find(
    (item) => item.id === resultId && item.assistant === assistantId,
  );
  const sources = space && assistant ? allowedFiles(space, assistant) : [];
  const finance = space?.assistants.find(
    (item) => item.tool === "Billing dashboard",
  );
  const legal = space?.assistants.find((item) => item.tool === "Case review");
  const visibleHandoffs =
    space?.handoffs.filter(
      (item) => item.from === assistantId || item.to === assistantId,
    ) ?? [];
  const pendingHandoffs =
    space?.handoffs.filter(
      (item) =>
        !item.released &&
        !item.declinedAt &&
        space.assistants.some((team) => team.id === item.to),
    ) ?? [];

  useEffect(() => {
    if (page !== "Departments" || !reviewRequestId || !handoffPanel.current)
      return;
    handoffPanel.current.open = true;
    reviewRequest.current?.focus();
  }, [page, reviewRequestId]);

  async function action(
    label: string,
    task: (signal: AbortSignal) => Promise<void>,
  ) {
    if (controller.current) return;
    const run = new AbortController();
    controller.current = run;
    setBusy(label);
    setError("");
    setInfo("");
    try {
      await task(run.signal);
    } catch (failure) {
      setError(
        run.signal.aborted
          ? "Action canceled."
          : failure instanceof Error
            ? failure.message
            : "Something went wrong. Try again.",
      );
    } finally {
      controller.current = null;
      setBusy("");
    }
  }

  async function commit(next: Workspace) {
    const saved = await saveWorkspace(next, revision);
    setSpace(saved);
    setRevision(saved.revision);
    return saved;
  }

  function navigate(next: Page) {
    setPage(next);
    setError("");
    setInfo("");
  }

  function openAssistant(item: Assistant) {
    setAssistantId(item.id);
    setRequestClient("");
    setReleasePreview(undefined);
    setReviewRequestId("");
    setQuery(tasks[item.tool]);
    setResultId("");
    setBilling(undefined);
    navigate("Departments");
  }

  function example() {
    void action("Loading sample…", async () => {
      const demo = await loadExample();
      if (space?.assistants.length) {
        const ids = new Set(space.files.map((file) => file.id));
        setDraft({
          ...space,
          files: [
            ...space.files,
            ...demo.space.files.filter((file) => !ids.has(file.id)),
          ],
        });
        setSuggestions(space.assistants);
        setInfo(
          "Sample files added as a draft. Existing assistants and work are retained.",
        );
      } else {
        setDraft(demo.space);
        setSuggestions(demo.suggestions);
      }
      setBlueprint(undefined);
      setPage("Weave");
    });
  }

  async function importFiles(files: File[]) {
    if (!draft) return;
    await action("Importing locally…", async () => {
      const imported: Knowledge[] = [];
      const failed: string[] = [];
      for (const file of files) {
        try {
          imported.push({
            ...(await parseFile(file)),
            scope: scope || "Private",
            group: scope || "Private",
          });
        } catch (failure) {
          failed.push(
            `${file.name}: ${failure instanceof Error ? failure.message : "Import failed."}`,
          );
        }
      }
      setDraft({ ...draft, files: [...draft.files, ...imported] });
      if (failed.length) setError(failed.join("\n"));
      if (imported.length)
        setInfo(
          `${imported.length} file(s) added to the draft. Select them for an assistant before publishing.`,
        );
    });
  }

  function deriveBlueprint() {
    if (!draft?.description.trim()) {
      setError("Describe the company first.");
      return;
    }
    void action("Drafting on device…", async (signal) => {
      const generated = await generateBlueprint(draft, firebaseAdapter, signal);
      setBlueprint({
        summary: generated.proposal.summary,
        citations: generated.citations,
        route: "On device",
      });
      setSuggestions(
        generated.proposal.assistants.map((proposal) => {
          const prior = suggestions.find(
            (item) => item.name.toLowerCase() === proposal.name.toLowerCase(),
          );
          return prior
            ? { ...prior, tool: proposal.tool }
            : { ...proposal, id: crypto.randomUUID(), files: [] };
        }),
      );
    });
  }

  function publish() {
    if (!draft || !space) return;
    if (
      !draft.company.trim() ||
      !draft.description.trim() ||
      !suggestions.length ||
      suggestions.some((item) => !item.name.trim()) ||
      new Set(suggestions.map((item) => item.name.trim().toLowerCase()))
        .size !== suggestions.length
    ) {
      setError(
        "Enter a company name, a description and at least one uniquely named assistant.",
      );
      return;
    }
    void action("Saving approved Blueprint…", async () => {
      const approved = suggestions.map((item) => ({
        ...item,
        name: item.name.trim(),
      }));
      const scopeChanged = space.assistants.some((previous) => {
        const updated = approved.find((item) => item.id === previous.id);
        return (
          !updated ||
          previous.tool !== updated.tool ||
          previous.files.some((id) => !updated.files.includes(id))
        );
      });
      const saved = await commit(
        withActivity(
          {
            ...draft,
            company: draft.company.trim(),
            description: blueprint?.summary || draft.description.trim(),
            assistants: approved,
            work: scopeChanged ? [] : space.work,
            handoffs: scopeChanged ? [] : space.handoffs,
            activity: space.activity,
          },
          "Workspace",
          "Blueprint approved",
          "Local settings",
        ),
      );
      setDraft(saved);
      setSuggestions(saved.assistants);
      setBilling(undefined);
      setResultId("");
      setPage("Home");
      setInfo("Blueprint approved. Your department assistants are ready.");
    });
  }

  function teamTask(useAI: boolean, timeline = false) {
    if (!space || !assistant || (!timeline && !query.trim())) return;
    void action(
      useAI ? "Running on device…" : "Finding sources…",
      async (signal) => {
        const current = await firmDb.spaces.get("workspace");
        if (!current || current.revision !== revision)
          throw new Error(
            "The workspace changed. Reload before running a task.",
          );
        if (
          ![
            "Case review",
            "Policy Q&A",
            "Project review",
            "IT guidance",
            "Client onboarding",
          ].includes(assistant.tool)
        )
          throw new Error(
            "This assistant is approved only for billing analysis.",
          );
        const item = useAI
          ? await runPrivateTask(
              current,
              assistant,
              query.trim(),
              firebaseAdapter,
              signal,
              async () => {
                if (
                  (await firmDb.spaces.get("workspace"))?.revision !== revision
                )
                  throw new Error(
                    "Access changed before inference. Reload the workspace.",
                  );
              },
            )
          : timeline
            ? buildTimeline(current, assistant)
            : sourceReview(current, assistant, query.trim());
        const saved = await commit(
          withActivity(
            { ...current, work: [item, ...current.work] },
            assistant.name,
            "Reviewed approved source collection",
            item.route,
          ),
        );
        setResultId(saved.work[0].id);
      },
    );
  }

  function approveWork(item: Work) {
    if (!space) return;
    void action("Saving review…", async () => {
      await commit({
        ...space,
        work: space.work.map((work) =>
          work.id === item.id ? { ...work, approved: true } : work,
        ),
      });
    });
  }

  async function calculate(fileId: string, columns: ColumnMapping) {
    if (!space || !assistant) return;
    await action("Calculating locally…", async () => {
      const current = await firmDb.spaces.get("workspace");
      if (!current || current.revision !== revision)
        throw new Error("The workspace changed. Reload and try again.");
      const file = allowedFiles(current, assistant).find(
        (item) => item.id === fileId && item.type === "csv",
      );
      if (assistant.tool !== "Billing dashboard" || !file)
        throw new Error("No approved billing CSV is available.");
      const value = calculateBilling(file, columns);
      await commit(
        withActivity(
          current,
          assistant.name,
          "Calculated billing dashboard",
          "Local calculation",
        ),
      );
      setBilling({ assistant: assistant.id, document: file.id, value });
    });
  }

  function denyRestricted() {
    if (!space || !assistant || !legal || assistant.id === legal.id) return;
    void action("Checking access…", async () => {
      const current = await firmDb.spaces.get("workspace");
      if (!current || current.revision !== revision)
        throw new Error("The workspace changed. Reload and try again.");
      const target = allowedFiles(current, legal).find(
        (file) =>
          file.scope !== "Company" &&
          !approvedFile(current, assistant, file.id),
      );
      if (!target) {
        setInfo(
          "There is no restricted Legal source in this test that this assistant cannot already access.",
        );
        return;
      }
      await commit(
        withActivity(
          current,
          assistant.name,
          "Restricted document request blocked before retrieval",
          "No model request",
        ),
      );
      setInfo(
        "Access blocked. This assistant’s approved files do not include the requested material. Nothing was sent to a model.",
      );
    });
  }

  function createHandoff(client?: string) {
    if (!space || !assistant || !finance || assistant.id === finance.id) return;
    const subject = client?.trim();
    if (client !== undefined && !subject) return;
    void action("Creating request…", async () => {
      await commit(
        withActivity(
          {
            ...space,
            handoffs: [
              ...space.handoffs,
              {
                id: crypto.randomUUID(),
                from: assistant.id,
                to: finance.id,
                goal: subject
                  ? "Provide the outstanding balance for the requested client only."
                  : "Provide the total outstanding balance across the approved billing file.",
                client: subject,
                released: false,
              },
            ],
          },
          assistant.name,
          "Requested a billing total from Finance",
          "Local handoff",
        ),
      );
      setRequestClient("");
      setInfo("Request created. Open Finance to review and approve the total.");
    });
  }

  function releaseHandoff(id: string, confirm = false) {
    if (!space || !assistant) return;
    void action("Approving total…", async () => {
      const current = await firmDb.spaces.get("workspace");
      if (!current || current.revision !== revision)
        throw new Error("The workspace changed. Reload and try again.");
      const request = current.handoffs.find(
        (item) =>
          item.id === id &&
          item.to === assistant.id &&
          !item.released &&
          !item.declinedAt,
      );
      const file = allowedFiles(current, assistant).filter(
        (item) => item.type === "csv",
      );
      if (
        !request ||
        assistant.tool !== "Billing dashboard" ||
        file.length !== 1
      )
        throw new Error(
          "Approving this handoff requires one approved billing CSV.",
        );
      const calculation = calculateBilling(
        file[0],
        suggestColumns(file[0]),
        request.client,
      );
      const result = `Outstanding balance: ${calculation.outstanding}`;
      if (!confirm) {
        setReleasePreview({
          id,
          revision: current.revision,
          result,
          calculation,
        });
        return;
      }
      if (
        releasePreview?.id !== id ||
        releasePreview.revision !== current.revision ||
        releasePreview.result !== result
      )
        throw new Error(
          "The preview changed. Prepare a new preview before releasing the total.",
        );
      await commit(
        withActivity(
          {
            ...current,
            handoffs: current.handoffs.map((item) =>
              item.id === id
                ? {
                    ...item,
                    result,
                    released: true,
                    releasedAt: new Date().toISOString(),
                  }
                : item,
            ),
          },
          assistant.name,
          "Approved aggregate-only handoff",
          "Local calculation",
        ),
      );
      setInfo(
        "Only the approved aggregate was shared with the requesting assistant.",
      );
    });
  }

  function declineHandoff(id: string) {
    if (!space || !assistant) return;
    const request = space.handoffs.find(
      (item) =>
        item.id === id &&
        item.to === assistant.id &&
        !item.released &&
        !item.declinedAt,
    );
    if (!request) return;
    void action("Declining request.", async () => {
      await commit(
        withActivity(
          {
            ...space,
            handoffs: space.handoffs.map((item) =>
              item.id === id
                ? { ...item, declinedAt: new Date().toISOString() }
                : item,
            ),
          },
          assistant.name,
          "Declined a billing request",
          "Local handoff",
        ),
      );
      setReleasePreview(undefined);
      setInfo("Request declined. No balance was shared.");
    });
  }

  function runPublicGuidance(mode: "hybrid" | "cloud") {
    setPublicAnswer(undefined);
    void action("Running public guidance…", async (signal) => {
      setPublicAnswer(
        await firebaseAdapter.run(mode, publicPrompt, undefined, { signal }),
      );
    });
  }

  const title =
    page === "Home"
      ? space?.company || "Your private AI workspace"
      : page === "Weave"
        ? "Set up with Weave"
        : page;
  const button = (label: string, click: () => void, icon?: ReactNode) => (
    <button
      className="fw-primary"
      type="button"
      onClick={click}
      disabled={Boolean(busy)}
    >
      {icon}
      {label}
    </button>
  );

  if (!loaded || !space || !draft)
    return (
      <main className="fw-loading">
        <h1>Firmweave</h1>
        {error || "Opening your workspace…"}
      </main>
    );
  return (
    <div className="fw-shell">
      <a className="fw-skip" href="#fw-main">
        Skip to workspace
      </a>
      <aside className="fw-sidebar">
        <a className="fw-brand" href="/firmweave.html">
          <span>
            <Layers3 size={21} />
          </span>{" "}
          Firmweave
        </a>
        <nav aria-label="Workspace">
          {pages.map(([name, Icon]) => (
            <button
              key={name}
              type="button"
              aria-current={page === name ? "page" : undefined}
              onClick={() => navigate(name)}
              disabled={Boolean(busy)}
            >
              <Icon size={18} />
              {name}
            </button>
          ))}
        </nav>
        <div className="fw-sidebar-end">
          <LockKeyhole size={16} /> Private workspace
        </div>
      </aside>
      <main id="fw-main" className="fw-main">
        <header className="fw-top">
          <div>
            <h1>{title}</h1>
            {page === "Home" && (
              <p>
                {space.assistants.length
                  ? "Private workspace"
                  : "Set up private assistants using your company’s own files."}
              </p>
            )}
          </div>
          {page === "Home" &&
            button(
              "Open Weave",
              () => navigate("Weave"),
              <Sparkles size={17} />,
            )}
        </header>
        {error && (
          <p className="fw-error" role="alert">
            {error}
          </p>
        )}
        <div role="status">
          {info && <p className="fw-notice">{info}</p>}
          {busy && (
            <p className="fw-notice fw-busy">
              {busy}{" "}
              <button
                className="fw-link"
                onClick={() => controller.current?.abort()}
              >
                Stop waiting
              </button>
            </p>
          )}
        </div>

        {page === "Home" && (
          <>
            {!space.assistants.length ? (
              <section className="fw-panel fw-hero">
                <div className="fw-hero-copy">
                  <div className="fw-icon">
                    <Building2 size={28} />
                  </div>
                  <h2>Give each team its own assistant</h2>
                  <p>
                    Describe your business, add a few files and review what each
                    assistant can access.
                  </p>
                  <div className="fw-actions">
                    {button(
                      "Try the sample company",
                      example,
                      <ArrowRight size={17} />,
                    )}
                    <button
                      className="fw-secondary"
                      onClick={() => navigate("Weave")}
                    >
                      Set up my company
                    </button>
                  </div>
                </div>
                <div className="fw-hero-diagram" aria-hidden="true">
                  <Building2 size={48} />
                  <span />
                  <div>
                    <Scale />
                    <ChartNoAxesCombined />
                    <UsersRound />
                  </div>
                </div>
              </section>
            ) : (
              <>
                <section className="fw-panel fw-section-head fw-blueprint-banner">
                  <div className="fw-blueprint-label">
                    <span className="fw-icon">
                      <ClipboardList size={20} />
                    </span>
                    <div>
                      <h2>Company Blueprint</h2>
                      <p className="fw-muted">
                        {space.assistants.length} assistants ·{" "}
                        {space.files.length} files
                      </p>
                    </div>
                  </div>
                  <button
                    className="fw-secondary"
                    onClick={() => navigate("Weave")}
                  >
                    Review Blueprint <ArrowRight size={16} />
                  </button>
                </section>
                <h2 className="fw-group-title">Department assistants</h2>
                <div className="fw-grid">
                  {space.assistants.map((item) => {
                    const Icon = departmentIcons[item.tool];
                    return (
                      <button
                        key={item.id}
                        className="fw-team"
                        onClick={() => openAssistant(item)}
                      >
                        <span className="fw-icon">
                          <Icon size={24} />
                        </span>
                        <span className="fw-team-copy">
                          <strong>{item.name}</strong>
                          <span>{item.tool}</span>
                        </span>
                        <ArrowRight size={16} className="fw-team-arrow" />
                      </button>
                    );
                  })}
                </div>
                <div className="fw-home-queues">
                  <section className="fw-panel">
                    <h2>
                      <ClipboardList size={20} /> Recent work
                    </h2>
                    {space.work.length ? (
                      <div className="fw-queue-list">
                        {space.work.slice(0, 3).map((item) => {
                          const team = space.assistants.find(
                            (candidate) => candidate.id === item.assistant,
                          );
                          if (!team) return null;
                          return (
                            <button
                              key={item.id}
                              className="fw-work-row"
                              onClick={() => {
                                openAssistant(team);
                                setResultId(item.id);
                              }}
                            >
                              <span>
                                <strong>{item.title}</strong>
                                <small>{team.name}</small>
                              </span>
                              <ArrowRight size={16} />
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="fw-muted">
                        Work from your assistants will appear here.
                      </p>
                    )}
                  </section>
                  <section className="fw-panel">
                    <h2>
                      <ShieldCheck size={20} /> Pending approvals
                    </h2>
                    {pendingHandoffs.length ? (
                      <div className="fw-queue-list">
                        {pendingHandoffs.slice(0, 3).map((item) => {
                          const team = space.assistants.find(
                            (candidate) => candidate.id === item.to,
                          );
                          if (!team) return null;
                          return (
                            <button
                              key={item.id}
                              className="fw-work-row"
                              onClick={() => {
                                openAssistant(team);
                                setReviewRequestId(item.id);
                              }}
                            >
                              <span>
                                <strong>
                                  {item.client
                                    ? `${item.client} balance request`
                                    : "Billing total request"}
                                </strong>
                                <small>{team.name}</small>
                              </span>
                              <ArrowRight size={16} />
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="fw-muted">
                        No requests waiting for review.
                      </p>
                    )}
                  </section>
                </div>
              </>
            )}
          </>
        )}

        {page === "Weave" && (
          <div className="fw-setup">
            <section className="fw-panel">
              <h2>Tell Weave about your business</h2>
              <div className="fw-form">
                <label>
                  Company name
                  <input
                    maxLength={80}
                    value={draft.company}
                    onChange={(event) =>
                      setDraft({ ...draft, company: event.target.value })
                    }
                  />
                </label>
                <label>
                  How does your company work?
                  <textarea
                    rows={5}
                    maxLength={2400}
                    placeholder="Tell Weave what you do and which teams need help."
                    value={draft.description}
                    onChange={(event) => {
                      setDraft({ ...draft, description: event.target.value });
                      setBlueprint(undefined);
                    }}
                  />
                </label>
                <div className="fw-file-row">
                  <label>
                    Collection for new files
                    <input
                      maxLength={45}
                      placeholder="Private"
                      value={scope}
                      onChange={(event) => setScope(event.target.value)}
                    />
                  </label>
                  <label className="fw-file-button">
                    <FilePlus2 size={17} /> Add files{" "}
                    <input
                      type="file"
                      accept=".pdf,.txt,.csv"
                      multiple
                      disabled={Boolean(busy)}
                      onChange={(event) => {
                        const files = Array.from(event.target.files ?? []);
                        event.target.value = "";
                        if (files.length) void importFiles(files);
                      }}
                    />
                  </label>
                </div>
                <p className="fw-muted">
                  PDF with text, TXT or CSV. Files are private until explicitly
                  selected for an assistant.
                </p>
                {draft.files.length > 0 && (
                  <details>
                    <summary>
                      <Files size={17} /> {draft.files.length} files
                    </summary>
                    <ul>
                      {draft.files.map((file) => (
                        <li key={file.id}>
                          {file.name} · {file.group}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
                <div className="fw-actions">
                  {button(
                    "Draft with on-device AI",
                    deriveBlueprint,
                    <Sparkles size={17} />,
                  )}
                  {!space.assistants.length && (
                    <button
                      className="fw-secondary"
                      onClick={example}
                      disabled={Boolean(busy)}
                    >
                      Load sample
                    </button>
                  )}
                </div>
              </div>
            </section>
            <section className="fw-panel">
              <h2>Review Company Blueprint</h2>
              {blueprint && (
                <div className="fw-form">
                  <span className="fw-route">{blueprint.route}</span>
                  <label>
                    Company summary
                    <textarea
                      rows={4}
                      maxLength={1200}
                      value={blueprint.summary}
                      onChange={(event) =>
                        setBlueprint({
                          ...blueprint,
                          summary: event.target.value,
                        })
                      }
                    />
                  </label>
                  <details>
                    <summary>
                      Review the company sources offered to Weave
                    </summary>
                    <Sources citations={blueprint.citations} />
                  </details>
                </div>
              )}
              <div className="fw-drafts">
                {suggestions.map((item) => (
                  <details key={item.id} className="fw-draft">
                    <summary>
                      {item.name || "New assistant"}{" "}
                      <small>
                        {item.tool} · {item.files.length} files
                      </small>
                    </summary>
                    <div className="fw-form">
                      <label>
                        Assistant name
                        <input
                          value={item.name}
                          maxLength={45}
                          onChange={(event) =>
                            setSuggestions(
                              suggestions.map((candidate) =>
                                candidate.id === item.id
                                  ? { ...item, name: event.target.value }
                                  : candidate,
                              ),
                            )
                          }
                        />
                      </label>
                      <label>
                        What it can do
                        <select
                          value={item.tool}
                          onChange={(event) =>
                            setSuggestions(
                              suggestions.map((candidate) =>
                                candidate.id === item.id
                                  ? {
                                      ...item,
                                      tool: event.target
                                        .value as Assistant["tool"],
                                    }
                                  : candidate,
                              ),
                            )
                          }
                        >
                          {tools.map((tool) => (
                            <option key={tool}>{tool}</option>
                          ))}
                        </select>
                      </label>
                      <fieldset>
                        <legend>What it can read</legend>
                        {draft.files.map((file) => (
                          <label className="fw-check" key={file.id}>
                            <input
                              type="checkbox"
                              checked={item.files.includes(file.id)}
                              onChange={(event) =>
                                setSuggestions(
                                  suggestions.map((candidate) =>
                                    candidate.id === item.id
                                      ? {
                                          ...item,
                                          files: event.target.checked
                                            ? [...item.files, file.id]
                                            : item.files.filter(
                                                (id) => id !== file.id,
                                              ),
                                        }
                                      : candidate,
                                  ),
                                )
                              }
                            />
                            <span>
                              {file.name} <small>· {file.group}</small>
                            </span>
                          </label>
                        ))}
                      </fieldset>
                      <p className="fw-muted">
                        Briefs require review before export. Cross-department
                        summaries require release approval.
                      </p>
                      <button
                        className="fw-link"
                        type="button"
                        onClick={() =>
                          setSuggestions(
                            suggestions.filter(
                              (candidate) => candidate.id !== item.id,
                            ),
                          )
                        }
                      >
                        Remove assistant
                      </button>
                    </div>
                  </details>
                ))}
              </div>
              <div className="fw-actions">
                <button
                  className="fw-secondary"
                  disabled={Boolean(busy) || suggestions.length >= 8}
                  onClick={() =>
                    setSuggestions([
                      ...suggestions,
                      {
                        id: crypto.randomUUID(),
                        name: "",
                        tool: "Policy Q&A",
                        files: [],
                      },
                    ])
                  }
                >
                  Add assistant
                </button>
                {button(
                  "Approve and turn on",
                  publish,
                  <ArrowRight size={17} />,
                )}
              </div>
            </section>
          </div>
        )}

        {page === "Departments" && (
          <>
            {!space.assistants.length ? (
              <section className="fw-panel">
                <h2>Set up an assistant first</h2>
                <button
                  className="fw-secondary"
                  onClick={() => navigate("Weave")}
                >
                  Open Weave
                </button>
              </section>
            ) : (
              <>
                <nav className="fw-tabs" aria-label="Departments">
                  {space.assistants.map((item) => (
                    <button
                      type="button"
                      key={item.id}
                      aria-pressed={item.id === assistantId}
                      disabled={Boolean(busy)}
                      onClick={() => openAssistant(item)}
                    >
                      {item.name}
                    </button>
                  ))}
                </nav>
                {assistant ? (
                  <>
                    <section className="fw-panel">
                      <div className="fw-section-head">
                        <div>
                          <h2>{assistant.name}</h2>
                          <p className="fw-muted">
                            {assistant.tool} · {sources.length} approved files
                          </p>
                        </div>
                        <span className="fw-route">
                          <LockKeyhole size={14} /> Private task
                        </span>
                      </div>
                      {assistant.tool === "Billing dashboard" ? (
                        <BillingForm
                          key={assistant.id}
                          files={sources.filter((file) => file.type === "csv")}
                          busy={Boolean(busy)}
                          onCalculate={calculate}
                        />
                      ) : (
                        <form
                          className="fw-form"
                          onSubmit={(event) => {
                            event.preventDefault();
                            teamTask(true);
                          }}
                        >
                          <label>
                            What would you like to do?
                            <textarea
                              rows={3}
                              required
                              maxLength={1000}
                              value={query}
                              onChange={(event) => setQuery(event.target.value)}
                            />
                          </label>
                          <div className="fw-actions">
                            <button
                              className="fw-primary"
                              disabled={Boolean(busy)}
                            >
                              <Sparkles size={16} /> Run on-device AI
                            </button>
                            <button
                              className="fw-secondary"
                              type="button"
                              disabled={Boolean(busy)}
                              onClick={() => teamTask(false)}
                            >
                              Find sources
                            </button>
                            {assistant.tool === "Case review" && (
                              <button
                                className="fw-secondary"
                                type="button"
                                disabled={Boolean(busy)}
                                onClick={() => teamTask(false, true)}
                              >
                                Build cited timeline
                              </button>
                            )}
                          </div>
                        </form>
                      )}
                      {assistant.tool === "Case review" && (
                        <details>
                          <summary>Timeline from dated source passages</summary>
                          <Sources
                            citations={searchSources(
                              sources.filter((file) => file.type !== "csv"),
                              "",
                              100,
                            )
                              .filter((item) =>
                                /^\d{4}-\d{2}-\d{2}:/.test(item.text),
                              )
                              .sort((a, b) => a.text.localeCompare(b.text))}
                          />
                        </details>
                      )}
                    </section>
                    {output && (
                      <WorkResult
                        item={output}
                        busy={Boolean(busy)}
                        onApprove={() => approveWork(output)}
                      />
                    )}
                    {billing?.assistant === assistant.id &&
                      sources.some((file) => file.id === billing.document) && (
                        <Dashboard
                          value={billing.value}
                          name={
                            sources.find(
                              (file) => file.id === billing.document,
                            )!.name
                          }
                        />
                      )}
                    <section className="fw-panel">
                      <details ref={handoffPanel}>
                        <summary>Department handoffs and access check</summary>
                        <div className="fw-actions">
                          {finance &&
                            assistant.id !== finance.id &&
                            button("Request billing total from Finance", () =>
                              createHandoff(),
                            )}
                          {legal &&
                            assistant.id !== legal.id &&
                            button(
                              "Try restricted Legal request",
                              denyRestricted,
                            )}
                        </div>
                        {finance && assistant.id !== finance.id && (
                          <form
                            className="fw-form"
                            onSubmit={(event) => {
                              event.preventDefault();
                              createHandoff(requestClient);
                            }}
                          >
                            <label>
                              Request a specific client balance
                              <input
                                maxLength={120}
                                required
                                value={requestClient}
                                onChange={(event) =>
                                  setRequestClient(event.target.value)
                                }
                                placeholder="Client name as recorded by Finance"
                              />
                            </label>
                            <div>
                              <button
                                className="fw-secondary"
                                disabled={
                                  Boolean(busy) || !requestClient.trim()
                                }
                              >
                                Request client balance
                              </button>
                            </div>
                          </form>
                        )}
                        {visibleHandoffs.map((item) => (
                          <div
                            className="fw-handoff"
                            key={item.id}
                            ref={
                              item.id === reviewRequestId
                                ? reviewRequest
                                : undefined
                            }
                            tabIndex={
                              item.id === reviewRequestId ? -1 : undefined
                            }
                          >
                            <p>{item.goal}</p>
                            {item.client && (
                              <p>
                                Requested client: <strong>{item.client}</strong>
                              </p>
                            )}
                            {item.released ? (
                              <div className="fw-form">
                                <strong>{item.result}</strong>
                                <details>
                                  <summary>View release receipt</summary>
                                  <dl>
                                    <dt>Released by</dt>
                                    <dd>
                                      {space.assistants.find(
                                        (team) => team.id === item.to,
                                      )?.name ?? "Former department"}
                                    </dd>
                                    <dt>Received by</dt>
                                    <dd>
                                      {space.assistants.find(
                                        (team) => team.id === item.from,
                                      )?.name ?? "Former department"}
                                    </dd>
                                    <dt>Approved payload</dt>
                                    <dd>{item.result}</dd>
                                    <dt>Source material shared</dt>
                                    <dd>
                                      None. The receiving department sees the
                                      approved total.
                                    </dd>
                                    {item.releasedAt && (
                                      <>
                                        <dt>Approved at</dt>
                                        <dd>
                                          {new Date(
                                            item.releasedAt,
                                          ).toLocaleString()}
                                        </dd>
                                      </>
                                    )}
                                  </dl>
                                </details>
                              </div>
                            ) : item.declinedAt ? (
                              <span className="fw-muted">
                                Declined. No balance was shared.
                              </span>
                            ) : item.to === assistant.id ? (
                              releasePreview?.id === item.id &&
                              releasePreview.revision === revision ? (
                                <div className="fw-release">
                                  <section
                                    className="fw-release-panel"
                                    aria-label="Calculation proof"
                                  >
                                    <span className="fw-route">
                                      <LockKeyhole size={14} /> {assistant.name}{" "}
                                      only
                                    </span>
                                    <h3>Calculation proof</h3>
                                    <p className="fw-muted">
                                      Source rows used in this calculation:{" "}
                                      {releasePreview.calculation.rows.length}
                                    </p>
                                    <BillingRows
                                      rows={releasePreview.calculation.rows}
                                    />
                                  </section>
                                  <section
                                    className="fw-release-panel fw-release-preview"
                                    aria-label="Release preview"
                                  >
                                    <h3>Release preview</h3>
                                    <p>
                                      Recipient:{" "}
                                      <strong>
                                        {space.assistants.find(
                                          (team) => team.id === item.from,
                                        )?.name ?? "Former department"}
                                      </strong>
                                    </p>
                                    <strong className="fw-release-amount">
                                      <small>Outstanding balance:</small>{" "}
                                      <span>
                                        {releasePreview.calculation.outstanding}
                                      </span>
                                    </strong>
                                    <p className="fw-release-note">
                                      <ShieldCheck size={18} /> 0 source rows
                                      shared
                                    </p>
                                    <p className="fw-muted">
                                      Only this total will be shared. Source
                                      rows stay with Finance.
                                    </p>
                                    <div className="fw-actions">
                                      {button("Approve aggregate release", () =>
                                        releaseHandoff(item.id, true),
                                      )}
                                      <button
                                        className="fw-secondary"
                                        type="button"
                                        disabled={Boolean(busy)}
                                        onClick={() => declineHandoff(item.id)}
                                      >
                                        Decline request
                                      </button>
                                    </div>
                                  </section>
                                </div>
                              ) : (
                                button("Preview aggregate release", () =>
                                  releaseHandoff(item.id),
                                )
                              )
                            ) : (
                              <span className="fw-muted">
                                Awaiting Finance review
                              </span>
                            )}
                            {item.to === assistant.id &&
                              !item.released &&
                              !item.declinedAt &&
                              (releasePreview?.id !== item.id ||
                                releasePreview.revision !== revision) && (
                                <button
                                  className="fw-secondary"
                                  type="button"
                                  disabled={Boolean(busy)}
                                  onClick={() => declineHandoff(item.id)}
                                >
                                  Decline request
                                </button>
                              )}
                          </div>
                        ))}
                      </details>
                    </section>
                  </>
                ) : (
                  <p className="fw-muted">Choose a department above.</p>
                )}
              </>
            )}
          </>
        )}

        {page === "Work" && (
          <section className="fw-panel">
            <h2>Recent work</h2>
            {!space.work.length && (
              <p className="fw-muted">
                Research and source reviews will appear here.
              </p>
            )}
            {space.work.map((item) => {
              const department = space.assistants.find(
                (team) => team.id === item.assistant,
              );
              if (!department) return null;
              return (
                <button
                  key={item.id}
                  className="fw-work-row"
                  disabled={Boolean(busy)}
                  onClick={() => {
                    openAssistant(department);
                    setResultId(item.id);
                  }}
                >
                  <ClipboardList size={18} />
                  <span>
                    <strong>{item.title}</strong>
                    <small>
                      {department.name} · {item.route}
                    </small>
                  </span>
                  <small>{item.approved ? "Reviewed" : "Needs review"}</small>
                  <ArrowRight size={16} />
                </button>
              );
            })}
          </section>
        )}

        {page === "Privacy & Access" && (
          <div className="fw-setup">
            <section className="fw-panel">
              <h2>Processing routes</h2>
              <p>
                Confidential AI requests require the on-device model. Fixed
                public guidance may use cloud fallback without company context.
              </p>
              <p className="fw-muted">
                {configured
                  ? readiness || "Check model readiness on this device."
                  : "Firebase AI Logic is unavailable in this build. Local source tools remain available."}
              </p>
              <div className="fw-actions">
                <button
                  className="fw-secondary"
                  disabled={Boolean(busy)}
                  onClick={() =>
                    void action("Checking model…", async () => {
                      setReadiness(await deviceAvailability());
                    })
                  }
                >
                  Check model
                </button>
                <button
                  className="fw-secondary"
                  disabled={Boolean(busy) || !configured}
                  onClick={() =>
                    void action("Preparing model…", async (signal) => {
                      await prepareDeviceModel(signal, (value) =>
                        setReadiness(`Preparing · ${Math.round(value * 100)}%`),
                      );
                      setReadiness("Model ready.");
                    })
                  }
                >
                  Prepare model
                </button>
              </div>
              <div className="fw-actions">
                <button
                  className="fw-secondary"
                  type="button"
                  disabled={Boolean(busy) || !configured}
                  onClick={() => {
                    setPrivateCheck(undefined);
                    void action(
                      "Checking the private AI route.",
                      async (signal) => {
                        const sample = await loadExample();
                        const people = sample.suggestions.find(
                          (item) => item.name === "HR",
                        );
                        if (!people)
                          throw new Error(
                            "The synthetic verification fixture is missing its HR assistant.",
                          );
                        const result = await runPrivateTask(
                          { ...sample.space, assistants: sample.suggestions },
                          people,
                          "How many working days before planned leave must staff submit a request, and who receives it?",
                          firebaseAdapter,
                          signal,
                        );
                        if (
                          !/\b(?:five|5)\s+working\s+days\b/i.test(
                            result.summary,
                          ) ||
                          !/\bteam\s+lead\b/i.test(result.summary) ||
                          !result.citations.some(
                            (citation) =>
                              citation.name === "People handbook.txt" &&
                              /five working days/i.test(citation.text),
                          )
                        )
                          throw new Error(
                            "The on-device model responded, but its answer did not pass the synthetic citation check.",
                          );
                        setPrivateCheck(result);
                      },
                    );
                  }}
                >
                  Verify with fictional data
                </button>
              </div>
              <p className="fw-muted">
                Verification uses the built-in fictional handbook. It does not
                read your workspace or save a result to it.
              </p>
              {privateCheck && (
                <div aria-label="Private AI verification result" role="region">
                  <strong>Private AI verification passed</strong>
                  <p>SDK route: on_device</p>
                  <p>{privateCheck.summary}</p>
                  <Sources citations={privateCheck.citations} />
                </div>
              )}
              <div className="fw-actions">
                {button(
                  "Try public guidance",
                  () => runPublicGuidance("hybrid"),
                  <CircleHelp size={16} />,
                )}
                {configured &&
                  button("Try public guidance in cloud", () =>
                    runPublicGuidance("cloud"),
                  )}
              </div>
              {configured && (
                <p className="fw-muted">
                  Both options use the same fixed public question about
                  reviewing a business report.
                </p>
              )}
              {publicAnswer && (
                <div>
                  <span className="fw-route">{publicAnswer.source}</span>
                  <p className="fw-answer">{publicAnswer.text}</p>
                </div>
              )}
            </section>
            <section className="fw-panel">
              <h2>Local activity</h2>
              {space.activity.length === 0 && (
                <p className="fw-muted">
                  Activity appears as you approve or run tasks.
                </p>
              )}
              <div className="fw-activity">
                {space.activity.map((item, index) => (
                  <div key={item.at + index}>
                    <strong>{item.action}</strong>
                    <small>
                      {item.assistant} · {item.route} ·{" "}
                      {new Date(item.at).toLocaleTimeString()}
                    </small>
                  </div>
                ))}
              </div>
              <p className="fw-muted">
                Prototype scopes inside one browser workspace. Company-wide
                employee sign-in and central permissions are planned.
              </p>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
