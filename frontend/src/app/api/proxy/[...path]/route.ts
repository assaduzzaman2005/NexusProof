import {operatorAccess,checkOrigin,limitedBody} from "@/lib/requestGuard";
import { NextRequest, NextResponse } from "next/server";

import {
  getCachedOrFreshApiUrl,
  invalidateEndpointCache,
} from "@/lib/kaggleEndpointServer";
import { handleVercelFallback } from "@/lib/vercelFallbackEngine";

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

function buildProxyResponse(upstream: Response): NextResponse {
  const resHeaders = new Headers();
  for (const name of FORWARDED_RESPONSE_HEADERS) {
    const val = upstream.headers.get(name);
    if (val) resHeaders.set(name, val);
  }
  resHeaders.set("cache-control", "no-store");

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
  if (!Array.isArray(path) || path.length === 0 || path[0] !== "api" || path.some(s=>!s || s==="."||s===".."||/[\\/\t\r\n]/.test(s))) {
    return NextResponse.json({ detail: "Invalid proxy path" }, { status: 400 });
  }

  const upstreamPath = `/${path.map((seg) => encodeURIComponent(seg)).join("/")}${req.nextUrl.search}`;
  const method = req.method.toUpperCase();
  const hasBody = method !== "GET" && method !== "HEAD" && method !== "OPTIONS";
  const endpoint=upstreamPath.split("?")[0];
  if(hasBody){
    const denied=checkOrigin(req);if(denied)return denied;
    const upload=endpoint==="/api/documents/upload";
    const mime=req.headers.get("content-type")?.split(";")[0].toLowerCase();
    if(req.body && mime!==(upload?"multipart/form-data":"application/json"))
      return NextResponse.json({detail:"Unsupported body type"},{status:415});
    const publicPost=method==="POST"&&[ "/api/documents/upload","/api/reports/analyze-text","/api/reports/structure-preview","/api/analysis/run","/api/audit-logs/event" ].includes(endpoint)
    if(!publicPost){const blocked=operatorAccess(req);if(blocked)return blocked}
  }
  const bodyBuffer=hasBody?await limitedBody(req,endpoint==="/api/documents/upload"?4_500_000:3_100_000):undefined;
  if(bodyBuffer===null)return NextResponse.json({detail:"Request too large"},{status:413});
  const isHeavyOp =
    upstreamPath.startsWith("/api/documents/upload") ||
    upstreamPath.startsWith("/api/reports/");
  const timeoutMs = isHeavyOp ? 25_000 : 3_500;

  const envBackend = (process.env.BACKEND_API_URL || "").trim().replace(/\/+$/, "");


  const runFallback = async () => {
    const ctype = req.headers.get("content-type") || "";
    const bodyText =
      bodyBuffer && bodyBuffer.byteLength > 0 && !ctype.includes("multipart/form-data")
        ? new TextDecoder().decode(bodyBuffer)
        : "";
    const fb = await handleVercelFallback(upstreamPath, method, bodyText, bodyBuffer, ctype);
    if (fb.rawBody !== undefined) {
      return new NextResponse(fb.rawBody, {
        status: fb.status,
        headers: {
          "cache-control": "no-store",
          "x-nexusproof-mode": "always-on-mesh",
          ...(fb.headers || {}),
        },
      });
    }
    return NextResponse.json(fb.body, {
      status: fb.status,
      headers: {
        "cache-control": "no-store",
        "x-nexusproof-mode": "always-on-mesh",
      },
    });
  };

  // Always use document evidence for the default upload and preview routes.
  if (method === "POST" && ["/api/documents/upload","/api/reports/analyze-text","/api/reports/structure-preview"].includes(upstreamPath.split("?")[0])) return runFallback();
  const targetBase = envBackend || (await getCachedOrFreshApiUrl(false));
  if (!targetBase) {
    return runFallback();
  }

  const forwardOnce = async (base: string) =>
    fetch(`${base}${upstreamPath}`, {
      method,
      redirect:"error",
      headers: buildUpstreamHeaders(req),
      body: bodyBuffer && bodyBuffer.byteLength > 0 ? bodyBuffer : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });

  try {
    const firstRes = await forwardOnce(targetBase);
    if (!TRANSIENT_GATEWAY_STATUSES.has(firstRes.status)) {
      return buildProxyResponse(firstRes);
    }

    if (!envBackend) {
      invalidateEndpointCache();
      const freshBase = await getCachedOrFreshApiUrl(true);
      if (freshBase && freshBase !== targetBase) {
        const retryRes = await forwardOnce(freshBase);
        if (!TRANSIENT_GATEWAY_STATUSES.has(retryRes.status)) {
          return buildProxyResponse(retryRes);
        }
      }
    }

    return runFallback();
  } catch {
    return runFallback();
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
