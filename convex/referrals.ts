import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const request = mutation({
  args: {
    caseId: v.optional(v.id("cases")),
    reason: v.string(),
    summary: v.string(),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("not signed in");
    if (args.caseId) {
      await ctx.db.insert("correspondence", {
        caseId: args.caseId,
        direction: "outbound",
        channel: "in_app",
        summary: `Attorney referral request — ${args.reason}\n${args.summary}`,
        ts: Date.now(),
      });
    }
    // TODO: forward to partner attorney network via Resend.
    return { ok: true };
  },
});

export const flagsForCase = query({
  args: { caseId: v.id("cases") },
  handler: async (ctx, { caseId }) => {
    const c = await ctx.db.get(caseId);
    if (!c) return null;
    const flags: string[] = [];
    if ((c.damages?.totalCents ?? 0) > 600000) flags.push("amount near $7k cap");
    if (c.defendants?.some((d) => d.kind === "business")) flags.push("corporate defendant");
    if (c.statuteOfLimitations?.status === "warn") flags.push("statute of limitations near");
    return { flags, recommend: flags.length >= 2 };
  },
});
