import { useState } from "react";
import { FileText, GitCompareArrows, X } from "lucide-react";
import type { CaseFile, Reference } from "../domain";
import {
  groundSource,
  passageLocation,
  resolveReference,
  sourceKey,
} from "../evidence-safety";

export default function SourceComparison({
  caseFile,
  selected,
  onInspect,
  onRemove,
  onSave,
}: {
  caseFile: CaseFile;
  selected: Reference[];
  onInspect: (ref: Reference) => void;
  onRemove: (ref: Reference) => void;
  onSave: (note: string) => void;
}) {
  const [note, setNote] = useState("");
  return (
    <section className="panel inset source-comparison">
      <div className="section-heading">
        <div>
          <h2>Compare source passages</h2>
          <p>
            Read the cited text and nearby context before adding an investigator
            note.
          </p>
        </div>
        <GitCompareArrows size={22} />
      </div>
      <div className="comparison-quotes">
        {selected.map((ref) => {
          const source = resolveReference(caseFile, ref);
          if (!source) return null;
          const { anchor, document } = source;
          const context =
            groundSource(document, anchor.id, anchor.text)?.context ?? [];
          return (
            <article className="comparison-source" key={sourceKey(ref)}>
              <div className="row between">
                <button
                  className="evidence-citation"
                  onClick={() => onInspect(ref)}
                >
                  <FileText size={16} /> {document.name}
                </button>
                <button
                  className="icon-button"
                  aria-label={`Remove ${document.name} passage`}
                  onClick={() => onRemove(ref)}
                >
                  <X size={16} />
                </button>
              </div>
              <p className="muted small">{passageLocation(anchor)}</p>
              <blockquote dir="auto">
                {anchor.sourceText ?? anchor.text}
              </blockquote>
              {context.length > 1 && (
                <details>
                  <summary>Adjacent source context</summary>
                  {context
                    .filter((p) => p.anchorId !== ref.anchorId)
                    .map((p) => (
                      <p dir="auto" key={p.anchorId}>
                        {document.anchors.find((a) => a.id === p.anchorId)
                          ?.sourceText ?? p.text}
                      </p>
                    ))}
                </details>
              )}
            </article>
          );
        })}
        {selected.length === 1 && (
          <p className="comparison-placeholder">
            Select one more passage in the source reader.
          </p>
        )}
      </div>
      {selected.length === 2 && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSave(note.trim());
          }}
        >
          <label>
            Investigator note
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="What should the reviewer check?"
            />
          </label>
          <button className="button primary" type="submit">
            Save comparison to findings
          </button>
        </form>
      )}
    </section>
  );
}
