import { mutation } from "./_generated/server";
import { v } from "convex/values";

export const record = mutation({
  args: {
    caseId: v.id("cases"),
    outcome: v.union(
      v.literal("settled"),
      v.literal("judgment"),
      v.literal("lost"),
      v.literal("closed"),
    ),
    amountAwardedCents: v.optional(v.number()),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, { caseId, outcome, amountAwardedCents, notes }) => {
    await ctx.db.patch(caseId, { status: outcome });
    await ctx.db.insert("correspondence", {
      caseId,
      direction: "inbound",
      channel: "in_app",
      summary: `Outcome: ${outcome}${
        amountAwardedCents ? ` — $${(amountAwardedCents / 100).toFixed(2)} awarded` : ""
      }${notes ? `\n${notes}` : ""}`,
      ts: Date.now(),
    });
  },
});
