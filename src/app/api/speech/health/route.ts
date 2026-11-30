import { NextResponse } from "next/server";

const SPEECH_SERVICE_URL =
  process.env.SPEECH_SERVICE_URL ?? "http://127.0.0.1:8000";

export async function GET() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);

  try {
    const res = await fetch(`${SPEECH_SERVICE_URL}/health`, {
      method: "GET",
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) {
      return NextResponse.json(
        { status: "unavailable", model_status: "not_loaded" },
        { status: 503 }
      );
    }
    const data = await res.json();
    return NextResponse.json(data, { status: 200 });
  } catch {
    return NextResponse.json(
      { status: "unavailable", model_status: "not_loaded" },
      { status: 503 }
    );
  } finally {
    clearTimeout(timer);
  }
}
