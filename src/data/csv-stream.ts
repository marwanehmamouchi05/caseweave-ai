import Papa from "papaparse";
import { CSV_LIMITS } from "./csv-contract";

export class CsvWorkbenchError extends Error {}

interface CsvRecord {
  line: number;
  cells: string[];
}

const CHUNK_BYTES = 256 * 1024;

// Split at record boundaries before handing complete batches to Papa Parse.
// The shared decoder preserves UTF-8 sequences split between byte reads.
export async function scanCsv(
  file: Blob,
  visit: (records: CsvRecord[]) => void | Promise<void>,
  signal: AbortSignal,
  onProgress?: (bytes: number) => void,
  chunkBytes = CHUNK_BYTES,
) {
  if (!file.size)
    throw new CsvWorkbenchError("Choose a CSV containing a header and data.");
  if (file.size > CSV_LIMITS.bytes)
    throw new CsvWorkbenchError(
      "This CSV exceeds 250 MiB. Split it into smaller CSVs on your device.",
    );

  const decoder = new TextDecoder("utf-8", { fatal: true });
  let records: { line: number; text: string }[] = [];
  let count = 0;
  let physicalLine = 1;
  let recordLine = 1;
  let fields = 1;
  let pending = "";
  let state: "start" | "unquoted" | "quoted" | "closed" | "spaces" = "start";
  let afterCr: "record" | "quoted" | undefined;

  function invalid() {
    return new CsvWorkbenchError(
      "Check CSV quoting in the record starting on line " + recordLine + ".",
    );
  }

  function finish() {
    if (state === "quoted") throw invalid();
    if (pending.length) appendRecord(pending);
  }

  function appendRecord(record: string) {
    if (record.length > CSV_LIMITS.recordCharacters)
      throw new CsvWorkbenchError(
        "A CSV record on line " + recordLine + " exceeds 1 MiB of text.",
      );
    count++;
    if (count > CSV_LIMITS.rows + 1)
      throw new CsvWorkbenchError(
        "This CSV exceeds 2,000,000 records plus the header. Split the file and try again.",
      );
    records.push({ line: recordLine, text: record });
  }

  function consume(text: string) {
    let start = 0;
    for (let index = 0; index < text.length; index++) {
      const char = text[index];
      if (char === "\0")
        throw new CsvWorkbenchError(
          "This file contains binary data. Select a UTF-8 CSV.",
        );
      if (afterCr && char === "\n") {
        if (afterCr === "record") start = index + 1;
        afterCr = undefined;
        continue;
      }
      afterCr = undefined;
      if (char === "\r" || char === "\n") {
        physicalLine++;
        if (state !== "quoted") {
          appendRecord(pending + text.slice(start, index));
          pending = "";
          recordLine = physicalLine;
          fields = 1;
          state = "start";
          start = index + 1;
          if (char === "\r") afterCr = "record";
        } else if (char === "\r") afterCr = "quoted";
        continue;
      }
      if (state === "quoted") {
        if (char === '"') state = "closed";
      } else if (char === ",") {
        fields++;
        if (fields > CSV_LIMITS.columns)
          throw new CsvWorkbenchError(
            "The record on line " + recordLine + " exceeds 128 columns.",
          );
        state = "start";
      } else if (char === '"') {
        if (state !== "start" && state !== "closed") throw invalid();
        state = "quoted";
      } else if (state === "closed" || state === "spaces") {
        if (char !== " " && char !== "\t") throw invalid();
        state = "spaces";
      } else {
        state = "unquoted";
      }
    }
    pending += text.slice(start);
    if (pending.length > CSV_LIMITS.recordCharacters)
      throw new CsvWorkbenchError(
        "A CSV record on line " + recordLine + " exceeds 1 MiB of text.",
      );
  }

  async function flush() {
    if (!records.length) return;
    // A first sentinel keeps a blank first row and any internal BOM literal.
    const batch = Papa.parse<string[]>(
      "_\n" + records.map((entry) => entry.text).join("\n"),
      {
        delimiter: ",",
        newline: "\n",
      },
    );
    const rows = batch.data.slice(1);
    if (batch.errors.length || rows.length !== records.length) {
      const index = (batch.errors[0]?.row ?? 1) - 1;
      const line = records[Math.max(0, index)]?.line ?? records[0].line;
      throw new CsvWorkbenchError(
        "Check CSV quoting in the record starting on line " + line + ".",
      );
    }
    const parsed = rows.map((cells, index) => ({
      cells,
      line: records[index].line,
    }));
    records = [];
    await visit(parsed);
  }

  function decode(bytes?: ArrayBuffer) {
    try {
      return decoder.decode(bytes, { stream: bytes !== undefined });
    } catch (cause) {
      throw new CsvWorkbenchError(
        "This file is not valid UTF-8. Save it as UTF-8 CSV and try again.",
        { cause },
      );
    }
  }

  for (let offset = 0, chunk = 0; offset < file.size; chunk++) {
    signal.throwIfAborted();
    const end = Math.min(file.size, offset + chunkBytes);
    const bytes = await file.slice(offset, end).arrayBuffer();
    signal.throwIfAborted();
    consume(decode(bytes));
    await flush();
    offset = end;
    onProgress?.(offset);
    // Yield to the worker message queue even when the file is memory-backed.
    if (chunk % 16 === 0)
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
  }
  signal.throwIfAborted();
  consume(decode());
  finish();
  await flush();
  signal.throwIfAborted();
}
