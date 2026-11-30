import { NextRequest, NextResponse } from "next/server";

const SPEECH_SERVICE_URL =
  process.env.SPEECH_SERVICE_URL ?? "http://127.0.0.1:8000";
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 25_000;

export async function POST(req: NextRequest) {
  const routeStarted = performance.now();
  const requestId = req.headers.get("x-request-id") ?? crypto.randomUUID();
  const contentLengthHeader = req.headers.get("content-length");
  if (contentLengthHeader) {
    const contentLength = Number.parseInt(contentLengthHeader, 10);
    if (!Number.isNaN(contentLength) && contentLength > MAX_UPLOAD_BYTES + 16_384) {
      return NextResponse.json(
        {
          request_id: requestId,
          detail: "Audio upload exceeds maximum allowed size (5 MB).",
        },
        { status: 413, headers: { "X-Request-ID": requestId } }
      );
    }
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json(
      {
        request_id: requestId,
        detail: "Invalid multipart form-data request.",
      },
      { status: 400, headers: { "X-Request-ID": requestId } }
    );
  }
  const formParseMs = performance.now() - routeStarted;

  const file = formData.get("file");
  if (!(file instanceof Blob) || file.size === 0) {
    return NextResponse.json(
      {
        request_id: requestId,
        detail: "Missing or empty audio file.",
      },
      { status: 400, headers: { "X-Request-ID": requestId } }
    );
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json(
      {
        request_id: requestId,
        detail: "Audio upload exceeds maximum allowed size (5 MB).",
      },
      { status: 413, headers: { "X-Request-ID": requestId } }
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const startedAt = performance.now();

  try {
    const upstreamForm = new FormData();
    upstreamForm.append("file", file, (file as File).name || "recording.webm");
    const langHint = formData.get("language_hint");
    upstreamForm.append(
      "language_hint",
      typeof langHint === "string" ? langHint : "auto"
    );

    const upstreamRes = await fetch(`${SPEECH_SERVICE_URL}/v1/transcribe`, {
      method: "POST",
      body: upstreamForm,
      headers: { "X-Request-ID": requestId },
      signal: controller.signal,
    });

    const data = (await upstreamRes.json().catch(() => ({}))) as Record<string, unknown>;
    const roundTripMs = performance.now() - startedAt;
    const priorTiming = data.timing_breakdown && typeof data.timing_breakdown === "object"
      ? data.timing_breakdown as Record<string, number>
      : {};
    if (!upstreamRes.ok) {
      console.error(
        `[speech-proxy] request_id=${requestId} status=${upstreamRes.status} duration_ms=${(performance.now() - startedAt).toFixed(1)} size_bytes=${file.size}`
      );
    }
    return NextResponse.json(
      { request_id: requestId, ...data, timing_breakdown: {
        ...priorTiming,
        proxy_form_parse_ms: Number(formParseMs.toFixed(2)),
        proxy_upstream_round_trip_ms: Number(roundTripMs.toFixed(2)),
        proxy_total_ms: Number((performance.now() - routeStarted).toFixed(2)),
      } },
      { status: upstreamRes.status, headers: { "X-Request-ID": requestId } }
    );
  } catch (err) {
    const isAbort = err instanceof Error && err.name === "AbortError";
    console.error(
      `[speech-proxy] request_id=${requestId} upstream_error=${isAbort ? "timeout" : "unavailable"} duration_ms=${(performance.now() - startedAt).toFixed(1)}`
    );
    return NextResponse.json(
      {
        request_id: requestId,
        serverUnavailable: !isAbort,
        timedOut: isAbort,
        detail: isAbort
          ? "Speech recognition timed out."
          : "Speech recognition service is currently unavailable.",
      },
      { status: isAbort ? 504 : 503, headers: { "X-Request-ID": requestId } }
    );
  } finally {
    clearTimeout(timer);
  }
}
