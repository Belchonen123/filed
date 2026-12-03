import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const listByCase = query({
  args: { caseId: v.id("cases") },
  handler: async (ctx, { caseId }) =>
    (
      await ctx.db
      .query("documents")
      .withIndex("by_caseId", (q) => q.eq("caseId", caseId))
      .order("desc")
        .collect()
    ).filter((d) => !d.deletedAt),
});

export const create = mutation({
  args: {
    caseId: v.id("cases"),
    kind: v.union(
      v.literal("demand_letter"),
      v.literal("dc84"),
      v.literal("civil_cover"),
      v.literal("summons"),
      v.literal("service_affidavit"),
      v.literal("exhibit"),
      v.literal("judgment_motion"),
    ),
    pdfStorageId: v.optional(v.id("_storage")),
    formData: v.any(),
  },
  handler: async (ctx, args) =>
    await ctx.db.insert("documents", {
      caseId: args.caseId,
      kind: args.kind,
      status: "draft",
      pdfStorageId: args.pdfStorageId,
      formData: args.formData,
      reviewStatus: args.kind === "exhibit" ? "accepted" : "needs_review",
      generatedAt: Date.now(),
    }),
});

export const remove = mutation({
  args: { documentId: v.id("documents") },
  handler: async (ctx, { documentId }) => {
    await ctx.db.patch(documentId, {
      deletedAt: Date.now(),
      reviewStatus: "removed",
    });
  },
});

export const markReviewStatus = mutation({
  args: { documentId: v.id("documents"), reviewStatus: v.string() },
  handler: async (ctx, { documentId, reviewStatus }) => {
    await ctx.db.patch(documentId, { reviewStatus, editedAt: Date.now() });
  },
});

export const approve = mutation({
  args: { documentId: v.id("documents") },
  handler: async (ctx, { documentId }) => {
    await ctx.db.patch(documentId, { status: "user_approved" });
  },
});

export const markSent = mutation({
  args: { documentId: v.id("documents"), trackingNumber: v.optional(v.string()) },
  handler: async (ctx, { documentId, trackingNumber }) => {
    const doc = await ctx.db.get(documentId);
    if (!doc) throw new Error("Not found");
    await ctx.db.patch(documentId, { status: "sent" });
    await ctx.db.insert("correspondence", {
      caseId: doc.caseId,
      direction: "outbound",
      channel: "certified_mail",
      documentId,
      trackingNumber,
      ts: Date.now(),
    });
  },
});

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => await ctx.storage.generateUploadUrl(),
});

export const getUrl = query({
  args: { storageId: v.id("_storage") },
  handler: async (ctx, { storageId }) => await ctx.storage.getUrl(storageId),
});
