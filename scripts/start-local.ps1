$ErrorActionPreference = "Stop"

function Test-PortInUse([int]$Port) {
    try { return $null -ne (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction Stop | Select-Object -First 1) }
    catch { return $false }
}

function Find-FreePort([int]$Start) {
    for ($candidate = $Start; $candidate -lt ($Start + 100); $candidate++) {
        if (-not (Test-PortInUse $candidate)) { return $candidate }
    }
    throw "No free TCP port found starting at $Start."
}

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = Split-Path -Parent $ScriptDir
Set-Location $RepoRoot
$serviceDir = Join-Path $RepoRoot "services\speech-service"
$venvPython = Join-Path $serviceDir ".venv\Scripts\python.exe"
$pythonCommand = Get-Command python -ErrorAction SilentlyContinue
$pythonExe = if (Test-Path $venvPython) { $venvPython } elseif ($pythonCommand) { $pythonCommand.Source } else { $null }
$npmCommand = Get-Command npm -ErrorAction SilentlyContinue

if (-not $pythonExe) { throw "Python was not found. Install Python 3.12+ or create services/speech-service/.venv." }
if (-not $npmCommand) { throw "Node.js / npm was not found in PATH." }
$env:PYTHONPATH = $serviceDir
$dependencyCheck = & $pythonExe -c "import fastapi, uvicorn, faster_whisper, av" 2>&1
if ($LASTEXITCODE -ne 0) { throw "Speech-service dependencies are missing for '$pythonExe'. Install requirements.txt. $dependencyCheck" }

Write-Host "HAQ Resolve local startup" -ForegroundColor Cyan
Write-Host "Python: $pythonExe"

$startedSpeechProc = $null
$speechPort = 8000
$speechBase = "http://127.0.0.1:$speechPort"
$speechReady = $false
$speechResponding = $false

if (Test-PortInUse $speechPort) {
    try {
        $existing = Invoke-RestMethod -Uri "$speechBase/health" -TimeoutSec 3
        if ($existing.status -eq "ok" -and $existing.backend -eq "faster_whisper") {
            $speechResponding = $true
            $speechReady = $existing.model_status -eq "ready"
            if ($speechReady) {
                Write-Host "Reusing ready Faster Whisper speech service on port $speechPort." -ForegroundColor Green
            } else {
                Write-Host "Reusing Faster Whisper service while its model loads; text guidance will start now." -ForegroundColor Yellow
            }
        }
    } catch { }
    if (-not $speechResponding) {
        $speechPort = Find-FreePort 8001
        $speechBase = "http://127.0.0.1:$speechPort"
        Write-Host "Port 8000 is occupied by another or unready service; using $speechPort." -ForegroundColor Yellow
    }
}

if (-not $speechResponding) {
    $stamp = Get-Date -Format "yyyyMMdd-HHmmss"
    $stdoutLog = Join-Path $serviceDir "speech-service-$stamp.log"
    $stderrLog = Join-Path $serviceDir "speech-service-$stamp.error.log"
    $startedSpeechProc = Start-Process -FilePath $pythonExe `
        -ArgumentList @("-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "$speechPort") `
        -WorkingDirectory $serviceDir -RedirectStandardOutput $stdoutLog `
        -RedirectStandardError $stderrLog -PassThru -WindowStyle Hidden
    Write-Host "Started speech service on $speechBase (logs: $stdoutLog)."

    for ($attempt = 0; $attempt -lt 20; $attempt++) {
        if ($startedSpeechProc.HasExited) {
            if (Test-Path $stderrLog) { Get-Content $stderrLog -Tail 30 }
            if (Test-Path $stdoutLog) { Get-Content $stdoutLog -Tail 30 }
            Write-Host "Speech service exited during startup. The text-only application will still start." -ForegroundColor Yellow
            break
        }
        try {
            $health = Invoke-RestMethod -Uri "$speechBase/health" -TimeoutSec 3
            if ($health.status -eq "ok" -and $health.backend -eq "faster_whisper") {
                $speechResponding = $true
                $speechReady = $health.model_status -eq "ready"
                break
            }
        } catch {
            # Continue briefly while the local API process starts.
        }
        Start-Sleep -Seconds 1
    }
    if (-not $speechResponding) {
        Write-Host "Speech service did not become ready within 20 seconds; the text-only application will still start. Check logs: $serviceDir" -ForegroundColor Yellow
    } elseif (-not $speechReady) {
        Write-Host "Speech service is online; its model is still loading or unavailable. The application will start with text input available." -ForegroundColor Yellow
    }
}

$frontendPort = Find-FreePort 3000
$env:SPEECH_SERVICE_URL = $speechBase
# Keep Next.js output out of OneDrive's cloud-backed .next directory by default.
if (-not $env:HAQ_NEXT_DIST_DIR) { $env:HAQ_NEXT_DIST_DIR = ".next-local" }
if ($speechReady) { Write-Host "Speech service and model ready: $speechBase" -ForegroundColor Green }
Write-Host "Starting frontend: http://localhost:$frontendPort" -ForegroundColor Cyan
Write-Host "Press Ctrl+C to stop the frontend and the speech service started by this script."

try {
    npm run dev -- --hostname 127.0.0.1 --port $frontendPort
} finally {
    if ($startedSpeechProc -and -not $startedSpeechProc.HasExited) {
        Stop-Process -Id $startedSpeechProc.Id -Force -ErrorAction SilentlyContinue
        Write-Host "Stopped speech service started by this script."
    }
}
