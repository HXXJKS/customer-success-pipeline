import { NextResponse } from "next/server";

import { requireUser } from "@/lib/auth";
import { audioArtifactMimeType, findEvidenceAudioArtifact } from "@/lib/evidence-audio";
import { getRepository } from "@/lib/prisma-repository";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; artifactId: string }> },
) {
  await requireUser();
  const { id, artifactId } = await params;
  const issue = await getRepository().getIssue(id);
  if (!issue) {
    return NextResponse.json({ error: "Issue not found." }, { status: 404 });
  }

  const artifact = findEvidenceAudioArtifact(issue.evidenceSources, artifactId);
  if (!artifact) {
    return NextResponse.json({ error: "Audio artifact not found." }, { status: 404 });
  }

  if (artifact.downloadUrl || artifact.url) {
    const url = artifact.downloadUrl ?? artifact.url ?? "";
    if (/^https?:\/\//i.test(url)) {
      return NextResponse.redirect(url);
    }
  }

  const encoded = artifact.dataBase64 ?? dataUrlPayload(artifact.dataUrl);
  if (!encoded) {
    return NextResponse.json({ error: "Audio artifact has no embedded payload." }, { status: 404 });
  }

  const body = Buffer.from(encoded, "base64");
  const contentType = artifact.dataUrl ? dataUrlMimeType(artifact.dataUrl) : audioArtifactMimeType(artifact);
  const fileName = sanitizeFileName(artifact.fileName ?? `${artifact.id}${extensionForMimeType(contentType)}`);

  return new NextResponse(body, {
    headers: {
      "Content-Disposition": `inline; filename="${fileName}"`,
      "Content-Length": String(body.byteLength),
      "Content-Type": contentType,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function dataUrlPayload(value?: string): string | undefined {
  if (!value) return undefined;
  const match = value.match(/^data:[^,]+;base64,(.+)$/);
  return match?.[1];
}

function dataUrlMimeType(value?: string): string {
  const match = value?.match(/^data:([^;,]+)/);
  return match?.[1] ?? "application/octet-stream";
}

function extensionForMimeType(mimeType: string): string {
  if (mimeType === "audio/mpeg") return ".mp3";
  if (mimeType === "audio/wav") return ".wav";
  if (mimeType === "audio/ogg") return ".ogg";
  if (mimeType === "audio/opus") return ".opus";
  return ".bin";
}

function sanitizeFileName(value: string): string {
  return value.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
}
