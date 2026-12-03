import { internalAction, internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";

export const listFiledIds = internalMutation({
  args: {},
  handler: async (ctx) => {
    const cases = await ctx.db
      .query("cases")
      .filter((q) =>
        q.or(
          q.eq(q.field("status"), "filed"),
          q.eq(q.field("status"), "served"),
          q.eq(q.field("status"), "hearing_set"),
        ),
      )
      .collect();
    return cases.map((c) => c._id);
  },
});

export const refreshAll = internalAction({
  args: {},
  handler: async (ctx) => {
    const ids = await ctx.runMutation(internal.docketScraper.listFiledIds, {});
    const base = process.env.PUBLIC_SITE_URL;
    if (!base) return { scanned: 0, note: "PUBLIC_SITE_URL not set" };
    let scanned = 0;
    for (const caseId of ids) {
      try {
        await fetch(`${base}/api/docket/refresh`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ caseId }),
        });
        scanned++;
      } catch {
        // best effort
      }
    }
    return { scanned };
  },
});
