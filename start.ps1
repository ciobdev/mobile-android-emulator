# ==============================================================================
# Mobile Android Emulator - Automated 1-Click Starter Script (Windows PowerShell)
# Designed for Evaluators, Reviewers, and Professors
# ==============================================================================

Write-Host ""
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "   MOBILE ANDROID EMULATOR - EVALUATOR QUICK START" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host ""

# 1. Verify Docker is installed and running
Write-Host "[1/5] Checking Docker daemon status..." -ForegroundColor Yellow
try {
    $dockerVersion = docker version --format '{{.Server.Version}}' 2>$null
    if (-not $dockerVersion) {
        throw "Docker is not running"
    }
    Write-Host "      Docker is active (Server v$dockerVersion)" -ForegroundColor Green
} catch {
    Write-Host "      [ERROR] Docker Desktop is not running or not installed." -ForegroundColor Red
    Write-Host "      Please launch Docker Desktop with WSL 2 / KVM enabled and re-run this script." -ForegroundColor Red
    exit 1
}

# 2. Check if container already exists / running
Write-Host "[2/5] Checking Android 13 container (mobile-android-sdk)..." -ForegroundColor Yellow
$containerStatus = docker inspect -f '{{.State.Running}}' mobile-android-sdk 2>$null
if ($containerStatus -eq "true") {
    Write-Host "      Container 'mobile-android-sdk' is already running." -ForegroundColor Green
} else {
    $containerExists = docker ps -a -q -f name=mobile-android-sdk
    if ($containerExists) {
        Write-Host "      Starting existing 'mobile-android-sdk' container..." -ForegroundColor Cyan
        docker start mobile-android-sdk | Out-Null
    } else {
        Write-Host "      Spawning new Android 13 container with /dev/kvm passthrough..." -ForegroundColor Cyan
        docker run -d `
            --name mobile-android-sdk `
            --privileged `
            --device /dev/kvm `
            -e DEVICE="Samsung Galaxy S10" `
            -e WEB_VNC="true" `
            -p 6080:6080 `
            -p 5555:5555 `
            -p 8000:8000 `
            budtmo/docker-android:emulator_13.0
    }
}

# 3. Wait for Android Boot
Write-Host "[3/5] Waiting for Android 13 OS boot completion..." -ForegroundColor Yellow
$booted = $false
for ($i = 1; $i -le 60; $i++) {
    $bootProp = docker exec mobile-android-sdk adb shell getprop sys.boot_completed 2>$null
    if ($bootProp.Trim() -eq "1") {
        $booted = $true
        Write-Host "      Android 13 OS successfully booted! (sys.boot_completed = 1)" -ForegroundColor Green
        break
    }
    Write-Host "      Booting Android... (Attempt $i/60)" -ForegroundColor Gray
    Start-Sleep -Seconds 2
}

if (-not $booted) {
    Write-Host "      [WARNING] Boot taking longer than expected. Continuing stream bridge..." -ForegroundColor Yellow
}

# 4. Install Python Dependencies
Write-Host "[4/5] Checking Python dependencies (aiohttp)..." -ForegroundColor Yellow
try {
    python -c "import aiohttp" 2>$null
    if ($LASTEXITCODE -ne 0) {
        Write-Host "      Installing aiohttp for high-speed streaming bridge..." -ForegroundColor Cyan
        pip install aiohttp | Out-Null
    }
    Write-Host "      Python aiohttp is ready." -ForegroundColor Green
} catch {
    Write-Host "      [WARNING] Could not verify aiohttp. Please ensure 'pip install aiohttp' is run." -ForegroundColor Yellow
}

# 5. Launch Hardware Stream Server
Write-Host "[5/5] Starting 60 FPS Hardware Stream Bridge on port 8008..." -ForegroundColor Cyan
Write-Host ""
Write-Host "==========================================================" -ForegroundColor Green
Write-Host "   STREAM BRIDGE ACTIVE!" -ForegroundColor Green
Write-Host "   Return to the browser or open your web app now." -ForegroundColor Green
Write-Host "   WebSocket: ws://localhost:8008/ws/stream" -ForegroundColor Green
Write-Host "   Press Ctrl+C to stop the stream server." -ForegroundColor Green
Write-Host "==========================================================" -ForegroundColor Green
Write-Host ""

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
python "$scriptDir\services\stream-server\stream_server.py"
