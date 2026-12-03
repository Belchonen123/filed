export type ClaimType =
  | "deposit"
  | "contractor"
  | "goods"
  | "loan"
  | "auto_damage"
  | "other";

export type JurisdictionStatus = "configured" | "waitlist";

export type JurisdictionConfig = {
  state: string;
  name: string;
  status: JurisdictionStatus;
  courtsNote: string;
  filingFeeNote: string;
  limitationNote: string;
  counties: string[];
  claimTypes: ClaimType[];
  documentTemplates: string[];
};

export const CLAIM_TYPE_LABELS: Record<ClaimType, string> = {
  deposit: "Security deposit recovery",
  contractor: "Unpaid work or contractor dispute",
  goods: "Non-delivered goods",
  loan: "Unpaid personal loan",
  auto_damage: "Mini-tort auto damage",
  other: "Other dispute",
};

export const JURISDICTIONS: JurisdictionConfig[] = [
  {
    state: "MI",
    name: "Michigan",
    status: "configured",
    courtsNote: "District court venue is selected by county and claim facts.",
    filingFeeNote: "Michigan filing and service fees pass through at cost.",
    limitationNote: "Limitations vary by claim type; Filed flags timing risk during triage.",
    counties: [
      "Alcona",
      "Alger",
      "Allegan",
      "Alpena",
      "Antrim",
      "Arenac",
      "Baraga",
      "Barry",
      "Bay",
      "Benzie",
      "Berrien",
      "Branch",
      "Calhoun",
      "Cass",
      "Charlevoix",
      "Cheboygan",
      "Chippewa",
      "Clare",
      "Clinton",
      "Crawford",
      "Delta",
      "Dickinson",
      "Eaton",
      "Emmet",
      "Genesee",
      "Gladwin",
      "Gogebic",
      "Grand Traverse",
      "Gratiot",
      "Hillsdale",
      "Houghton",
      "Huron",
      "Ingham",
      "Ionia",
      "Iosco",
      "Iron",
      "Isabella",
      "Jackson",
      "Kalamazoo",
      "Kalkaska",
      "Kent",
      "Keweenaw",
      "Lake",
      "Lapeer",
      "Leelanau",
      "Lenawee",
      "Livingston",
      "Luce",
      "Mackinac",
      "Macomb",
      "Manistee",
      "Marquette",
      "Mason",
      "Mecosta",
      "Menominee",
      "Midland",
      "Missaukee",
      "Monroe",
      "Montcalm",
      "Montmorency",
      "Muskegon",
      "Newaygo",
      "Oakland",
      "Oceana",
      "Ogemaw",
      "Ontonagon",
      "Osceola",
      "Oscoda",
      "Otsego",
      "Ottawa",
      "Presque Isle",
      "Roscommon",
      "Saginaw",
      "Sanilac",
      "Schoolcraft",
      "Shiawassee",
      "St. Clair",
      "St. Joseph",
      "Tuscola",
      "Van Buren",
      "Washtenaw",
      "Wayne",
      "Wexford",
    ],
    claimTypes: ["deposit", "contractor", "goods", "loan", "auto_damage"],
    documentTemplates: [
      "Demand letter",
      "DC-84 statement of claim",
      "Civil cover sheet",
      "Summons",
      "Service packet",
      "Judgment collection packet",
    ],
  },
  {
    state: "OH",
    name: "Ohio",
    status: "waitlist",
    courtsNote: "Ohio court and venue rules are not configured yet.",
    filingFeeNote: "Fees will be loaded before Ohio filing support opens.",
    limitationNote: "Ohio limitations are pending legal review.",
    counties: [],
    claimTypes: [],
    documentTemplates: [],
  },
  {
    state: "IN",
    name: "Indiana",
    status: "waitlist",
    courtsNote: "Indiana small-claims workflows are on the roadmap.",
    filingFeeNote: "Fees will be loaded before Indiana filing support opens.",
    limitationNote: "Indiana limitations are pending legal review.",
    counties: [],
    claimTypes: [],
    documentTemplates: [],
  },
  {
    state: "IL",
    name: "Illinois",
    status: "waitlist",
    courtsNote: "Illinois court forms and venue rules are pending.",
    filingFeeNote: "Fees will be loaded before Illinois filing support opens.",
    limitationNote: "Illinois limitations are pending legal review.",
    counties: [],
    claimTypes: [],
    documentTemplates: [],
  },
];

export const CONFIGURED_JURISDICTIONS = JURISDICTIONS.filter(
  (jurisdiction) => jurisdiction.status === "configured",
);

export function getJurisdiction(state: string) {
  return JURISDICTIONS.find((jurisdiction) => jurisdiction.state === state);
}

export function getClaimTypeLabel(claimType: string) {
  return CLAIM_TYPE_LABELS[claimType as ClaimType] ?? claimType.replace(/_/g, " ");
}
