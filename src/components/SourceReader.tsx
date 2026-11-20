import { useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, GitCompareArrows, X } from "lucide-react";
import type { EvidenceDocument, Reference } from "../domain";
import { passageLocation, sourceKey } from "../evidence-safety";

export type OpenSource = {
  document: EvidenceDocument;
  anchorId?: string;
  quote?: string;
};

export default function SourceReader({
  source,
  chosen,
  onClose,
  onSelect,
  onCompare,
}: {
  source: OpenSource;
  chosen: Reference[];
  onClose: () => void;
  onSelect: (reference: Reference) => void;
  onCompare: () => void;
}) {
  const { document, anchorId, quote } = source;
  const count = document.anchors.length;
  const pageSize = 32;
  const cited = document.anchors.findIndex((a) => a.id === anchorId);
  const [start, setStart] = useState(() =>
    Math.max(0, Math.floor(cited / pageSize) * pageSize),
  );
  const end = Math.min(start + pageSize, count);
  const reader = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const content = reader.current;
    if (!content) return;
    const target = content.querySelector(".highlighted");
    const offset = target
      ? target.getBoundingClientRect().top - content.getBoundingClientRect().top
      : 0;
    content.scrollTop = target ? content.scrollTop + offset : 0;
  }, [start]);
  return (
    <div className="overlay" onClick={onClose}>
      <section
        className="drawer source-reader"
        role="dialog"
        aria-modal="true"
        aria-label="Source evidence"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="reader-header">
          <div className="row between">
            <span className="tag">{document.type.toUpperCase()} source</span>
            <button
              type="button"
              className="icon-button"
              aria-label="Close source"
              onClick={onClose}
            >
              <X size={20} />
            </button>
          </div>
          <h2>{document.name}</h2>
          <p>
            {count} {count === 1 ? "passage" : "passages"}
            {cited >= 0 ? ` · Cited passage ${cited + 1}` : ""}
          </p>
          {document.type === "pdf" && (
            <p>
              Extracted text. Check the original PDF for layout and scanned
              pages.
            </p>
          )}
          {anchorId && cited < 0 && (
            <p className="warning">
              This citation no longer resolves. Use the source below to review
              it.
            </p>
          )}
        </header>
        <div className="reader-content" ref={reader}>
          {document.anchors.slice(start, end).map((a, offset) => {
            const reference = { documentId: document.id, anchorId: a.id };
            const picked = chosen.some(
              (r) => sourceKey(r) === sourceKey(reference),
            );
            const highlighted = a.id === anchorId;
            const match = highlighted && quote ? a.text.indexOf(quote) : -1;
            return (
              <article
                className={`source-passage${highlighted ? " highlighted" : ""}`}
                key={a.id}
              >
                <div className="row between wrap passage-head">
                  <small>
                    {passageLocation(a)}
                    {highlighted ? " · Cited passage" : ""}
                  </small>
                  <button
                    className="button passage-select"
                    aria-pressed={picked}
                    aria-label={`Compare passage ${start + offset + 1}`}
                    disabled={!picked && chosen.length >= 2}
                    onClick={() => onSelect(reference)}
                  >
                    <GitCompareArrows size={14} />{" "}
                    {picked ? "Selected" : "Compare"}
                  </button>
                </div>
                {a.sourceText && (
                  <pre className="csv-original" dir="auto">
                    {a.sourceText}
                  </pre>
                )}
                {a.sourceText ? (
                  <details>
                    <summary>Parsed fields</summary>
                    <pre dir="auto">{a.text}</pre>
                  </details>
                ) : (
                  <pre dir="auto">
                    {match >= 0 ? (
                      <>
                        {a.text.slice(0, match)}
                        <mark>{quote}</mark>
                        {a.text.slice(match + (quote?.length ?? 0))}
                      </>
                    ) : (
                      a.text
                    )}
                  </pre>
                )}
              </article>
            );
          })}
        </div>
        <footer className="reader-footer">
          {count > pageSize && (
            <div className="row between">
              <button
                className="icon-button"
                aria-label="Previous passages"
                disabled={!start}
                onClick={() => setStart(Math.max(0, start - pageSize))}
              >
                <ArrowLeft size={17} />
              </button>
              <small>
                {start + 1}–{end} of {count}
              </small>
              <button
                className="icon-button"
                aria-label="Next passages"
                disabled={end === count}
                onClick={() => setStart(end)}
              >
                <ArrowRight size={17} />
              </button>
            </div>
          )}
          <div className="row between wrap">
            <small aria-live="polite">
              {chosen.length} of 2 passages selected
            </small>
            <button
              className="button primary"
              disabled={chosen.length < 2}
              onClick={onCompare}
            >
              Compare selected passages
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
}
