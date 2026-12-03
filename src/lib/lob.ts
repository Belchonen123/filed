// Lob certified-mail wrapper. Stubs out when LOB_API_KEY is unset so dev works offline.

type LetterArgs = {
  to: { name: string; address_line1: string; address_line2?: string; address_city: string; address_state: string; address_zip: string };
  from: { name: string; address_line1: string; address_line2?: string; address_city: string; address_state: string; address_zip: string };
  pdfUrl: string;
  description: string;
};

export type LetterResult = {
  id: string;
  trackingNumber?: string;
  expectedDeliveryDate?: string;
  url?: string;
  stub: boolean;
};

export async function sendCertifiedLetter(args: LetterArgs): Promise<LetterResult> {
  const key = process.env.LOB_API_KEY;
  if (!key) {
    return {
      id: `stub_${Date.now()}`,
      trackingNumber: "STUB-9400-0000-0000-0000-0000-00",
      expectedDeliveryDate: new Date(Date.now() + 5 * 86_400_000).toISOString(),
      stub: true,
    };
  }
  const body = new URLSearchParams();
  body.append("description", args.description);
  Object.entries(args.to).forEach(([k, v]) => v && body.append(`to[${k}]`, v));
  Object.entries(args.from).forEach(([k, v]) => v && body.append(`from[${k}]`, v));
  body.append("file", args.pdfUrl);
  body.append("color", "false");
  body.append("extra_service", "certified");

  const r = await fetch("https://api.lob.com/v1/letters", {
    method: "POST",
    headers: {
      authorization: "Basic " + Buffer.from(key + ":").toString("base64"),
    },
    body,
  });
  if (!r.ok) throw new Error(`Lob ${r.status}: ${await r.text()}`);
  const data = await r.json();
  return {
    id: data.id,
    trackingNumber: data.tracking_number,
    expectedDeliveryDate: data.expected_delivery_date,
    url: data.url,
    stub: false,
  };
}
