import Decimal from "decimal.js";
import Papa from "papaparse";
import {
  canExecuteAsFormula,
  DECIMAL_TEXT,
  trimCell,
  type AnalysisOptions,
  type CleanupOptions,
  type CsvProfile,
  type ExportReceipt,
  type KeySummary,
} from "./csv-contract";
import { CsvWorkbenchError, scanCsv } from "./csv-stream";

const Arithmetic = Decimal.clone({
  precision: 42,
  toExpNeg: -42,
  toExpPos: 42,
});
const SAMPLE_SIZE = 12;
const MAX_KEYS = 250_000;
const MAX_KEY_COST = 16 * 1024 * 1024;

type Header = Pick<CsvProfile, "headerLine" | "columns" | "sourceLineColumn">;
type DataRow = { line: number; cells: string[] };
type ScanControls = { signal: AbortSignal; progress?: (bytes: number) => void };

function safeCell(text: string) {
  return canExecuteAsFormula(text) ? "'" + text : text;
}

function cleanHeader(cells: string[], headerLine: number): Header {
  const names = cells.map((cell) => safeCell(trimCell(cell)));
  const reserved = new Set(names.map((name) => name.toLowerCase()));
  const used = new Set<string>();
  function allocate(base: string, preserve: boolean) {
    let name = base;
    let suffix = 2;
    for (;;) {
      const key = name.toLowerCase();
      if (!used.has(key) && (preserve || !reserved.has(key))) {
        used.add(key);
        return name;
      }
      name = base + "_" + suffix++;
      preserve = false;
    }
  }
  const columns = cells.map((original, index) => ({
    original,
    cleaned: allocate(
      names[index] || "column_" + (index + 1),
      Boolean(names[index]),
    ),
    blank: 0,
    spaces: 0,
  }));
  return {
    headerLine,
    columns,
    sourceLineColumn: allocate("caseweave_source_line", false),
  };
}

async function readTable(
  file: Blob,
  controls: ScanControls,
  visit: (
    data: DataRow[],
    header: Header,
    first: boolean,
  ) => void | Promise<void>,
  preventOmission = false,
) {
  let header: Header | undefined;
  let blank = 0;
  let usable = 0;
  let irregular = 0;
  const irregularExamples: CsvProfile["irregularExamples"] = [];
  await scanCsv(
    file,
    async (records) => {
      const data: DataRow[] = [];
      const starting = !header;
      for (const entry of records) {
        const empty = entry.cells.every((value) => !value.trim());
        if (!header) {
          if (empty && entry.cells.length === 1) blank++;
          else header = cleanHeader(entry.cells, entry.line);
          continue;
        }
        if (empty) {
          blank++;
        } else if (entry.cells.length !== header.columns.length) {
          if (preventOmission)
            throw new CsvWorkbenchError(
              "The cleaned copy needs permission to omit irregular records. Review the affected lines and try again.",
            );
          irregular++;
          if (irregularExamples.length < SAMPLE_SIZE)
            irregularExamples.push({
              line: entry.line,
              fields: entry.cells.length,
            });
        } else {
          data.push(entry);
          usable++;
        }
      }
      if (header && (starting || data.length))
        await visit(data, header, starting);
    },
    controls.signal,
    controls.progress,
  );
  if (!header)
    throw new CsvWorkbenchError(
      "No CSV header was found. Add a row of column names.",
    );
  return {
    ...header,
    usable,
    blank,
    irregular,
    irregularExamples,
    rows: blank + usable + irregular,
  };
}

export async function profileCsv(
  file: Blob,
  options: AnalysisOptions,
  controls: ScanControls,
): Promise<CsvProfile> {
  let spaces = 0;
  let formulas = 0;
  const preview: CsvProfile["preview"] = [];
  const distinct = new Map<string, number>();
  let keyCost = 0;
  const key: KeySummary | undefined =
    options.key === undefined
      ? undefined
      : {
          column: options.key,
          checked: 0,
          repeats: 0,
          missing: 0,
          outsideBudget: 0,
          examples: [],
        };
  let numericCount = 0;
  let numericMissing = 0;
  let numericSkipped = 0;
  let sum = new Arithmetic(0);
  let minimum: Decimal | undefined;
  let maximum: Decimal | undefined;
  const table = await readTable(file, controls, (records, header, first) => {
    if (
      first &&
      [options.numeric, options.key].some(
        (index) => index !== undefined && !header.columns[index],
      )
    )
      throw new CsvWorkbenchError(
        "Choose a column from the current file and try again.",
      );
    for (const row of records) {
      for (const [index, value] of row.cells.entries()) {
        const column = header.columns[index];
        if (!value.trim()) column.blank++;
        if (trimCell(value) !== value) {
          column.spaces++;
          spaces++;
        }
        if (canExecuteAsFormula(value)) formulas++;
      }
      if (preview.length < SAMPLE_SIZE)
        preview.push({
          line: row.line,
          cells: row.cells.map((value) =>
            value.length > 160 ? value.slice(0, 160) + "…" : value,
          ),
        });
      if (options.numeric !== undefined) {
        const value = trimCell(row.cells[options.numeric]);
        if (!value.trim()) numericMissing++;
        else if (!DECIMAL_TEXT.test(value)) numericSkipped++;
        else {
          const number = new Arithmetic(value);
          sum = sum.plus(number);
          if (minimum === undefined || number.lessThan(minimum))
            minimum = number;
          if (maximum === undefined || number.greaterThan(maximum))
            maximum = number;
          numericCount++;
        }
      }
      if (key) {
        const value = trimCell(row.cells[key.column]);
        if (!value.trim()) {
          key.missing++;
          continue;
        }
        const firstLine = distinct.get(value);
        if (firstLine !== undefined) {
          key.checked++;
          key.repeats++;
          if (key.examples.length < SAMPLE_SIZE)
            key.examples.push({ firstLine, line: row.line });
        } else {
          const cost = 2 * value.length + 40;
          if (distinct.size >= MAX_KEYS || keyCost + cost > MAX_KEY_COST)
            key.outsideBudget++;
          else {
            distinct.set(value, row.line);
            key.checked++;
            keyCost += cost;
          }
        }
      }
    }
  });
  return {
    ...table,
    spaces,
    formulas,
    preview,
    key,
    numeric:
      options.numeric === undefined
        ? undefined
        : {
            column: options.numeric,
            count: numericCount,
            missing: numericMissing,
            skipped: numericSkipped,
            sum: numericCount ? sum.toString() : "",
            minimum: minimum?.toString() ?? "",
            maximum: maximum?.toString() ?? "",
            mean: numericCount
              ? sum.dividedBy(numericCount).toDecimalPlaces(8).toString()
              : "",
          },
  };
}

export async function cleanCsv(
  file: Blob,
  options: CleanupOptions,
  expected: Pick<CsvProfile, "usable" | "blank" | "irregular">,
  controls: ScanControls,
  write: (chunk: string, bytes: number) => void | Promise<void>,
): Promise<ExportReceipt> {
  let cellsTrimmed = 0;
  let cellsProtected = 0;
  let bytes = 0;
  const encoder = new TextEncoder();
  const table = await readTable(
    file,
    controls,
    async (records, header, first) => {
      const rows: string[][] = first
        ? [
            [
              ...header.columns.map((column) => column.cleaned),
              header.sourceLineColumn,
            ],
          ]
        : [];
      for (const { line, cells } of records) {
        rows.push([
          ...cells.map((value) => {
            const transformed = options.trim ? trimCell(value) : value;
            if (transformed !== value) cellsTrimmed++;
            const safe = safeCell(transformed);
            if (safe !== transformed) cellsProtected++;
            return safe;
          }),
          String(line),
        ]);
      }
      const chunk =
        Papa.unparse(rows, { delimiter: ",", newline: "\r\n" }) + "\r\n";
      const length = encoder.encode(chunk).byteLength;
      await write(chunk, length);
      bytes += length;
    },
    !options.omitIrregular,
  );
  if (
    table.usable !== expected.usable ||
    table.blank !== expected.blank ||
    table.irregular !== expected.irregular
  )
    throw new CsvWorkbenchError(
      "The source record counts changed. Review the file again before exporting.",
    );
  return {
    outputRows: table.usable,
    blankRowsOmitted: table.blank,
    irregularRowsOmitted: table.irregular,
    cellsTrimmed,
    cellsProtected,
    bytes,
  };
}
