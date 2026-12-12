import zlib from "node:zlib";

export const DEFAULT_KERNEL_SLUG = "nexusproof-live-gpu-server";
export const REPO_URL = "https://github.com/assaduzzaman2005/NexusProof.git";

const ENDPOINT_CACHE_TTL_MS = 45_000;
const LAUNCH_COOLDOWN_MS = 30_000;

interface CachedEndpointState {
  apiUrl: string;
  updatedAt: string | null;
  cachedAtMs: number;
}

let cachedEndpoint: CachedEndpointState | null = null;
let lastLaunchAttemptMs = 0;

export function invalidateEndpointCache(): void {
  cachedEndpoint = null;
}

export function extractJsonFromBuffer(buf: Buffer): Record<string, unknown> | null {
  if (buf.length === 0) return null;
  const text = buf.toString("utf-8").trim();
  if (text.startsWith("{")) {
    try {
      return JSON.parse(text) as Record<string, unknown>;
    } catch {
      return null;
    }
  }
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

const HARDCODED_KAGGLE_API_TOKEN = "KGAT_461f5e99d13ac2847bbf85253ae97c3f";
const HARDCODED_KAGGLE_USERNAME = "prantobanik";
const HARDCODED_KAGGLE_DATASET = "prantobanik/nexusproof-live-endpoint";

export function getKaggleConfig() {
  const token = (
    process.env.KAGGLE_API_TOKEN ||
    process.env.KAGGLE_KEY ||
    HARDCODED_KAGGLE_API_TOKEN
  ).trim();
  const username =
    (process.env.KAGGLE_USERNAME || HARDCODED_KAGGLE_USERNAME).trim() || HARDCODED_KAGGLE_USERNAME;
  const dataset = (
    process.env.KAGGLE_ENDPOINT_DATASET || HARDCODED_KAGGLE_DATASET
  ).trim();
  const [ownerSlug, datasetSlug] = dataset.includes("/")
    ? dataset.split("/", 2)
    : [username, dataset];
  const kernelSlug = (process.env.KAGGLE_LIVE_KERNEL_SLUG || DEFAULT_KERNEL_SLUG).trim();
  return { token, username, dataset, ownerSlug, datasetSlug, kernelSlug };
}

export async function fetchPublishedEndpoint(
  token: string,
  ownerSlug: string,
  datasetSlug: string
) {
  const res = await fetch("https://api.kaggle.com/v1/datasets.DatasetApiService/DownloadDataset", {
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
    return { ok: false, apiUrl: "", updatedAt: null as string | null, httpStatus: res.status };
  }

  const arrayBuf = await res.arrayBuffer();
  const payload = extractJsonFromBuffer(Buffer.from(arrayBuf));
  const apiUrl =
    typeof payload?.api_url === "string" ? payload.api_url.trim().replace(/\/+$/, "") : "";
  const updatedAt = typeof payload?.updated_at === "string" ? payload.updated_at : null;
  const valid = Boolean(apiUrl && /^https?:\/\//i.test(apiUrl));
  if (valid) {
    cachedEndpoint = {
      apiUrl,
      updatedAt,
      cachedAtMs: Date.now(),
    };
  }
  return { ok: valid, apiUrl, updatedAt, httpStatus: res.status };
}

export async function pingBackendHealth(apiUrl: string): Promise<boolean> {
  if (!apiUrl) return false;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const healthRes = await fetch(`${apiUrl}/api/health`, {
        cache: "no-store",
        signal: AbortSignal.timeout(7500),
      });
      if (healthRes.ok) return true;
    } catch {
      // retry once on transient Cloudflare edge timeout
    }
  }
  return false;
}

export async function checkKernelStatus(
  token: string,
  username: string,
  kernelSlug: string
): Promise<string | null> {
  try {
    const res = await fetch(
      "https://api.kaggle.com/v1/kernels.KernelsApiService/GetKernelSessionStatus",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userName: username,
          kernelSlug,
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(7000),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { status?: string };
    return data.status ? String(data.status) : null;
  } catch {
    return null;
  }
}

export async function getCachedOrFreshApiUrl(forceRefresh = false): Promise<string | null> {
  if (!forceRefresh && cachedEndpoint && Date.now() - cachedEndpoint.cachedAtMs < ENDPOINT_CACHE_TTL_MS) {
    return cachedEndpoint.apiUrl;
  }
  const { token, ownerSlug, datasetSlug } = getKaggleConfig();
  if (!token) return null;
  try {
    const ep = await fetchPublishedEndpoint(token, ownerSlug, datasetSlug);
    return ep.ok ? ep.apiUrl : null;
  } catch {
    return cachedEndpoint?.apiUrl || null;
  }
}

export async function triggerKernelLaunch() {
  const { token, username, dataset, ownerSlug, datasetSlug, kernelSlug } = getKaggleConfig();

  if (!token) {
    return {
      ok: false,
      configured: false,
      api_url: null,
      live: false,
      starting: false,
      launched: false,
      source: dataset,
      error: "KAGGLE_API_TOKEN is not configured on the server.",
      status: 400,
    };
  }

  // 1. Check if already live
  const ep = await fetchPublishedEndpoint(token, ownerSlug, datasetSlug);
  if (ep.ok && (await pingBackendHealth(ep.apiUrl))) {
    return {
      ok: true,
      configured: true,
      api_url: ep.apiUrl,
      live: true,
      starting: false,
      launched: false,
      updated_at: ep.updatedAt,
      source: dataset,
      status: 200,
    };
  }

  // 2. Check if Kaggle GPU kernel is already queued or running
  const existingStatus = await checkKernelStatus(token, username, kernelSlug);
  const normStatus = (existingStatus || "").toUpperCase();
  if (normStatus.includes("QUEUED") || normStatus.includes("RUNNING")) {
    return {
      ok: true,
      configured: true,
      api_url: ep.ok ? ep.apiUrl : null,
      live: false,
      starting: true,
      launched: false,
      kernel_status: existingStatus,
      source: dataset,
      status: 200,
    };
  }

  // Cooldown guard so concurrent teammates don't spam SaveKernel
  const now = Date.now();
  if (now - lastLaunchAttemptMs < LAUNCH_COOLDOWN_MS) {
    return {
      ok: true,
      configured: true,
      api_url: null,
      live: false,
      starting: true,
      launched: false,
      kernel_status: existingStatus || "QUEUED",
      source: dataset,
      status: 200,
    };
  }
  lastLaunchAttemptMs = now;

  // 3. Push & execute private GPU bootstrap kernel remotely via SaveKernel API
  const bootstrapScript = [
    "import os, subprocess, sys",
    `os.environ["KAGGLE_USERNAME"] = ${JSON.stringify(username)}`,
    `os.environ["KAGGLE_KEY"] = ${JSON.stringify(token)}`,
    `os.environ["KAGGLE_API_TOKEN"] = ${JSON.stringify(token)}`,
    `os.environ["KAGGLE_ENDPOINT_DATASET"] = ${JSON.stringify(dataset)}`,
    "if not os.path.exists('NexusProof'):",
    `    subprocess.run(['git', 'clone', '--depth', '1', ${JSON.stringify(REPO_URL)}], check=True)`,
    "else:",
    "    subprocess.run(['git', '-C', 'NexusProof', 'pull', '--ff-only'], check=False)",
    "os.chdir('NexusProof')",
    "subprocess.run([sys.executable, 'models/kaggle_gpu_kernel/kaggle_gpu_live_server.py'], check=True)",
    "",
  ].join("\n");

  const saveRes = await fetch("https://api.kaggle.com/v1/kernels.KernelsApiService/SaveKernel", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      slug: `${username}/${kernelSlug}`,
      newTitle: "NexusProof Live GPU Server",
      text: bootstrapScript,
      language: "python",
      kernelType: "script",
      isPrivate: true,
      enableGpu: true,
      enableInternet: true,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });

  if (!saveRes.ok) {
    const errBody = await saveRes.text().catch(() => "");
    return {
      ok: false,
      configured: true,
      api_url: null,
      live: false,
      starting: false,
      launched: false,
      source: dataset,
      error: `Kaggle SaveKernel returned HTTP ${saveRes.status}: ${errBody.slice(0, 200)}`,
      status: 502,
    };
  }

  return {
    ok: true,
    configured: true,
    api_url: null,
    live: false,
    starting: true,
    launched: true,
    kernel_status: "QUEUED",
    source: dataset,
    status: 200,
  };
}

export function ensureKaggleBackendRunning(): void {
  void triggerKernelLaunch().catch(() => {
    // Background best-effort wake
  });
}
