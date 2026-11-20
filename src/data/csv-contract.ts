export const CSV_LIMITS = {
  bytes: 250 * 1024 * 1024,
  rows: 2_000_000,
  columns: 128,
  recordCharacters: 1024 * 1024,
  downloadBytes: 64 * 1024 * 1024,
} as const;

export const DECIMAL_TEXT = /^[+-]?(?:0|[1-9][0-9]{0,23})(?:\.[0-9]{1,8})?$/;

export function trimCell(value: string) {
  return value.replace(/^[ \t]+|[ \t]+$/g, "");
}

export function canExecuteAsFormula(value: string) {
  return (
    /^[\p{White_Space}\p{Cc}\p{Cf}]*[=+\-@＝＋－＠]|^[\t\r\n]/u.test(value) &&
    !DECIMAL_TEXT.test(trimCell(value))
  );
}

export interface NumericSummary {
  column: number;
  count: number;
  missing: number;
  skipped: number;
  sum: string;
  minimum: string;
  maximum: string;
  mean: string;
}

export interface KeySummary {
  column: number;
  checked: number;
  missing: number;
  repeats: number;
  outsideBudget: number;
  examples: { firstLine: number; line: number }[];
}

export interface CsvProfile {
  headerLine: number;
  columns: {
    original: string;
    cleaned: string;
    blank: number;
    spaces: number;
  }[];
  sourceLineColumn: string;
  rows: number;
  usable: number;
  blank: number;
  irregular: number;
  irregularExamples: { line: number; fields: number }[];
  spaces: number;
  formulas: number;
  preview: { line: number; cells: string[] }[];
  numeric?: NumericSummary;
  key?: KeySummary;
}

export interface AnalysisOptions {
  numeric?: number;
  key?: number;
}

export interface CleanupOptions {
  trim: boolean;
  omitIrregular: boolean;
}

export interface ExportReceipt {
  outputRows: number;
  blankRowsOmitted: number;
  irregularRowsOmitted: number;
  cellsTrimmed: number;
  cellsProtected: number;
  bytes: number;
}

export type CsvTask =
  | { kind: "profile"; file: File; options: AnalysisOptions }
  | {
      kind: "export";
      file: File;
      options: CleanupOptions;
      expected: Pick<CsvProfile, "usable" | "blank" | "irregular">;
      destination?: FileSystemFileHandle;
    };

export type CsvReply =
  | { kind: "progress"; bytes: number }
  | { kind: "profile"; profile: CsvProfile }
  | { kind: "export"; receipt: ExportReceipt; blob?: Blob; filename?: string }
  | { kind: "canceled" }
  | { kind: "error"; message: string };
