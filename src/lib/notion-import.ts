import { issueStatuses, type IssuePriority, type IssueStatus, type ProductArea } from "@/lib/domain";
import type { CreateIssueInput } from "@/lib/validation";

const NOTION_QUERY_COLLECTION_URL = "https://www.notion.so/api/v3/queryCollection";
const NOTION_BUG_TRACKER_COLLECTION_ID = "8bd7f797-8174-4c24-9e1f-0f9278c1e9e9";
const NOTION_BUG_TRACKER_VIEW_ID = "20f7500d-1133-44b0-97a3-036d75f8769f";
const NOTION_BUG_TRACKER_URL =
  "https://www.notion.so/a318449a59354ccfbfdbab05c1f32f69?v=20f7500d113344b097a3036d75f8769f&source=copy_link";

type NotionPropertyValue = Array<[string, unknown?]>;

type NotionCollectionSchema = Record<
  string,
  {
    name?: string;
    type?: string;
  }
>;

type NotionWrappedValue<T> = {
  value?: T | {
    value?: T;
  };
};

type NotionBlockValue = {
  id: string;
  properties?: Record<string, NotionPropertyValue>;
};

export type NotionQueryCollectionResponse = {
  result?: {
    reducerResults?: {
      collection_group_results?: {
        blockIds?: string[];
      };
    };
  };
  recordMap?: {
    block?: Record<string, NotionWrappedValue<NotionBlockValue>>;
    collection?: Record<string, NotionWrappedValue<{ schema?: NotionCollectionSchema }>>;
  };
};

export type NotionIssuePreview = {
  notionPageId: string;
  title: string;
  summary: string;
  sourceUrl: string;
  sourceKind: "discord" | "slack" | "notion";
  discordChannelName: string | null;
  discordAuthorName: string | null;
  customerName: string | null;
  priority: IssuePriority;
  status: IssueStatus;
  productArea: ProductArea;
  platformLabels: string[];
  progress: string | null;
  ticketId: string | null;
  lastReportedDate: string | null;
  releaseDate: string | null;
  rawText: string;
};

export type NotionBugTrackerPreviewFilters = {
  lastReportedDate?: string | null;
  excludeDischarged?: boolean;
};

export type NotionImportResult = {
  previews: NotionIssuePreview[];
  error: string | null;
};

export type ExistingIssueSource = {
  discordUrl?: string | null;
};

export async function fetchNotionBugTrackerPreviews(
  filters: NotionBugTrackerPreviewFilters = {},
): Promise<NotionImportResult> {
  try {
    const response = await fetch(NOTION_QUERY_COLLECTION_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        collectionId: NOTION_BUG_TRACKER_COLLECTION_ID,
        collectionViewId: NOTION_BUG_TRACKER_VIEW_ID,
        loader: {
          type: "reducer",
          reducers: {
            collection_group_results: {
              type: "results",
              limit: 300,
              loadContentCover: true,
            },
          },
          searchQuery: "",
          userTimeZone: "America/Los_Angeles",
        },
      }),
      next: { revalidate: 300 },
    });

    if (!response.ok) {
      return {
        previews: [],
        error: `Notion returned ${response.status}. Check that the Bug Tracker database is still public.`,
      };
    }

    const payload = (await response.json()) as NotionQueryCollectionResponse & {
      message?: string;
      debugMessage?: string;
      isNotionError?: boolean;
    };

    if (payload.isNotionError) {
      return {
        previews: [],
        error: payload.message ?? payload.debugMessage ?? "Notion could not return the Bug Tracker rows.",
      };
    }

    return {
      previews: parseNotionBugTrackerResponse(payload, filters),
      error: null,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown Notion fetch failure.";
    return {
      previews: [],
      error: `Could not fetch Notion Bug Tracker: ${message}`,
    };
  }
}

export function parseNotionBugTrackerResponse(
  payload: NotionQueryCollectionResponse,
  filters: NotionBugTrackerPreviewFilters = {},
): NotionIssuePreview[] {
  const schema = firstWrappedValue(payload.recordMap?.collection)?.schema ?? {};
  const propertyIds = propertyIdsByName(schema);
  const blockIds = payload.result?.reducerResults?.collection_group_results?.blockIds ?? [];
  const blocks = payload.recordMap?.block ?? {};

  return blockIds
    .map((blockId) => firstWrappedValue(blocks[blockId]))
    .filter((block): block is NotionBlockValue => Boolean(block?.id && block.properties))
    .map((block) => previewFromBlock(block, propertyIds))
    .filter((preview): preview is NotionIssuePreview => Boolean(preview))
    .filter((preview) => previewMatchesFilters(preview, filters));
}

export function notionPreviewToCreateIssueInput(preview: NotionIssuePreview): CreateIssueInput {
  return {
    discordUrl: preview.sourceUrl,
    rawDiscordText: preview.rawText,
    title: preview.title,
    summary: preview.summary,
    discordChannelName: preview.discordChannelName,
    discordAuthorName: preview.discordAuthorName,
    customerName: preview.customerName,
    status: preview.status,
    priority: preview.priority,
    productArea: preview.productArea,
    reportedAt: preview.lastReportedDate ? new Date(`${preview.lastReportedDate}T12:00:00.000Z`) : undefined,
    nextAction: preview.status === "waiting" ? "Follow up with reporter for missing details." : null,
    customerWaiting: preview.status === "waiting",
  };
}

export function filterAlreadyImportedNotionPreviews(
  previews: NotionIssuePreview[],
  existingIssues: ExistingIssueSource[],
): NotionIssuePreview[] {
  const importedSourceUrls = new Set(
    existingIssues
      .map((issue) => normalizedSourceUrl(issue.discordUrl))
      .filter((url): url is string => Boolean(url)),
  );

  if (!importedSourceUrls.size) return previews;

  return previews.filter((preview) => !importedSourceUrls.has(normalizedSourceUrl(preview.sourceUrl)));
}

export function parseNotionPreviewForm(formData: FormData): NotionIssuePreview {
  const platformLabels = getAllFormValues(formData, "platformLabels");
  const sourceKind = text(formData, "sourceKind");
  const priority = mapNotionPriority(text(formData, "priority"));
  const status = parseIssueStatus(text(formData, "status"));
  const productArea = mapPlatformsToProductArea(platformLabels);

  return {
    notionPageId: requiredText(formData, "notionPageId"),
    title: requiredText(formData, "title"),
    summary: requiredText(formData, "summary"),
    sourceUrl: requiredText(formData, "sourceUrl"),
    sourceKind: sourceKind === "slack" ? "slack" : sourceKind === "discord" ? "discord" : "notion",
    discordChannelName: optionalText(formData, "discordChannelName"),
    discordAuthorName: optionalText(formData, "discordAuthorName"),
    customerName: optionalText(formData, "customerName"),
    priority,
    status,
    productArea,
    platformLabels,
    progress: optionalText(formData, "progress"),
    ticketId: optionalText(formData, "ticketId"),
    lastReportedDate: optionalText(formData, "lastReportedDate"),
    releaseDate: optionalText(formData, "releaseDate"),
    rawText: requiredText(formData, "rawText"),
  };
}

function previewFromBlock(
  block: NotionBlockValue,
  propertyIds: Record<string, string>,
): NotionIssuePreview | null {
  const props = block.properties ?? {};
  const platforms = splitMultiSelect(propertyText(props, propertyIds.Platform));

  if (!platforms.some((platform) => platform === "Server" || platform === "Plushie")) {
    return null;
  }

  const title = propertyText(props, propertyIds.Bug) || "Untitled Notion bug";
  const summary = propertyText(props, propertyIds.Notes) || "No Notion notes provided.";
  const discordUrl = propertyText(props, propertyIds["Original Discord Link"]);
  const slackUrl = propertyText(props, propertyIds["Slack Link"]);
  const sourceUrl = discordUrl || slackUrl || `${NOTION_BUG_TRACKER_URL}&p=${block.id.replaceAll("-", "")}`;
  const priority = mapNotionPriority(propertyText(props, propertyIds.Priority));
  const progress = propertyText(props, propertyIds.Progress);
  const ticketId = propertyText(props, propertyIds["Ticket ID"]);
  const channel = propertyText(props, propertyIds["Discord Channel"]);
  const reporter = propertyText(props, propertyIds["Reported By"]);
  const lastReportedDate = propertyDate(props, propertyIds["Last Reported Date"]);
  const releaseDate = propertyDate(props, propertyIds["Release Date"]);

  return {
    notionPageId: block.id,
    title,
    summary,
    sourceUrl,
    sourceKind: discordUrl ? "discord" : slackUrl ? "slack" : "notion",
    discordChannelName: channel || null,
    discordAuthorName: reporter || null,
    customerName: reporter || null,
    priority,
    status: mapNotionProgress(progress),
    productArea: mapPlatformsToProductArea(platforms),
    platformLabels: platforms,
    progress: progress || null,
    ticketId: ticketId || null,
    lastReportedDate: lastReportedDate || null,
    releaseDate: releaseDate || null,
    rawText: buildRawText({
      title,
      summary,
      platforms,
      priority,
      progress,
      ticketId,
      lastReportedDate,
      releaseDate,
      channel,
      reporter,
      sourceUrl,
    }),
  };
}

function propertyIdsByName(schema: NotionCollectionSchema): Record<string, string> {
  return Object.fromEntries(
    Object.entries(schema)
      .filter(([, definition]) => definition.name)
      .map(([id, definition]) => [definition.name as string, id]),
  );
}

function propertyText(properties: Record<string, NotionPropertyValue>, propertyId?: string): string {
  if (!propertyId) return "";
  const value = properties[propertyId];
  if (!Array.isArray(value)) return "";

  return value
    .map((part) => part[0])
    .filter(Boolean)
    .join("")
    .trim();
}

function propertyDate(properties: Record<string, NotionPropertyValue>, propertyId?: string): string {
  if (!propertyId) return "";
  const value = properties[propertyId];
  if (!Array.isArray(value)) return "";

  for (const part of value) {
    const annotations = part[1];
    if (!Array.isArray(annotations)) continue;
    for (const annotation of annotations) {
      if (!Array.isArray(annotation)) continue;
      const [kind, payload] = annotation;
      if (kind === "d" && payload && typeof payload === "object" && "start_date" in payload) {
        const date = payload.start_date;
        return typeof date === "string" ? date : "";
      }
    }
  }

  return "";
}

export function isDischargedProgress(progress?: string | null): boolean {
  const normalized = progress ?? "";
  return normalized.includes("出院") || normalized.includes("已解决") || normalized.toLowerCase().includes("released");
}

function previewMatchesFilters(
  preview: NotionIssuePreview,
  filters: NotionBugTrackerPreviewFilters,
): boolean {
  if (filters.lastReportedDate && preview.lastReportedDate !== filters.lastReportedDate) return false;
  if (filters.excludeDischarged && isDischargedProgress(preview.progress)) return false;
  return true;
}

function normalizedSourceUrl(value?: string | null): string {
  const trimmed = value?.trim();
  if (!trimmed) return "";

  try {
    const url = new URL(trimmed);
    url.hash = "";
    url.protocol = url.protocol.toLowerCase();
    url.hostname = url.hostname.toLowerCase();
    if (url.pathname.length > 1 && url.pathname.endsWith("/")) {
      url.pathname = url.pathname.slice(0, -1);
    }
    return url.toString();
  } catch {
    return trimmed.replace(/\/+$/, "");
  }
}

function splitMultiSelect(value: string): string[] {
  return value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

function mapNotionPriority(value: string): IssuePriority {
  const normalized = value.trim().toUpperCase();
  if (normalized === "P0") return "urgent";
  if (normalized === "P1") return "high";
  if (normalized === "P2") return "medium";
  return "low";
}

function mapNotionProgress(value: string): IssueStatus {
  const normalized = value.toLowerCase();
  if (normalized.includes("archived") || normalized.includes("放弃") || normalized.includes("回家观察")) return "closed";
  if (normalized.includes("已解决") || normalized.includes("出院") || normalized.includes("术后观察")) return "resolved";
  if (normalized.includes("询问") || normalized.includes("更多信息")) return "waiting";
  if (normalized.includes("待办") || normalized.includes("修复中") || normalized.includes("需手术") || normalized.includes("手术中")) {
    return "planned";
  }
  if (normalized.includes("triage") || normalized.includes("问诊") || normalized.includes("分诊")) return "triaging";
  return "new";
}

function parseIssueStatus(value: string): IssueStatus {
  return issueStatuses.includes(value as IssueStatus) ? (value as IssueStatus) : mapNotionProgress(value);
}

function mapPlatformsToProductArea(platforms: string[]): ProductArea {
  if (platforms.includes("Server")) return "support";
  if (platforms.includes("Plushie")) return "device";
  return "other";
}

function buildRawText(input: {
  title: string;
  summary: string;
  platforms: string[];
  priority: IssuePriority;
  progress: string;
  ticketId: string;
  lastReportedDate: string;
  releaseDate: string;
  channel: string;
  reporter: string;
  sourceUrl: string;
}) {
  return [
    `Imported from Notion Bug Tracker${input.ticketId ? ` #${input.ticketId}` : ""}`,
    `Title: ${input.title}`,
    `Platforms: ${input.platforms.join(", ") || "Unspecified"}`,
    `Priority: ${input.priority}`,
    input.progress ? `Progress: ${input.progress}` : null,
    input.lastReportedDate ? `Last Reported Date: ${input.lastReportedDate}` : null,
    input.releaseDate ? `Release Date: ${input.releaseDate}` : null,
    input.channel ? `Channel: ${input.channel}` : null,
    input.reporter ? `Reporter: ${input.reporter}` : null,
    `Source: ${input.sourceUrl}`,
    "",
    input.summary,
  ]
    .filter((line): line is string => line !== null)
    .join("\n");
}

function firstWrappedValue<T>(records?: Record<string, NotionWrappedValue<T>>): T | null;
function firstWrappedValue<T>(record?: NotionWrappedValue<T>): T | null;
function firstWrappedValue<T>(
  input?: Record<string, NotionWrappedValue<T>> | NotionWrappedValue<T>,
): T | null {
  const record = input && "value" in input ? input : Object.values(input ?? {})[0];
  const value = record?.value;
  if (!value) return null;
  return ("value" in value && value.value ? value.value : value) as T;
}

function requiredText(formData: FormData, key: string): string {
  const value = text(formData, key);
  if (!value) throw new Error(`${key} is required.`);
  return value;
}

function optionalText(formData: FormData, key: string): string | null {
  return text(formData, key) || null;
}

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function getAllFormValues(formData: FormData, key: string): string[] {
  return formData
    .getAll(key)
    .map((value) => (typeof value === "string" ? value.trim() : ""))
    .filter(Boolean);
}
