import Anthropic from "@anthropic-ai/sdk";
import { openaiChat } from "./openaiShim";

export function getAnthropic() {
  const apiKey =
    process.env.FILED_ANTHROPIC_KEY || process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error(
      "FILED_ANTHROPIC_KEY missing. Set it in .env.local and restart `npm run dev`.",
    );
  }
  return new Anthropic({ apiKey });
}

// Back-compat for existing imports.
export const anthropic: Anthropic = new Proxy({} as Anthropic, {
  get(_t, prop) {
    return (getAnthropic() as any)[prop];
  },
});

export const MODEL = "claude-sonnet-4-6";
export const FALLBACK_MODEL = "claude-haiku-4-5-20251001";
export const OPENAI_FALLBACK_MODEL = "gpt-4o-mini";

// Single entrypoint: pass the Anthropic-shaped request + a model id, get back
// a unified response shape. If the model id is OpenAI's, dispatch there.
type Msg = { role: "user" | "assistant"; content: string };
export async function callModel(opts: {
  model: string;
  max_tokens: number;
  system: string;
  messages: Msg[];
}): Promise<{ content: { type: "text"; text: string }[] }> {
  if (opts.model.startsWith("gpt-") || opts.model.startsWith("o")) {
    return openaiChat(opts);
  }
  const r = await getAnthropic().messages.create(opts as any);
  return r as any;
}

// Retry an Anthropic call with exponential backoff on overloaded_error / 529.
// Falls back to Haiku on final retry so the user gets a response even when
// Sonnet is at capacity.
// Calls fn(model). When Anthropic is overloaded, retries on Haiku, then
// finally falls through to OpenAI gpt-4o-mini so the user always gets a
// response. The shape returned by fn must look like Anthropic's response
// (content[].text).
export async function withRetry<T extends { content: any[] }>(
  fn: (model: string) => Promise<T>,
  { tries = 3, baseMs = 400 }: { tries?: number; baseMs?: number } = {},
): Promise<T> {
  // Schedule: Sonnet → Haiku → Haiku → OpenAI (final fallback).
  let lastErr: any;
  for (let i = 0; i < tries; i++) {
    const model = i === 0 ? MODEL : FALLBACK_MODEL;
    try {
      return await fn(model);
    } catch (e: any) {
      lastErr = e;
      const transient =
        e?.status === 529 ||
        e?.status === 429 ||
        e?.error?.type === "overloaded_error" ||
        /overloaded|rate.?limit|timeout|ECONNRESET/i.test(e?.message ?? "");
      if (!transient) throw e;
      await new Promise((r) => setTimeout(r, baseMs * 2 ** i));
    }
  }
  // Anthropic is hosed. Fall through to OpenAI.
  try {
    return (await fn(OPENAI_FALLBACK_MODEL)) as T;
  } catch (e) {
    throw lastErr ?? e;
  }
}
