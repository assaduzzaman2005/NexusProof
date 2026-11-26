import { NextRequest, NextResponse } from "next/server";

import {
  ensureKaggleBackendRunning,
  getCachedOrFreshApiUrl,
  invalidateEndpointCache,
} from "@/lib/kaggleEndpointServer";

const TRANSIENT_GATEWAY_STATUSES = new Set([502, 503, 504, 522, 524, 530]);
const FORWARDED_RESPONSE_HEADERS = [
  "content-type",
  "content-disposition",
  "x-process-time-ms",
];

function buildUpstreamHeaders(req: NextRequest): Headers {
  const headers = new Headers();
  const contentType = req.headers.get("content-type");
  const accept = req.headers.get("accept");
  const acceptLanguage = req.headers.get("accept-language");
  if (contentType) headers.set("content-type", contentType);
  if (accept) headers.set("accept", accept);
  if (acceptLanguage) headers.set("accept-language", acceptLanguage);
  return headers;
}

function buildProxyResponse(upstream: Response, targetBase: string): NextResponse {
  const resHeaders = new Headers();
  for (const name of FORWARDED_RESPONSE_HEADERS) {
    const val = upstream.headers.get(name);
    if (val) resHeaders.set(name, val);
  }
  resHeaders.set("cache-control", "no-store");
  resHeaders.set("x-nexusproof-upstream", targetBase);
  return new NextResponse(upstream.body, {
    status: upstream.status,
    headers: resHeaders,
  });
}

async function handleProxy(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<NextResponse> {
  const { path } = await context.params;
  if (!Array.isArray(path) || path.length === 0 || path[0] !== "api") {
    return NextResponse.json({ detail: "Invalid proxy path" }, { status: 400 });
  }

  const upstreamPath = `/${path.map((seg) => encodeURIComponent(seg)).join("/")}${req.nextUrl.search}`;
  const method = req.method.toUpperCase();
  const hasBody = method !== "GET" && method !== "HEAD" && method !== "OPTIONS";
  const bodyBuffer = hasBody ? await req.arrayBuffer() : undefined;

  let targetBase = await getCachedOrFreshApiUrl(false);
  if (!targetBase) {
    ensureKaggleBackendRunning();
    return NextResponse.json(
      {
        detail: "Kaggle GPU backend is starting up. Please retry in a few seconds.",
        starting: true,
      },
      { status: 503, headers: { "cache-control": "no-store" } }
    );
  }

  const forwardOnce = async (base: string) =>
    fetch(`${base}${upstreamPath}`, {
      method,
      headers: buildUpstreamHeaders(req),
      body: bodyBuffer && bodyBuffer.byteLength > 0 ? bodyBuffer : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(55_000),
    });

  try {
    const firstRes = await forwardOnce(targetBase);
    if (!TRANSIENT_GATEWAY_STATUSES.has(firstRes.status)) {
      return buildProxyResponse(firstRes, targetBase);
    }

    // Tunnel may have rotated; refresh Kaggle endpoint and retry once
    invalidateEndpointCache();
    const freshBase = await getCachedOrFreshApiUrl(true);
    if (freshBase && freshBase !== targetBase) {
      const retryRes = await forwardOnce(freshBase);
      if (!TRANSIENT_GATEWAY_STATUSES.has(retryRes.status)) {
        return buildProxyResponse(retryRes, freshBase);
      }
      targetBase = freshBase;
    }

    ensureKaggleBackendRunning();
    return NextResponse.json(
      {
        detail: "Kaggle GPU tunnel is reconnecting. Please retry in a few seconds.",
        starting: true,
        upstream_status: firstRes.status,
      },
      { status: 503, headers: { "cache-control": "no-store" } }
    );
  } catch {
    invalidateEndpointCache();
    const freshBase = await getCachedOrFreshApiUrl(true);
    if (freshBase) {
      try {
        const retryRes = await forwardOnce(freshBase);
        if (!TRANSIENT_GATEWAY_STATUSES.has(retryRes.status)) {
          return buildProxyResponse(retryRes, freshBase);
        }
      } catch {
        // Fall through to 503 below
      }
    }

    ensureKaggleBackendRunning();
    return NextResponse.json(
      {
        detail: "Kaggle GPU backend is waking up or reconnecting. Please retry shortly.",
        starting: true,
      },
      { status: 503, headers: { "cache-control": "no-store" } }
    );
  }
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return handleProxy(req, context);
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return handleProxy(req, context);
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return handleProxy(req, context);
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return handleProxy(req, context);
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return handleProxy(req, context);
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: { "cache-control": "no-store" } });
}
