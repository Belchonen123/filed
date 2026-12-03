import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

const addressBlock = v.object({
  line1: v.string(),
  line2: v.optional(v.string()),
  city: v.string(),
  state: v.string(),
  zip: v.string(),
});

const defendantBlock = v.object({
  kind: v.union(v.literal("individual"), v.literal("business")),
  name: v.string(),
  address: v.optional(addressBlock),
  registeredAgent: v.optional(v.string()),
  phone: v.optional(v.string()),
  email: v.optional(v.string()),
});

const factsBlock = v.object({
  narrative: v.string(),
  fields: v.any(), // claim-type-specific structured facts
});

const causeOfAction = v.object({
  key: v.string(),
  label: v.string(),
  statute: v.optional(v.string()),
  elements: v.array(
    v.object({
      key: v.string(),
      label: v.string(),
      status: v.union(
        v.literal("established"),
        v.literal("partial"),
        v.literal("unknown"),
        v.literal("contradicted"),
      ),
      evidenceQuote: v.optional(v.string()),
    }),
  ),
  selected: v.boolean(),
});

const damagesCalc = v.object({
  principalCents: v.number(),
  penaltyCents: v.number(),
  feeCents: v.number(),
  interestCents: v.number(),
  totalCents: v.number(),
  breakdown: v.array(
    v.object({ label: v.string(), amountCents: v.number(), basis: v.string() }),
  ),
});

export default defineSchema({
  users: defineTable({
    clerkId: v.string(),
    fullLegalName: v.optional(v.string()),
    dateOfBirth: v.optional(v.string()),
    address: v.optional(addressBlock),
    phone: v.optional(v.string()),
    preferredState: v.optional(v.string()),
    countyOfResidence: v.optional(v.string()),
    notificationEmail: v.optional(v.boolean()),
    notificationSms: v.optional(v.boolean()),
    identityDocumentLabel: v.optional(v.string()),
    email: v.optional(v.string()),
  }).index("by_clerkId", ["clerkId"]),

  cases: defineTable({
    userId: v.id("users"),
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
    claimType: v.union(
      v.literal("deposit"),
      v.literal("contractor"),
      v.literal("goods"),
      v.literal("loan"),
      v.literal("auto_damage"),
      v.literal("other"),
    ),
    title: v.string(),
    preferredState: v.optional(v.string()),
    county: v.optional(v.string()),
    opposingPartyName: v.optional(v.string()),
    amountClaimedCents: v.optional(v.number()),
    targetDeadline: v.optional(v.string()),
    intakeProgress: v.optional(v.number()),
    draftStatus: v.optional(v.string()),
    lastRecommendedAction: v.optional(v.string()),
    archivedAt: v.optional(v.number()),
    defendants: v.array(defendantBlock),
    facts: v.optional(factsBlock),
    causesOfAction: v.optional(v.array(causeOfAction)),
    damages: v.optional(damagesCalc),
    jurisdiction: v.optional(
      v.object({
        state: v.optional(v.string()),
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
    filingFeesPaidCents: v.optional(v.number()),
    fileNumber: v.optional(v.string()),
  })
    .index("by_userId", ["userId"])
    .index("by_userId_status", ["userId", "status"]),

  intakeTranscripts: defineTable({
    caseId: v.id("cases"),
    turns: v.array(
      v.object({
        role: v.union(v.literal("user"), v.literal("agent")),
        text: v.string(),
        ts: v.number(),
        audioUrl: v.optional(v.string()),
      }),
    ),
    complete: v.boolean(),
  }).index("by_caseId", ["caseId"]),

  documents: defineTable({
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
    status: v.union(
      v.literal("draft"),
      v.literal("user_approved"),
      v.literal("sent"),
      v.literal("filed"),
    ),
    pdfStorageId: v.optional(v.id("_storage")),
    pdfUrl: v.optional(v.string()),
    previewUrl: v.optional(v.string()),
    reviewStatus: v.optional(v.string()),
    editedAt: v.optional(v.number()),
    deletedAt: v.optional(v.number()),
    formData: v.any(),
    generatedAt: v.number(),
  }).index("by_caseId", ["caseId"]),

  correspondence: defineTable({
    caseId: v.id("cases"),
    direction: v.union(v.literal("outbound"), v.literal("inbound")),
    channel: v.union(
      v.literal("certified_mail"),
      v.literal("email"),
      v.literal("in_app"),
    ),
    documentId: v.optional(v.id("documents")),
    trackingNumber: v.optional(v.string()),
    deliveryStatus: v.optional(v.string()),
    summary: v.optional(v.string()),
    ts: v.number(),
  }).index("by_caseId", ["caseId"]),

  serviceOfProcess: defineTable({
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
    proofStorageId: v.optional(v.id("_storage")),
    notes: v.optional(v.string()),
    updatedAt: v.number(),
  }).index("by_caseId", ["caseId"]),

  dockets: defineTable({
    caseId: v.id("cases"),
    events: v.array(
      v.object({
        ts: v.number(),
        description: v.string(),
        source: v.string(),
      }),
    ),
    hearings: v.array(
      v.object({
        date: v.number(),
        time: v.string(),
        location: v.string(),
        type: v.string(),
      }),
    ),
    lastChecked: v.number(),
  }).index("by_caseId", ["caseId"]),

  entitlements: defineTable({
    userId: v.id("users"),
    tier: v.union(
      v.literal("demand_only"),
      v.literal("full_case"),
      v.literal("judgment_collection"),
    ),
    caseId: v.optional(v.id("cases")),
    stripeSessionId: v.string(),
    stripePaymentId: v.optional(v.string()),
    checkoutStatus: v.optional(v.string()),
    invoiceUrl: v.optional(v.string()),
    couponCode: v.optional(v.string()),
    filingFeeDisclosure: v.optional(v.string()),
    amountCents: v.number(),
    grantedAt: v.number(),
  })
    .index("by_userId", ["userId"])
    .index("by_stripeSessionId", ["stripeSessionId"]),

  claimTypeTemplates: defineTable({
    claimType: v.string(),
    label: v.string(),
    intakeQuestions: v.array(
      v.object({
        key: v.string(),
        prompt: v.string(),
        kind: v.union(
          v.literal("text"),
          v.literal("date"),
          v.literal("money"),
          v.literal("yesno"),
        ),
      }),
    ),
    elementsRequired: v.array(
      v.object({
        key: v.string(),
        label: v.string(),
        hint: v.string(),
      }),
    ),
    causesOfAction: v.array(
      v.object({
        key: v.string(),
        label: v.string(),
        statute: v.optional(v.string()),
      }),
    ),
    damagesFormula: v.any(),
    statuteOfLimitationsYears: v.number(),
    demandLetterTemplate: v.string(),
    complaintTemplate: v.string(),
    waitDays: v.number(),
  }).index("by_claimType", ["claimType"]),
});
