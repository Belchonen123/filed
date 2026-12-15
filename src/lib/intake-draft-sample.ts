/**
 * A made-up, deliberately incomplete draft for the tests and the local
 * preview page. No real person, landlord or address. The county is left out
 * on purpose so the checklist has something to report.
 */
import type { IntakeDraft } from "./intake-draft";

export const SAMPLE_INTAKE_DRAFT: IntakeDraft = {
  narrative:
    "Fictional example. I moved out of an apartment on Sample Street on March 1 and returned the keys the same day. Harbor Lane Rentals has not returned my $1,200 security deposit or sent a list of deductions. I have the lease, move-out photos and the email with my forwarding address.",
  claimType: "",
  preferredState: "MI",
  county: "",
  opposingPartyName: "Harbor Lane Rentals (fictional)",
  targetDeadline: "",
};

/** The input the walkthrough fills in after reopening the draft. */
export const SAMPLE_COUNTY_TO_FILL = "Washtenaw";
