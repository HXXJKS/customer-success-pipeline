import { describe, expect, it } from "vitest";

import { collectReminderAlarmReports } from "@/lib/reminder-alarm-evidence";

describe("reminder alarm evidence formatting", () => {
  it("normalizes trigger history, hit rates, narrowing, and fallback schedule rows", () => {
    const reports = collectReminderAlarmReports([
      {
        type: "reminder_alarm_reproduction",
        status: "supported",
        window: {
          scheduleDerived: "2026-05-17T02:14:00Z/2026-05-17T02:31:00Z",
          timezone: "America/Chicago",
        },
        narrowing: {
          reason: "Customer mentioned a 7am alarm that fired at 10pm, so alarm candidates were checked first.",
        },
        hitRates: {
          totalCandidates: 2,
          schedulerMatched: 2,
          schedulerTriggered: 1,
          skipped: 1,
          plushieEligible: 2,
          appDelivered: 1,
          plushieDelivered: 1,
          serverChecked: 2,
          serverPlaybackFound: 1,
        },
        triggerHistory: [
          {
            id: "alarm-1",
            label: "Morning alarm",
            kind: "alarm",
            scheduledLocal: "May 16, 2026, 21:20",
            scheduledUtc: "2026-05-17T02:20:00Z",
            targetModes: ["morning_alarm"],
            schedulerStatus: "triggered",
            serverStatus: "playback_found",
            plushieDeliveredAt: "2026-05-17T02:20:09Z",
          },
          {
            id: "reminder-1",
            kind: "reminder",
            scheduledUtc: "2026-05-17T02:24:00Z",
            deliveryChannels: ["app", "plushie"],
            schedulerStatus: "skipped",
            serverStatus: "no_playback",
            appDeliveredAt: "2026-05-17T02:24:08Z",
          },
        ],
      },
      {
        type: "reminder_alarm_reproduction",
        window: { timezone: "America/Chicago" },
        scheduleRecords: [
          {
            id: "fallback-1",
            typeHint: "check_in",
            nextOccurrenceUTC: "2026-05-17T02:26:00Z",
            deliveryChannel: ["app", "plushie"],
            lastDelivered: {
              app: { at: "2026-05-17T02:26:04Z" },
              plushie: { at: "2026-05-17T02:26:04Z" },
            },
          },
        ],
        schedulerEvents: [
          {
            reminderId: "fallback-1",
            timestamp: "2026-05-17T02:26:07Z",
            eventClass: "scheduled conversation ws_start published",
          },
        ],
      },
    ]);

    expect(reports).toHaveLength(2);
    expect(reports[0].narrowingReason).toContain("7am alarm");
    expect(reports[0].hitRate.schedulerTriggered).toBe(1);
    expect(reports[0].triggerHistory[1].includesPlushie).toBe(true);
    expect(reports[0].triggerHistory[1].serverStatus).toBe("no_playback");
    expect(reports[1].triggerHistory[0].schedulerStatus).toBe("triggered");
    expect(reports[1].hitRate.plushieDelivered).toBe(1);
  });
});
