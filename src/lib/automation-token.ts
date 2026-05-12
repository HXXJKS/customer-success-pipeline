import { timingSafeEqual } from "node:crypto";

export const ISSUE_AI_AUTOMATION_TOKEN_ENV = "ISSUE_AI_AUTOMATION_TOKEN";
const AUTH_HEADER = "authorization";
const TOKEN_HEADER = "x-automation-token";

export function getConfiguredAutomationToken(): string | undefined {
  return process.env[ISSUE_AI_AUTOMATION_TOKEN_ENV];
}

export function getRequestAutomationToken(request: Request): string | undefined {
  const authHeader = request.headers.get(AUTH_HEADER);
  const headerToken = request.headers.get(TOKEN_HEADER);

  if (headerToken) return headerToken.trim();
  if (!authHeader) return undefined;

  const [scheme, value] = authHeader.split(/\s+/, 2);
  return scheme && value && scheme.toLowerCase() === "bearer" ? value.trim() : authHeader.trim();
}

export function compareAutomationToken(requestToken: string, expectedToken: string): boolean {
  const actual = Buffer.from(requestToken, "utf8");
  const expected = Buffer.from(expectedToken, "utf8");
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

export function isAutomationRequestAuthorized(
  request: Request,
): { ok: boolean; reason?: string; status?: number } {
  const configuredToken = getConfiguredAutomationToken();

  if (!configuredToken) {
    return { ok: false, reason: "Automation token is not configured.", status: 500 };
  }

  const requestToken = getRequestAutomationToken(request);
  if (!requestToken) {
    return { ok: false, reason: "Automation token missing.", status: 401 };
  }

  if (!compareAutomationToken(requestToken, configuredToken)) {
    return { ok: false, reason: "Automation token invalid.", status: 401 };
  }

  return { ok: true };
}
