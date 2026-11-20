import { z } from "zod";
import Decimal from "decimal.js";
import type { InferenceAdapter, InferenceOptions } from "./firebase";
import { viewHelp, type Page } from "../workspace";
const HoursDecimal = Decimal.clone({ precision: 40 });
export const safeTasks = Object.freeze({
  overtime:
    "Generate a neutral investigation checklist for a fictional overtime payment discrepancy. Include records to request and questions to ask. Do not give legal conclusions.",
  witnesses:
    "Generate a generic checklist for a fair workplace witness interview. No real case details are included.",
} as const);
const helpPrompts = Object.freeze(
  Object.fromEntries(
    Object.entries(viewHelp).map(([page, { steps }]) => [
      page,
      [
        `Explain how to use the CaseWeave ${page} view in at most three short sentences for a new user.`,
        "Use only these public instructions. Keep button labels and their meaning. Return plain text.",
        ...steps,
      ].join("\n"),
    ]),
  ),
);
const payloadSchema = z
  .object({
    purpose: z.literal("Suggest neutral next investigative steps"),
    recordedHours: z.string().regex(/^\d{1,20}(\.\d{1,4})?$/),
    paidHours: z.string().regex(/^\d{1,20}(\.\d{1,4})?$/),
    differenceHours: z.string().regex(/^-?\d{1,20}(\.\d{1,4})?$/),
  })
  .strict()
  .refine((p) => {
    if (
      ![p.recordedHours, p.paidHours, p.differenceHours].every((n) =>
        /^-?\d{1,20}(\.\d{1,4})?$/.test(n),
      )
    )
      return false;
    return new HoursDecimal(p.recordedHours)
      .minus(p.paidHours)
      .equals(p.differenceHours);
  }, "The disclosed difference must equal recorded minus paid hours.");
export function buildPayload(
  recordedHours: string,
  paidHours: string,
  differenceHours: string,
): string {
  return JSON.stringify(
    payloadSchema.parse({
      purpose: "Suggest neutral next investigative steps",
      recordedHours,
      paidHours,
      differenceHours,
    }),
    null,
    2,
  );
}
export class PrivacyGateway {
  private approvals = new Map<string, { payload: string; revision: string }>();
  constructor(private adapter: InferenceAdapter) {}
  local(
    prompt: string,
    progress?: (n: number) => void,
    options?: InferenceOptions,
  ) {
    if (options) return this.adapter.run("local", prompt, progress, options);
    return this.adapter.run("local", prompt, progress);
  }
  hybrid(
    task: keyof typeof safeTasks,
    progress?: (n: number) => void,
    options?: InferenceOptions,
  ) {
    if (!Object.hasOwn(safeTasks, task))
      throw new Error("Only fixed public tasks can use hybrid inference.");
    if (options)
      return this.adapter.run("hybrid", safeTasks[task], progress, options);
    return this.adapter.run("hybrid", safeTasks[task], progress);
  }
  explainView(page: Page, signal: AbortSignal) {
    if (typeof page !== "string" || !Object.hasOwn(helpPrompts, page))
      throw new Error("Only fixed public instructions can use hybrid help.");
    return this.adapter.run("hybrid", helpPrompts[page], undefined, {
      signal,
      task: "page-help",
    });
  }
  approve(payload: string, revision: string) {
    payloadSchema.parse(JSON.parse(payload));
    const token = crypto.randomUUID();
    this.approvals.set(token, { payload, revision });
    return token;
  }
  reject(token: string) {
    this.approvals.delete(token);
  }
  cloud(
    payload: string,
    revision: string,
    token: string,
    options?: Pick<InferenceOptions, "signal" | "beforeDispatch">,
  ) {
    const approval = this.approvals.get(token);
    this.approvals.delete(token);
    if (
      !approval ||
      approval.payload !== payload ||
      approval.revision !== revision
    )
      throw new Error(
        "Fresh authorization is required for this exact payload and case revision.",
      );
    payloadSchema.parse(JSON.parse(payload));
    return options
      ? this.adapter.run("cloud", payload, undefined, options)
      : this.adapter.run("cloud", payload);
  }
}
