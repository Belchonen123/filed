import Stripe from "stripe";

export const stripe = process.env.STRIPE_SECRET_KEY
  ? new Stripe(process.env.STRIPE_SECRET_KEY)
  : null;

export const TIERS = {
  demand_only: {
    name: "Demand letter only",
    description:
      "Drafted, signed by you, and mailed certified. Filing credit applies if the demand is ignored.",
    amountCents: 3900,
  },
  full_case: {
    name: "Full case",
    description:
      "Demand, filing packet, service workflow, and hearing prep. Filing and service fees pass through at cost.",
    amountCents: 19900,
  },
  judgment_collection: {
    name: "Judgment collection",
    description: "Garnishment, writ of execution, and request for order to seize.",
    amountCents: 9900,
  },
} as const;

export type Tier = keyof typeof TIERS;
