import { query } from "./_generated/server";
import { v } from "convex/values";

export const list = query({
  args: {},
  handler: async (ctx) => await ctx.db.query("claimTypeTemplates").collect(),
});

export const get = query({
  args: { claimType: v.string() },
  handler: async (ctx, { claimType }) =>
    await ctx.db
      .query("claimTypeTemplates")
      .withIndex("by_claimType", (q) => q.eq("claimType", claimType))
      .unique(),
});
