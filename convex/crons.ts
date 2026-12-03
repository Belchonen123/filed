import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.daily(
  "nudge-stale-demand-sent",
  { hourUTC: 14, minuteUTC: 0 },
  internal.nudges.scanDemandSent,
);

crons.daily(
  "refresh-dockets",
  { hourUTC: 11, minuteUTC: 0 },
  internal.docketScraper.refreshAll,
);

export default crons;
