import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const listByCase = query({
  args: { caseId: v.id("cases") },
  handler: async (ctx, { caseId }) =>
    await ctx.db
      .query("correspondence")
      .withIndex("by_caseId", (q) => q.eq("caseId", caseId))
      .order("desc")
      .collect(),
});

export const recordInbound = mutation({
  args: {
    caseId: v.id("cases"),
    summary: v.string(),
    channel: v.union(
      v.literal("certified_mail"),
      v.literal("email"),
      v.literal("in_app"),
    ),
  },
  handler: async (ctx, args) =>
    await ctx.db.insert("correspondence", {
      caseId: args.caseId,
      direction: "inbound",
      channel: args.channel,
      summary: args.summary,
      ts: Date.now(),
    }),
});
