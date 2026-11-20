import { cleanCsv, profileCsv } from "./csv-analysis";
import { CSV_LIMITS, type CsvReply, type CsvTask } from "./csv-contract";
import { CsvWorkbenchError } from "./csv-stream";

const channel = self as unknown as {
  onmessage:
    ((message: MessageEvent<CsvTask | { kind: "cancel" }>) => void) | null;
  postMessage: (message: CsvReply) => void;
  close: () => void;
};
const controller = new AbortController();
let started = false;

async function run(task: CsvTask) {
  let writer: FileSystemWritableFileStream | undefined;
  try {
    let lastPercentage = -1;
    const controls = {
      signal: controller.signal,
      progress(bytes: number) {
        const percent = Math.floor((bytes / task.file.size) * 100);
        if (percent !== lastPercentage) {
          lastPercentage = percent;
          channel.postMessage({ kind: "progress", bytes });
        }
      },
    };
    if (task.kind === "profile") {
      const profile = await profileCsv(task.file, task.options, controls);
      channel.postMessage({ kind: "profile", profile });
      return;
    }
    if (task.destination) writer = await task.destination.createWritable();
    const chunks: string[] = [];
    let pendingBytes = 0;
    const receipt = await cleanCsv(
      task.file,
      task.options,
      task.expected,
      controls,
      async (chunk, bytes) => {
        if (writer) await writer.write(chunk);
        else {
          pendingBytes += bytes;
          if (pendingBytes > CSV_LIMITS.downloadBytes)
            throw new CsvWorkbenchError(
              "The cleaned copy exceeds the 64 MiB download limit. Use Save cleaned CSV to stream it to disk.",
            );
          chunks.push(chunk);
        }
      },
    );
    controller.signal.throwIfAborted();
    if (writer) await writer.close();
    channel.postMessage({
      kind: "export",
      receipt,
      filename: task.destination?.name,
      blob: writer
        ? undefined
        : new Blob(chunks, { type: "text/csv;charset=utf-8" }),
    });
  } catch (error) {
    if (writer) await writer.abort().catch(() => undefined);
    if (controller.signal.aborted) channel.postMessage({ kind: "canceled" });
    else
      channel.postMessage({
        kind: "error",
        message:
          error instanceof CsvWorkbenchError
            ? error.message
            : "This device could not read the CSV or save the output. Check file access and available storage.",
      });
  } finally {
    channel.close();
  }
}

channel.onmessage = ({ data }) => {
  if (data.kind === "cancel") controller.abort();
  else if (!started) {
    started = true;
    void run(data);
  }
};
