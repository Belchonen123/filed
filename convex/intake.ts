import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const get = query({
  args: { caseId: v.id("cases") },
  handler: async (ctx, { caseId }) => {
    return await ctx.db
      .query("intakeTranscripts")
      .withIndex("by_caseId", (q) => q.eq("caseId", caseId))
      .unique();
  },
});

export const appendTurn = mutation({
  args: {
    caseId: v.id("cases"),
    role: v.union(v.literal("user"), v.literal("agent")),
    text: v.string(),
    audioUrl: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const t = await ctx.db
      .query("intakeTranscripts")
      .withIndex("by_caseId", (q) => q.eq("caseId", args.caseId))
      .unique();
    if (!t) throw new Error("No transcript");
    const turn = {
      role: args.role,
      text: args.text,
      ts: Date.now(),
      audioUrl: args.audioUrl,
    };
    await ctx.db.patch(t._id, { turns: [...t.turns, turn] });
    return turn;
  },
});

export const markComplete = mutation({
  args: { caseId: v.id("cases") },
  handler: async (ctx, { caseId }) => {
    const t = await ctx.db
      .query("intakeTranscripts")
      .withIndex("by_caseId", (q) => q.eq("caseId", caseId))
      .unique();
    if (!t) throw new Error("No transcript");
    await ctx.db.patch(t._id, { complete: true });
  },
});
