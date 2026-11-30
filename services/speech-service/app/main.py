from __future__ import annotations

import asyncio
import logging
import os
import threading
import uuid
from contextlib import asynccontextmanager
from typing import Any, Literal

from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, Field

from app.backends.base import (
    AsrBackend,
    AudioValidationError,
    BackendUnavailableError,
)
from app.backends.faster_whisper_backend import FasterWhisperBackend
from app.backends.sravaani_backend import SraVaaniBackend
from app.config import SpeechServiceConfig, config
from app.tts import TtsUnavailableError, is_piper_available, synthesize_with_piper

logger = logging.getLogger("haq.speech_service")


def build_backend(cfg: SpeechServiceConfig) -> AsrBackend:
    # Never load two heavy models simultaneously by default.
    if cfg.asr_backend == "sravaani":
        return SraVaaniBackend(cfg)
    return FasterWhisperBackend(cfg)


class TranscribeResponse(BaseModel):
    request_id: str
    text: str
    language: str
    duration_seconds: float
    latency_ms: float
    backend: str
    model_id: str
    is_silence: bool
    avg_logprob: float | None = None
    timing_breakdown: dict[str, float] | None = None


class HealthResponse(BaseModel):
    status: Literal["ok"]
    backend: str
    model_id: str
    model_loaded: bool
    model_status: Literal["loading", "ready", "error", "not_loaded"]
    model_error: str | None = None
    piper_tts_available: bool
    retains_audio: bool


class TtsRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=500)


ALLOWED_EXTENSIONS = {".webm", ".ogg", ".wav", ".mp3", ".m4a", ".mp4"}


def create_app(
    cfg: SpeechServiceConfig = config,
    backend_override: AsrBackend | None = None,
    warmup_on_startup: bool | None = None,
) -> FastAPI:
    backend: AsrBackend = backend_override or build_backend(cfg)

    should_warmup = (
        warmup_on_startup
        if warmup_on_startup is not None
        else (
            backend_override is None
            and cfg.asr_backend == "faster_whisper"
            and os.getenv("WARMUP_ON_STARTUP", "true").lower() == "true"
        )
    )

    inference_semaphore = asyncio.Semaphore(cfg.max_inference_concurrency)

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        if should_warmup and hasattr(backend, "warmup"):
            thread = threading.Thread(target=backend.warmup, daemon=True)
            thread.start()
        yield

    app = FastAPI(
        title="HAQ Resolve Speech Service",
        version="1.5.2",
        description="Optimized self-hosted speech recognition service for HAQ Resolve.",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(cfg.allowed_origins),
        allow_methods=["GET", "POST"],
        allow_headers=["*"],
    )

    app.state.backend = backend
    app.state.semaphore = inference_semaphore

    @app.middleware("http")
    async def request_id_middleware(request: Request, call_next):
        request_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())
        request.state.request_id = request_id
        try:
            response = await call_next(request)
        except Exception:
            # Privacy-safe diagnostics: log exception & request_id, never audio or transcript.
            logger.exception("Unhandled error in speech service request_id=%s", request_id)
            return JSONResponse(
                status_code=500,
                content={
                    "request_id": request_id,
                    "detail": "Internal speech processing error.",
                },
                headers={"X-Request-ID": request_id},
            )
        response.headers["X-Request-ID"] = request_id
        return response

    @app.get("/health", response_model=HealthResponse)
    def health() -> HealthResponse:
        if hasattr(backend, "get_status"):
            model_status, model_error = backend.get_status()  # type: ignore[attr-defined]
        else:
            model_status = "ready" if backend.is_loaded() else "not_loaded"
            model_error = None

        return HealthResponse(
            status="ok",
            backend=backend.name,
            model_id=backend.model_id,
            model_loaded=backend.is_loaded(),
            model_status=model_status,
            model_error=model_error,
            piper_tts_available=is_piper_available(cfg),
            retains_audio=False,
        )

    @app.post("/v1/transcribe", response_model=TranscribeResponse)
    async def transcribe(
        request: Request,
        file: UploadFile = File(...),
        language_hint: str = Form("auto"),
    ) -> TranscribeResponse:
        request_started = asyncio.get_running_loop().time()
        request_id = getattr(request.state, "request_id", str(uuid.uuid4()))
        filename = file.filename or "recording.webm"
        ext = "." + filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
        if ext and ext not in ALLOWED_EXTENSIONS:
            raise HTTPException(
                status_code=415,
                detail=f"Unsupported audio format '{ext}'. Allowed: {sorted(ALLOWED_EXTENSIONS)}",
            )

        if language_hint not in {"auto", "hi", "en"}:
            raise HTTPException(status_code=400, detail="language_hint must be auto, hi, or en; regional varieties use conservative automatic detection.")

        upload_read_started = asyncio.get_running_loop().time()
        audio_bytes = await file.read(cfg.max_audio_bytes + 1)
        upload_read_ms = (asyncio.get_running_loop().time() - upload_read_started) * 1000
        if not audio_bytes:
            raise HTTPException(status_code=400, detail="Empty audio upload.")
        if len(audio_bytes) > cfg.max_audio_bytes:
            raise HTTPException(
                status_code=413,
                detail=f"Audio upload exceeds maximum {cfg.max_audio_bytes} bytes.",
            )

        try:
            # Use semaphore and threadpool so CPU-heavy inference doesn't block FastAPI event loop
            queue_started = asyncio.get_running_loop().time()
            async with inference_semaphore:
                queue_wait_ms = (asyncio.get_running_loop().time() - queue_started) * 1000
                result = await asyncio.to_thread(
                    backend.transcribe,
                    audio_bytes=audio_bytes,
                    filename=filename,
                    language_hint=language_hint,
                )
        except AudioValidationError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        except BackendUnavailableError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc

        logger.info(
            "transcribe_complete request_id=%s backend=%s duration_s=%.2f latency_ms=%.1f is_silence=%s",
            request_id,
            result.backend,
            result.duration_seconds,
            result.latency_ms,
            result.is_silence,
        )

        service_total_ms = (asyncio.get_running_loop().time() - request_started) * 1000
        timing = dict(result.timing_breakdown or {})
        timing.update({
            "upload_read_ms": round(upload_read_ms, 2),
            "queue_wait_ms": round(queue_wait_ms, 2),
            "service_total_ms": round(service_total_ms, 2),
        })
        return TranscribeResponse(
            request_id=request_id,
            text=result.text,
            language=result.language,
            duration_seconds=result.duration_seconds,
            latency_ms=result.latency_ms,
            backend=result.backend,
            model_id=result.model_id,
            is_silence=result.is_silence,
            avg_logprob=result.avg_logprob,
            timing_breakdown=timing,
        )

    @app.post("/v1/tts")
    async def tts(payload: TtsRequest) -> Response:
        try:
            wav_bytes = await asyncio.to_thread(synthesize_with_piper, payload.text, cfg)
            return Response(content=wav_bytes, media_type="audio/wav")
        except TtsUnavailableError as exc:
            raise HTTPException(status_code=501, detail=str(exc)) from exc

    return app


app = create_app()
