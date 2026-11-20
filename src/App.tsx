import { useEffect, useMemo, useRef, useState, lazy, Suspense } from "react";
import { liveQuery } from "dexie";
import {
  Activity,
  ArrowRight,
  Archive,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Download,
  FileText,
  FolderOpen,
  GitBranch,
  GitCompareArrows,
  LockKeyhole,
  Plus,
  Scale,
  Search,
  ShieldCheck,
  Table2,
  Trash2,
  Upload,
  X,
  Clock3,
} from "lucide-react";
import type {
  CaseFile,
  EvidenceDocument,
  Event,
  Finding,
  Reference,
} from "./domain";
import {
  createCase,
  recordActivity,
  appendDocuments,
  attachIntelligence,
} from "./domain";
import { db, deleteCase, commitIfCurrent, updateCase } from "./storage";
import { demoCase } from "./demo";
import { parseFile } from "./parsing";
import { analyze } from "./analysis";
import { buildPayload, PrivacyGateway } from "./ai/privacy";
import {
  configured,
  deviceAvailability,
  firebaseAdapter,
  prepareDeviceModel,
} from "./ai/firebase";
import {
  download,
  exportPDF,
  followUpItems,
  followUpText,
  pdfCanRepresent,
  reportText,
} from "./reporting";
import {
  findingDisplay,
  SAFETY_VERSION,
  applyFindingReview,
  currentReconciliation,
  groundSource,
  passageLocation,
  RECORD_CHECK_VERSION,
  resolveReference,
  sourceKey,
} from "./evidence-safety";
import {
  investigate,
  currentIntelligence,
  evidenceReviewKey,
  evidenceFinding,
  type EvidenceItem,
  type EvidenceComparison,
} from "./intelligence";
import SourceReader, { type OpenSource } from "./components/SourceReader";
import SourceComparison from "./components/SourceComparison";
import PageGuide from "./components/PageGuide";
import { toolViews, viewHelp, workflowViews, type Page } from "./workspace";
import brandMark from "./assets/caseweave-mark.svg";
const IntelligencePanel = lazy(() => import("./components/IntelligencePanel"));
const DataWorkbench = lazy(() => import("./components/DataWorkbench"));
const gateway = new PrivacyGateway(firebaseAdapter);
const explainPage = (page: Page, signal: AbortSignal) =>
  gateway.explainView(page, signal);
const deviceLabels: Record<string, string> = {
  available: "Ready on this device",
  downloadable: "Ready to download",
  downloading: "Download in progress",
  unavailable: "Unavailable on this device",
  "unsupported / flag disabled": "Chrome model access unavailable",
};
const calculationKey = (r: CaseFile["reconciliation"][number]) =>
  JSON.stringify([r.employee, r.period]);
function inferenceError(error: unknown, fallback: string) {
  if (error instanceof DOMException && error.name === "AbortError")
    return "Request stopped.";
  if (error instanceof DOMException && error.name === "TimeoutError")
    return "The model took too long. Check its availability and try again.";
  if (!configured)
    return "Firebase is not configured. Follow the local setup instructions or continue with source review and calculations.";
  if (error instanceof Error && error.message.startsWith("On-device"))
    return error.message;
  return fallback;
}
export default function App() {
  const [cases, setCases] = useState<CaseFile[]>([]),
    [current, setCurrent] = useState<string>(),
    [page, setPage] = useState<Page>("Dashboard");
  const [error, setError] = useState(""),
    [analysisStage, setAnalysisStage] = useState(""),
    [busy, setBusy] = useState(false),
    [query, setQuery] = useState("");
  const [source, setSource] = useState<OpenSource>(),
    [dialog, setDialog] = useState<
      "create" | "rename" | "delete" | "cloud" | null
    >(null),
    [title, setTitle] = useState("");
  const [availability, setAvailability] = useState("Not checked"),
    [preparingModel, setPreparingModel] = useState(false),
    [progress, setProgress] = useState<number>(),
    [aiOutput, setAiOutput] = useState(""),
    [aiSource, setAiSource] = useState(""),
    [lastSource, setLastSource] = useState("No inference executed"),
    [safeTask, setSafeTask] = useState<"overtime" | "witnesses">("overtime");
  const [disclosureKey, setDisclosureKey] = useState(""),
    [preview, setPreview] = useState<{
      payload: string;
      revision: string;
      caseId: string;
      group: string;
    }>(),
    [cloudResult, setCloudResult] = useState(""),
    [cloudSource, setCloudSource] = useState(""),
    [cloudAttempted, setCloudAttempted] = useState(false);
  const [comparison, setComparison] = useState<Reference[]>([]);
  const [linkingFinding, setLinkingFinding] = useState<string>();
  const [importStatus, setImportStatus] = useState("");
  const [theme, setTheme] = useState(
    () => localStorage.getItem("caseweave-theme") || "light",
  );
  const [guided, setGuided] = useState(
    () => localStorage.getItem("caseweave-guidance") !== "off",
  );
  const [helpOpen, setHelpOpen] = useState(false);
  const helpButton = useRef<HTMLButtonElement>(null);
  const moreTools = useRef<HTMLDetailsElement>(null);
  const upload = useRef<HTMLInputElement>(null),
    heading = useRef<HTMLHeadingElement>(null),
    inferenceController = useRef<AbortController | null>(null);
  const active = cases.find((c) => c.id === current);
  const guidance = viewHelp[page];
  let nextStep = guidance.tip;
  if (!active && guidance.needsCase)
    nextStep =
      "Choose a current case, start a new one, or load the demo to practice.";
  else if (active && (page === "Documents" || page === "Investigation")) {
    if (!active.documents.length)
      nextStep = "Choose Import evidence to add your first records.";
    else if (active.analysisVersion !== RECORD_CHECK_VERSION)
      nextStep =
        "Choose Analyze evidence to see what the imported records show.";
  }
  const reportPreview = useMemo(
    () => (page === "Reports" && active ? reportText(active) : ""),
    [active, page],
  );
  const followUps = useMemo(
    () => (page === "Reports" && active ? followUpItems(active) : []),
    [active, page],
  );
  const canExportPDF = pdfCanRepresent(reportPreview);
  const reconciliation = active ? currentReconciliation(active) : [];
  const disclosable = reconciliation.filter((r) => r.status === "calculated");
  const reviewed =
    active?.findings.filter(
      (f) => findingDisplay(f, active).review !== "unresolved",
    ).length ?? 0;
  useEffect(() => {
    const subscription = liveQuery(() =>
      db.cases.orderBy("created").reverse().toArray(),
    ).subscribe({
      next: setCases,
      error: () =>
        setError(
          "Local storage could not be opened. Check browser storage permissions.",
        ),
    });
    return () => subscription.unsubscribe();
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("caseweave-theme", theme);
  }, [theme]);
  useEffect(() => {
    if (!dialog && !source) return;
    const previous = document.activeElement as HTMLElement | null;
    const background = document.querySelectorAll<HTMLElement>(
      ".workspace-header, .main",
    );
    background.forEach((element) => {
      element.inert = true;
    });
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const modal = document.querySelector<HTMLElement>('[role="dialog"]');
    modal?.querySelector<HTMLElement>("input,button,select,textarea")?.focus();
    const listener = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (dialog === "cloud") {
          inferenceController.current?.abort();
          setPreview(undefined);
        }
        setDialog(null);
        setSource(undefined);
      }
      if (event.key === "Tab" && modal) {
        const focusable = Array.from(
          modal.querySelectorAll<HTMLElement>(
            "button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),summary,a[href]",
          ),
        );
        const first = focusable[0],
          last = focusable.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", listener);
    return () => {
      document.removeEventListener("keydown", listener);
      background.forEach((element) => {
        element.inert = false;
      });
      document.body.style.overflow = overflow;
      if (previous?.isConnected) previous.focus();
      else heading.current?.focus();
    };
  }, [dialog, source]);
  function switchCase(id?: string) {
    if (id === current) return;
    inferenceController.current?.abort();
    setCurrent(id);
    setComparison([]);
    setDisclosureKey("");
    setPreview(undefined);
    setCloudResult("");
    setError("");
    setSource(undefined);
  }
  function navigate(next: Page) {
    setPage(next);
    setHelpOpen(false);
    if (moreTools.current) moreTools.current.open = false;
    requestAnimationFrame(() => {
      window.scrollTo(0, 0);
      heading.current?.focus({ preventScroll: true });
    });
  }
  function changeGuided(next: boolean) {
    localStorage.setItem("caseweave-guidance", next ? "on" : "off");
    setGuided(next);
  }
  async function action(task: () => Promise<void>) {
    setError("");
    setBusy(true);
    try {
      await task();
    } catch {
      setError(
        "The operation could not be completed. Check the selected files, local storage, or Firebase configuration. Your documents remain local.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function loadDemo() {
    await action(async () => {
      const c = await demoCase();
      c.activity = [
        {
          date: new Date().toISOString(),
          text: "Loaded six synthetic demonstration documents",
        },
      ];
      await db.cases.add(analyze(c));
      switchCase(c.id);
      navigate("Investigation");
    });
  }
  async function runAnalysis() {
    if (!active) return;
    if (page === "Documents") navigate("Investigation");
    setError("");
    setBusy(true);
    try {
      await commitIfCurrent(analyze(active), active.revision);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Analysis failed.");
    } finally {
      setBusy(false);
    }
  }
  async function importFiles(files: FileList | null) {
    if (!active || !files?.length || busy) return;
    setBusy(true);
    setError("");
    const imported: EvidenceDocument[] = [];
    const failures: string[] = [];
    const filesToRead = Array.from(files);
    for (const [index, file] of filesToRead.entries()) {
      setImportStatus(
        `Reading file ${index + 1} of ${filesToRead.length} on this device`,
      );
      try {
        imported.push(await parseFile(file));
      } catch (e) {
        failures.push(
          `${file.name} · ${e instanceof Error ? e.message : "File could not be read."}`,
        );
      }
    }
    try {
      if (imported.length) {
        await commitIfCurrent(
          appendDocuments(active, imported),
          active.revision,
        );
        setComparison([]);
      }
      if (failures.length)
        setError(
          `${imported.length} of ${files.length} files imported. ${failures.join(" ")}`,
        );
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Import could not be saved. Check local storage.",
      );
    } finally {
      setBusy(false);
      setImportStatus("");
      if (upload.current) upload.current.value = "";
    }
  }
  function inspect(ref: Reference) {
    const found = active && resolveReference(active, ref);
    if (found)
      setSource({
        document: found.document,
        anchorId: ref.anchorId,
        quote: ref.quote,
      });
    else
      setError(
        "This citation no longer resolves. Open Documents to check the evidence.",
      );
  }
  function selectPassage(ref: Reference) {
    setComparison((chosen) =>
      chosen.some((r) => sourceKey(ref) === sourceKey(r))
        ? chosen.filter((r) => sourceKey(ref) !== sourceKey(r))
        : chosen.length < 2
          ? [...chosen, ref]
          : chosen,
    );
  }
  async function saveManualComparison(note: string) {
    if (!active || comparison.length !== 2) return;
    try {
      await updateCase(active.id, (latest) => {
        const key = `manual-source:${JSON.stringify(comparison.map(sourceKey).sort())}`;
        if (latest.findings.some((f) => f.originKey === key))
          throw new Error(
            "This pair is already in Findings. Open it there to add a note.",
          );
        const references = new Map(
          comparison.map((ref) => [sourceKey(ref), ref]),
        );
        for (const ref of comparison) {
          const source = resolveReference(latest, ref);
          if (!source)
            throw new Error(
              "A selected source changed. Choose the passages again.",
            );
          for (const passage of groundSource(
            source.document,
            source.anchor.id,
            source.anchor.text,
          )?.context ?? []) {
            const citation = {
              documentId: passage.documentId,
              anchorId: passage.anchorId,
            };
            references.set(sourceKey(citation), citation);
          }
        }
        return recordActivity(
          {
            ...latest,
            findings: [
              ...latest.findings,
              {
                id: crypto.randomUUID(),
                originKey: key,
                title: "Investigator-selected comparison",
                body: "Two passages selected for review. Check the cited sources and adjacent context.",
                kind: "documentary",
                domain: "Connected",
                references: [...references.values()],
                review: "unresolved",
                notes: note,
              },
            ],
          },
          "Saved a source comparison to findings",
        );
      });
      setComparison([]);
      navigate("Findings");
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "The comparison could not be saved.",
      );
    }
  }
  async function runIntelligence() {
    if (!active) return;
    setBusy(true);
    setError("");
    setAnalysisStage("Preparing on-device analysis");
    const controller = new AbortController();
    inferenceController.current = controller;
    try {
      const reconciled = analyze(active);
      const intelligence = await investigate(
        reconciled,
        gateway,
        controller.signal,
        setAnalysisStage,
      );
      await commitIfCurrent(
        recordActivity(
          attachIntelligence(reconciled, intelligence),
          `Local intelligence: ${intelligence.status}; ${intelligence.documents.length} document extractions`,
        ),
        active.revision,
      );
      const source = intelligence.documents.at(-1)?.source;
      if (source) setLastSource(source);
      if (source?.toLowerCase() === "on_device") void checkDevice();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "The case changed while intelligence was running. Retry for the current evidence.",
      );
    } finally {
      setBusy(false);
      setAnalysisStage("");
      inferenceController.current = null;
    }
  }
  async function promoteEvidence(item: EvidenceItem) {
    if (!active || !item.reference || item.safetyVersion !== SAFETY_VERSION)
      return;
    try {
      await updateCase(active.id, (latest) => {
        const current = currentIntelligence(latest)
          ?.documents.flatMap((d) => d.items)
          .find((i) => i.id === item.id);
        if (!current?.reference || !resolveReference(latest, current.reference))
          throw new Error(
            "This passage selection has changed. Refresh the view to review it.",
          );
        if (
          latest.findings.some(
            (f) =>
              f.originKey === item.id ||
              f.originKey === evidenceReviewKey(item),
          )
        )
          return latest;
        return recordActivity(
          {
            ...latest,
            findings: [...latest.findings, evidenceFinding(current)],
          },
          "Added an AI-selected passage to the review queue",
        );
      });
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "The passage could not be queued.",
      );
    }
  }
  async function reviewComparison(
    item: EvidenceComparison,
    patch: Partial<EvidenceComparison>,
  ) {
    if (!active) return;
    try {
      await updateCase(active.id, (latest) => {
        const intelligence = currentIntelligence(latest);
        if (!intelligence?.comparisons.some((pair) => pair.id === item.id))
          throw new Error(
            "This comparison has been superseded. Open the current passages to review again.",
          );
        return recordActivity(
          {
            ...latest,
            intelligence: {
              ...intelligence,
              comparisons: intelligence.comparisons.map((c) =>
                c.id === item.id ? { ...c, ...patch } : c,
              ),
            },
          },
          "Reviewed a suggested passage comparison",
        );
      });
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "The comparison review could not be saved.",
      );
    }
  }
  async function review(
    f: Finding,
    patch: Partial<Finding> | ((current: Finding) => Partial<Finding>),
  ) {
    if (!active) return;
    try {
      await updateCase(active.id, (latest) => {
        const finding = latest.findings.find((item) => item.id === f.id);
        if (!finding)
          throw new Error(
            "This finding has been superseded. Check Findings for the current record.",
          );
        const change = typeof patch === "function" ? patch(finding) : patch;
        return recordActivity(
          {
            ...latest,
            findings: latest.findings.map((item) =>
              item.id === f.id
                ? applyFindingReview(item, latest, change)
                : item,
            ),
          },
          "Updated a finding review",
        );
      });
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "The review could not be saved.",
      );
    }
  }
  async function reviewDate(ev: Event, patch: Partial<Event>) {
    if (!active) return;
    try {
      await updateCase(active.id, (latest) => {
        if (!latest.events.some((item) => item.id === ev.id))
          throw new Error(
            "This date entry was superseded. Open the current timeline to review it.",
          );
        return recordActivity(
          {
            ...latest,
            events: latest.events
              .map((item) => (item.id === ev.id ? { ...item, ...patch } : item))
              .sort((a, b) => a.date.localeCompare(b.date)),
          },
          "Updated a date review",
        );
      });
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "The date review could not be saved.",
      );
    }
  }
  async function checkDevice() {
    setAvailability("Checking…");
    try {
      setAvailability(await deviceAvailability());
    } catch {
      setAvailability("unavailable");
    }
  }
  async function runAI(kind: "local" | "hybrid" | "prepare") {
    setBusy(true);
    setError("");
    setProgress(undefined);
    setPreparingModel(kind === "prepare");
    if (kind !== "prepare") setAiOutput("");
    const controller = new AbortController();
    inferenceController.current = controller;
    try {
      if (kind === "prepare") {
        await prepareDeviceModel(controller.signal, setProgress);
        setAvailability("available");
        setProgress(1);
        return;
      }
      const result =
        kind === "local"
          ? await gateway.local(
              "Write one neutral sentence explaining why investigators should verify documentary evidence.",
              setProgress,
              { signal: controller.signal },
            )
          : await gateway.hybrid(safeTask, setProgress, {
              signal: controller.signal,
            });
      controller.signal.throwIfAborted();
      setAiOutput(result.text);
      setAiSource(result.source);
      setLastSource(result.source);
      if (result.source.toLowerCase() === "on_device")
        setAvailability("available");
    } catch (e) {
      setError(
        inferenceError(
          e,
          "The model request could not finish. Check device availability, Firebase setup or network access and try again.",
        ),
      );
    } finally {
      inferenceController.current = null;
      setPreparingModel(false);
      setBusy(false);
    }
  }
  function disclosure() {
    if (!active) {
      setError("Select a case and reconcile its records first.");
      return;
    }
    const r =
      disclosable.length === 1
        ? disclosable[0]
        : disclosable.find((r) => calculationKey(r) === disclosureKey);
    if (!r) {
      setError(
        disclosable.length
          ? "Choose the employee ID and period you want to disclose."
          : "Disclosure withheld. Run evidence analysis and resolve any reconciliation warnings first.",
      );
      return;
    }
    try {
      setPreview({
        caseId: active.id,
        revision: active.revision,
        group: calculationKey(r),
        payload: buildPayload(r.recorded, r.paid, r.difference),
      });
    } catch {
      setError(
        "Disclosure could not be prepared: validated, arithmetically consistent numeric totals are required.",
      );
      return;
    }
    setError("");
    setCloudResult("");
    setCloudAttempted(false);
    setDialog("cloud");
  }
  async function approveCloud() {
    if (!preview || !active || busy || preview.caseId !== active.id) return;
    setCloudAttempted(true);
    setBusy(true);
    setError("");
    const controller = new AbortController();
    inferenceController.current = controller;
    const stale =
      "This case changed. Review a fresh disclosure before sending.";
    async function verifyRevision() {
      if (!preview) throw new Error(stale);
      const latest = await db.cases.get(preview.caseId);
      const group =
        latest &&
        currentReconciliation(latest).find(
          (r) =>
            r.status === "calculated" && calculationKey(r) === preview.group,
        );
      if (
        !latest ||
        latest.revision !== preview.revision ||
        !group ||
        buildPayload(group.recorded, group.paid, group.difference) !==
          preview.payload
      )
        throw new Error(stale);
    }
    try {
      await verifyRevision();
      const token = gateway.approve(preview.payload, preview.revision);
      const result = await gateway.cloud(
        preview.payload,
        active.revision,
        token,
        {
          signal: controller.signal,
          beforeDispatch: verifyRevision,
        },
      );
      controller.signal.throwIfAborted();
      setCloudResult(result.text);
      setCloudSource(result.source);
      setLastSource(result.source);
      setDialog(null);
      setPreview(undefined);
    } catch (e) {
      setError(
        e instanceof Error && e.message === stale
          ? stale
          : inferenceError(
              e,
              "Cloud assistance could not finish. Check connectivity, App Check and free-tier availability before reviewing a new request.",
            ),
      );
    } finally {
      inferenceController.current = null;
      setBusy(false);
    }
  }
  async function exportCase(format: "json" | "pdf" | "text" | "follow-up") {
    if (!active) return;
    setError("");
    try {
      const latest = await db.cases.get(active.id);
      if (!latest || latest.revision !== active.revision) {
        setError(
          "The case changed. Check the latest report preview before exporting.",
        );
        return;
      }
      if (format === "json")
        download(
          JSON.stringify(latest, null, 2),
          "caseweave-case.json",
          "application/json",
        );
      else if (format === "text")
        download(
          reportText(latest),
          "caseweave-report.txt",
          "text/plain;charset=utf-8",
        );
      else if (format === "follow-up")
        download(
          followUpText(latest),
          "caseweave-follow-up.txt",
          "text/plain;charset=utf-8",
        );
      else await exportPDF(latest);
    } catch {
      setError(
        "The export could not be completed. Try the text report or the case backup.",
      );
    }
  }
  const sourceButtons = (refs: Reference[]) => (
    <div className="sources" key={refs.map((r) => r.anchorId).join("-")}>
      {refs.map((ref, i) => {
        const d = active?.documents.find((d) => d.id === ref.documentId);
        const index = d?.anchors.findIndex((a) => a.id === ref.anchorId) ?? -1;
        const a = d?.anchors[index];
        return (
          <button
            key={i}
            disabled={!a}
            onClick={() => inspect(ref)}
            title={a ? passageLocation(a) : "This citation no longer resolves"}
          >
            <FileText size={12} />
            {d?.name ?? "Missing source"}
            {a?.row
              ? ` · line ${a.row}`
              : a
                ? ` · ${a.page ? `p.${a.page}, ` : ""}passage ${index + 1}`
                : ""}
          </button>
        );
      })}
    </div>
  );
  const findingCard = (f: Finding) => {
    const shown = active ? findingDisplay(f, active) : f;
    const calculation =
      f.kind === "calculation" || f.title === "Cross-domain review question";
    const staleCalculation =
      calculation && f.calculationVersion !== RECORD_CHECK_VERSION;
    const linked =
      active &&
      f.references.some((ref) => {
        const source = resolveReference(active, ref);
        return source && (!ref.quote || source.anchor.text.includes(ref.quote));
      });
    return (
      <article className="finding" key={f.id}>
        <div className="row between">
          <span className={"tag " + (f.domain === "Finance" ? "blue" : "")}>
            {f.domain} ·{" "}
            {f.kind === "AI interpretation"
              ? "AI passage selection"
              : f.kind === "calculation"
                ? "Calculation"
                : "Source lead"}
          </span>
          <span className="review-state" data-review={shown.review}>
            {shown.review}
          </span>
        </div>
        <h3>{shown.title}</h3>
        {shown.wordingEdited && (
          <p className="muted small">Wording edited by investigator</p>
        )}
        <p className="finding-text" dir="auto">
          {shown.body}
        </p>
        {!linked && (
          <p className="warning">Unverified: no matching source passage.</p>
        )}
        {sourceButtons(f.references)}
        <details>
          <summary>Review finding</summary>
          <label>
            Finding domain
            <select
              aria-label="Finding domain"
              value={shown.domain}
              onChange={(e) =>
                void review(f, {
                  domain: e.target.value as Finding["domain"],
                  review: "unresolved",
                  statementStatus: "unresolved",
                })
              }
            >
              {["HR", "Legal", "Finance", "Connected"].map((domain) => (
                <option key={domain}>{domain}</option>
              ))}
            </select>
          </label>
          {!calculation && (
            <label>
              Finding text
              <textarea
                key={shown.body}
                defaultValue={shown.body}
                onBlur={(e) => {
                  if (e.target.value !== shown.body)
                    void review(f, {
                      body: e.target.value,
                      wordingEdited: true,
                      review: "unresolved",
                      statementStatus: "unresolved",
                    });
                }}
              />
            </label>
          )}
          <label>
            Investigator notes
            <textarea
              defaultValue={f.notes}
              onBlur={(e) => {
                if (e.target.value !== f.notes)
                  void review(f, { notes: e.target.value });
              }}
            />
          </label>
          {!calculation && (
            <label>
              Statement status
              <select
                disabled={!linked}
                value={shown.statementStatus ?? "unresolved"}
                onChange={(e) => {
                  const status = e.target.value as Finding["statementStatus"];
                  if (
                    status !== "verified" ||
                    window.confirm(
                      "Confirm that you independently verified this statement.",
                    )
                  )
                    void review(f, { statementStatus: status });
                }}
              >
                <option value="allegation">Allegation</option>
                <option value="corroborated">Corroborated statement</option>
                <option value="contradicted">Contradicted statement</option>
                <option value="unresolved">Unresolved</option>
                <option value="verified">Verified by investigator</option>
              </select>
            </label>
          )}
          <label>
            Review status
            <select
              value={shown.review}
              disabled={staleCalculation}
              onChange={(e) => {
                const value = e.target.value as Finding["review"];
                if (
                  value !== "verified" ||
                  window.confirm(
                    "Confirm that you independently checked the evidence for this finding.",
                  )
                )
                  void review(f, { review: value });
              }}
            >
              <option value="unresolved">Needs review</option>
              <option value="accepted" disabled={!linked}>
                Accepted for report
              </option>
              <option value="rejected">Rejected</option>
              <option value="verified" disabled={!linked}>
                Verified by investigator
              </option>
            </select>
          </label>
          <label>
            Link supporting evidence
            <select
              value=""
              onFocus={() => setLinkingFinding(f.id)}
              onChange={(e) => {
                const [documentId, anchorId] = e.target.value.split("|");
                if (documentId && anchorId)
                  void review(f, (current) => ({
                    references: [
                      ...new Map(
                        [...current.references, { documentId, anchorId }].map(
                          (ref) => [sourceKey(ref), ref],
                        ),
                      ).values(),
                    ],
                    review: "unresolved",
                    statementStatus: "unresolved",
                  }));
              }}
            >
              <option value="">Choose source passage</option>
              {linkingFinding === f.id &&
                active?.documents.flatMap((d) =>
                  d.anchors.map((a) => (
                    <option key={a.id} value={`${d.id}|${a.id}`}>
                      {d.name} · {a.text.slice(0, 60)}
                    </option>
                  )),
                )}
            </select>
          </label>
        </details>
      </article>
    );
  };
  return (
    <div
      className="app"
      onPointerDownCapture={(event) => {
        const menu = moreTools.current;
        if (
          menu?.open &&
          event.target instanceof Node &&
          !menu.contains(event.target)
        )
          menu.open = false;
      }}
    >
      <a className="skip-link" href="#workspace">
        Skip to workspace
      </a>
      <header className="workspace-header">
        <div className="workspace-bar">
          <a
            className="brand"
            href="#"
            onClick={(e) => {
              e.preventDefault();
              navigate("Dashboard");
            }}
          >
            <img
              className="brand-icon"
              src={brandMark}
              width={36}
              height={36}
              alt=""
            />
            <span>CaseWeave</span>
          </a>
          <span className="local-pill">
            <ShieldCheck size={15} aria-hidden="true" /> Evidence stays local
          </span>
          <div className="case-picker">
            <label htmlFor="case-picker">Current case</label>
            <select
              id="case-picker"
              value={current ?? ""}
              onChange={(e) => {
                switchCase(e.target.value);
                if (e.target.value) navigate("Investigation");
              }}
            >
              <option value="">Select a case</option>
              {cases.map((c) => (
                <option value={c.id} key={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>
          <div className="mobile-view-picker">
            <label htmlFor="view-picker">Go to view</label>
            <select
              id="view-picker"
              value={page}
              onChange={(event) => navigate(event.target.value as Page)}
            >
              {(
                [
                  ["Case workflow", workflowViews],
                  ["More tools", toolViews],
                ] as const
              ).map(([group, views]) => (
                <optgroup label={group} key={group}>
                  {views.map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
        </div>
        <nav className="desktop-nav" aria-label="Workspace navigation">
          {workflowViews.map((name) => (
            <button
              key={name}
              className={page === name ? "nav-item selected" : "nav-item"}
              aria-current={page === name ? "page" : undefined}
              onClick={() => navigate(name)}
            >
              {name}
              {name === "Findings" && Boolean(active?.findings.length) && (
                <span className="nav-count">{active?.findings.length}</span>
              )}
            </button>
          ))}
          <details
            className="nav-tools"
            ref={moreTools}
            onBlur={(event) => {
              if (
                event.relatedTarget &&
                !event.currentTarget.contains(event.relatedTarget)
              )
                event.currentTarget.open = false;
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape" && event.currentTarget.open) {
                event.currentTarget.open = false;
                event.currentTarget.querySelector("summary")?.focus();
              }
            }}
          >
            <summary
              className={
                toolViews.some((name) => name === page)
                  ? "nav-item selected"
                  : "nav-item"
              }
            >
              More tools <ChevronDown size={15} aria-hidden="true" />
            </summary>
            <div className="nav-tools-list">
              {toolViews.map((name) => (
                <button
                  key={name}
                  className={page === name ? "nav-item selected" : "nav-item"}
                  aria-current={page === name ? "page" : undefined}
                  onClick={() => navigate(name)}
                >
                  {name}
                </button>
              ))}
            </div>
          </details>
        </nav>
      </header>
      <div className="main">
        <main id="workspace" tabIndex={-1} data-page={page}>
          <div className="page-heading">
            <div>
              <h1 ref={heading} tabIndex={-1}>
                {page === "Dashboard"
                  ? "Your investigation workspace"
                  : page === "Investigation"
                    ? (active?.title ?? "Investigation")
                    : page}
              </h1>
              <p className="muted">
                {page === "Dashboard"
                  ? "Review workplace records, compare source passages and prepare a report on this device."
                  : page === "Data workbench"
                    ? "Profile, clean and summarize large CSV files on this device."
                    : page === "Investigation" && active
                      ? "Trace recorded hours, supporting documents and review decisions."
                      : (active?.title ??
                        "Choose a case to begin your investigation.")}
              </p>
            </div>
            <div className="row">
              <button
                className="button"
                ref={helpButton}
                aria-expanded={helpOpen}
                aria-controls={helpOpen ? "page-guide" : undefined}
                onClick={() => setHelpOpen((open) => !open)}
              >
                <BookOpen size={16} aria-hidden="true" />
                Page help
              </button>
              {(page === "Dashboard" || (!active && guidance.needsCase)) && (
                <button
                  className="button primary"
                  onClick={() => {
                    setTitle("");
                    setDialog("create");
                  }}
                >
                  <Plus size={17} />
                  New case
                </button>
              )}
              {active && (page === "Documents" || page === "Investigation") && (
                <button
                  className="button"
                  disabled={busy}
                  onClick={() => {
                    if (page !== "Documents") navigate("Documents");
                    upload.current?.click();
                  }}
                >
                  <Upload size={16} />
                  Import evidence
                </button>
              )}
              {active && (page === "Documents" || page === "Investigation") && (
                <button
                  className="button primary"
                  disabled={busy || !active.documents.length}
                  onClick={runAnalysis}
                >
                  <Search size={16} />
                  {busy ? "Working…" : "Analyze evidence"}
                </button>
              )}
            </div>
          </div>
          {error && !dialog && (
            <div role="alert" className="error">
              <span>{error}</span>
              <button aria-label="Dismiss error" onClick={() => setError("")}>
                <X size={16} />
              </button>
            </div>
          )}
          {importStatus && (
            <p className="notice" role="status">
              {importStatus}
            </p>
          )}
          {helpOpen ? (
            <PageGuide
              key={page}
              page={page}
              guided={guided}
              onGuidedChange={changeGuided}
              onExplain={explainPage}
            />
          ) : guided ? (
            <aside className="guided-tip" aria-label="Next step">
              <p>
                <strong>Next step</strong> {nextStep}
              </p>
              <button
                className="button guide-toggle"
                onClick={() => {
                  changeGuided(false);
                  helpButton.current?.focus();
                }}
              >
                Turn off guided mode
              </button>
            </aside>
          ) : null}
          <input
            ref={upload}
            className="hidden"
            type="file"
            multiple
            accept=".txt,.csv,.pdf"
            aria-label="Import evidence files"
            onChange={(e) => void importFiles(e.target.files)}
          />
          {page === "Dashboard" ? (
            <>
              <section className="overview-banner">
                <div>
                  <h2>Where did the overtime go?</h2>
                  <p>
                    In this fictional case, compare the employee’s account with
                    timesheets, payroll and an agreement. Trace the difference
                    back to the records.
                  </p>
                  <button
                    className="demo-action"
                    onClick={loadDemo}
                    disabled={busy}
                  >
                    Load demo case <ArrowRight size={16} />
                  </button>
                </div>
                <div className="demo-docket" aria-label="Sample case documents">
                  <div>
                    <FileText size={18} />
                    <span>
                      Employee complaint<small>Reported verbal approval</small>
                    </span>
                  </div>
                  <div>
                    <Scale size={18} />
                    <span>
                      Employment agreement
                      <small>Clause 8 and the rate schedule</small>
                    </span>
                  </div>
                  <div>
                    <FolderOpen size={18} />
                    <span>
                      Timesheet and payroll
                      <small>September 2026 · CW-104</small>
                    </span>
                  </div>
                </div>
              </section>
              <section className="panel">
                <div className="section-heading">
                  <div>
                    <h2>Cases on this device</h2>
                  </div>
                  {cases.length > 0 && (
                    <label className="search-box">
                      <Search size={16} />
                      <input
                        aria-label="Search cases"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Find a case…"
                      />
                    </label>
                  )}
                </div>
                <div className="case-table">
                  {cases.length > 0 && (
                    <div className="table-head">
                      <span>Case</span>
                      <span>Evidence</span>
                      <span>Review progress</span>
                      <span>Status</span>
                      <span />
                    </div>
                  )}
                  {cases
                    .filter((c) =>
                      c.title.toLowerCase().includes(query.toLowerCase()),
                    )
                    .map((c) => {
                      const count = c.findings.filter(
                        (f) => findingDisplay(f, c).review !== "unresolved",
                      ).length;
                      const differences = currentReconciliation(c).filter(
                        (r) => r.status === "withheld" || r.difference !== "0",
                      ).length;
                      return (
                        <button
                          className="case-row"
                          key={c.id}
                          onClick={() => {
                            switchCase(c.id);
                            navigate("Investigation");
                          }}
                        >
                          <span className="row">
                            <span className="case-icon">
                              <FolderOpen size={20} />
                            </span>
                            <span>
                              <strong>{c.title}</strong>
                              <small>
                                {c.synthetic
                                  ? "Synthetic demonstration"
                                  : "Confidential investigation"}{" "}
                                · {new Date(c.created).toLocaleDateString()}
                              </small>
                            </span>
                          </span>
                          <span>
                            {c.documents.length} documents
                            {differences > 0 && (
                              <small>
                                {differences} reconciliation{" "}
                                {differences === 1 ? "issue" : "issues"}
                              </small>
                            )}
                          </span>
                          <span>
                            <span className="progress">
                              <i
                                style={{
                                  width: `${c.findings.length ? (count / c.findings.length) * 100 : 0}%`,
                                }}
                              />
                            </span>
                            <small>
                              {count} of {c.findings.length} reviewed
                            </small>
                          </span>
                          <span>
                            <span className="tag">
                              {c.status === "active"
                                ? "In progress"
                                : "Archived"}
                            </span>
                          </span>
                          <ChevronRight size={18} />
                        </button>
                      );
                    })}
                  {!cases.length ? (
                    <div className="empty">
                      <FolderOpen size={32} />
                      <h3>Your first investigation starts here</h3>
                      <p>
                        Create a private case or explore the fictional overtime
                        case.
                      </p>
                    </div>
                  ) : !cases.some((c) =>
                      c.title.toLowerCase().includes(query.toLowerCase()),
                    ) ? (
                    <div className="empty">
                      <p>No cases match that search.</p>
                    </div>
                  ) : null}
                </div>
              </section>
              {cases.some((c) => c.activity.length) && (
                <div className="dashboard-bottom">
                  <section className="panel">
                    <div className="section-heading">
                      <h2>Recent activity</h2>
                      <Activity size={17} />
                    </div>
                    {cases
                      .flatMap((c) =>
                        c.activity.map((a) => ({ ...a, caseTitle: c.title })),
                      )
                      .sort((a, b) => b.date.localeCompare(a.date))
                      .slice(0, 4)
                      .map((a, i) => (
                        <div key={i} className="activity">
                          <span className="activity-dot" />
                          <div>
                            <strong>{a.text}</strong>
                            <small>{a.caseTitle}</small>
                          </div>
                          <time>
                            {new Date(a.date).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </time>
                        </div>
                      ))}
                  </section>
                </div>
              )}
            </>
          ) : page === "Privacy center" ? (
            <>
              <div className="privacy-intro">
                <ShieldCheck size={28} />
                <div>
                  <h2>Control what leaves this device</h2>
                  <p>
                    This browser stores your case records. Document analysis
                    runs on the device and requires a supported Chrome model.
                  </p>
                </div>
              </div>
              <div className="three-columns">
                <section className="panel inset">
                  <LockKeyhole />
                  <h3>Case evidence</h3>
                  <p>
                    Source passages go only to the device model. You can still
                    read, reconcile and export your records when local AI is
                    unavailable.
                  </p>
                </section>
                <section className="panel inset">
                  <GitBranch />
                  <h3>Generic checklists</h3>
                  <p>
                    Fixed checklist prompts contain no case data. The cloud can
                    answer when the device model is unavailable.
                  </p>
                </section>
                <section className="panel inset">
                  <ShieldCheck />
                  <h3>Cloud assistance</h3>
                  <p>
                    Preview the recorded, paid and difference hours for one
                    group. You authorize exactly those values for a single
                    request.
                  </p>
                  {disclosable.length > 1 && (
                    <label>
                      Employee ID and period
                      <select
                        value={disclosureKey}
                        onChange={(event) =>
                          setDisclosureKey(event.target.value)
                        }
                      >
                        <option value="">Choose records</option>
                        {disclosable.map((r) => (
                          <option
                            key={calculationKey(r)}
                            value={calculationKey(r)}
                          >
                            {r.employee} · {r.period}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <button
                    className="button"
                    onClick={disclosure}
                    disabled={busy}
                  >
                    Prepare disclosure
                  </button>
                </section>
              </div>
              <section className="panel inset inference">
                <div className="section-heading">
                  <div>
                    <h2>On-device model and checklist</h2>
                    <p>
                      Check model availability, prepare a download or try a
                      public prompt. The response shows where Firebase ran it.
                    </p>
                  </div>
                  <span className="tag">
                    {configured ? "Project configured" : "Setup required"}
                  </span>
                </div>
                <dl>
                  <div>
                    <dt>Device model</dt>
                    <dd aria-live="polite" data-testid="device-status">
                      {deviceLabels[availability] ?? availability}
                    </dd>
                  </div>
                  <div>
                    <dt>Where AI last ran</dt>
                    <dd>{lastSource}</dd>
                  </div>
                  {progress !== undefined && (
                    <div>
                      <dt>Download</dt>
                      <dd>
                        <progress
                          aria-label="Model download"
                          value={progress}
                          max={1}
                        />{" "}
                        {Math.round(progress * 100)}%
                      </dd>
                    </div>
                  )}
                </dl>
                <div className="privacy-actions">
                  <section aria-labelledby="device-controls">
                    <h3 id="device-controls">Device controls</h3>
                    <div className="row wrap">
                      <button
                        className="button"
                        disabled={busy || availability === "Checking…"}
                        onClick={() => void checkDevice()}
                      >
                        Check device availability
                      </button>
                      <button
                        className="button"
                        disabled={busy || availability === "available"}
                        onClick={() => void runAI("prepare")}
                      >
                        Prepare on-device model
                      </button>
                      <button
                        className="button"
                        disabled={busy}
                        onClick={() => runAI("local")}
                      >
                        Test real local inference
                      </button>
                    </div>
                  </section>
                  <section aria-labelledby="public-checklist">
                    <h3 id="public-checklist">Public checklist</h3>
                    <p className="muted small">
                      Uses a generic prompt. It can run on this device or in the
                      cloud.
                    </p>
                    <div className="row wrap">
                      <select
                        aria-label="Safe checklist topic"
                        value={safeTask}
                        onChange={(e) =>
                          setSafeTask(e.target.value as typeof safeTask)
                        }
                      >
                        <option value="overtime">
                          Generic overtime checklist
                        </option>
                        <option value="witnesses">
                          Generic witness checklist
                        </option>
                      </select>
                      <button
                        className="button primary"
                        disabled={busy}
                        onClick={() => runAI("hybrid")}
                      >
                        Generate safe hybrid checklist
                      </button>
                    </div>
                  </section>
                </div>
                {busy && inferenceController.current && (
                  <div className="analysis-progress">
                    <span role="status">
                      {progress === undefined
                        ? "Waiting for the model. A first download can take several minutes."
                        : "Chrome is preparing the model. A download can continue after you stop this request."}
                    </span>
                    <button
                      className="button"
                      onClick={() => inferenceController.current?.abort()}
                    >
                      Stop AI request
                    </button>
                  </div>
                )}
                {aiOutput && (
                  <>
                    <h3>AI response · {aiSource}</h3>
                    <pre
                      className="output"
                      data-testid="inference-output"
                      data-source={aiSource}
                    >
                      {aiOutput}
                    </pre>
                  </>
                )}
                {cloudResult && (
                  <>
                    <h3>Cloud assistance · {cloudSource}</h3>
                    <pre
                      className="output"
                      data-testid="cloud-output"
                      data-source={cloudSource}
                    >
                      {cloudResult}
                    </pre>
                  </>
                )}
                <p className="muted small">
                  Local AI requires Chrome Desktop with the Gemini Nano model
                  enabled. See the setup guide if the device cannot prepare it.
                </p>
              </section>
            </>
          ) : page === "Settings" ? (
            <section className="panel inset">
              <h2>Workspace preferences</h2>
              <label>
                Appearance
                <select
                  value={theme}
                  onChange={(e) => setTheme(e.target.value)}
                >
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                </select>
              </label>
              <label className="guide-preference">
                <input
                  type="checkbox"
                  checked={guided}
                  onChange={(event) => changeGuided(event.target.checked)}
                />
                Show guided tips
              </label>
              <p>
                Browser storage is local and is not application-level encrypted.
                Use a protected device. Clearing browser site data removes all
                cases. Browser or OneDrive backups and exported files are
                outside this app’s deletion controls.
              </p>
              <p>
                Firebase setup: copy .env.example to .env.local, enter your web
                configuration and reCAPTCHA Enterprise site key, enable AI Logic
                and enforce App Check in the Firebase console.
              </p>
              {active && (
                <div className="row wrap">
                  <button
                    className="button"
                    onClick={() => {
                      setTitle(active.title);
                      setDialog("rename");
                    }}
                  >
                    Rename case
                  </button>
                  <button
                    className="button"
                    disabled={busy}
                    onClick={() =>
                      void action(() =>
                        updateCase(active.id, (latest) =>
                          recordActivity(
                            {
                              ...latest,
                              status:
                                latest.status === "active"
                                  ? "archived"
                                  : "active",
                            },
                            "Changed archive status",
                          ),
                        ),
                      )
                    }
                  >
                    <Archive size={16} />
                    {active.status === "active" ? "Archive" : "Restore"} case
                  </button>
                  <button
                    className="button"
                    onClick={() => void exportCase("json")}
                  >
                    <Download size={16} />
                    Export case JSON
                  </button>
                  <button
                    className="button danger"
                    onClick={() => setDialog("delete")}
                  >
                    <Trash2 size={16} />
                    Delete case
                  </button>
                </div>
              )}
            </section>
          ) : page === "Data workbench" ? (
            <Suspense
              fallback={
                <p className="muted" role="status">
                  Opening data workbench…
                </p>
              }
            >
              <DataWorkbench />
            </Suspense>
          ) : !active ? (
            <div className="panel empty">
              <FolderOpen size={38} />
              <h2>Select an investigation</h2>
              <p>
                Select a case under Current case or start a new one. The demo
                uses fictional records.
              </p>
              <button className="button primary" onClick={loadDemo}>
                Load demo case
              </button>
            </div>
          ) : (
            <>
              <div className="case-context">
                <span className="tag">
                  {active.synthetic ? "Synthetic data" : "Confidential"}
                </span>
                <span>
                  <FileText size={14} />
                  {active.documents.length} documents
                </span>
                <span>
                  {reviewed} of {active.findings.length} findings reviewed
                </span>
                {active.status === "archived" && (
                  <span className="tag">Archived case</span>
                )}
              </div>
              <nav className="case-workflow" aria-label="Case workflow">
                {(
                  [
                    [
                      "Documents",
                      "Review records",
                      `${active.documents.length} imported`,
                      FileText,
                    ],
                    [
                      "Investigation",
                      "Reconcile hours",
                      active.analysisVersion === RECORD_CHECK_VERSION
                        ? "Analysis run"
                        : "Ready to analyze",
                      Search,
                    ],
                    [
                      "Findings",
                      "Review queue",
                      `${active.findings.length - reviewed} to review`,
                      Scale,
                    ],
                    [
                      "Reports",
                      "Prepare report",
                      "Preview and export",
                      Download,
                    ],
                  ] as const
                ).map(([id, name, detail, Icon]) => (
                  <button
                    key={id}
                    aria-current={page === id ? "step" : undefined}
                    onClick={() => navigate(id)}
                  >
                    <Icon size={17} />
                    <span>
                      {name}
                      <small>{detail}</small>
                    </span>
                  </button>
                ))}
              </nav>
              {comparison.length > 0 && page !== "Case intelligence" && (
                <button
                  className="button compare-shortcut"
                  onClick={() => navigate("Case intelligence")}
                >
                  <GitCompareArrows size={16} /> Compare sources (
                  {comparison.length}/2)
                </button>
              )}
              {page === "Case intelligence" ? (
                <>
                  {comparison.length > 0 && (
                    <SourceComparison
                      key={active.id}
                      caseFile={active}
                      selected={comparison}
                      onInspect={inspect}
                      onRemove={selectPassage}
                      onSave={(note) => void saveManualComparison(note)}
                    />
                  )}
                  <Suspense
                    fallback={
                      <div role="status" className="panel inset">
                        Opening the intelligence workbench…
                      </div>
                    }
                  >
                    <IntelligencePanel
                      key={active.id}
                      caseFile={active}
                      busy={busy}
                      stage={analysisStage}
                      deviceState={availability}
                      deviceLabel={deviceLabels[availability] ?? availability}
                      preparing={preparingModel}
                      downloadProgress={progress}
                      onCheckDevice={() => void checkDevice()}
                      onPrepareDevice={() => void runAI("prepare")}
                      onRun={() => void runIntelligence()}
                      onStop={() => inferenceController.current?.abort()}
                      onInspect={inspect}
                      onDocuments={() => navigate("Documents")}
                      onPrivacy={() => navigate("Privacy center")}
                      onPromote={(item) => void promoteEvidence(item)}
                      onReview={(item, patch) =>
                        void reviewComparison(item, patch)
                      }
                    />
                  </Suspense>
                </>
              ) : page === "Documents" ? (
                <section className="panel document-register">
                  <div className="section-heading">
                    <div>
                      <h2>Evidence register</h2>
                      <p>
                        Open any file to read the source or select passages for
                        comparison.
                      </p>
                    </div>
                    <button
                      className="button"
                      onClick={() => navigate("Data workbench")}
                    >
                      <Table2 size={16} aria-hidden="true" /> Review a large CSV
                    </button>
                  </div>
                  <div className="document-grid">
                    {active.documents.map((d) => (
                      <article className="panel document" key={d.id}>
                        <div className="row between">
                          <span className="document-icon">
                            <FileText size={23} />
                          </span>
                          <span className="tag">{d.type.toUpperCase()}</span>
                        </div>
                        <h3>{d.name}</h3>
                        <p className="muted">
                          {d.anchors.length} source passages · locally extracted
                        </p>
                        {d.warnings?.map((warning, index) => (
                          <p className="warning" key={index}>
                            {warning}
                          </p>
                        ))}
                        <p className="excerpt" dir="auto">
                          {(
                            d.anchors[0]?.sourceText ?? d.anchors[0]?.text
                          )?.slice(0, 200)}
                        </p>
                        <div className="row wrap">
                          <button
                            className="button"
                            onClick={() => setSource({ document: d })}
                          >
                            Inspect source
                          </button>
                        </div>
                      </article>
                    ))}
                    <button
                      className="upload-tile"
                      disabled={busy}
                      onClick={() => upload.current?.click()}
                    >
                      <Upload size={28} />
                      <strong>Import evidence</strong>
                      <span>PDF, TXT or CSV · up to 15 MB each</span>
                    </button>
                  </div>
                </section>
              ) : page === "Investigation" ? (
                <div className="investigation-layout">
                  <section>
                    <div className="section-heading">
                      <div>
                        <h2>Financial reconciliation</h2>
                        <p>
                          Compare supplied timesheet and payroll rows by
                          employee ID and period.
                        </p>
                      </div>
                      <span className="tag blue">Calculated from records</span>
                    </div>
                    {active.recordIssues?.map((issue) => (
                      <div className="notice" key={sourceKey(issue.reference)}>
                        <p>{issue.message}</p>
                        {sourceButtons([issue.reference])}
                      </div>
                    ))}
                    {!reconciliation.length ? (
                      <div className="panel empty">
                        <Search size={28} />
                        <h3>
                          {active.analysisVersion
                            ? "No comparable overtime records"
                            : active.documents.length
                              ? "Ready to examine the record"
                              : "Import the source records"}
                        </h3>
                        <p>
                          {active.analysisVersion
                            ? "Read the imported sources or check the CSV template in the setup guide."
                            : "Analyze imported sources for dated passages, overtime statements and comparable records."}
                        </p>
                        {active.documents.length > 0 &&
                          !active.analysisVersion && (
                            <button
                              className="button primary"
                              disabled={busy}
                              onClick={runAnalysis}
                            >
                              Analyze evidence
                            </button>
                          )}
                      </div>
                    ) : (
                      reconciliation.map((r) => (
                        <section
                          className="reconciliation"
                          key={calculationKey(r)}
                        >
                          <div className="row between wrap">
                            <div>
                              <h3>Overtime reconciliation</h3>
                              <p className="muted small">
                                ID {r.employee} · {r.period}
                              </p>
                            </div>
                            <span
                              className={`tag ${r.status !== "calculated" || r.difference !== "0" ? "amber" : "blue"}`}
                            >
                              {r.status !== "calculated"
                                ? "Needs records review"
                                : r.difference === "0"
                                  ? "Hours match"
                                  : "Difference to review"}
                            </span>
                          </div>
                          <table
                            className="calculation"
                            aria-label={`Overtime hours for ${r.employee}, ${r.period}`}
                          >
                            <thead>
                              <tr>
                                <th scope="col">Recorded</th>
                                <th scope="col">Paid</th>
                                <th scope="col">Recorded minus paid</th>
                              </tr>
                            </thead>
                            <tbody>
                              <tr>
                                <td>
                                  <strong>
                                    {r.recorded}
                                    {/^[0-9]/.test(r.recorded) && (
                                      <small> h</small>
                                    )}
                                  </strong>
                                </td>
                                <td>
                                  <strong>
                                    {r.paid}
                                    {/^[0-9]/.test(r.paid) && <small> h</small>}
                                  </strong>
                                </td>
                                <td className="difference">
                                  <strong>
                                    {r.status === "calculated"
                                      ? r.difference
                                      : "Withheld"}
                                    {r.status === "calculated" && (
                                      <small> h</small>
                                    )}
                                  </strong>
                                </td>
                              </tr>
                            </tbody>
                          </table>
                          <p className="muted small">
                            The totals cover the supplied rows. Verify
                            completeness, approval and rates against the source
                            records.
                          </p>
                          {r.warnings.length > 0 && (
                            <ul className="record-warnings">
                              {r.warnings.map((w, j) => (
                                <li key={j}>{w}</li>
                              ))}
                            </ul>
                          )}
                          <p className="citation-heading">Supporting records</p>
                          {sourceButtons(r.references)}
                        </section>
                      ))
                    )}
                    <div className="section-heading">
                      <h2>Source leads</h2>
                      <div className="row wrap">
                        <button
                          className="quiet-action"
                          onClick={() => navigate("Case intelligence")}
                        >
                          Review with local AI <ArrowRight size={14} />
                        </button>
                        <button
                          className="quiet-action"
                          onClick={() => navigate("Findings")}
                        >
                          Open findings <ArrowRight size={14} />
                        </button>
                      </div>
                    </div>
                    {active.findings
                      .filter(
                        (f) =>
                          f.title === "Cross-domain review question" ||
                          f.domain === "Legal",
                      )
                      .sort(
                        (a, b) =>
                          Number(a.domain !== "Legal") -
                          Number(b.domain !== "Legal"),
                      )
                      .slice(0, 3)
                      .map(findingCard)}
                  </section>
                  <aside className="timeline panel inset">
                    <div className="row between">
                      <h2>Dates in sources</h2>
                      <Clock3 size={17} />
                    </div>
                    <p className="muted small">
                      Open a source to check what each date refers to.
                    </p>
                    {active.events.map((ev) => (
                      <div className="timeline-event" key={ev.id}>
                        <div className="row between wrap">
                          <time dateTime={ev.date}>{ev.date}</time>
                          {ev.review !== "unresolved" && (
                            <span
                              className="review-state"
                              data-review={ev.review}
                            >
                              {ev.review}
                            </span>
                          )}
                        </div>
                        <p dir="auto">{ev.title}</p>
                        {sourceButtons([ev.reference])}
                        <details>
                          <summary>Review date</summary>
                          <label>
                            Date for report
                            <input
                              type="date"
                              value={ev.date}
                              onChange={(e) => {
                                if (e.target.value)
                                  void reviewDate(ev, {
                                    date: e.target.value,
                                    review: "unresolved",
                                  });
                              }}
                            />
                          </label>
                          <label>
                            Description
                            <textarea
                              defaultValue={ev.title}
                              onBlur={(e) => {
                                if (e.target.value !== ev.title)
                                  void reviewDate(ev, {
                                    title: e.target.value,
                                    review: "unresolved",
                                  });
                              }}
                            />
                          </label>
                          <select
                            aria-label={`Review date ${ev.date}`}
                            value={ev.review}
                            onChange={(e) => {
                              if (
                                e.target.value !== "verified" ||
                                window.confirm(
                                  "Confirm you checked this date against the source.",
                                )
                              )
                                void reviewDate(ev, {
                                  review: e.target.value as typeof ev.review,
                                });
                            }}
                          >
                            <option value="unresolved">Needs review</option>
                            <option value="verified">
                              Verified by investigator
                            </option>
                            <option value="rejected">Rejected</option>
                          </select>
                        </details>
                      </div>
                    ))}
                    {!active.events.length && (
                      <p className="muted">
                        {active.analysisVersion
                          ? "No dated passages were identified."
                          : "Run analysis to find dated passages."}
                      </p>
                    )}
                  </aside>
                </div>
              ) : page === "Findings" ? (
                <>
                  <div className="section-heading">
                    <div>
                      <h2>Human review queue</h2>
                      <p>
                        Accept for inclusion, reject, annotate, or verify
                        against the original source.
                      </p>
                    </div>
                    <span className="tag">
                      {active.findings.length} findings
                    </span>
                  </div>
                  <div className="findings-grid">
                    {active.findings.map(findingCard)}
                  </div>
                  {Boolean(active.historicalFindings?.length) && (
                    <details className="panel inset">
                      <summary>
                        Historical findings and notes (
                        {active.historicalFindings?.length})
                      </summary>
                      <p className="muted small">
                        These results were superseded by a later evidence
                        import. They are preserved for reference and are not
                        current findings.
                      </p>
                      {active.historicalFindings?.map((f) => (
                        <article className="finding" key={f.id}>
                          <span className="tag">
                            Historical · {f.kind} · {f.review}
                          </span>
                          <h3>
                            {active ? findingDisplay(f, active).title : f.title}
                          </h3>
                          <p>{findingDisplay(f, active).body}</p>
                          <p>Investigator notes: {f.notes || "None"}</p>
                          {sourceButtons(f.references)}
                        </article>
                      ))}
                    </details>
                  )}
                  {!active.findings.length && (
                    <div className="panel empty">
                      Run evidence analysis to create reviewable findings.
                    </div>
                  )}
                </>
              ) : page === "Evidence graph" ? (
                <section className="panel inset">
                  <div className="section-heading">
                    <div>
                      <h2>The evidence behind the question</h2>
                      <p>
                        Documentary relationships are review suggestions, not
                        verified causal links.
                      </p>
                    </div>
                    <span className="tag">Click a source to inspect</span>
                  </div>
                  <div className="evidence-graph">
                    {(["HR", "Legal", "Finance"] as const).map((domain) => (
                      <div className="graph-column" key={domain}>
                        <span className="tag blue">{domain}</span>
                        {active.findings
                          .filter((f) => f.domain === domain)
                          .map((f) => (
                            <button
                              className="graph-node"
                              key={f.id}
                              onClick={() =>
                                f.references[0] && inspect(f.references[0])
                              }
                            >
                              <FileText size={19} />
                              <strong>
                                {active
                                  ? findingDisplay(f, active).title
                                  : f.title}
                              </strong>
                              <span>
                                {findingDisplay(f, active).body.slice(0, 150)}
                              </span>
                              <small>
                                {f.references.length} source references ·
                                unverified link
                              </small>
                            </button>
                          ))}
                      </div>
                    ))}
                  </div>
                  <div className="graph-join">
                    <GitBranch size={24} />
                    <h3>Unified review question</h3>
                    <p>
                      {active.findings
                        .filter(
                          (f) => f.title === "Cross-domain review question",
                        )
                        .map((f) => findingDisplay(f, active).body)[0] ??
                        "Analyze HR, contractual and financial records to establish source-linked review questions."}
                    </p>
                  </div>
                  {active.findings
                    .filter((f) => f.domain === "Connected")
                    .map((f) => sourceButtons(f.references))}
                </section>
              ) : page === "Reports" ? (
                <section className="panel inset report-sheet">
                  <div className="section-heading">
                    <div>
                      <h2>Investigation report</h2>
                      <p>
                        {active.synthetic
                          ? "Fictional case"
                          : "Confidential export"}{" "}
                        · {active.documents.length} source files · {reviewed} of{" "}
                        {active.findings.length} findings reviewed
                      </p>
                    </div>
                    <div className="row wrap">
                      <button
                        className="button"
                        onClick={() => void exportCase("json")}
                      >
                        Export case JSON
                      </button>
                      <button
                        className={canExportPDF ? "button" : "button primary"}
                        onClick={() => void exportCase("text")}
                      >
                        Export text
                      </button>
                      <button
                        className="button primary"
                        disabled={!canExportPDF}
                        onClick={() => void exportCase("pdf")}
                      >
                        Export PDF <Download size={16} />
                      </button>
                    </div>
                  </div>
                  {!canExportPDF && (
                    <p className="notice">
                      This report contains characters the built-in PDF font
                      cannot display. Export text to preserve the original
                      wording.
                    </p>
                  )}
                  <p className="muted small">
                    Use the text or PDF report for review. The JSON backup
                    includes original proposals and history.
                  </p>
                  <section
                    className="follow-up-brief"
                    aria-labelledby="follow-up-heading"
                  >
                    <div className="section-heading">
                      <div>
                        <h3 id="follow-up-heading">Follow-up brief</h3>
                        <p>
                          Reviewed questions, investigator notes, and source
                          locations.
                        </p>
                      </div>
                      {followUps.length > 0 && (
                        <button
                          className="button"
                          onClick={() => void exportCase("follow-up")}
                        >
                          <Download size={15} /> Export follow-up brief
                        </button>
                      )}
                    </div>
                    {followUps.length ? (
                      <ol className="follow-up-list">
                        {followUps.map((item) => (
                          <li key={item.id}>
                            <h4>{item.title}</h4>
                            <p className="muted small">{item.approval}</p>
                            {item.notes && <p dir="auto">{item.notes}</p>}
                            {sourceButtons(item.references)}
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <p className="muted">
                        Accept a suggested question or a comparison with an
                        investigator note to add a follow-up.
                      </p>
                    )}
                  </section>
                  <pre className="report-preview" dir="auto">
                    {reportPreview}
                  </pre>
                </section>
              ) : null}
            </>
          )}
        </main>
      </div>
      {source && (
        <SourceReader
          key={JSON.stringify([source.document.id, source.anchorId])}
          source={source}
          chosen={comparison}
          onClose={() => setSource(undefined)}
          onSelect={selectPassage}
          onCompare={() => {
            setSource(undefined);
            navigate("Case intelligence");
          }}
        />
      )}
      {dialog && (
        <div className="overlay">
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label={
              dialog === "cloud" ? "Cloud disclosure preview" : `${dialog} case`
            }
          >
            <div className="row between">
              <h2>
                {dialog === "cloud"
                  ? "Cloud disclosure preview"
                  : dialog === "delete"
                    ? "Delete this case?"
                    : dialog === "rename"
                      ? "Rename case"
                      : "Create an investigation"}
              </h2>
              <button
                aria-label="Close dialog"
                onClick={() => {
                  if (dialog === "cloud") {
                    inferenceController.current?.abort();
                    setPreview(undefined);
                  }
                  setDialog(null);
                }}
              >
                <X />
              </button>
            </div>
            {error && (
              <div className="error" role="alert">
                {error}
              </div>
            )}
            {dialog === "cloud" ? (
              <>
                <p>
                  Destination: Google Gemini Developer API via Firebase AI
                  Logic. Purpose: suggest neutral next investigative steps.
                </p>
                <p>
                  Only allowlisted hour totals are included. Names, identifiers,
                  filenames, quotations and source documents are excluded.
                  Context can still be sensitive; this does not guarantee
                  anonymity.
                </p>
                <pre className="output">{preview?.payload}</pre>
                <p className="muted small">
                  Approval applies once to this exact payload and case revision.
                  There is no standing cloud permission.
                </p>
                {busy && (
                  <p role="status">
                    Waiting for cloud assistance. The approved totals may
                    already have been sent.
                  </p>
                )}
                <div className="row">
                  <button
                    className="button"
                    onClick={() => {
                      inferenceController.current?.abort();
                      setPreview(undefined);
                      setDialog(null);
                    }}
                  >
                    {busy
                      ? "Stop waiting"
                      : cloudAttempted
                        ? "Close preview"
                        : "Reject and keep local"}
                  </button>
                  <button
                    className="button primary"
                    disabled={
                      busy || !preview || active?.revision !== preview.revision
                    }
                    onClick={approveCloud}
                  >
                    Authorize this payload
                  </button>
                </div>
                {preview && active?.revision !== preview.revision && (
                  <p role="status">
                    The case changed. Close this preview and review a fresh
                    disclosure.
                  </p>
                )}
              </>
            ) : dialog === "delete" ? (
              <>
                <p>
                  All documents, findings and local activity for this case will
                  be removed from this browser. Exported files and backups are
                  not deleted.
                </p>
                <div className="row">
                  <button className="button" onClick={() => setDialog(null)}>
                    Cancel
                  </button>
                  <button
                    className="button danger"
                    onClick={() =>
                      void action(async () => {
                        inferenceController.current?.abort();
                        if (active) await deleteCase(active.id);
                        switchCase(undefined);
                        setDialog(null);
                        navigate("Dashboard");
                      })
                    }
                  >
                    Delete case and evidence
                  </button>
                </div>
              </>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void action(async () => {
                    if (dialog === "rename") {
                      if (!active)
                        throw new Error("This case no longer exists.");
                      await updateCase(active.id, (latest) =>
                        recordActivity(
                          { ...latest, title: title.trim() },
                          "Renamed case",
                        ),
                      );
                    } else {
                      const c = createCase(title.trim());
                      await db.cases.add(c);
                      switchCase(c.id);
                      navigate("Documents");
                    }
                    setDialog(null);
                  });
                }}
              >
                <label>
                  Case title
                  <input
                    autoFocus
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    maxLength={160}
                    required
                  />
                </label>
                <button
                  className="button primary"
                  disabled={!title.trim() || busy}
                >
                  Save case
                </button>
              </form>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
