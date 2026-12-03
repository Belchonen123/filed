import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

/* eslint-disable @typescript-eslint/no-explicit-any */

async function requireUser(ctx: any) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new Error("Not signed in");
  const user = await ctx.db
    .query("users")
    .withIndex("by_clerkId", (q: any) => q.eq("clerkId", identity.subject))
    .unique();
  if (!user) throw new Error("User not bootstrapped — call users.ensureCurrent first");
  return user;
}

async function maybeUser(ctx: any) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;
  return await ctx.db
    .query("users")
    .withIndex("by_clerkId", (q: any) => q.eq("clerkId", identity.subject))
    .unique();
}

export const list = query({
  args: {},
  handler: async (ctx) => {
    const user = await maybeUser(ctx);
    if (!user) return [];
    const rows = await ctx.db
      .query("cases")
      .withIndex("by_userId", (q) => q.eq("userId", user._id))
      .order("desc")
      .collect();
    return rows.filter((c) => !c.archivedAt);
  },
});

export const get = query({
  args: { caseId: v.id("cases") },
  handler: async (ctx, { caseId }) => {
    const user = await maybeUser(ctx);
    if (!user) return null;
    const c = await ctx.db.get(caseId);
    if (!c || c.userId !== user._id) return null;
    return c;
  },
});

export const create = mutation({
  args: {
    title: v.string(),
    claimType: v.union(
      v.literal("deposit"),
      v.literal("contractor"),
      v.literal("goods"),
      v.literal("loan"),
      v.literal("auto_damage"),
      v.literal("other"),
    ),
    preferredState: v.optional(v.string()),
    county: v.optional(v.string()),
    opposingPartyName: v.optional(v.string()),
    amountClaimedCents: v.optional(v.number()),
    targetDeadline: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const caseId = await ctx.db.insert("cases", {
      userId: user._id,
      status: "intake",
      claimType: args.claimType,
      title: args.title,
      preferredState: args.preferredState,
      county: args.county,
      opposingPartyName: args.opposingPartyName,
      amountClaimedCents: args.amountClaimedCents,
      targetDeadline: args.targetDeadline,
      intakeProgress: 10,
      draftStatus: "not_started",
      lastRecommendedAction: "Continue guided intake",
      defendants: [],
    });
    await ctx.db.insert("intakeTranscripts", {
      caseId,
      turns: [],
      complete: false,
    });
    return caseId;
  },
});

export const archive = mutation({
  args: { caseId: v.id("cases") },
  handler: async (ctx, { caseId }) => {
    const user = await requireUser(ctx);
    const c = await ctx.db.get(caseId);
    if (!c || c.userId !== user._id) throw new Error("Not found");
    await ctx.db.patch(caseId, {
      archivedAt: Date.now(),
      status: "closed",
      lastRecommendedAction: "Archived",
    });
  },
});

export const duplicate = mutation({
  args: { caseId: v.id("cases") },
  handler: async (ctx, { caseId }) => {
    const user = await requireUser(ctx);
    const c = await ctx.db.get(caseId);
    if (!c || c.userId !== user._id) throw new Error("Not found");
    const newCaseId = await ctx.db.insert("cases", {
      userId: user._id,
      status: "intake",
      claimType: c.claimType,
      title: `${c.title} copy`,
      preferredState: c.preferredState,
      county: c.county,
      opposingPartyName: c.opposingPartyName,
      amountClaimedCents: c.amountClaimedCents,
      targetDeadline: c.targetDeadline,
      defendants: c.defendants,
      facts: c.facts,
      intakeProgress: c.intakeProgress ?? 10,
      draftStatus: "not_started",
      lastRecommendedAction: "Review copied intake facts",
    });
    await ctx.db.insert("intakeTranscripts", {
      caseId: newCaseId,
      turns: [],
      complete: false,
    });
    return newCaseId;
  },
});

export const updateFacts = mutation({
  args: {
    caseId: v.id("cases"),
    facts: v.object({ narrative: v.string(), fields: v.any() }),
  },
  handler: async (ctx, { caseId, facts }) => {
    const user = await requireUser(ctx);
    const c = await ctx.db.get(caseId);
    if (!c || c.userId !== user._id) throw new Error("Not found");
    await ctx.db.patch(caseId, { facts });
  },
});

export const setTriage = mutation({
  args: {
    caseId: v.id("cases"),
    causesOfAction: v.any(),
    damages: v.any(),
    jurisdiction: v.optional(
      v.object({
        court: v.string(),
        county: v.string(),
        division: v.string(),
      }),
    ),
    statuteOfLimitations: v.optional(
      v.object({
        deadline: v.number(),
        status: v.union(
          v.literal("ok"),
          v.literal("warn"),
          v.literal("expired"),
        ),
      }),
    ),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const c = await ctx.db.get(args.caseId);
    if (!c || c.userId !== user._id) throw new Error("Not found");
    await ctx.db.patch(args.caseId, {
      causesOfAction: args.causesOfAction,
      damages: args.damages,
      jurisdiction: args.jurisdiction,
      statuteOfLimitations: args.statuteOfLimitations,
      status: "triaged",
    });
  },
});

export const setDefendants = mutation({
  args: {
    caseId: v.id("cases"),
    defendants: v.any(),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const c = await ctx.db.get(args.caseId);
    if (!c || c.userId !== user._id) throw new Error("Not found");
    await ctx.db.patch(args.caseId, { defendants: args.defendants });
  },
});

export const remove = mutation({
  args: { caseId: v.id("cases") },
  handler: async (ctx, { caseId }) => {
    const user = await requireUser(ctx);
    const c = await ctx.db.get(caseId);
    if (!c || c.userId !== user._id) throw new Error("Not found");
    // Cascade-delete related rows.
    for (const tbl of [
      "intakeTranscripts",
      "documents",
      "correspondence",
      "serviceOfProcess",
      "dockets",
    ] as const) {
      const rows = await ctx.db
        .query(tbl)
        .withIndex("by_caseId", (q: any) => q.eq("caseId", caseId))
        .collect();
      for (const r of rows) await ctx.db.delete(r._id);
    }
    await ctx.db.delete(caseId);
  },
});

export const setStatus = mutation({
  args: {
    caseId: v.id("cases"),
    status: v.union(
      v.literal("intake"),
      v.literal("triaged"),
      v.literal("demand_sent"),
      v.literal("demand_responded"),
      v.literal("filing_drafted"),
      v.literal("filed"),
      v.literal("served"),
      v.literal("hearing_set"),
      v.literal("settled"),
      v.literal("judgment"),
      v.literal("lost"),
      v.literal("closed"),
    ),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const c = await ctx.db.get(args.caseId);
    if (!c || c.userId !== user._id) throw new Error("Not found");
    await ctx.db.patch(args.caseId, { status: args.status });
  },
});
