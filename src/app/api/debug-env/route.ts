export const runtime = "nodejs";

export async function GET() {
  const keys = [
    "ANTHROPIC_API_KEY",
    "FILED_ANTHROPIC_KEY",
    "OPENAI_API_KEY",
    "PERPLEXITY_API_KEY",
    "NEXT_PUBLIC_CONVEX_URL",
    "CLERK_SECRET_KEY",
  ];
  const out: Record<string, { present: boolean; len: number; head: string }> = {};
  for (const k of keys) {
    const v = process.env[k];
    out[k] = {
      present: !!v,
      len: v?.length ?? 0,
      head: v ? v.slice(0, 12) + "…" : "",
    };
  }
  return Response.json({ env: out, cwd: process.cwd() });
}
