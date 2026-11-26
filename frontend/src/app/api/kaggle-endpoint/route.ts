import { NextResponse } from "next/server";
import zlib from "node:zlib";

function extractJsonFromBuffer(buf: Buffer): Record<string, unknown> | null {
  if (buf.length === 0) return null;
  const text = buf.toString("utf-8").trim();
  if (text.startsWith("{")) {
    try {
      return JSON.parse(text) as Record<string, unknown>;
    } catch {
      return null;
    }
  }
  // Handle single-file ZIP responses returned by Kaggle dataset download API
  if (buf.length >= 30 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04) {
    try {
      const compression = buf.readUInt16LE(8);
      const compSize = buf.readUInt32LE(18);
      const fileNameLen = buf.readUInt16LE(26);
      const extraLen = buf.readUInt16LE(28);
      const dataStart = 30 + fileNameLen + extraLen;
      const slice =
        compSize > 0 && dataStart + compSize <= buf.length
          ? buf.subarray(dataStart, dataStart + compSize)
          : buf.subarray(dataStart);
      const raw =
        compression === 0
          ? slice
          : compression === 8
          ? zlib.inflateRawSync(slice)
          : null;
      if (raw) {
        return JSON.parse(raw.toString("utf-8").trim()) as Record<string, unknown>;
      }
    } catch {
      return null;
    }
  }
  return null;
}

export async function GET() {
  const token = (process.env.KAGGLE_API_TOKEN || process.env.KAGGLE_KEY || "").trim();
  const username = (process.env.KAGGLE_USERNAME || "prantobanik").trim() || "prantobanik";
  const dataset = (
    process.env.KAGGLE_ENDPOINT_DATASET || `${username}/nexusproof-live-endpoint`
  ).trim();

  if (!token) {
    return NextResponse.json({
      ok: false,
      configured: false,
      api_url: null,
      live: false,
      error: "KAGGLE_API_TOKEN is not configured on the server.",
    });
  }

  const [ownerSlug, datasetSlug] = dataset.includes("/")
    ? dataset.split("/", 2)
    : [username, dataset];

  try {
    const downloadUrl = "https://api.kaggle.com/v1/datasets.DatasetApiService/DownloadDataset";
    const res = await fetch(downloadUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        ownerSlug,
        datasetSlug,
        fileName: "endpoint.json",
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      return NextResponse.json({
        ok: false,
        configured: true,
        api_url: null,
        live: false,
        error: `Kaggle endpoint lookup returned HTTP ${res.status}`,
      });
    }

    const arrayBuf = await res.arrayBuffer();
    const payload = extractJsonFromBuffer(Buffer.from(arrayBuf));
    const apiUrl = typeof payload?.api_url === "string" ? payload.api_url.trim().replace(/\/+$/, "") : "";
    const updatedAt = typeof payload?.updated_at === "string" ? payload.updated_at : null;

    if (!apiUrl || !/^https?:\/\//i.test(apiUrl)) {
      return NextResponse.json({
        ok: false,
        configured: true,
        api_url: null,
        live: false,
        updated_at: updatedAt,
        error: "Kaggle endpoint payload missing valid api_url.",
      });
    }

    let live = false;
    try {
      const healthRes = await fetch(`${apiUrl}/api/health`, {
        cache: "no-store",
        signal: AbortSignal.timeout(4500),
      });
      live = healthRes.ok;
    } catch {
      live = false;
    }

    return NextResponse.json({
      ok: true,
      configured: true,
      api_url: apiUrl,
      live,
      updated_at: updatedAt,
      source: dataset,
    });
  } catch (err) {
    return NextResponse.json({
      ok: false,
      configured: true,
      api_url: null,
      live: false,
      error: err instanceof Error ? err.message : "Failed to query Kaggle endpoint",
    });
  }
}
