export type ReminderAlarmTriggerRow = {
  id: string;
  label?: string;
  kind?: string;
  status?: string;
  scheduledUtc?: string;
  scheduledLocal?: string;
  deliveryChannels: string[];
  targetModes: string[];
  includesPlushie: boolean;
  appDeliveredAt?: string;
  plushieDeliveredAt?: string;
  schedulerStatus: string;
  schedulerAt?: string;
  schedulerEvent?: string;
  serverStatus: string;
  serverAt?: string;
  serverEvent?: string;
  verdict?: string;
  matchReason?: string;
};

export type ReminderAlarmHitRate = {
  totalCandidates: number;
  schedulerMatched: number;
  schedulerTriggered: number;
  skipped: number;
  plushieEligible: number;
  appDelivered: number;
  plushieDelivered: number;
  serverChecked: number;
  serverPlaybackFound: number;
};

export type ReminderAlarmReport = {
  status?: string;
  source?: string;
  timezone?: string;
  windowLabel?: string;
  narrowingReason?: string;
  hitRate: ReminderAlarmHitRate;
  triggerHistory: ReminderAlarmTriggerRow[];
};

const HISTORY_KEYS = ["triggerHistory", "triggerHistoryRows", "triggerTimeline", "candidateTriggers"];

export function collectReminderAlarmReports(value: unknown): ReminderAlarmReport[] {
  const reports: ReminderAlarmReport[] = [];
  collectReports(value, reports);
  return reports;
}

function collectReports(value: unknown, reports: ReminderAlarmReport[]): void {
  if (Array.isArray(value)) {
    for (const item of value) collectReports(item, reports);
    return;
  }

  if (!isRecord(value)) return;

  if (value.type === "reminder_alarm_reproduction") {
    reports.push(normalizeReport(value));
    return;
  }

  for (const child of Object.values(value)) {
    if (Array.isArray(child) || isRecord(child)) collectReports(child, reports);
  }
}

function normalizeReport(source: Record<string, unknown>): ReminderAlarmReport {
  const triggerHistory = explicitTriggerHistory(source) ?? inferredTriggerHistory(source);
  return {
    status: stringValue(source.status),
    source: stringValue(source.source),
    timezone: stringValue(getPath(source, ["window", "timezone"])) ?? stringValue(source.timezone),
    windowLabel: windowLabel(source.window),
    narrowingReason: narrowingReason(source),
    hitRate: normalizeHitRate(source.hitRates ?? source.hitRate, triggerHistory),
    triggerHistory,
  };
}

function explicitTriggerHistory(source: Record<string, unknown>): ReminderAlarmTriggerRow[] | null {
  for (const key of HISTORY_KEYS) {
    const value = source[key];
    if (Array.isArray(value) && value.length > 0) {
      return value.filter(isRecord).map((row, index) => normalizeTriggerRow(row, index, source));
    }
  }
  return null;
}

function inferredTriggerHistory(source: Record<string, unknown>): ReminderAlarmTriggerRow[] {
  const schedules = arrayRecords(source.scheduleRecords);
  const schedulerEvents = arrayRecords(source.schedulerEvents);
  const serverPlayback = arrayRecords(source.serverPlayback);

  return schedules.map((schedule, index) => {
    const id = stringValue(schedule.id) ?? stringValue(schedule.reminderId) ?? `candidate-${index + 1}`;
    const scheduler = findEventForId(schedulerEvents, id);
    const deliveryText = stringValue(schedule.delivery) ?? "";
    const targetModes = stringArray(schedule.targetModes) || compactStringArray([schedule.targetMode, ...targetModesFromTargets(schedule.targets)]);
    const deliveryChannels = stringArray(schedule.deliveryChannels) || stringArray(schedule.deliveryChannel) || [];
    const includesPlushie = booleanValue(schedule.includesPlushie) ?? hasPlushieSignal(deliveryChannels, targetModes, deliveryText);
    const appDeliveredAt = stringValue(schedule.appDeliveredAt) ?? stringValue(getPath(schedule, ["lastDelivered", "app", "at"]));
    const plushieDeliveredAt =
      stringValue(schedule.plushieDeliveredAt) ?? stringValue(getPath(schedule, ["lastDelivered", "plushie", "at"]));
    const schedulerEvent = stringValue(scheduler?.eventClass) ?? stringValue(scheduler?.event) ?? stringValue(scheduler?.status);
    const server = serverEventForSchedule(serverPlayback, id, deliveryText, plushieDeliveredAt);

    return {
      id,
      label: stringValue(schedule.label) ?? stringValue(schedule.title),
      kind: stringValue(schedule.kind) ?? stringValue(schedule.typeHint) ?? firstValue(targetModes),
      status: stringValue(schedule.status),
      scheduledUtc:
        stringValue(schedule.scheduledUtc) ??
        stringValue(schedule.scheduledUTC) ??
        stringValue(schedule.nextOccurrenceUTC) ??
        stringValue(schedule.occurrenceUTC) ??
        stringValue(getPath(schedule, ["lastDelivered", "occurrenceUTC"])),
      scheduledLocal: stringValue(schedule.scheduledLocal) ?? stringValue(schedule.nextOccurrenceLocal),
      deliveryChannels,
      targetModes,
      includesPlushie,
      appDeliveredAt,
      plushieDeliveredAt,
      schedulerStatus: schedulerStatus(schedulerEvent),
      schedulerAt: stringValue(scheduler?.timestamp),
      schedulerEvent,
      serverStatus: server.status,
      serverAt: server.timestamp,
      serverEvent: server.event,
      verdict: stringValue(schedule.verdict) ?? verdictForRow({ includesPlushie, plushieDeliveredAt, deliveryText, schedulerEvent }),
      matchReason: stringValue(schedule.matchReason),
    };
  });
}

function normalizeTriggerRow(
  row: Record<string, unknown>,
  index: number,
  source: Record<string, unknown>,
): ReminderAlarmTriggerRow {
  const deliveryChannels = stringArray(row.deliveryChannels) || stringArray(row.deliveryChannel) || [];
  const targetModes = stringArray(row.targetModes) || stringArray(row.targetMode) || targetModesFromTargets(row.targets);
  const schedulerStatusValue =
    stringValue(row.schedulerStatus) ??
    stringValue(getPath(row, ["scheduler", "status"])) ??
    schedulerStatus(stringValue(row.schedulerEvent) ?? stringValue(getPath(row, ["scheduler", "eventClass"])));
  const serverStatusValue =
    stringValue(row.serverStatus) ??
    stringValue(getPath(row, ["server", "status"])) ??
    stringValue(getPath(row, ["serverPlayback", "status"])) ??
    "not_checked";

  return {
    id: stringValue(row.id) ?? stringValue(row.reminderId) ?? `candidate-${index + 1}`,
    label: stringValue(row.label) ?? stringValue(row.title),
    kind: stringValue(row.kind) ?? stringValue(row.typeHint),
    status: stringValue(row.status),
    scheduledUtc:
      stringValue(row.scheduledUtc) ??
      stringValue(row.scheduledUTC) ??
      stringValue(row.nextOccurrenceUTC) ??
      stringValue(row.occurrenceUTC),
    scheduledLocal: stringValue(row.scheduledLocal) ?? stringValue(row.localTime),
    deliveryChannels,
    targetModes,
    includesPlushie: booleanValue(row.includesPlushie) ?? hasPlushieSignal(deliveryChannels, targetModes),
    appDeliveredAt: stringValue(row.appDeliveredAt) ?? stringValue(getPath(row, ["delivery", "app", "at"])),
    plushieDeliveredAt: stringValue(row.plushieDeliveredAt) ?? stringValue(getPath(row, ["delivery", "plushie", "at"])),
    schedulerStatus: schedulerStatusValue,
    schedulerAt: stringValue(row.schedulerAt) ?? stringValue(getPath(row, ["scheduler", "timestamp"])),
    schedulerEvent: stringValue(row.schedulerEvent) ?? stringValue(getPath(row, ["scheduler", "eventClass"])),
    serverStatus: serverStatusValue,
    serverAt: stringValue(row.serverAt) ?? stringValue(getPath(row, ["server", "timestamp"])),
    serverEvent: stringValue(row.serverEvent) ?? stringValue(getPath(row, ["server", "eventClass"])),
    verdict: stringValue(row.verdict),
    matchReason: stringValue(row.matchReason) ?? stringValue(source.narrowing),
  };
}

function normalizeHitRate(value: unknown, rows: ReminderAlarmTriggerRow[]): ReminderAlarmHitRate {
  const record = isRecord(value) ? value : {};
  return {
    totalCandidates: numberValue(record.totalCandidates) ?? rows.length,
    schedulerMatched: numberValue(record.schedulerMatched) ?? rows.filter((row) => row.schedulerStatus !== "not_checked").length,
    schedulerTriggered:
      numberValue(record.schedulerTriggered) ?? rows.filter((row) => row.schedulerStatus === "triggered").length,
    skipped: numberValue(record.skipped) ?? rows.filter((row) => row.schedulerStatus === "skipped").length,
    plushieEligible: numberValue(record.plushieEligible) ?? rows.filter((row) => row.includesPlushie).length,
    appDelivered: numberValue(record.appDelivered) ?? rows.filter((row) => Boolean(row.appDeliveredAt)).length,
    plushieDelivered: numberValue(record.plushieDelivered) ?? rows.filter((row) => Boolean(row.plushieDeliveredAt)).length,
    serverChecked: numberValue(record.serverChecked) ?? rows.filter((row) => row.serverStatus !== "not_checked").length,
    serverPlaybackFound:
      numberValue(record.serverPlaybackFound) ?? rows.filter((row) => row.serverStatus === "playback_found").length,
  };
}

function findEventForId(events: Record<string, unknown>[], id: string): Record<string, unknown> | null {
  return events.find((event) => [event.reminderId, event.id, event.scheduleId].some((value) => value === id)) ?? null;
}

function serverEventForSchedule(
  events: Record<string, unknown>[],
  id: string,
  deliveryText: string,
  plushieDeliveredAt?: string,
): { status: string; timestamp?: string; event?: string } {
  const matched = findEventForId(events, id);
  const event = stringValue(matched?.eventClass) ?? stringValue(matched?.event) ?? stringValue(matched?.status);
  if (matched) {
    return {
      status: serverStatus(event),
      timestamp: stringValue(matched.timestamp),
      event,
    };
  }
  if (/plushie missing|no server playback|skipped/i.test(deliveryText)) return { status: "no_playback" };
  if (plushieDeliveredAt) return { status: "playback_found" };
  return { status: "not_checked" };
}

function schedulerStatus(event?: string): string {
  if (!event) return "not_checked";
  if (/skip|inactive|disabled|off/i.test(event)) return "skipped";
  if (/error|failed|exception|timeout/i.test(event)) return "failed";
  if (/trigger|publish|ws_start|selected|sent|deliver|processed|advanced/i.test(event)) return "triggered";
  return "seen";
}

function serverStatus(event?: string): string {
  if (!event) return "not_checked";
  if (/no playback|missing|not found|none/i.test(event)) return "no_playback";
  if (/send|audio|playback|session created|first audio|ws_start/i.test(event)) return "playback_found";
  return "seen";
}

function verdictForRow(input: {
  includesPlushie: boolean;
  plushieDeliveredAt?: string;
  deliveryText: string;
  schedulerEvent?: string;
}): string | undefined {
  if (/skipping plushie|plushie missing/i.test(input.deliveryText) || /skip/i.test(input.schedulerEvent ?? "")) {
    return "Plushie delivery skipped";
  }
  if (input.includesPlushie && input.plushieDeliveredAt) return "Plushie delivered";
  if (input.includesPlushie) return "Needs plushie/server check";
  return undefined;
}

function narrowingReason(source: Record<string, unknown>): string | undefined {
  const narrowing = source.narrowing;
  if (typeof narrowing === "string") return narrowing;
  if (!isRecord(narrowing)) return stringValue(source.narrowingReason);
  return (
    stringValue(narrowing.reason) ??
    stringValue(narrowing.sourceText) ??
    stringArray(narrowing.criteria)?.join(", ") ??
    stringArray(narrowing.requestedLocalTimes)?.join(", ")
  );
}

function windowLabel(value: unknown): string | undefined {
  if (typeof value === "string") return value;
  if (!isRecord(value)) return undefined;
  return (
    stringValue(value.scheduleDerived) ??
    stringValue(value.requested) ??
    stringValue(value.deviceHistory48h) ??
    ([stringValue(value.start), stringValue(value.end)].filter(Boolean).join(" / ") || undefined)
  );
}

function arrayRecords(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}

function stringArray(value: unknown): string[] | null {
  if (Array.isArray(value)) {
    const strings = value.map((item) => stringValue(item)).filter((item): item is string => Boolean(item));
    return strings.length ? strings : null;
  }
  const valueString = stringValue(value);
  return valueString ? [valueString] : null;
}

function compactStringArray(values: unknown[]): string[] {
  return values.map((value) => stringValue(value)).filter((value): value is string => Boolean(value));
}

function targetModesFromTargets(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(isRecord)
    .map((target) => stringValue(target.mode))
    .filter((mode): mode is string => Boolean(mode));
}

function hasPlushieSignal(channels: string[], targetModes: string[], text = ""): boolean {
  const haystack = [...channels, ...targetModes, text].join(" ").toLowerCase();
  return /plushie|morning_alarm|scheduled_conversation/.test(haystack);
}

function getPath(value: unknown, path: string[]): unknown {
  let cursor = value;
  for (const key of path) {
    if (!isRecord(cursor)) return undefined;
    cursor = cursor[key];
  }
  return cursor;
}

function firstValue(values: string[]): string | undefined {
  return values[0];
}

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value : undefined;
}

function numberValue(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function booleanValue(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
