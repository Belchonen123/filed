import { internalMutation } from "./_generated/server";

const WAIT_BY_TYPE: Record<string, number> = {
  deposit: 30,
  contractor: 14,
  goods: 14,
  loan: 14,
  auto_damage: 30,
  other: 14,
};

export const scanDemandSent = internalMutation({
  args: {},
  handler: async (ctx) => {
    const cases = await ctx.db
      .query("cases")
      .filter((q) => q.eq(q.field("status"), "demand_sent"))
      .collect();
    const now = Date.now();
    const ready: string[] = [];
    for (const c of cases) {
      const sent = await ctx.db
        .query("correspondence")
        .withIndex("by_caseId", (q) => q.eq("caseId", c._id))
        .filter((q) => q.eq(q.field("direction"), "outbound"))
        .first();
      if (!sent) continue;
      const waitDays = WAIT_BY_TYPE[c.claimType] ?? 14;
      const ageDays = (now - sent.ts) / (1000 * 60 * 60 * 24);
      if (ageDays >= waitDays) ready.push(c._id);
    }
    return { eligibleForEscalation: ready.length };
  },
});
