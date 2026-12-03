import { query } from "./_generated/server";

export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", identity.subject))
      .unique();
    if (!user) return [];
    const cases = await ctx.db
      .query("cases")
      .withIndex("by_userId", (q) => q.eq("userId", user._id))
      .collect();
    const caseIds = new Set(cases.map((c) => c._id));
    const titleByCase = new Map(cases.map((c) => [c._id, c.title]));
    const docs = (
      await Promise.all(
        cases.map((c) =>
          ctx.db
            .query("documents")
            .withIndex("by_caseId", (q) => q.eq("caseId", c._id))
            .collect(),
        ),
      )
    ).flat();
    const visibleDocs = docs
      .filter((d) => caseIds.has(d.caseId))
      .filter((d) => !d.deletedAt);

    const newestByCaseKind = new Map<string, (typeof visibleDocs)[number]>();
    const exhibits: typeof visibleDocs = [];

    for (const doc of visibleDocs) {
      if (doc.kind === "exhibit") {
        exhibits.push(doc);
        continue;
      }
      const key = `${doc.caseId}:${doc.kind}`;
      const existing = newestByCaseKind.get(key);
      if (!existing || doc.generatedAt > existing.generatedAt) {
        newestByCaseKind.set(key, doc);
      }
    }

    const displayDocs = [...exhibits, ...newestByCaseKind.values()].sort(
      (a, b) => b.generatedAt - a.generatedAt,
    );

    return await Promise.all(displayDocs.map(async (d) => ({
        ...d,
        caseTitle: titleByCase.get(d.caseId),
        downloadUrl: d.pdfUrl ?? (d.pdfStorageId ? await ctx.storage.getUrl(d.pdfStorageId) : null),
      })));
  },
});
