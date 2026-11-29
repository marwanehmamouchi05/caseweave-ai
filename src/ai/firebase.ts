export type Mode = "local" | "hybrid" | "cloud";
export interface InferenceResult {
  text: string;
  source: string;
}
export interface InferenceOptions {
  structured?: boolean;
  signal?: AbortSignal;
  task?:
    | "evidence"
    | "comparisons"
    | "page-help"
    | "firm-blueprint"
    | "firm-finding";
  beforeDispatch?: () => Promise<void>;
}
export interface InferenceAdapter {
  run(
    mode: Mode,
    prompt: string,
    progress?: (n: number) => void,
    options?: InferenceOptions,
  ): Promise<InferenceResult>;
}
const env = {
  VITE_FIREBASE_API_KEY: import.meta.env.VITE_FIREBASE_API_KEY,
  VITE_FIREBASE_PROJECT_ID: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  VITE_FIREBASE_APP_ID: import.meta.env.VITE_FIREBASE_APP_ID,
  VITE_APPCHECK_SITE_KEY: import.meta.env.VITE_APPCHECK_SITE_KEY,
  VITE_CLOUD_MODEL: import.meta.env.VITE_CLOUD_MODEL,
};
export const configured = Boolean(
  env.VITE_FIREBASE_API_KEY &&
  env.VITE_FIREBASE_PROJECT_ID &&
  env.VITE_FIREBASE_APP_ID &&
  env.VITE_APPCHECK_SITE_KEY,
);
let initialized = false;
// Reuse wrappers, not conversations: Firebase creates a fresh native session for
// each single-turn call and destroys that wrapper's previous session.
const models = new Map<string, GenerativeModel>();
async function abortable<T>(
  operation: Promise<T>,
  signal: AbortSignal,
): Promise<T> {
  signal.throwIfAborted();
  let onAbort: () => void = () => {};
  try {
    return await Promise.race([
      operation,
      new Promise<never>((_resolve, reject) => {
        onAbort = () =>
          reject(
            signal.reason ?? new DOMException("Request stopped", "AbortError"),
          );
        signal.addEventListener("abort", onAbort, { once: true });
        if (signal.aborted) onAbort();
      }),
    ]);
  } finally {
    signal.removeEventListener("abort", onAbort);
  }
}
async function loadModel(mode: Mode, options?: InferenceOptions) {
  if (!configured)
    throw new Error(
      "Firebase is not configured. Add the Firebase web configuration and App Check site key to .env.local, then restart. No case content was sent.",
    );
  options?.signal?.throwIfAborted();
  const localApi = (
    globalThis as unknown as {
      LanguageModel?: { create?: unknown; availability?: unknown };
    }
  ).LanguageModel;
  if (
    mode === "local" &&
    (typeof localApi?.create !== "function" ||
      typeof localApi?.availability !== "function")
  )
    throw new Error(
      "On-device inference is unavailable in this browser. No protected prompt was submitted.",
    );
  // Keep the investigator workspace lightweight; load inference SDKs only on demand.
  const [
    { initializeApp, getApps },
    { initializeAppCheck, ReCaptchaEnterpriseProvider },
    { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode, Schema },
  ] = await Promise.all([
    import("firebase/app"),
    import("firebase/app-check"),
    import("firebase/ai"),
  ]);
  options?.signal?.throwIfAborted();
  const app =
    getApps()[0] ??
    initializeApp({
      apiKey: env.VITE_FIREBASE_API_KEY,
      projectId: env.VITE_FIREBASE_PROJECT_ID,
      appId: env.VITE_FIREBASE_APP_ID,
    });
  if (!initialized) {
    if (
      import.meta.env.DEV &&
      import.meta.env.VITE_APPCHECK_DEBUG === "true" &&
      import.meta.env.VITE_APPCHECK_DEBUG_TOKEN
    )
      Object.assign(self, {
        FIREBASE_APPCHECK_DEBUG_TOKEN: import.meta.env
          .VITE_APPCHECK_DEBUG_TOKEN,
      });
    initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(env.VITE_APPCHECK_SITE_KEY),
      isTokenAutoRefreshEnabled: true,
    });
    initialized = true;
  }
  const firmSchema =
    options?.task === "firm-blueprint"
      ? Schema.object({
          properties: {
            summary: Schema.string(),
            assistants: Schema.array({
              maxItems: 8,
              items: Schema.object({
                properties: { name: Schema.string(), tool: Schema.string() },
              }),
            }),
          },
        })
      : options?.task === "firm-finding"
        ? Schema.object({
            properties: {
              findings: Schema.array({
                maxItems: 6,
                items: Schema.object({
                  properties: {
                    text: Schema.string(),
                    cites: Schema.array({
                      maxItems: 4,
                      items: Schema.integer(),
                    }),
                  },
                }),
              }),
            },
          })
        : undefined;
  const schema =
    firmSchema ??
    (options?.task === "evidence"
      ? Schema.object({
          properties: {
            items: Schema.array({
              maxItems: 8,
              items: Schema.object({
                properties: {
                  anchorId: Schema.string(),
                  kind: Schema.enumString({
                    enum: [
                      "statement",
                      "clause",
                      "party",
                      "event",
                      "evidence_gap",
                    ],
                  }),
                  domain: Schema.enumString({
                    enum: ["HR", "Legal", "Finance"],
                  }),
                  mentions: Schema.array({
                    maxItems: 4,
                    items: Schema.string(),
                  }),
                },
              }),
            }),
          },
        })
      : options?.task === "comparisons"
        ? Schema.object({
            properties: {
              comparisons: Schema.array({
                maxItems: 6,
                items: Schema.object({
                  properties: {
                    leftId: Schema.string(),
                    rightId: Schema.string(),
                  },
                }),
              }),
            },
          })
        : options?.structured
          ? Schema.object({
              properties: {
                claims: Schema.array({
                  items: Schema.object({
                    properties: {
                      quote: Schema.string(),
                      interpretation: Schema.string(),
                      domain: Schema.enumString({
                        enum: ["HR", "Legal", "Finance"],
                      }),
                    },
                  }),
                }),
              },
            })
          : undefined);
  const cacheKey = `${mode}:${options?.task ?? (options?.structured ? "legacy" : "plain")}`;
  const model =
    models.get(cacheKey) ??
    getGenerativeModel(getAI(app, { backend: new GoogleAIBackend() }), {
      mode:
        mode === "local"
          ? InferenceMode.ONLY_ON_DEVICE
          : mode === "hybrid"
            ? InferenceMode.PREFER_ON_DEVICE
            : InferenceMode.ONLY_IN_CLOUD,
      inCloudParams: {
        model: env.VITE_CLOUD_MODEL || "gemini-3.5-flash-lite",
        generationConfig: { maxOutputTokens: 1800 },
      },
      onDeviceParams: {
        createOptions: {
          // Chrome owns model delivery. Stopping a case request must not cancel its download.
          expectedInputs: [{ type: "text", languages: ["en"] }],
          expectedOutputs: [{ type: "text", languages: ["en"] }],
        },
        promptOptions: {
          ...(schema ? { responseConstraint: schema } : {}),
        },
      },
    });
  models.set(cacheKey, model);
  return model;
}
async function prepare(
  model: GenerativeModel,
  signal: AbortSignal,
  progress?: (n: number) => void,
) {
  signal.throwIfAborted();
  const status = await abortable(deviceAvailability(), signal);
  if (status === "unavailable" || status === "unsupported / flag disabled")
    throw new Error(
      "Chrome reports that its on-device model is unavailable. No protected prompt was submitted.",
    );
  await abortable(
    model.initializeDeviceModel((value) => {
      if (!signal.aborted && Number.isFinite(value))
        progress?.(Math.max(0, Math.min(1, value)));
    }),
    signal,
  );
  if ((await abortable(deviceAvailability(), signal)) !== "available")
    throw new Error(
      "On-device model is not ready. No protected prompt was submitted.",
    );
}
export async function prepareDeviceModel(
  signal: AbortSignal,
  progress: (n: number) => void,
) {
  const combined = AbortSignal.any([
    signal,
    AbortSignal.timeout(15 * 60 * 1000),
  ]);
  await prepare(
    await loadModel("local", { signal: combined }),
    combined,
    progress,
  );
}
export const firebaseAdapter: InferenceAdapter = {
  async run(mode, prompt, progress, options) {
    const signal = AbortSignal.any([
      AbortSignal.timeout(15 * 60 * 1000),
      ...(options?.signal ? [options.signal] : []),
    ]);
    const model = await loadModel(mode, { ...options, signal });
    if (mode === "local") await prepare(model, signal, progress);
    if (mode === "hybrid") {
      // Public guidance can run in the cloud while Chrome prepares the model.
      // When local inference is ready, await initialization before generating.
      const status = await abortable(deviceAvailability(), signal).catch(
        (error) => {
          signal.throwIfAborted();
          if (error instanceof Error) return "unavailable";
          throw error;
        },
      );
      if (status === "available")
        await abortable(model.initializeDeviceModel(), signal).catch(() => {
          signal.throwIfAborted();
          // Local initialization failed. Firebase can still handle public guidance.
        });
    }
    if (options?.beforeDispatch) await options.beforeDispatch();
    signal.throwIfAborted();
    const result = await abortable(
      model.generateContent(prompt, { signal }),
      signal,
    );
    if (
      mode === "local" &&
      String(result.response.inferenceSource).toLowerCase() !== "on_device"
    )
      throw new Error(
        "The SDK did not confirm on-device execution; the response was discarded.",
      );
    return {
      text: result.response.text(),
      source: String(result.response.inferenceSource ?? "UNKNOWN"),
    };
  },
};
export async function deviceAvailability(): Promise<string> {
  const api = (
    globalThis as unknown as {
      LanguageModel?: { availability: (options: object) => Promise<string> };
    }
  ).LanguageModel;
  return typeof api?.availability === "function"
    ? api.availability({
        expectedInputs: [{ type: "text", languages: ["en"] }],
        expectedOutputs: [{ type: "text", languages: ["en"] }],
      })
    : "unsupported / flag disabled";
}
import type { GenerativeModel } from "firebase/ai";
