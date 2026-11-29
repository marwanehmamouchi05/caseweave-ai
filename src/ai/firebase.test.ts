import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
beforeEach(() => {
  state.init.mockReset().mockResolvedValue(undefined);
  state.generate.mockClear();
  state.params.length = 0;
  vi.stubGlobal("LanguageModel", {
    create: vi.fn(),
    availability: vi.fn().mockResolvedValue("available"),
  });
});
afterEach(() => vi.unstubAllGlobals());
const state = vi.hoisted(() => ({
  params: [] as { mode: string }[],
  init: vi.fn().mockResolvedValue(undefined),
  generate: vi.fn().mockResolvedValue({
    response: { text: () => "SDK result", inferenceSource: "ON_DEVICE" },
  }),
}));
vi.mock("firebase/app", () => ({
  getApps: () => [],
  initializeApp: () => ({}),
}));
vi.mock("firebase/app-check", () => ({
  initializeAppCheck: vi.fn(),
  ReCaptchaEnterpriseProvider: class {},
}));
vi.mock("firebase/ai", () => ({
  getAI: () => ({}),
  GoogleAIBackend: class {},
  Schema: {
    object: (o: unknown) => o,
    array: (o: unknown) => o,
    string: () => ({ type: "string" }),
    enumString: (o: unknown) => o,
  },
  InferenceMode: {
    ONLY_ON_DEVICE: "ONLY_ON_DEVICE",
    PREFER_ON_DEVICE: "PREFER_ON_DEVICE",
    ONLY_IN_CLOUD: "ONLY_IN_CLOUD",
  },
  getGenerativeModel: (_: unknown, params: { mode: string }) => {
    state.params.push(params);
    return {
      initializeDeviceModel: state.init,
      generateContent: state.generate,
    };
  },
}));
describe("Firebase adapter SDK wiring (mocked; not live inference)", () => {
  it("fails closed without project configuration", async () => {
    vi.stubEnv("VITE_FIREBASE_API_KEY", "");
    vi.resetModules();
    const { firebaseAdapter } = await import("./firebase");
    await expect(firebaseAdapter.run("local", "private")).rejects.toThrow(
      "not configured",
    );
    expect(state.generate).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
  });
  it("uses explicit modes and reads SDK source; local initialization failure cannot generate", async () => {
    vi.stubEnv("VITE_FIREBASE_API_KEY", "test");
    vi.stubEnv("VITE_FIREBASE_PROJECT_ID", "test");
    vi.stubEnv("VITE_FIREBASE_APP_ID", "test");
    vi.stubEnv("VITE_APPCHECK_SITE_KEY", "test");
    vi.stubEnv("VITE_APPCHECK_DEBUG", "false");
    vi.resetModules();
    const { firebaseAdapter } = await import("./firebase");
    expect(await firebaseAdapter.run("local", "private")).toEqual({
      text: "SDK result",
      source: "ON_DEVICE",
    });
    await firebaseAdapter.run("hybrid", "generic");
    await firebaseAdapter.run("cloud", "approved");
    expect(state.params.map((p) => p.mode)).toEqual([
      "ONLY_ON_DEVICE",
      "PREFER_ON_DEVICE",
      "ONLY_IN_CLOUD",
    ]);
    state.init.mockRejectedValueOnce(new Error("No model"));
    const before = state.generate.mock.calls.length;
    await expect(firebaseAdapter.run("local", "protected")).rejects.toThrow(
      "No model",
    );
    expect(state.generate).toHaveBeenCalledTimes(before);
    vi.unstubAllEnvs();
  });
  it("cancels a stuck local initialization before any content generation", async () => {
    vi.stubEnv("VITE_FIREBASE_API_KEY", "test");
    vi.stubEnv("VITE_FIREBASE_PROJECT_ID", "test");
    vi.stubEnv("VITE_FIREBASE_APP_ID", "test");
    vi.stubEnv("VITE_APPCHECK_SITE_KEY", "test");
    vi.stubEnv("VITE_APPCHECK_DEBUG", "false");
    vi.resetModules();
    const { firebaseAdapter } = await import("./firebase");
    state.init.mockImplementationOnce(() => new Promise<void>(() => {}));
    const before = state.generate.mock.calls.length;
    const controller = new AbortController();
    const pending = firebaseAdapter.run("local", "PRIVATE-CANARY", undefined, {
      signal: controller.signal,
    });
    await vi.waitFor(() => expect(state.init).toHaveBeenCalled());
    controller.abort();
    await expect(pending).rejects.toThrow();
    expect(state.generate).toHaveBeenCalledTimes(before);
    vi.unstubAllEnvs();
  });
});

it("fails closed before SDK construction when the local API is absent", async () => {
  vi.stubEnv("VITE_FIREBASE_API_KEY", "test");
  vi.stubEnv("VITE_FIREBASE_PROJECT_ID", "test");
  vi.stubEnv("VITE_FIREBASE_APP_ID", "test");
  vi.stubEnv("VITE_APPCHECK_SITE_KEY", "test");
  vi.stubGlobal("LanguageModel", undefined);
  vi.resetModules();
  const { firebaseAdapter } = await import("./firebase");
  const count = state.generate.mock.calls.length,
    before = state.params.length;
  await expect(
    firebaseAdapter.run("local", "SYNTHETIC_PRIVATE_MARKER"),
  ).rejects.toThrow("No protected prompt");
  expect(state.generate).toHaveBeenCalledTimes(count);
  expect(state.params).toHaveLength(before);
  vi.unstubAllEnvs();
});
it("reuses each task wrapper without changing local mode or response schema", async () => {
  vi.stubEnv("VITE_FIREBASE_API_KEY", "test");
  vi.stubEnv("VITE_FIREBASE_PROJECT_ID", "test");
  vi.stubEnv("VITE_FIREBASE_APP_ID", "test");
  vi.stubEnv("VITE_APPCHECK_SITE_KEY", "test");
  vi.stubEnv("VITE_APPCHECK_DEBUG", "false");
  vi.resetModules();
  const { firebaseAdapter } = await import("./firebase");
  const before = state.params.length;
  await firebaseAdapter.run("local", "one", undefined, { task: "evidence" });
  await firebaseAdapter.run("local", "two", undefined, { task: "evidence" });
  await firebaseAdapter.run("local", "pair", undefined, {
    task: "comparisons",
  });
  expect(state.params.slice(before).map((p) => p.mode)).toEqual([
    "ONLY_ON_DEVICE",
    "ONLY_ON_DEVICE",
  ]);
  vi.unstubAllEnvs();
});

it("blocks generation if SDK initialization returns while the model is still downloading", async () => {
  vi.stubEnv("VITE_FIREBASE_API_KEY", "test");
  vi.stubEnv("VITE_FIREBASE_PROJECT_ID", "test");
  vi.stubEnv("VITE_FIREBASE_APP_ID", "test");
  vi.stubEnv("VITE_APPCHECK_SITE_KEY", "test");
  vi.stubEnv("VITE_APPCHECK_DEBUG", "false");
  vi.stubGlobal("LanguageModel", {
    create: vi.fn(),
    availability: vi.fn().mockResolvedValue("downloading"),
  });
  vi.resetModules();
  const { firebaseAdapter } = await import("./firebase");
  await expect(
    firebaseAdapter.run("local", "SYNTHETIC_PRIVATE_MARKER"),
  ).rejects.toThrow("No protected prompt");
  expect(state.generate).not.toHaveBeenCalled();
  vi.unstubAllEnvs();
});

it("blocks an unavailable private model and dispatches only the public prompt through hybrid inference", async () => {
  vi.stubEnv("VITE_FIREBASE_API_KEY", "test");
  vi.stubEnv("VITE_FIREBASE_PROJECT_ID", "test");
  vi.stubEnv("VITE_FIREBASE_APP_ID", "test");
  vi.stubEnv("VITE_APPCHECK_SITE_KEY", "test");
  vi.stubEnv("VITE_APPCHECK_DEBUG", "false");
  vi.stubGlobal("LanguageModel", {
    create: vi.fn(),
    availability: vi.fn().mockResolvedValue("unavailable"),
  });
  vi.resetModules();
  const { firebaseAdapter } = await import("./firebase");
  try {
    await expect(
      firebaseAdapter.run("local", "PRIVATE-CANARY"),
    ).rejects.toThrow("No protected prompt was submitted");
    expect(state.init).not.toHaveBeenCalled();
    expect(state.generate).not.toHaveBeenCalled();
    await firebaseAdapter.run("hybrid", "Fixed public guidance");
    expect(state.init).not.toHaveBeenCalled();
    expect(state.generate).toHaveBeenCalledTimes(1);
    expect(state.generate.mock.calls[0][0]).toBe("Fixed public guidance");
    expect(state.params.map(({ mode }) => mode)).toEqual([
      "ONLY_ON_DEVICE",
      "PREFER_ON_DEVICE",
    ]);
  } finally {
    vi.unstubAllEnvs();
  }
});

it("finishes hybrid initialization before generating when Chrome reports the model available", async () => {
  vi.stubEnv("VITE_FIREBASE_API_KEY", "test");
  vi.stubEnv("VITE_FIREBASE_PROJECT_ID", "test");
  vi.stubEnv("VITE_FIREBASE_APP_ID", "test");
  vi.stubEnv("VITE_APPCHECK_SITE_KEY", "test");
  vi.stubEnv("VITE_APPCHECK_DEBUG", "false");
  vi.resetModules();
  const { firebaseAdapter } = await import("./firebase");
  let release!: () => void;
  state.init.mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        release = resolve;
      }),
  );
  const request = firebaseAdapter.run("hybrid", "Fixed public guidance");
  try {
    await vi.waitFor(() => expect(state.init).toHaveBeenCalledOnce());
    expect(state.generate).not.toHaveBeenCalled();
  } finally {
    release?.();
    await request;
    vi.unstubAllEnvs();
  }
  expect(state.generate).toHaveBeenCalledOnce();
});

it("checks cloud dispatch after async SDK loading and before sending the prompt", async () => {
  vi.stubEnv("VITE_FIREBASE_API_KEY", "test");
  vi.stubEnv("VITE_FIREBASE_PROJECT_ID", "test");
  vi.stubEnv("VITE_FIREBASE_APP_ID", "test");
  vi.stubEnv("VITE_APPCHECK_SITE_KEY", "test");
  vi.stubEnv("VITE_APPCHECK_DEBUG", "false");
  vi.resetModules();
  const { firebaseAdapter } = await import("./firebase");
  const beforeDispatch = vi.fn(async () => {
    throw new Error("Case revision changed");
  });
  await expect(
    firebaseAdapter.run("cloud", "approved synthetic totals", undefined, {
      beforeDispatch,
    }),
  ).rejects.toThrow("Case revision changed");
  expect(state.params[0].mode).toBe("ONLY_IN_CLOUD");
  expect(beforeDispatch).toHaveBeenCalledOnce();
  expect(state.generate).not.toHaveBeenCalled();
  vi.unstubAllEnvs();
});
