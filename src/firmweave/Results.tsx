import { useState } from "react";
import { Download, FileText, ShieldCheck } from "lucide-react";
import {
  billingColumns,
  type Billing,
  type Citation,
  type Knowledge,
  type Work,
} from "./model";
import { download } from "../reporting";

export type ColumnMapping = { date: string; billed: string; paid: string };
export function suggestColumns(file: Knowledge | undefined): ColumnMapping {
  const columns = file ? billingColumns(file) : [];
  return {
    date: columns.find((column) => /^(date|invoice_date)$/.test(column)) ?? "",
    billed:
      columns.find((column) => /^(billed|invoice_amount)$/.test(column)) ?? "",
    paid:
      columns.find((column) => /^(paid|collected|paid_amount)$/.test(column)) ??
      "",
  };
}

export function BillingForm({
  files,
  busy,
  onCalculate,
}: {
  files: Knowledge[];
  busy: boolean;
  onCalculate: (fileId: string, columns: ColumnMapping) => Promise<void>;
}) {
  const [selected, setSelected] = useState("");
  const file = files.find((file) => file.id === selected) ?? files[0];
  const [mapping, setMapping] = useState<Record<string, ColumnMapping>>({});
  if (!file)
    return (
      <p className="fw-muted">
        Approve a CSV for this assistant in the Blueprint to get started.
      </p>
    );
  const current = mapping[file.id] ?? suggestColumns(file);
  return (
    <form
      className="fw-form"
      onSubmit={(event) => {
        event.preventDefault();
        void onCalculate(file.id, current);
      }}
    >
      <label>
        Dataset
        <select
          value={file.id}
          onChange={(event) => setSelected(event.target.value)}
        >
          {files.map((source) => (
            <option key={source.id} value={source.id}>
              {source.name}
            </option>
          ))}
        </select>
      </label>
      <div className="fw-columns">
        {(
          [
            ["date", "Invoice date"],
            ["billed", "Billed amount"],
            ["paid", "Collected amount"],
          ] as const
        ).map(([field, label]) => (
          <label key={field}>
            {label}
            <select
              required
              value={current[field]}
              onChange={(event) =>
                setMapping({
                  ...mapping,
                  [file.id]: { ...current, [field]: event.target.value },
                })
              }
            >
              <option value="">Choose a column</option>
              {billingColumns(file).map((column) => (
                <option key={column}>{column}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <p className="fw-muted">
        Outstanding is billed minus collected. Use a consistent currency and ISO
        dates (YYYY-MM-DD).
      </p>
      <button className="fw-primary" disabled={busy}>
        Calculate dashboard
      </button>
    </form>
  );
}

export function Dashboard({ value, name }: { value: Billing; name: string }) {
  const [month, setMonth] = useState("");
  const selectedMonth = value.months.some((row) => row.month === month)
    ? month
    : "";
  const rows = value.rows.filter(
    (row) => !selectedMonth || row.month === selectedMonth,
  );
  const max = Math.max(
    1,
    ...value.months.flatMap((row) => [
      Math.abs(Number(row.billed)),
      Math.abs(Number(row.paid)),
    ]),
  );
  return (
    <section className="fw-panel fw-results" aria-label="Billing dashboard">
      <div className="fw-section-head">
        <div>
          <h2>Billing dashboard</h2>
          <p className="fw-muted">{name}</p>
        </div>
        <span className="fw-route">Local calculation</span>
      </div>
      <div className="fw-columns fw-metrics">
        {[
          ["Billed", value.billed],
          ["Collected", value.paid],
          ["Outstanding", value.outstanding],
        ].map(([label, amount]) => (
          <div key={label}>
            <span>{label}</span>
            <strong>{amount}</strong>
          </div>
        ))}
      </div>
      <h3>Billed and collected by month</h3>
      <div className="fw-chart">
        {value.months.map((row) => (
          <button
            type="button"
            key={row.month}
            aria-pressed={selectedMonth === row.month}
            onClick={() =>
              setMonth(selectedMonth === row.month ? "" : row.month)
            }
          >
            <span>{row.month}</span>
            <span className="fw-bars">
              <span
                className="fw-bar"
                style={{
                  width: `${(Math.abs(Number(row.billed)) / max) * 100}%`,
                }}
              />
              <span
                className="fw-bar paid"
                style={{
                  width: `${(Math.abs(Number(row.paid)) / max) * 100}%`,
                }}
              />
            </span>
            <small>
              {row.billed} billed · {row.paid} collected
            </small>
          </button>
        ))}
      </div>
      <details>
        <summary>
          <ShieldCheck size={17} /> Show proof
        </summary>
        <p>
          Outstanding = {value.billed} billed − {value.paid} collected ={" "}
          {value.outstanding}.
        </p>
        <p className="fw-muted">
          {selectedMonth || "All months"} · showing {Math.min(rows.length, 50)}{" "}
          of {rows.length} source rows.
        </p>
        <div className="fw-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Source row</th>
                <th>Month</th>
                <th>Billed</th>
                <th>Collected</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 50).map((row) => (
                <tr key={row.line}>
                  <td>{row.line}</td>
                  <td>{row.month}</td>
                  <td>{row.billed}</td>
                  <td>{row.paid}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <button
        type="button"
        className="fw-secondary"
        onClick={() =>
          download(
            [
              "month,billed,collected",
              ...value.months.map((row) =>
                [row.month, row.billed, row.paid].join(","),
              ),
            ].join("\n"),
            "firmweave-monthly-billing.csv",
            "text/csv;charset=utf-8",
          )
        }
      >
        <Download size={16} /> Export monthly totals
      </button>
    </section>
  );
}

export function BillingRows({ rows }: { rows: Billing["rows"] }) {
  return (
    <>
      <div
        className="fw-table-wrap"
        tabIndex={0}
        role="region"
        aria-label="Contributing billing rows"
      >
        <table>
          <thead>
            <tr>
              <th scope="col">Source row</th>
              <th scope="col">Billed</th>
              <th scope="col">Collected</th>
              <th scope="col">Outstanding</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 50).map((row) => (
              <tr key={row.line}>
                <th scope="row">{row.line}</th>
                <td>{row.billed}</td>
                <td>{row.paid}</td>
                <td>{row.outstanding}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > 50 && (
        <p className="fw-muted">Showing the first 50 contributing rows.</p>
      )}
    </>
  );
}

export function Sources({ citations }: { citations: Citation[] }) {
  return (
    <ol className="fw-sources">
      {citations.map((citation) => (
        <li key={citation.id}>
          <details>
            <summary>
              <FileText size={16} /> {citation.name} · {citation.location}
            </summary>
            <p>{citation.text}</p>
          </details>
        </li>
      ))}
    </ol>
  );
}

export function WorkResult({
  item,
  busy,
  onApprove,
}: {
  item: Work;
  busy: boolean;
  onApprove: () => void;
}) {
  return (
    <section className="fw-panel fw-results" aria-label="Work result">
      <div className="fw-section-head">
        <h2>{item.title}</h2>
        <span className="fw-route">{item.route}</span>
      </div>
      {item.route === "On device" && (
        <p className="fw-muted">
          Gemini Nano drafted this interpretation on this device. Check its
          claims against the cited passages before approving the brief.
        </p>
      )}
      <p className="fw-answer">{item.summary}</p>
      {item.citations.length > 0 && (
        <details>
          <summary>
            <ShieldCheck size={17} /> Show proof
          </summary>
          <Sources citations={item.citations} />
        </details>
      )}
      <div className="fw-actions">
        {item.approved ? (
          <button
            className="fw-secondary"
            onClick={() =>
              download(
                [
                  item.title,
                  item.summary,
                  ...item.citations.map(
                    (citation, index) =>
                      `[${index + 1}] ${citation.name} · ${citation.location}\n${citation.text}`,
                  ),
                ].join("\n\n"),
                "firmweave-reviewed-brief.txt",
                "text/plain;charset=utf-8",
              )
            }
          >
            <Download size={16} /> Export reviewed brief
          </button>
        ) : (
          <button className="fw-secondary" disabled={busy} onClick={onApprove}>
            Mark reviewed
          </button>
        )}
      </div>
    </section>
  );
}
