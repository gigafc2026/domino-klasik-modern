import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

/**
 * Jaring pengaman auto-start turnamen:
 * job terjadwal (scheduler.runAt) menyalakan turnamen tepat pada jadwal,
 * cron ini memastikan turnamen yang lewat jadwal tetap mulai maksimal
 * 1 menit kemudian — termasuk data lama/seed yang tidak punya job terjadwal
 * atau bila ada perubahan admin yang tidak terekam.
 */
crons.interval(
  "turnamen-mulai-otomatis",
  { minutes: 1 },
  internal.tournaments.sweepOverdue,
  {},
);

export default crons;
