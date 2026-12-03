import { mutation } from "./_generated/server";
import { v } from "convex/values";

export const recordFiled = mutation({
  args: {
    caseId: v.id("cases"),
    fileNumber: v.string(),
    filingFeeCents: v.number(),
  },
  handler: async (ctx, { caseId, fileNumber, filingFeeCents }) => {
    const c = await ctx.db.get(caseId);
    if (!c) throw new Error("Not found");
    await ctx.db.patch(caseId, {
      status: "filed",
      fileNumber,
      filingFeesPaidCents: filingFeeCents,
    });
    const docs = await ctx.db
      .query("documents")
      .withIndex("by_caseId", (q) => q.eq("caseId", caseId))
      .collect();
    for (const d of docs) {
      if (d.kind === "dc84" || d.kind === "civil_cover") {
        await ctx.db.patch(d._id, { status: "filed" });
      }
    }
  },
});
