import { existsSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import type { WorkflowAdapter } from "./workflow-contract";

export interface AdapterLoadResult {
  adapter: WorkflowAdapter | null;
  source: string | null;
  reason?: string;
}

const REQUIRED_METHODS: Array<keyof WorkflowAdapter> = [
  "reset",
  "createIssue",
  "updateIssue",
  "deleteIssue",
  "listIssues",
  "createNote",
  "promoteNoteToTask",
  "updateTask",
];

const CANDIDATE_ADAPTER_PATHS = [
  "tests/adapters/app-workflow-adapter.ts",
  "tests/adapters/app-workflow-adapter.js",
  "src/lib/testing/workflow-adapter.ts",
  "src/lib/testing/workflow-adapter.js",
  "src/server/testing/workflow-adapter.ts",
  "src/server/testing/workflow-adapter.js",
];

export async function loadWorkflowAdapter(): Promise<AdapterLoadResult> {
  const requestedPath = process.env.DISCORD_COLLECTOR_TEST_ADAPTER;
  const pathsToTry = requestedPath
    ? [requestedPath]
    : CANDIDATE_ADAPTER_PATHS;

  for (const candidatePath of pathsToTry) {
    const absolutePath = toAbsolutePath(candidatePath);
    if (!existsSync(absolutePath)) {
      continue;
    }

    const moduleExports = await import(pathToFileURL(absolutePath).href);
    const adapter = await resolveAdapter(moduleExports);

    if (!adapter) {
      throw new Error(
        `Adapter module found at ${absolutePath}, but it did not export a workflow adapter.`,
      );
    }

    assertAdapterShape(adapter, absolutePath);
    return { adapter, source: absolutePath };
  }

  const reason = requestedPath
    ? `No adapter file found at ${toAbsolutePath(requestedPath)}.`
    : `No workflow adapter found. Tried: ${CANDIDATE_ADAPTER_PATHS.join(", ")}.`;

  if (process.env.REQUIRE_DISCORD_COLLECTOR_APP === "1") {
    throw new Error(reason);
  }

  return { adapter: null, source: null, reason };
}

function toAbsolutePath(candidatePath: string): string {
  return isAbsolute(candidatePath)
    ? candidatePath
    : resolve(process.cwd(), candidatePath);
}

async function resolveAdapter(
  moduleExports: Record<string, unknown>,
): Promise<WorkflowAdapter | null> {
  const exportedAdapter =
    moduleExports.default ??
    moduleExports.workflowAdapter ??
    moduleExports.adapter;

  if (isWorkflowAdapterLike(exportedAdapter)) {
    return exportedAdapter;
  }

  const factory =
    moduleExports.createWorkflowAdapter ??
    moduleExports.createTestWorkflowAdapter;

  if (typeof factory === "function") {
    const adapter = await factory();
    return isWorkflowAdapterLike(adapter) ? adapter : null;
  }

  if (isWorkflowAdapterLike(moduleExports)) {
    return moduleExports as unknown as WorkflowAdapter;
  }

  return null;
}

function isWorkflowAdapterLike(value: unknown): value is WorkflowAdapter {
  if (!value || typeof value !== "object") {
    return false;
  }

  return REQUIRED_METHODS.every(
    (methodName) =>
      typeof (value as Record<string, unknown>)[methodName] === "function",
  );
}

function assertAdapterShape(adapter: WorkflowAdapter, source: string): void {
  for (const methodName of REQUIRED_METHODS) {
    if (typeof adapter[methodName] !== "function") {
      throw new Error(
        `Workflow adapter at ${source} is missing ${methodName}().`,
      );
    }
  }
}
