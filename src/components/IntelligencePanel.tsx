import { useState } from "react";
import {
  ArrowRight,
  Check,
  FileText,
  GitCompareArrows,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import type { CaseFile, Reference } from "../domain";
import {
  currentReconciliation,
  findingDisplay,
  passageLocation,
  resolveReference,
} from "../evidence-safety";
import {
  ENGINE_VERSION,
  currentIntelligence,
  evidenceReviewKey,
  type EvidenceComparison,
  type EvidenceItem,
} from "../intelligence";
interface Props {
  caseFile: CaseFile;
  busy: boolean;
  stage: string;
  deviceState: string;
  deviceLabel: string;
  preparing: boolean;
  downloadProgress?: number;
  onCheckDevice: () => void;
  onPrepareDevice: () => void;
  onRun: () => void;
  onStop: () => void;
  onInspect: (ref: Reference) => void;
  onDocuments: () => void;
  onPrivacy: () => void;
  onPromote: (item: EvidenceItem) => void;
  onReview: (
    comparison: EvidenceComparison,
    patch: Partial<EvidenceComparison>,
  ) => void;
}
export default function IntelligencePanel({
  caseFile: c,
  busy,
  stage,
  deviceState,
  deviceLabel,
  preparing,
  downloadProgress,
  onCheckDevice,
  onPrepareDevice,
  onRun,
  onStop,
  onInspect,
  onDocuments,
  onPrivacy,
  onPromote,
  onReview,
}: Props) {
  const tabs = [
    "Overview",
    "Statements",
    "Contract review",
    "Mentions",
    "Questions",
  ];
  const [tab, setTab] = useState("Overview"),
    [query, setQuery] = useState(""),
    [selected, setSelected] = useState<string[]>([]);
  const legacy = c.intelligence && c.intelligence.version !== ENGINE_VERSION;
  const analysis = currentIntelligence(c),
    items = analysis?.documents.flatMap((d) => d.items) ?? [],
    linked = items.filter((i) => i.sourceStatus === "source-linked");
  const stale = Boolean(c.intelligence && !analysis && !legacy);
  const filtered = items.filter(
    (i) =>
      (tab === "Overview" ||
        tab === "Questions" ||
        (tab === "Statements"
          ? i.kind === "statement"
          : tab === "Contract review"
            ? i.kind === "clause"
            : Boolean(i.sourceMentions?.length))) &&
      `${i.interpretation} ${i.subject} ${i.quote}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const pairs = analysis?.comparisons ?? [];
  const coverage = analysis?.comparisonCoverage;
  const hasPendingBatches = Boolean(
    coverage && coverage.completed.length < coverage.plannedBatches,
  );
  const source = (item: EvidenceItem) => {
    const ref = item.reference && resolveReference(c, item.reference);
    return (
      <button
        className="evidence-citation"
        disabled={!ref}
        onClick={() => item.reference && onInspect(item.reference)}
      >
        <FileText size={14} />
        <span>{ref?.document.name ?? "No matching source"}</span>
        {ref && <small>{passageLocation(ref.anchor)}</small>}
      </button>
    );
  };
  const quote = (item: EvidenceItem) => (
    <div className="quoted-evidence">
      {(
        item.sourceContext ?? [{ text: item.quote, anchorId: item.anchorId }]
      ).map((passage, index) => (
        <div key={index}>
          <small className="item-category">
            {passage.anchorId === item.reference?.anchorId
              ? "Selected passage"
              : "Adjacent source context"}
          </small>
          <blockquote dir="auto">
            {passage.text || "Unsupported quote withheld."}
          </blockquote>
        </div>
      ))}
      {source(item)}
    </div>
  );
  const chosen = selected
    .map((id) => items.find((i) => i.id === id))
    .filter((i): i is EvidenceItem => Boolean(i));
  const chosenIds = chosen.map((i) => i.id);
  const inQueue = (item: EvidenceItem) =>
    c.findings.some(
      (f) => f.originKey === item.id || f.originKey === evidenceReviewKey(item),
    );
  return (
    <div className="intelligence-workbench">
      <section className="intelligence-command">
        <div className="command-icon">
          <Sparkles size={24} />
        </div>
        <div>
          <h2>Find passages to review together</h2>
          <p>
            Gemini Nano can select passages and suggest pairs. Open the source
            to check the full wording before you review a suggestion.
          </p>
        </div>
        <div className="command-actions">
          <span className="tag">
            <ShieldCheck size={12} />
            On-device only
          </span>
          <button
            className="button primary"
            disabled={busy || !c.documents.length}
            onClick={onRun}
          >
            <Sparkles size={16} />
            {busy && stage
              ? "Analyzing locally…"
              : hasPendingBatches
                ? "Continue local review"
                : analysis
                  ? "Refresh local intelligence"
                  : "Generate local intelligence"}
          </button>
        </div>
      </section>
      <section className="local-model-setup" aria-label="Device model setup">
        <div>
          <h3>On-device model</h3>
          <p role="status">
            {preparing ? "Preparing the model in Chrome…" : deviceLabel}
            {preparing && downloadProgress !== undefined && (
              <>
                {" "}
                <progress
                  aria-label="Model download"
                  value={downloadProgress}
                  max={1}
                />{" "}
                {Math.round(downloadProgress * 100)}%
              </>
            )}
          </p>
        </div>
        <div className="row wrap">
          {preparing ? (
            <button className="button" onClick={onStop}>
              Stop waiting
            </button>
          ) : (
            <>
              <button
                className="button"
                disabled={busy || deviceState === "Checking…"}
                onClick={onCheckDevice}
              >
                Check device availability
              </button>
              {(deviceState === "downloadable" ||
                deviceState === "downloading") && (
                <button
                  className="button"
                  disabled={busy}
                  onClick={onPrepareDevice}
                >
                  Prepare on-device model
                </button>
              )}
              {(deviceState === "unavailable" ||
                deviceState === "unsupported / flag disabled") && (
                <button className="quiet-action" onClick={onPrivacy}>
                  Model setup help
                </button>
              )}
            </>
          )}
        </div>
      </section>
      {busy && stage && (
        <div className="analysis-progress">
          <span className="status-spinner" />
          <div>
            <strong role="status">{stage}</strong>
            <p>
              A first download can take several minutes. Stopping the analysis
              keeps completed work and Chrome may continue the download.
            </p>
          </div>
          <button className="button" onClick={onStop}>
            Stop analysis
          </button>
        </div>
      )}
      {stale && (
        <div className="notice">
          The saved run needs a refresh against the current documents. Earlier
          results remain in the case backup.
        </div>
      )}
      {legacy && (
        <div className="notice">
          Older AI proposals are withheld from this view. Refresh local
          intelligence to apply the current source and quality checks. Original
          data remains in the case backup.
        </div>
      )}
      {analysis?.warnings.map((warning, i) => (
        <div className="notice" key={i}>
          {warning}
        </div>
      ))}
      {coverage && coverage.plannedBatches > 0 && (
        <section
          className="comparison-coverage"
          aria-label="Passage comparison coverage"
        >
          <div className="row between wrap">
            <h3>
              {coverage.considered} of {coverage.candidates} selected passages
              checked for pairs
            </h3>
            <span className="muted small">
              {coverage.completed.length} of {coverage.plannedBatches}{" "}
              comparison batches
            </span>
          </div>
          <progress
            aria-label="Selected passages checked"
            value={coverage.considered}
            max={coverage.candidates}
          />
          <p className="muted small">
            Coverage counts the passages presented to Nano in completed batches.
            Open Documents to compare any original passages yourself.
          </p>
        </section>
      )}
      <div className="intelligence-layout">
        <section>
          <div
            className="workbench-tabs"
            role="tablist"
            aria-label="Case intelligence views"
          >
            {tabs.map((name, index) => (
              <button
                key={name}
                role="tab"
                aria-selected={tab === name}
                id={`intelligence-tab-${index}`}
                aria-controls="intelligence-results"
                tabIndex={tab === name ? 0 : -1}
                onKeyDown={(event) => {
                  const next =
                    event.key === "ArrowRight"
                      ? (index + 1) % tabs.length
                      : event.key === "ArrowLeft"
                        ? (index + tabs.length - 1) % tabs.length
                        : event.key === "Home"
                          ? 0
                          : event.key === "End"
                            ? tabs.length - 1
                            : undefined;
                  if (next === undefined) return;
                  event.preventDefault();
                  setTab(tabs[next]);
                  event.currentTarget.parentElement
                    ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
                    .item(next)
                    ?.focus();
                }}
                onClick={() => setTab(name)}
              >
                {name}
              </button>
            ))}
          </div>
          <div
            id="intelligence-results"
            role="tabpanel"
            aria-labelledby={`intelligence-tab-${tabs.indexOf(tab)}`}
          >
            {!analysis || !items.length ? (
              <div className="intelligence-empty">
                <GitCompareArrows size={28} />
                <h3>
                  {analysis?.status === "blocked"
                    ? "Local analysis is unavailable"
                    : analysis
                      ? "No passages selected"
                      : "Start with the source records"}
                </h3>
                <p>
                  Open a document to select two passages yourself. Use local AI
                  when the Chrome model is ready to suggest passages for review.
                </p>
                <div className="row wrap">
                  <button className="button" onClick={onDocuments}>
                    Open evidence register <ArrowRight size={14} />
                  </button>
                  {!analysis && (
                    <button className="button" onClick={onPrivacy}>
                      Check model setup
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <>
                <div className="intelligence-toolbar">
                  <span>
                    {linked.length} source-linked selections · {pairs.length}{" "}
                    review questions
                  </span>
                  {tab !== "Questions" && (
                    <input
                      aria-label="Search selected passages"
                      placeholder="Search selected passages…"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  )}
                </div>
                {tab !== "Questions" && (
                  <div className="evidence-item-list">
                    {filtered.map((item) => (
                      <article className="intelligence-item" key={item.id}>
                        <div className="row between">
                          <div className="row">
                            <span className="tag blue">
                              Suggested {item.domain}
                            </span>
                            <span className="item-category">
                              {item.kind.replaceAll("_", " ")}
                            </span>
                          </div>
                          <span className="item-modality">
                            Source review required
                          </span>
                        </div>
                        <h3>{item.interpretation}</h3>
                        {Boolean(
                          item.sourceMentions?.length ||
                          item.datesInContext?.length,
                        ) && (
                          <p className="item-party">
                            <Users size={14} />
                            {item.sourceMentions?.length
                              ? `Text mentions · ${item.sourceMentions.join(", ")}. `
                              : ""}
                            {item.datesInContext?.length
                              ? `Dates in the passage · ${item.datesInContext.join(", ")}.`
                              : ""}
                          </p>
                        )}
                        {quote(item)}
                        {!item.reference && (
                          <p className="warning">
                            The proposed passage did not match the source.
                          </p>
                        )}
                        <div className="item-actions">
                          <label>
                            <input
                              type="checkbox"
                              checked={chosenIds.includes(item.id)}
                              disabled={
                                !item.reference ||
                                (!chosenIds.includes(item.id) &&
                                  chosenIds.length >= 2)
                              }
                              onChange={(e) =>
                                setSelected(
                                  e.target.checked
                                    ? [...chosenIds, item.id]
                                    : chosenIds.filter((id) => id !== item.id),
                                )
                              }
                            />
                            Compare passage
                          </label>
                          <button
                            className="button"
                            disabled={inQueue(item) || !item.reference || stale}
                            onClick={() => onPromote(item)}
                          >
                            {inQueue(item)
                              ? "In review queue"
                              : "Send to review queue"}
                          </button>
                        </div>
                      </article>
                    ))}
                    {!filtered.length && (
                      <p className="empty muted">
                        No passages match this view or search.
                      </p>
                    )}
                  </div>
                )}
                {chosen.length > 0 && (
                  <section className="comparison-desk">
                    <div className="row between">
                      <h3>Your evidence comparison</h3>
                      <button
                        aria-label="Clear selected passages"
                        onClick={() => setSelected([])}
                      >
                        <X size={16} />
                      </button>
                    </div>
                    <p className="muted small">
                      Compare the complete passages and their conditions before
                      deciding whether they conflict.
                    </p>
                    <div className="comparison-quotes">
                      {chosen.map((item) => (
                        <div key={item.id}>
                          <span className="tag">
                            {item.domain} · {item.modality}
                          </span>
                          {quote(item)}
                        </div>
                      ))}
                    </div>
                  </section>
                )}
                {(tab === "Overview" || tab === "Questions") && (
                  <section className="comparison-section">
                    <div className="section-heading">
                      <div>
                        <h2>Suggested passage pairs</h2>
                        <p>
                          Review each pair before accepting a question for
                          follow-up.
                        </p>
                      </div>
                    </div>
                    {!pairs.length && (
                      <p className="muted">
                        No pairs were suggested. Use the source reader to
                        compare passages yourself.
                      </p>
                    )}
                    {pairs.map((pair) => {
                      const left = items.find((i) => i.id === pair.leftId),
                        right = items.find((i) => i.id === pair.rightId);
                      if (!left || !right) return null;
                      return (
                        <article key={pair.id} className="semantic-comparison">
                          <div className="row between">
                            <span className="tag amber">
                              AI-suggested question
                            </span>
                            <span className="muted small">{pair.review}</span>
                          </div>
                          <h3>{pair.explanation}</h3>
                          <div className="comparison-quotes">
                            {quote(left)}
                            {quote(right)}
                          </div>
                          <div className="investigation-question">
                            <MessageSquare size={17} />
                            <p>{pair.question}</p>
                          </div>
                          <label>
                            Comparison notes
                            <textarea
                              defaultValue={pair.notes}
                              onBlur={(e) =>
                                e.target.value !== pair.notes &&
                                onReview(pair, { notes: e.target.value })
                              }
                            />
                          </label>
                          <div className="row">
                            <button
                              className="button"
                              disabled={stale}
                              onClick={() =>
                                onReview(pair, { review: "accepted" })
                              }
                            >
                              <Check size={14} />
                              Accept as a review question
                            </button>
                            <button
                              className="button"
                              onClick={() =>
                                onReview(pair, { review: "rejected" })
                              }
                            >
                              Dismiss suggestion
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </section>
                )}
              </>
            )}
          </div>
        </section>
        <aside className="intelligence-rail">
          <section>
            <h3>Investigation readiness</h3>
            <ul className="readiness-list">
              {[
                ["Evidence imported", c.documents.length > 0],
                [
                  "Supplied financial records reconciled",
                  c.reconciliation.length > 0 &&
                    currentReconciliation(c).every(
                      (r) => r.status === "calculated",
                    ),
                ],
                [
                  "Document selections checked",
                  Boolean(
                    analysis?.documents.length === c.documents.length &&
                    analysis.documents.every((doc) => !doc.selectionLimited),
                  ),
                ],
                [
                  "Findings reviewed",
                  c.findings.length > 0 &&
                    c.findings.every(
                      (f) => findingDisplay(f, c).review !== "unresolved",
                    ),
                ],
              ].map(([label, done]) => (
                <li key={String(label)}>
                  <span
                    className={
                      done ? "readiness-check done" : "readiness-check"
                    }
                  >
                    {done ? <Check size={12} /> : null}
                  </span>
                  <span>{label}</span>
                  <small>{done ? "Done" : "To review"}</small>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h3>Review the context</h3>
            <p>
              Read conditions, exceptions and denials in the original text.
              Check who and what each name or date refers to.
            </p>
          </section>
          {analysis && (
            <section>
              <h3>Processing record</h3>
              <dl>
                <dt>Extraction source</dt>
                <dd>
                  {[...new Set(analysis.documents.map((d) => d.source))].join(
                    ", ",
                  ) || "No inference completed"}
                </dd>
                <dt>Last run</dt>
                <dd>{new Date(analysis.generatedAt).toLocaleString()}</dd>
                <dt>Coverage</dt>
                <dd className="review-state">{analysis.status}</dd>
                <dt>Rejected responses</dt>
                <dd>
                  {analysis.validationDiscards?.length ?? 0} local responses
                  rejected before acceptance
                </dd>
                <dt>Validated document processing</dt>
                <dd>
                  {analysis.documents.length} of {c.documents.length}
                </dd>
              </dl>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
