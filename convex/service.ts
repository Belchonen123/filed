import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const listByCase = query({
  args: { caseId: v.id("cases") },
  handler: async (ctx, { caseId }) =>
    await ctx.db
      .query("serviceOfProcess")
      .withIndex("by_caseId", (q) => q.eq("caseId", caseId))
      .collect(),
});

export const create = mutation({
  args: {
    caseId: v.id("cases"),
    defendantIndex: v.number(),
    vendor: v.union(
      v.literal("abc_legal"),
      v.literal("local"),
      v.literal("self_served"),
      v.literal("court_clerk"),
    ),
    vendorOrderId: v.optional(v.string()),
    status: v.union(
      v.literal("pending"),
      v.literal("attempted"),
      v.literal("served"),
      v.literal("failed"),
    ),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const id = await ctx.db.insert("serviceOfProcess", {
      ...args,
      updatedAt: Date.now(),
    });
    if (args.status === "served") {
      await ctx.db.patch(args.caseId, { status: "served" });
    }
    return id;
  },
});

export const updateStatus = mutation({
  args: {
    id: v.id("serviceOfProcess"),
    status: v.union(
      v.literal("pending"),
      v.literal("attempted"),
      v.literal("served"),
      v.literal("failed"),
    ),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, { id, status, notes }) => {
    const s = await ctx.db.get(id);
    if (!s) throw new Error("Not found");
    await ctx.db.patch(id, { status, notes, updatedAt: Date.now() });
    if (status === "served") {
      await ctx.db.patch(s.caseId, { status: "served" });
    }
  },
});
