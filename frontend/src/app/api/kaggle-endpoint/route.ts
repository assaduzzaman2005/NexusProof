import {operatorAccess,checkOrigin} from "@/lib/requestGuard";
import { NextResponse } from "next/server";

import {
  checkKernelStatus,
  fetchPublishedEndpoint,
  getKaggleConfig,
  pingBackendHealth,
  triggerKernelLaunch,
} from "@/lib/kaggleEndpointServer";

export async function GET() {
  const { token, username, dataset, ownerSlug, datasetSlug, kernelSlug } = getKaggleConfig();

  if (!token) {
    return NextResponse.json({
      ok: false,
      configured: false,
      api_url: null,
      live: false,
      error: "KAGGLE_API_TOKEN is not configured on the server.",
    });
  }

  try {
    const [ep, kernelStatus] = await Promise.all([
      fetchPublishedEndpoint(token, ownerSlug, datasetSlug),
      checkKernelStatus(token, username, kernelSlug),
    ]);

    if (!ep.ok) {
      return NextResponse.json({
        ok: false,
        configured: true,
        api_url: null,
        live: false,
        kernel_status: kernelStatus,
        error: `Kaggle endpoint lookup returned HTTP ${ep.httpStatus}`,
      });
    }

    const live = await pingBackendHealth(ep.apiUrl);
    return NextResponse.json({
      ok: true,
      configured: true,
      api_url: ep.apiUrl,
      live,
      updated_at: ep.updatedAt,
      kernel_status: kernelStatus,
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

export async function POST(request:Request) {
  const denied=checkOrigin(request)??operatorAccess(request);if(denied)return denied;
  try {
    const result = await triggerKernelLaunch();
    const { status, ...body } = result;
    return NextResponse.json(body, { status });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        configured: true,
        api_url: null,
        live: false,
        error: err instanceof Error ? err.message : "Failed to launch remote Kaggle server",
      },
      { status: 500 }
    );
  }
}
