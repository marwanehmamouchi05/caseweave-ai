import Papa from "papaparse";
import type { EvidenceDocument, Anchor } from "./domain";
export function textAnchors(text: string, page?: number): Anchor[] {
  const result: Anchor[] = [];
  for (const { 0: line, index: start } of text.matchAll(/[^\r\n]+/g)) {
    if (line.trim())
      result.push({
        id: crypto.randomUUID(),
        text: line,
        page,
        start,
        end: start + line.length,
      });
  }
  return result;
}
export function csvRows(text: string): Record<string, string>[] {
  return csvRecords(text).map((record) => record.data);
}
export function csvRecords(text: string) {
  const records: {
    data: Record<string, string>;
    raw: string;
    row: number;
    start: number;
    end: number;
  }[] = [];
  const bomOffset = text.startsWith("\uFEFF") ? 1 : 0;
  let headers: string[] | undefined,
    start = bomOffset,
    line = 1;
  Papa.parse<string[]>(text, {
    delimiter: ",",
    skipEmptyLines: false,
    step(result) {
      if (result.errors.length)
        throw new Error(
          "Malformed CSV: check quoting and the number of columns.",
        );
      const end = result.meta.cursor + bomOffset;
      const raw = text.slice(start, end);
      const row = line;
      line += (raw.match(/\r\n|\r|\n/g) ?? []).length;
      const recordStart = start;
      start = end;
      if (result.data.every((value) => !value.trim())) return;
      if (!headers) {
        headers = result.data.map((h) =>
          h.trim().toLowerCase().replace(/\s+/g, "_"),
        );
        if (headers.some((h) => !h) || new Set(headers).size !== headers.length)
          throw new Error("CSV requires unique column headers.");
        return;
      }
      if (result.data.length !== headers.length)
        throw new Error(
          "Malformed CSV: check quoting and the number of columns.",
        );
      records.push({
        data: Object.fromEntries(headers.map((h, i) => [h, result.data[i]])),
        raw,
        row,
        start: recordStart,
        end,
      });
    },
  });
  return records;
}
export async function parseFile(file: File): Promise<EvidenceDocument> {
  if (file.size > 15 * 1024 * 1024)
    throw new Error(`${file.name}: maximum file size is 15 MB.`);
  const type = file.name.split(".").pop()?.toLowerCase();
  if (type !== "txt" && type !== "csv" && type !== "pdf")
    throw new Error("Supported files: PDF, TXT and CSV.");
  let anchors: Anchor[] = [];
  const warnings: string[] = [];
  if (type === "pdf") {
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/build/pdf.worker.min.mjs",
      import.meta.url,
    ).href;
    const task = pdfjs.getDocument({
      data: new Uint8Array(await file.arrayBuffer()),
    });
    try {
      const pdf = await task.promise;
      if (pdf.numPages > 150)
        throw new Error(
          "PDF exceeds the 150-page limit. Split the document locally.",
        );
      for (let p = 1; p <= pdf.numPages; p++) {
        const page = await pdf.getPage(p);
        const content = await page.getTextContent();
        const text = content.items
          .map((item) =>
            "str" in item
              ? item.str + ("hasEOL" in item && item.hasEOL ? "\n" : " ")
              : "",
          )
          .join("");
        const pageAnchors = textAnchors(text, p);
        if (!pageAnchors.length)
          warnings.push(
            `Page ${p} has no extractable text. OCR is unavailable; review the original page.`,
          );
        anchors.push(...pageAnchors);
      }
    } finally {
      await task.destroy();
    }
    if (!anchors.length)
      throw new Error(
        "No PDF text layer found. Scanned PDFs require OCR, which is unavailable.",
      );
  } else {
    let text: string;
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(
        await file.arrayBuffer(),
      );
    } catch {
      throw new Error(
        "Save the source as UTF-8 text or CSV and import it again.",
      );
    }
    if (text.includes("\u0000"))
      throw new Error("This file is not supported text.");
    if (type === "csv") {
      const rows = csvRecords(text);
      anchors = rows.map((r) => ({
        id: crypto.randomUUID(),
        text: JSON.stringify(r.data),
        sourceText: r.raw,
        row: r.row,
        start: r.start,
        end: r.end,
      }));
    } else anchors = textAnchors(text);
  }
  if (!anchors.length)
    throw new Error("The document contains no extractable content.");
  return { id: crypto.randomUUID(), name: file.name, type, anchors, warnings };
}
