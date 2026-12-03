import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const grant = mutation({
  args: {
    clerkId: v.string(),
    tier: v.union(
      v.literal("demand_only"),
      v.literal("full_case"),
      v.literal("judgment_collection"),
    ),
    caseId: v.optional(v.id("cases")),
    stripeSessionId: v.string(),
    amountCents: v.number(),
  },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();
    if (!user) throw new Error(`No user for clerkId ${args.clerkId}`);
    // Idempotent on stripeSessionId.
    const existing = await ctx.db
      .query("entitlements")
      .withIndex("by_stripeSessionId", (q) =>
        q.eq("stripeSessionId", args.stripeSessionId),
      )
      .unique();
    if (existing) return existing._id;
    return await ctx.db.insert("entitlements", {
      userId: user._id,
      tier: args.tier,
      caseId: args.caseId,
      stripeSessionId: args.stripeSessionId,
      amountCents: args.amountCents,
      grantedAt: Date.now(),
    });
  },
});

export const mine = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", identity.subject))
      .unique();
    if (!user) return [];
    return await ctx.db
      .query("entitlements")
      .withIndex("by_userId", (q) => q.eq("userId", user._id))
      .collect();
  },
});

export const hasTier = query({
  args: {
    caseId: v.optional(v.id("cases")),
    tier: v.union(
      v.literal("demand_only"),
      v.literal("full_case"),
      v.literal("judgment_collection"),
    ),
  },
  handler: async (ctx, { caseId, tier }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return false;
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", identity.subject))
      .unique();
    if (!user) return false;
    const ents = await ctx.db
      .query("entitlements")
      .withIndex("by_userId", (q) => q.eq("userId", user._id))
      .collect();
    return ents.some(
      (e) => e.tier === tier && (!caseId || !e.caseId || e.caseId === caseId),
    );
  },
});
