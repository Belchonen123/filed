import { mutation } from "./_generated/server";
import { v } from "convex/values";

export const toggle = mutation({
  args: { caseId: v.id("cases"), key: v.string(), selected: v.boolean() },
  handler: async (ctx, { caseId, key, selected }) => {
    const c = await ctx.db.get(caseId);
    if (!c) throw new Error("Not found");
    const updated = (c.causesOfAction ?? []).map((coa: any) =>
      coa.key === key ? { ...coa, selected } : coa,
    );
    await ctx.db.patch(caseId, { causesOfAction: updated });
  },
});
