import { internalMutation, mutation, query } from "./_generated/server";
import { v } from "convex/values";

const eventV = v.object({
  ts: v.number(),
  description: v.string(),
  source: v.string(),
});
const hearingV = v.object({
  date: v.number(),
  time: v.string(),
  location: v.string(),
  type: v.string(),
});

export const getByCase = query({
  args: { caseId: v.id("cases") },
  handler: async (ctx, { caseId }) =>
    await ctx.db
      .query("dockets")
      .withIndex("by_caseId", (q) => q.eq("caseId", caseId))
      .unique(),
});

export const upsert = mutation({
  args: {
    caseId: v.id("cases"),
    events: v.array(eventV),
    hearings: v.array(hearingV),
  },
  handler: async (ctx, { caseId, events, hearings }) => {
    const existing = await ctx.db
      .query("dockets")
      .withIndex("by_caseId", (q) => q.eq("caseId", caseId))
      .unique();
    if (existing) {
      await ctx.db.patch(existing._id, { events, hearings, lastChecked: Date.now() });
      return existing._id;
    }
    return await ctx.db.insert("dockets", {
      caseId,
      events,
      hearings,
      lastChecked: Date.now(),
    });
  },
});

export const recordNewEvents = internalMutation({
  args: {
    caseId: v.id("cases"),
    newEvents: v.array(eventV),
    newHearings: v.array(hearingV),
  },
  handler: async (ctx, { caseId, newEvents, newHearings }) => {
    const existing = await ctx.db
      .query("dockets")
      .withIndex("by_caseId", (q) => q.eq("caseId", caseId))
      .unique();
    const events = [...(existing?.events ?? []), ...newEvents];
    const hearings = [...(existing?.hearings ?? []), ...newHearings];
    if (existing) {
      await ctx.db.patch(existing._id, { events, hearings, lastChecked: Date.now() });
    } else {
      await ctx.db.insert("dockets", {
        caseId,
        events,
        hearings,
        lastChecked: Date.now(),
      });
    }
    if (newHearings.length > 0) {
      await ctx.db.patch(caseId, { status: "hearing_set" });
    }
  },
});
