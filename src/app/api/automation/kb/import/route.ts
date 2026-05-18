import { NextResponse } from "next/server";

import { isAutomationRequestAuthorized } from "@/lib/automation-token";
import { getKbAdminState, importFirstKbSourceToDatabase } from "@/lib/kb-admin";
import { kbEmbeddingModel, kbEmbeddingProvider } from "@/lib/kb-embedding";

export async function POST(request: Request) {
  const auth = isAutomationRequestAuthorized(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason }, { status: auth.status ?? 401 });
  }

  try {
    const stats = await importFirstKbSourceToDatabase();
    const state = await getKbAdminState();

    return NextResponse.json({
      status: "imported",
      embeddingProvider: kbEmbeddingProvider(),
      embeddingModel: kbEmbeddingModel(),
      ...stats,
      documents: state.documents.map((document) => ({
        id: document.id,
        title: document.title,
        url: document.url,
        chunkCount: document.chunkCount,
      })),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to import KB vectors.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
