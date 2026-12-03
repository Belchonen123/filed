/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as cases from "../cases.js";
import type * as causes from "../causes.js";
import type * as correspondence from "../correspondence.js";
import type * as crons from "../crons.js";
import type * as docketScraper from "../docketScraper.js";
import type * as dockets from "../dockets.js";
import type * as documents from "../documents.js";
import type * as documentsAll from "../documentsAll.js";
import type * as entitlements from "../entitlements.js";
import type * as filings from "../filings.js";
import type * as intake from "../intake.js";
import type * as nudges from "../nudges.js";
import type * as outcomes from "../outcomes.js";
import type * as referrals from "../referrals.js";
import type * as seedTemplates from "../seedTemplates.js";
import type * as service from "../service.js";
import type * as templates from "../templates.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  cases: typeof cases;
  causes: typeof causes;
  correspondence: typeof correspondence;
  crons: typeof crons;
  docketScraper: typeof docketScraper;
  dockets: typeof dockets;
  documents: typeof documents;
  documentsAll: typeof documentsAll;
  entitlements: typeof entitlements;
  filings: typeof filings;
  intake: typeof intake;
  nudges: typeof nudges;
  outcomes: typeof outcomes;
  referrals: typeof referrals;
  seedTemplates: typeof seedTemplates;
  service: typeof service;
  templates: typeof templates;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
