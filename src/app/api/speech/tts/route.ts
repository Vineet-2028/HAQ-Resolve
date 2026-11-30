import { NextRequest, NextResponse } from "next/server";

const SPEECH_SERVICE_URL =
  process.env.SPEECH_SERVICE_URL ?? "http://127.0.0.1:8000";
const REQUEST_TIMEOUT_MS = 15_000;

export async function POST(req: NextRequest) {
  let body: { text?: unknown };
  try {
    body = (await req.json()) as { text?: unknown };
  } catch {
    return NextResponse.json({ detail: "Invalid JSON body." }, { status: 400 });
  }

  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!text || text.length > 500) {
    return NextResponse.json(
      { detail: "Text must be between 1 and 500 characters." },
      { status: 400 }
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const upstreamRes = await fetch(`${SPEECH_SERVICE_URL}/v1/tts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
      signal: controller.signal,
    });

    if (!upstreamRes.ok) {
      return NextResponse.json(
        { detail: "TTS service unavailable." },
        { status: upstreamRes.status }
      );
    }

    const wavBuffer = await upstreamRes.arrayBuffer();
    return new NextResponse(wavBuffer, {
      status: 200,
      headers: {
        "Content-Type": "audio/wav",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { detail: "TTS service unreachable." },
      { status: 503 }
    );
  } finally {
    clearTimeout(timer);
  }
}
