import { memo, useEffect, useRef, useState } from "react";
import { Download, FileSpreadsheet, ShieldCheck, Upload } from "lucide-react";
import {
  CSV_LIMITS,
  type AnalysisOptions,
  type CsvProfile,
  type CsvReply,
  type CsvTask,
  type ExportReceipt,
} from "../data/csv-contract";
import { download } from "../reporting";

const example = [
  " entry_id ,cost_center,amount, note ,note",
  'TX-001,Operations,125.50," Reconcile with invoice ",',
  "TX-002,Operations,84.25,Approved,",
  "TX-002,Operations,84.25,Repeated entry,Check before adjusting",
  "TX-003,People,32.00,=1+1,",
  ",,,,",
  "TX-004,Facilities,19.75,Missing a field",
].join("\n");

const count = new Intl.NumberFormat("en-US");
const inputLimit = count.format(CSV_LIMITS.bytes / (1024 * 1024)) + " MiB";
function size(bytes: number) {
  return bytes >= 1024 * 1024
    ? (bytes / (1024 * 1024)).toFixed(1) + " MiB"
    : count.format(bytes) + " bytes";
}

function label(value: string) {
  return value.length > 96 ? value.slice(0, 96) + "…" : value;
}

function quantity(value: number, noun: string, plural = noun + "s") {
  return count.format(value) + " " + (value === 1 ? noun : plural);
}

type SaveWindow = Window & {
  showSaveFilePicker?: (options: {
    suggestedName: string;
    types: { description: string; accept: Record<string, string[]> }[];
  }) => Promise<FileSystemFileHandle>;
};

const SourcePreview = memo(function SourcePreview({
  profile,
}: {
  profile: CsvProfile;
}) {
  return (
    <section className="csv-section" aria-labelledby="csv-preview-heading">
      <div className="section-heading">
        <div>
          <h2 id="csv-preview-heading">Source preview</h2>
          <p>
            {profile.preview.length
              ? "First " +
                quantity(profile.preview.length, "usable record") +
                ". Long cells are shortened in this preview."
              : "There are no usable records to preview."}
            {profile.preview.length > 0 && profile.columns.length > 2 && (
              <span className="csv-scroll-hint">
                {" "}
                Scroll across to see more columns.
              </span>
            )}
          </p>
        </div>
      </div>
      {profile.preview.length > 0 && (
        <div
          className="csv-ledger"
          role="region"
          aria-label="CSV source preview"
          tabIndex={0}
        >
          <table className="csv-table csv-preview">
            <thead>
              <tr>
                <th scope="col">Source line</th>
                {profile.columns.map((column, index) => (
                  <th key={index} scope="col" dir="auto">
                    {label(column.original) || "Column " + (index + 1)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {profile.preview.map(({ line, cells }) => (
                <tr key={line}>
                  <th scope="row">{count.format(line)}</th>
                  {cells.map((value, index) => (
                    <td key={index} dir="auto">
                      {value}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
});

type FeedbackArea = "file" | "analysis" | "cleanup";

export default function DataWorkbench() {
  const input = useRef<HTMLInputElement>(null);
  const worker = useRef<Worker | null>(null);
  const mounted = useRef(false);
  const [file, setFile] = useState<File | null>(null);
  const [profile, setProfile] = useState<CsvProfile | null>(null);
  const [phase, setPhase] = useState<"profile" | "export" | "picker" | null>(
    null,
  );
  const [progress, setProgress] = useState(0);
  const [stopping, setStopping] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [feedbackArea, setFeedbackArea] = useState<FeedbackArea>("file");
  const [offerDownload, setOfferDownload] = useState(false);
  const [numeric, setNumeric] = useState("");
  const [key, setKey] = useState("");
  const [trim, setTrim] = useState(true);
  const [omitIrregular, setOmitIrregular] = useState(false);
  const [saved, setSaved] = useState<{
    receipt: ExportReceipt;
    options: { trim: boolean; omitIrregular: boolean };
    filename: string;
  }>();
  const saveWindow = window as SaveWindow;
  const nativeSave = typeof saveWindow.showSaveFilePicker === "function";
  const outputName =
    (file?.name.replace(/\.csv$/i, "") ?? "caseweave") + "-cleaned.csv";

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (worker.current) {
        worker.current.onmessage = null;
        worker.current.onerror = null;
        worker.current.onmessageerror = null;
        worker.current.postMessage({ kind: "cancel" });
        worker.current = null;
      }
    };
  }, []);

  function start(task: CsvTask, area: FeedbackArea) {
    if (worker.current) return;
    setFeedbackArea(area);
    setError("");
    setProgress(0);
    setStopping(false);
    setPhase(task.kind);
    setStatus(
      task.kind === "profile"
        ? "Scanning CSV on this device."
        : "Writing the cleaned copy.",
    );
    try {
      const next = new Worker(
        new URL("../data/csv.worker.ts", import.meta.url),
        { type: "module" },
      );
      worker.current = next;
      function finish() {
        worker.current = null;
        setPhase(null);
        setStopping(false);
      }
      next.onmessage = ({ data }: MessageEvent<CsvReply>) => {
        if (data.kind === "progress") {
          setProgress(data.bytes);
          return;
        }
        finish();
        if (data.kind === "profile") {
          setProfile(data.profile);
          setStatus("Scan complete.");
        } else if (data.kind === "export" && task.kind === "export") {
          if (data.blob)
            download(data.blob, outputName, "text/csv;charset=utf-8");
          setSaved({
            receipt: data.receipt,
            options: task.options,
            filename: data.filename ?? outputName,
          });
          setStatus("Cleaned copy ready.");
        } else if (data.kind === "error") {
          if (task.kind === "export" && task.destination)
            setOfferDownload(true);
          setStatus("");
          setError(data.message);
        } else if (data.kind === "canceled") {
          setStatus(
            task.kind === "profile" ? "Scan canceled." : "Export canceled.",
          );
        }
      };
      function workerFailed() {
        next.terminate();
        finish();
        setStatus("");
        setError(
          "The CSV processor could not finish. Reopen the workbench and try again.",
        );
      }
      next.onerror = (event) => {
        event.preventDefault();
        workerFailed();
      };
      next.onmessageerror = workerFailed;
      next.postMessage(task);
    } catch {
      worker.current?.terminate();
      worker.current = null;
      setPhase(null);
      setStatus("");
      setError(
        "The CSV processor could not start. Reload the app and try again.",
      );
    }
  }

  function openFile(next: File) {
    setFile(next);
    setProfile(null);
    setNumeric("");
    setKey("");
    setTrim(true);
    setOmitIrregular(false);
    setSaved(undefined);
    start({ kind: "profile", file: next, options: {} }, "file");
  }

  function analyzeColumns() {
    if (!file) return;
    const options: AnalysisOptions = {};
    if (numeric !== "") options.numeric = Number(numeric);
    if (key !== "") options.key = Number(key);
    start({ kind: "profile", file, options }, "analysis");
  }

  function exportCsv(destination?: FileSystemFileHandle) {
    if (!file || !profile) return;
    start(
      {
        kind: "export",
        file,
        options: { trim, omitIrregular },
        expected: {
          usable: profile.usable,
          blank: profile.blank,
          irregular: profile.irregular,
        },
        destination,
      },
      "cleanup",
    );
  }

  async function saveCsv() {
    setError("");
    setStatus("");
    setFeedbackArea("cleanup");
    setPhase("picker");
    try {
      const destination = await saveWindow.showSaveFilePicker!({
        suggestedName: outputName,
        types: [{ description: "CSV file", accept: { "text/csv": [".csv"] } }],
      });
      if (!mounted.current) return;
      if (destination.name.toLowerCase() === file?.name.toLowerCase()) {
        setPhase(null);
        setError(
          "Choose a different filename to keep the original CSV intact.",
        );
        return;
      }
      exportCsv(destination);
    } catch (cause) {
      if (!mounted.current) return;
      setPhase(null);
      if (!(cause instanceof DOMException && cause.name === "AbortError")) {
        setOfferDownload(true);
        setError(
          "The save dialog could not open. Try a local Chrome tab, or download a smaller copy.",
        );
      }
    }
  }

  function exportAudit() {
    if (!file || !profile) return;
    const { preview: discarded, ...audit } = profile;
    const { length: previewRowsExcluded } = discarded;
    download(
      JSON.stringify(
        {
          source: {
            filename: file.name,
            bytes: file.size,
            lastModified: file.lastModified,
          },
          profile: audit,
          previewRowsExcluded,
          lastExport: saved ?? null,
        },
        null,
        2,
      ),
      "caseweave-csv-audit.json",
      "application/json",
    );
  }

  const percentage = file?.size ? Math.floor((progress / file.size) * 100) : 0;
  const result = profile?.numeric;
  const keyResult = profile?.key;
  const canExport =
    profile && phase === null && (!profile.irregular || omitIrregular);
  const feedback = (
    <div className="csv-feedback">
      {(phase === "export" || phase === "profile") && (
        <div className="csv-progress row">
          <progress
            aria-label={
              phase === "profile" ? "CSV scan progress" : "CSV export progress"
            }
            value={percentage}
            max={100}
          />
          <span className="small" aria-hidden="true">
            {percentage}%
          </span>
          <button
            className="button"
            disabled={stopping}
            onClick={() => {
              worker.current?.postMessage({ kind: "cancel" });
              setStopping(true);
              setStatus("Stopping…");
            }}
          >
            Cancel
          </button>
        </div>
      )}
      <p className="csv-status muted" role="status">
        {status}
      </p>
      {error && (
        <p className="csv-alert" role="alert">
          {error}
        </p>
      )}
    </div>
  );

  return (
    <div className="panel csv-workbench">
      <input
        ref={input}
        type="file"
        hidden
        aria-label="CSV file"
        accept=".csv,text/csv"
        onChange={(event) => {
          const selected = event.target.files?.[0];
          event.target.value = "";
          if (selected) openFile(selected);
        }}
      />
      <section className="csv-intake" aria-labelledby="csv-file-heading">
        <div className="csv-file">
          <span className="document-icon">
            <FileSpreadsheet size={23} aria-hidden="true" />
          </span>
          <div>
            <h2 id="csv-file-heading" dir="auto">
              {file?.name ?? "Open a CSV"}
            </h2>
            <p className="muted">
              {file
                ? size(file.size) +
                  (profile
                    ? " · " + count.format(profile.columns.length) + " columns"
                    : "")
                : "UTF-8 CSV · up to " + inputLimit + " and " + count.format(CSV_LIMITS.rows) + " records."}
            </p>
          </div>
        </div>
        <div className="row wrap">
          <button
            className={file ? "button" : "button primary"}
            onClick={() => input.current?.click()}
            disabled={phase !== null}
          >
            <Upload size={16} aria-hidden="true" /> Choose CSV
          </button>
          {!file && (
            <button
              className="button"
              onClick={() =>
                openFile(
                  new File([example], "fictional-expenses.csv", {
                    type: "text/csv",
                  }),
                )
              }
            >
              Try example
            </button>
          )}
        </div>
      </section>
      <div className="csv-privacy">
        <ShieldCheck size={17} aria-hidden="true" />
        <p>
          Processing stays on this device. Choose a local folder to keep
          exported files here, too.
        </p>
      </div>
      {feedbackArea === "file" && (status || error || phase) && (
        <div className="csv-file-feedback">
          {feedback}
          {file && !profile && phase === null && (
            <button
              className="button"
              onClick={() =>
                start({ kind: "profile", file, options: {} }, "file")
              }
            >
              Scan again
            </button>
          )}
        </div>
      )}
      {profile && (
        <>
          <section
            className="csv-section"
            aria-labelledby="csv-quality-heading"
          >
            <div className="section-heading">
              <div>
                <h2 id="csv-quality-heading">Data quality</h2>
                <p>
                  Counts cover the entire file. The header is on source line{" "}
                  {count.format(profile.headerLine)}.
                </p>
              </div>
            </div>
            <dl className="csv-metrics">
              <div>
                <dt>Records scanned</dt>
                <dd>{count.format(profile.rows)}</dd>
              </div>
              <div>
                <dt>Usable records</dt>
                <dd>{count.format(profile.usable)}</dd>
              </div>
              <div>
                <dt>Blank records</dt>
                <dd>{count.format(profile.blank)}</dd>
              </div>
              <div>
                <dt>Irregular records</dt>
                <dd className={profile.irregular ? "csv-attention" : undefined}>
                  {count.format(profile.irregular)}
                </dd>
              </div>
            </dl>
            {profile.irregular > 0 && (
              <p className="csv-warning">
                Expected {quantity(profile.columns.length, "field")} per record.{" "}
                {profile.irregularExamples.length < profile.irregular
                  ? "First affected lines"
                  : "Affected source " +
                    (profile.irregular === 1 ? "line" : "lines")}{" "}
                {profile.irregularExamples
                  .map(
                    ({ line, fields }) =>
                      count.format(line) +
                      " (" +
                      quantity(fields, "field") +
                      ")",
                  )
                  .join(", ")}
                .
              </p>
            )}
            <details className="csv-column-detail">
              <summary>Column details</summary>
              <div
                className="csv-ledger"
                role="region"
                aria-label="Column quality"
                tabIndex={0}
              >
                <table className="csv-table">
                  <thead>
                    <tr>
                      <th scope="col">Source heading</th>
                      <th scope="col">Cleaned heading</th>
                      <th scope="col">Blank cells</th>
                      <th scope="col">Cells with outer spaces</th>
                    </tr>
                  </thead>
                  <tbody>
                    {profile.columns.map((column, index) => (
                      <tr key={index}>
                        <th scope="row" dir="auto">
                          {label(column.original) ||
                            "Unnamed column " + (index + 1)}
                        </th>
                        <td dir="auto">{label(column.cleaned)}</td>
                        <td>{count.format(column.blank)}</td>
                        <td>{count.format(column.spaces)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </section>
          <SourcePreview profile={profile} />
          <section
            className="csv-section"
            aria-labelledby="csv-analysis-heading"
          >
            <div className="section-heading">
              <div>
                <h2 id="csv-analysis-heading">Analyze columns</h2>
                <p>
                  Summarize an amount, check for repeated IDs, or run both in
                  one scan.
                </p>
              </div>
            </div>
            <div className="csv-analysis-form">
              <label>
                Numeric column
                <select
                  value={numeric}
                  disabled={phase !== null}
                  onChange={(event) => setNumeric(event.target.value)}
                >
                  <option value="">Choose a column</option>
                  {profile.columns.map((column, index) => (
                    <option value={index} key={index}>
                      {label(column.cleaned)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Key column
                <select
                  value={key}
                  disabled={phase !== null}
                  onChange={(event) => setKey(event.target.value)}
                >
                  <option value="">Choose a column</option>
                  {profile.columns.map((column, index) => (
                    <option value={index} key={index}>
                      {label(column.cleaned)}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className="button"
                disabled={phase !== null || (!numeric && !key)}
                onClick={analyzeColumns}
              >
                Run column analysis
              </button>
            </div>
            {feedbackArea === "analysis" && feedback}
            {result && (
              <div className="csv-result">
                <h3 dir="auto">
                  {label(profile.columns[result.column].cleaned)} · Numeric
                  summary
                </h3>
                {result.count > 0 && (
                  <dl className="csv-metrics csv-summary">
                    <div>
                      <dt>Sum</dt>
                      <dd data-testid="csv-sum">{result.sum}</dd>
                    </div>
                    <div>
                      <dt>Average</dt>
                      <dd>{result.mean}</dd>
                    </div>
                    <div>
                      <dt>Minimum</dt>
                      <dd>{result.minimum}</dd>
                    </div>
                    <div>
                      <dt>Maximum</dt>
                      <dd>{result.maximum}</dd>
                    </div>
                  </dl>
                )}
                <p className="muted">
                  {count.format(result.count)} numbers ·{" "}
                  {count.format(result.missing)} blank ·{" "}
                  {count.format(result.skipped)} other values skipped. Use plain
                  decimals, such as 1250.50.
                </p>
              </div>
            )}
            {keyResult && (
              <div className="csv-result">
                <h3 dir="auto">
                  {label(profile.columns[keyResult.column].cleaned)} · Key check
                </h3>
                <p>
                  {quantity(
                    keyResult.repeats,
                    "repeated entry",
                    "repeated entries",
                  )}{" "}
                  · {count.format(keyResult.checked)} checked ·{" "}
                  {count.format(keyResult.missing)} blank.
                </p>
                {keyResult.outsideBudget > 0 && (
                  <p className="csv-warning">
                    {count.format(keyResult.outsideBudget)} entries were beyond
                    the key-check limit. The repeat count covers the checked
                    entries.
                  </p>
                )}
                {keyResult.examples.length > 0 && (
                  <p className="muted">
                    Sample matches by source line ({keyResult.examples.length}{" "}
                    shown){" "}
                    {keyResult.examples
                      .map(
                        ({ firstLine, line }) =>
                          count.format(firstLine) + " ↔ " + count.format(line),
                      )
                      .join(", ")}
                    .
                  </p>
                )}
              </div>
            )}
          </section>
          <section
            className="csv-section csv-cleanup"
            aria-labelledby="csv-cleanup-heading"
          >
            <div className="section-heading">
              <div>
                <h2 id="csv-cleanup-heading">Cleaned copy</h2>
                <p>
                  Exports {quantity(profile.usable, "usable record")}, drops{" "}
                  {quantity(profile.blank, "blank record")} and retains repeated
                  entries. Each exported row carries its original line in{" "}
                  <code>{profile.sourceLineColumn}</code>.
                </p>
              </div>
            </div>
            <ul className="csv-cleanup-rules">
              <li>
                Standardizes empty and repeated headings. Review the names in
                Column details.
              </li>
              <li>
                Prefixes formula-like values with an apostrophe for spreadsheet
                import. {quantity(profile.formulas, "data cell")} flagged.
              </li>
            </ul>
            <label className="csv-check">
              <input
                type="checkbox"
                checked={trim}
                disabled={phase !== null}
                onChange={(event) => setTrim(event.target.checked)}
              />
              Trim outer spaces and tabs in {quantity(profile.spaces, "cell")}
            </label>
            {profile.irregular > 0 && (
              <label className="csv-check">
                <input
                  type="checkbox"
                  checked={omitIrregular}
                  disabled={phase !== null}
                  onChange={(event) => setOmitIrregular(event.target.checked)}
                />
                Omit {quantity(profile.irregular, "irregular record")} from this
                copy
              </label>
            )}
            {(!nativeSave || offerDownload) && (
              <p className="muted small">
                Browser downloads are limited to 64 MiB of output. Chrome
                Desktop can save larger copies directly to disk.
              </p>
            )}
            <div className="row wrap csv-save">
              {nativeSave && (
                <button
                  className="button primary"
                  disabled={!canExport}
                  onClick={() => void saveCsv()}
                >
                  <Download size={16} aria-hidden="true" /> Save cleaned CSV
                </button>
              )}
              {(!nativeSave || offerDownload) && (
                <button
                  className={nativeSave ? "button" : "button primary"}
                  disabled={!canExport}
                  onClick={() => exportCsv()}
                >
                  <Download size={16} aria-hidden="true" /> Download cleaned CSV
                </button>
              )}
              <button
                className="button"
                disabled={phase !== null}
                onClick={exportAudit}
              >
                Download audit JSON
              </button>
            </div>
            {feedbackArea === "cleanup" && feedback}
            {saved && (
              <p className="csv-receipt" data-testid="csv-receipt">
                <strong dir="auto">{saved.filename}</strong> ·{" "}
                {quantity(saved.receipt.outputRows, "record")} ·{" "}
                {size(saved.receipt.bytes)}. Trimmed{" "}
                {quantity(saved.receipt.cellsTrimmed, "cell")} and protected{" "}
                {count.format(saved.receipt.cellsProtected)}.
              </p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
