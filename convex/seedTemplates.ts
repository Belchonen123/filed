import { internalMutation, mutation } from "./_generated/server";

const TEMPLATES = [
  {
    claimType: "deposit",
    label: "Security deposit recovery",
    statuteOfLimitationsYears: 6,
    waitDays: 30,
    intakeQuestions: [
      { key: "rentalAddress", prompt: "What was the rental address?", kind: "text" as const },
      { key: "leaseStart", prompt: "When did your lease start?", kind: "date" as const },
      { key: "moveOutDate", prompt: "When did you move out?", kind: "date" as const },
      { key: "depositAmount", prompt: "How much was your security deposit?", kind: "money" as const },
      { key: "forwardingProvided", prompt: "Did you give the landlord a forwarding address in writing?", kind: "yesno" as const },
      { key: "forwardingDate", prompt: "When did you provide the forwarding address?", kind: "date" as const },
      { key: "landlordResponded", prompt: "Has the landlord sent an itemized statement or returned the deposit?", kind: "yesno" as const },
      { key: "landlordName", prompt: "What is the landlord's full legal name (or business name)?", kind: "text" as const },
      { key: "landlordAddress", prompt: "What is the landlord's mailing address?", kind: "text" as const },
    ],
    elementsRequired: [
      { key: "tenancy", label: "Landlord-tenant relationship existed", hint: "Lease (written or implied), rent paid" },
      { key: "depositPaid", label: "Tenant paid security deposit", hint: "Amount, date, payment method" },
      { key: "vacated", label: "Tenant vacated the premises", hint: "Move-out date, condition" },
      { key: "forwarding", label: "Forwarding address provided in writing", hint: "MCL 554.611 — required to preserve claim" },
      { key: "thirtyDays", label: "30 days have elapsed", hint: "From vacancy or forwarding-address date, whichever is later" },
      { key: "nonReturn", label: "Landlord has not returned deposit / sent itemized statement", hint: "Or statement is in bad faith" },
    ],
    causesOfAction: [
      { key: "mcl_554_613", label: "Violation of MCL 554.613 (security deposit)", statute: "MCL 554.613" },
      { key: "conversion", label: "Conversion (civil)", statute: "MCL 600.2919a" },
    ],
    damagesFormula: { type: "deposit", penaltyMultiplier: 2 },
    demandLetterTemplate: "deposit_demand",
    complaintTemplate: "deposit_dc84",
  },
  {
    claimType: "contractor",
    label: "Unpaid contractor / service work",
    statuteOfLimitationsYears: 6,
    waitDays: 14,
    intakeQuestions: [
      { key: "serviceDescription", prompt: "What work or service did you provide?", kind: "text" as const },
      { key: "agreementType", prompt: "Was there a written contract, verbal agreement, or invoice?", kind: "text" as const },
      { key: "agreedPrice", prompt: "What was the agreed price?", kind: "money" as const },
      { key: "amountPaid", prompt: "How much have you been paid?", kind: "money" as const },
      { key: "completionDate", prompt: "When did you complete the work?", kind: "date" as const },
      { key: "invoiceSent", prompt: "Did you send an invoice? When?", kind: "text" as const },
      { key: "defendantName", prompt: "What is the customer's full name or business name?", kind: "text" as const },
      { key: "defendantAddress", prompt: "What is the customer's mailing address?", kind: "text" as const },
    ],
    elementsRequired: [
      { key: "contract", label: "Contract existed (written, oral, or implied)", hint: "Offer, acceptance, consideration" },
      { key: "performance", label: "You performed the work", hint: "Completion or substantial performance" },
      { key: "breach", label: "Defendant failed to pay as agreed", hint: "Non-payment or partial payment" },
      { key: "damages", label: "Specific damages amount", hint: "Unpaid balance + interest" },
    ],
    causesOfAction: [
      { key: "breach_contract", label: "Breach of contract" },
      { key: "account_stated", label: "Account stated" },
      { key: "mcpa", label: "Michigan Consumer Protection Act (if consumer)", statute: "MCL 445.901 et seq." },
    ],
    damagesFormula: { type: "unpaid_balance" },
    demandLetterTemplate: "contractor_demand",
    complaintTemplate: "contractor_dc84",
  },
  {
    claimType: "goods",
    label: "Damaged or non-delivered goods",
    statuteOfLimitationsYears: 4,
    waitDays: 14,
    intakeQuestions: [
      { key: "itemDescription", prompt: "What did you buy?", kind: "text" as const },
      { key: "purchasePrice", prompt: "How much did you pay?", kind: "money" as const },
      { key: "purchaseDate", prompt: "When did you pay?", kind: "date" as const },
      { key: "issue", prompt: "What went wrong — never delivered, damaged, wrong item?", kind: "text" as const },
      { key: "sellerName", prompt: "Who did you buy from? (name or business)", kind: "text" as const },
      { key: "sellerAddress", prompt: "What is the seller's mailing address?", kind: "text" as const },
    ],
    elementsRequired: [
      { key: "transaction", label: "Sales transaction occurred", hint: "Payment + agreement to deliver" },
      { key: "payment", label: "You paid", hint: "Method, date, amount" },
      { key: "breach", label: "Seller failed to deliver / delivered defective goods", hint: "Specific failure" },
      { key: "damages", label: "Damages amount", hint: "Refund + incidental damages" },
    ],
    causesOfAction: [
      { key: "breach_contract", label: "Breach of contract (UCC if applicable)" },
      { key: "conversion", label: "Conversion", statute: "MCL 600.2919a" },
      { key: "mcpa", label: "Michigan Consumer Protection Act", statute: "MCL 445.901 et seq." },
    ],
    damagesFormula: { type: "refund_plus_incidentals" },
    demandLetterTemplate: "goods_demand",
    complaintTemplate: "goods_dc84",
  },
  {
    claimType: "loan",
    label: "Unpaid personal loan",
    statuteOfLimitationsYears: 6,
    waitDays: 14,
    intakeQuestions: [
      { key: "loanAmount", prompt: "How much did you loan?", kind: "money" as const },
      { key: "loanDate", prompt: "When did you give them the money?", kind: "date" as const },
      { key: "repaymentTerm", prompt: "What were the repayment terms?", kind: "text" as const },
      { key: "writtenAgreement", prompt: "Is there a written agreement, text thread, or only verbal?", kind: "text" as const },
      { key: "amountRepaid", prompt: "How much have they paid back so far?", kind: "money" as const },
      { key: "borrowerName", prompt: "What is the borrower's full legal name?", kind: "text" as const },
      { key: "borrowerAddress", prompt: "What is the borrower's mailing address?", kind: "text" as const },
    ],
    elementsRequired: [
      { key: "loan", label: "Loan was made", hint: "Transfer of funds with expectation of repayment" },
      { key: "terms", label: "Repayment terms existed", hint: "Demand or specific date" },
      { key: "demand", label: "Demand for repayment was made", hint: "If terms were 'on demand'" },
      { key: "nonPayment", label: "Borrower failed to repay", hint: "Outstanding balance" },
    ],
    causesOfAction: [
      { key: "breach_contract", label: "Breach of loan agreement" },
      { key: "account_stated", label: "Account stated" },
      { key: "unjust_enrichment", label: "Unjust enrichment (alternative)" },
    ],
    damagesFormula: { type: "unpaid_balance_interest" },
    demandLetterTemplate: "loan_demand",
    complaintTemplate: "loan_dc84",
  },
  {
    claimType: "auto_damage",
    label: "Vehicle damage from another driver",
    statuteOfLimitationsYears: 3,
    waitDays: 30,
    intakeQuestions: [
      { key: "accidentDate", prompt: "When did the accident happen?", kind: "date" as const },
      { key: "accidentLocation", prompt: "Where did it happen?", kind: "text" as const },
      { key: "description", prompt: "What happened? Who was at fault?", kind: "text" as const },
      { key: "policeReport", prompt: "Is there a police report? Report number?", kind: "text" as const },
      { key: "repairCost", prompt: "What were the repair costs (or appraisal)?", kind: "money" as const },
      { key: "insuranceStatus", prompt: "Did you file with insurance? What was the outcome?", kind: "text" as const },
      { key: "otherDriverName", prompt: "What is the other driver's full name?", kind: "text" as const },
      { key: "otherDriverAddress", prompt: "What is their mailing address?", kind: "text" as const },
    ],
    elementsRequired: [
      { key: "duty", label: "Other driver owed a duty of care", hint: "Universal — every driver" },
      { key: "breach", label: "Other driver breached that duty", hint: "Negligent driving act" },
      { key: "causation", label: "Their breach caused the damage", hint: "Direct, foreseeable" },
      { key: "damages", label: "Specific damages amount", hint: "Repair, diminished value, deductible" },
      { key: "noFaultBar", label: "Damages not barred by Michigan No-Fault", hint: "Mini-tort cap $3,000 or excess over insurance" },
    ],
    causesOfAction: [
      { key: "negligence", label: "Negligence (mini-tort)", statute: "MCL 500.3135" },
    ],
    damagesFormula: { type: "auto_minitort", capCents: 300000 },
    demandLetterTemplate: "auto_demand",
    complaintTemplate: "auto_dc84",
  },
];

export const run = mutation({
  args: {},
  handler: async (ctx) => {
    for (const tpl of TEMPLATES) {
      const existing = await ctx.db
        .query("claimTypeTemplates")
        .withIndex("by_claimType", (q) => q.eq("claimType", tpl.claimType))
        .unique();
      if (existing) {
        await ctx.db.patch(existing._id, tpl as any);
      } else {
        await ctx.db.insert("claimTypeTemplates", tpl as any);
      }
    }
    return { seeded: TEMPLATES.length };
  },
});

export const runInternal = internalMutation({
  args: {},
  handler: async (ctx) => {
    for (const tpl of TEMPLATES) {
      const existing = await ctx.db
        .query("claimTypeTemplates")
        .withIndex("by_claimType", (q) => q.eq("claimType", tpl.claimType))
        .unique();
      if (existing) {
        await ctx.db.patch(existing._id, tpl as any);
      } else {
        await ctx.db.insert("claimTypeTemplates", tpl as any);
      }
    }
  },
});
