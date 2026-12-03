// ABC Legal process server marketplace wrapper.
// Returns a stub order when ABC_LEGAL_API_KEY is unset.

export type ServeOrder = {
  caseId: string;
  defendantName: string;
  defendantKind: "individual" | "business";
  serviceAddress: {
    line1: string;
    line2?: string;
    city: string;
    state: string;
    zip: string;
  };
  courtName: string;
  courtCounty: string;
  documentsToServe: string[]; // PDF URLs
  rushService?: boolean;
};

export type ServeReceipt = {
  orderId: string;
  status: "pending" | "attempted" | "served" | "failed";
  estimatedCompletion: string;
  feeCents: number;
  stub: boolean;
};

export async function placeServiceOrder(args: ServeOrder): Promise<ServeReceipt> {
  const key = process.env.ABC_LEGAL_API_KEY;
  const baseFee = args.rushService ? 12500 : 7500;
  if (!key) {
    return {
      orderId: `stub-svc-${Date.now()}`,
      status: "pending",
      estimatedCompletion: new Date(Date.now() + 5 * 86_400_000).toISOString(),
      feeCents: baseFee,
      stub: true,
    };
  }
  const res = await fetch("https://api.abclegal.com/v2/jobs", {
    method: "POST",
    headers: {
      authorization: `Bearer ${key}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      service_type: args.rushService ? "rush" : "routine",
      court_case: { court: args.courtName, county: args.courtCounty },
      servee: {
        name: args.defendantName,
        kind: args.defendantKind,
        address: args.serviceAddress,
      },
      documents: args.documentsToServe,
    }),
  });
  if (!res.ok) throw new Error(`ABC ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return {
    orderId: data.id,
    status: data.status ?? "pending",
    estimatedCompletion:
      data.estimated_completion ?? new Date(Date.now() + 7 * 86_400_000).toISOString(),
    feeCents: data.fee_cents ?? baseFee,
    stub: false,
  };
}
