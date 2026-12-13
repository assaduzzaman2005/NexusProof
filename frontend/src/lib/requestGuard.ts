import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

export function operatorAccess(request: Request) {
  const password = process.env.NEXUS_OPERATOR_PASSWORD;
  if (!password || password.length < 20)
    return NextResponse.json(
      { detail: "Operator access is not configured." },
      { status: 403 },
    );
  const actual = request.headers.get("authorization") || "";
  const expect =
    "Basic " + Buffer.from("operator:" + password).toString("base64");
  const digest = (s: string) => createHash("sha256").update(s).digest();
  if (!timingSafeEqual(digest(actual), digest(expect)))
    return NextResponse.json(
      { detail: "Operator sign-in required." },
      {
        status: 401,
        headers: {
          "WWW-Authenticate":
            'Basic realm="NexusProof operator", charset="UTF-8"',
          "Cache-Control": "no-store",
        },
      },
    );
}
export function checkOrigin(request: Request) {
  const origin = request.headers.get("origin");
  // Next can construct a localhost URL even when the browser used 127.0.0.1.
  const url = new URL(request.url);
  const host = request.headers.get("host") ?? url.host;
  const expectedOrigin =
    process.env.NODE_ENV === "development" &&
    /^(?:127[.]0[.]0[.]1|localhost)(?::[0-9]+)?$/.test(host)
      ? url.protocol + "//" + host
      : url.origin;
  if (
    request.headers.get("sec-fetch-site") === "cross-site" ||
    (origin && origin !== expectedOrigin)
  )
    return NextResponse.json(
      { detail: "Use this service from the same origin." },
      { status: 403 },
    );
}
export async function limitedBody(req: Request, limit: number) {
  if (Number(req.headers.get("content-length")) > limit) return null;
  if (!req.body) return new ArrayBuffer(0);
  const stream = req.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { value, done } = await stream.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await stream.cancel();
      return null;
    }
    parts.push(value);
  }
  const bytes = new Uint8Array(size);
  let pos = 0;
  for (const part of parts) {
    bytes.set(part, pos);
    pos += part.length;
  }
  return bytes.buffer;
}
