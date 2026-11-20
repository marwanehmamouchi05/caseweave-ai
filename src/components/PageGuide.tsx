import { useEffect, useRef, useState } from "react";
import type { InferenceResult } from "../ai/firebase";
import { viewHelp, type Page } from "../workspace";

interface PageGuideProps {
  page: Page;
  guided: boolean;
  onGuidedChange: (guided: boolean) => void;
  onExplain: (page: Page, signal: AbortSignal) => Promise<InferenceResult>;
}

export default function PageGuide({
  page,
  guided,
  onGuidedChange,
  onExplain,
}: PageGuideProps) {
  const request = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false);
  const [output, setOutput] = useState<InferenceResult>();
  const [message, setMessage] = useState("");

  useEffect(() => () => request.current?.abort(), []);

  async function explain() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setOutput(undefined);
    setMessage("");
    try {
      const result = await onExplain(page, controller.signal);
      if (controller.signal.aborted) return;
      if (!result.text.trim()) throw new Error("Empty explanation");
      setOutput(result);
    } catch {
      if (!controller.signal.aborted) {
        setMessage(
          "AI help is unavailable right now. You can follow the steps above.",
        );
      }
    } finally {
      // The guide may have closed or another request may have started.
      if (request.current === controller && !controller.signal.aborted) {
        request.current = null;
        setBusy(false);
      }
    }
  }

  function stop() {
    request.current?.abort();
    request.current = null;
    setBusy(false);
    setMessage("Explanation stopped.");
  }

  const source = output?.source.toLowerCase();
  return (
    <section
      className="page-guide"
      id="page-guide"
      aria-labelledby="guide-title"
    >
      <div className="guide-heading">
        <h2 id="guide-title">
          How to use {page === "Dashboard" ? "the dashboard" : page}
        </h2>
        <button
          className="button guide-toggle"
          onClick={() => onGuidedChange(!guided)}
        >
          {guided ? "Turn off guided mode" : "Turn on guided mode"}
        </button>
      </div>
      <ol>
        {viewHelp[page].steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <div className="guide-actions">
        <button className="button" onClick={busy ? stop : explain}>
          {busy ? "Stop explanation" : "Explain with AI"}
        </button>
        <p className="muted small">
          AI uses the public app instructions above. It can run on this device
          or in the cloud.
        </p>
      </div>
      <div className="guide-result" aria-live="polite">
        {busy && <p>Preparing an explanation…</p>}
        {message && <p>{message}</p>}
        {output && (
          <div data-source={source}>
            <h3>
              AI explanation
              {source === "on_device" && " · On device"}
              {source === "in_cloud" && " · Cloud"}
            </h3>
            <p>{output.text}</p>
          </div>
        )}
      </div>
    </section>
  );
}
