import type { IssueRecord } from "@/lib/domain";

export type KbArticle = {
  title: string;
  url: string;
  types: string[];
  isNew: boolean;
  keywords: string[];
  guidance: string[];
};

export type KbFoundation = {
  sourceName: string;
  sourceUrl: string;
  articles: Array<Pick<KbArticle, "title" | "url" | "types" | "isNew" | "guidance">>;
  extractionInstruction: string;
};

export const firstKbSource = {
  name: "Post-sales Product Support Knowledge Base",
  url: "https://www.notion.so/30b2b144ff4c8055be18cb8d2fe62b33?v=30b2b144ff4c80648db7000c9473fe28&source=copy_link",
  articles: [
    {
      title: "Connect the plushie to WiFi (New)",
      url: "https://www.notion.so/30b2b144ff4c80e6a42dcac071a01b43",
      types: ["App", "Plushie"],
      isNew: true,
      keywords: [
        "wifi",
        "wi-fi",
        "network",
        "ssid",
        "scanning",
        "configuration",
        "connect",
        "bluetooth",
        "nearby devices",
        "2.4ghz",
        "router",
        "hotspot",
      ],
      guidance: [
        "Check app Bluetooth or Nearby Devices permission, then force close and reopen the app before retrying setup.",
        "Confirm the customer is using a 2.4GHz visible WiFi network with a simple SSID and password.",
        "If setup keeps returning to WiFi configuration mode, collect phone type, app version, WiFi format, and whether the BabyMilu BLE device appeared.",
      ],
    },
    {
      title: "Reminders & Alarms (New)",
      url: "https://www.notion.so/3562b144ff4c80eb9e1cebb92f7dd5b4",
      types: ["Plushie", "App", "Server"],
      isNew: true,
      keywords: [
        "reminder",
        "reminders",
        "alarm",
        "alarms",
        "notification",
        "notifications",
        "schedule",
        "scheduler",
        "trigger",
        "recurring",
        "one-time",
        "time",
        "timezone",
        "time zone",
        "5 minutes",
        "app",
        "phone",
        "plushie",
        "voice",
        "content",
        "delivery channel",
      ],
      guidance: [
        "First separate the symptom: app or phone notification missing, plushie reminder missing, wrong reminder content, wrong delivery channel, time shifted by about one hour, recurring reminder failure, or an alarm edit/save issue.",
        "Ask for a fresh reproduction with exact local timezone, reminder or alarm creation time, due time, repeat setting, whether it was created by app or voice, selected delivery channel, app version, firmware version, and device id when available.",
        "For a simple trigger check, ask the customer to create a new reminder or alarm for 5 minutes from now and record from 2-3 minutes before the trigger time until after it should fire.",
        "If the report involves long conversations, wrong content, character/voice changes, or recurring reminders, do not collapse it to a generic notification issue; collect timestamped server log windows and preserve each symptom separately.",
        "Before escalation, confirm BabyMilu is on, connected to WiFi, and not muted or set too low, then hand engineering the exact reproduction steps plus the timestamped log window.",
      ],
    },
    {
      title: "Animation Updater & OTA (New)",
      url: "https://www.notion.so/3562b144ff4c8091af38fa1853debb79",
      types: ["Plushie", "Server"],
      isNew: true,
      keywords: [
        "animation",
        "ota",
        "firmware",
        "update",
        "upgrading",
        "checking for new version",
        "restart",
        "frozen",
        "screen",
        "wifi animation",
      ],
      guidance: [
        "One restart after an animation or firmware update can be normal.",
        "Ask what message or animation is shown, whether WiFi is stable, and whether BabyMilu is charged or plugged in.",
        "Escalate if it repeatedly restarts, freezes, or shows the wrong animation repeatedly.",
      ],
    },
    {
      title: "Plushie Hardware Interaction (New)",
      url: "https://www.notion.so/3562b144ff4c8004b8f9e05102e51822",
      types: ["Plushie"],
      isNew: true,
      keywords: [
        "power",
        "button",
        "talk button",
        "volume",
        "mute",
        "brightness",
        "battery",
        "touch",
        "sensor",
        "swipe",
        "hardware",
        "sound",
      ],
      guidance: [
        "Talk starts or interrupts with one talk-button press; power uses a long press over 3 seconds.",
        "Vertical touchscreen swipes adjust volume, horizontal swipes adjust brightness.",
        "Long-pressing the touchscreen over 5 seconds can toggle mute, so check mute state for no-sound reports.",
      ],
    },
    {
      title: "Plushie Audio Interaction (New)",
      url: "https://www.notion.so/3562b144ff4c808fbf79d71df3998dd7",
      types: ["Plushie", "Server"],
      isNew: true,
      keywords: [
        "audio",
        "sound",
        "voice",
        "respond",
        "not responding",
        "blinking",
        "eyes",
        "doop",
        "server",
        "connection",
        "startup",
        "talk",
      ],
      guidance: [
        "If BabyMilu shows blinking eyes but does not respond, it may be a voice/server connection problem.",
        "Check whether the customer hears only one connected sound and does not hear the doop doop doop error sound.",
        "If blinking eyes, one connected sound, no error sound, and no response all match, forward the case to engineers with that exact symptom bundle.",
      ],
    },
  ] satisfies KbArticle[],
};

type IssueForKb = Pick<
  IssueRecord,
  "title" | "summary" | "rawDiscordText" | "productArea" | "discordChannelName" | "nextAction"
>;

export function selectFirstKbArticlesForIssue(issue: IssueForKb, limit = 2): KbArticle[] {
  const issueText = [
    issue.title,
    issue.summary,
    issue.rawDiscordText ?? "",
    issue.productArea ?? "",
    issue.discordChannelName ?? "",
    issue.nextAction ?? "",
  ]
    .join(" ")
    .toLowerCase();
  const issueTypes = expectedKbTypes(issueText, issue.productArea);

  const scored = firstKbSource.articles
    .map((article, index) => ({
      article,
      index,
      score:
        (article.isNew ? 5 : 0) +
        article.types.filter((type) => issueTypes.includes(type)).length * 4 +
        article.keywords.filter((keyword) => issueText.includes(keyword)).length * 3,
    }))
    .filter((entry) => entry.score > (entry.article.isNew ? 5 : 0))
    .sort((a, b) => b.score - a.score || a.index - b.index);

  return scored.slice(0, limit).map((entry) => entry.article);
}

export function buildKbFoundationForIssue(issue: IssueForKb): KbFoundation {
  return {
    sourceName: firstKbSource.name,
    sourceUrl: firstKbSource.url,
    articles: selectFirstKbArticlesForIssue(issue).map((article) => ({
      title: article.title,
      url: article.url,
      types: article.types,
      isNew: article.isNew,
      guidance: article.guidance,
    })),
    extractionInstruction:
      "Use these KB articles as the first knowledge foundation. Extract only the guidance relevant to the issue symptoms, preserve uncertainty, cite the article title, and do not invent facts not present in the issue or KB. Treat older historical/eval facts as background until current KB, current code, or fresh logs confirm they still apply.",
  };
}

function expectedKbTypes(issueText: string, productArea: string | null): string[] {
  const types = new Set<string>();

  if (productArea === "device" || issueText.includes("plushie") || issueText.includes("device")) {
    types.add("Plushie");
  }
  if (productArea === "support" || issueText.includes("server") || issueText.includes("voice")) {
    types.add("Server");
  }
  if (productArea === "app" || issueText.includes("app") || issueText.includes("phone")) {
    types.add("App");
  }

  return [...types];
}
