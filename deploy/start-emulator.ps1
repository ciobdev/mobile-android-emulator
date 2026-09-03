# Standalone Android 13 Launcher Script for Mobile Android Emulator
param(
  [string]$ContainerName = "mobile-android-sdk"
)

Write-Host "====================================================" -ForegroundColor Cyan
Write-Host "  Mobile Android Emulator - 1-Click Environment Setup" -ForegroundColor Cyan
Write-Host "====================================================" -ForegroundColor Cyan

# 1. Check Docker
Write-Host "[1/4] Checking Docker Daemon status..." -ForegroundColor Yellow
$dockerInfo = docker info 2>$null
if (-not $dockerInfo) {
  Write-Host "❌ Docker is not running! Please start Docker Desktop and ensure WSL2 is active." -ForegroundColor Red
  exit 1
}
Write-Host "✓ Docker daemon is active." -ForegroundColor Green

# 2. Check or pull container
Write-Host "[2/4] Ensuring Android 13 (API 33) image is present..." -ForegroundColor Yellow
docker pull budtmo/docker-android:emulator_13.0

# 3. Start container
Write-Host "[3/4] Launching container '$ContainerName' with KVM acceleration..." -ForegroundColor Yellow
docker stop $ContainerName 2>$null | Out-Null
docker rm $ContainerName 2>$null | Out-Null

docker run -d `
  --name $ContainerName `
  --privileged `
  --device /dev/kvm `
  -e DEVICE="Samsung Galaxy S10" `
  -e WEB_VNC="true" `
  -p 6080:6080 `
  -p 5555:5555 `
  -p 8000:8000 `
  budtmo/docker-android:emulator_13.0 | Out-Null

# 4. Wait for boot
Write-Host "[4/4] Waiting for Android 13 system boot completion..." -ForegroundColor Yellow
$booted = $false
for ($i = 0; $i -lt 30; $i++) {
  Start-Sleep -Seconds 3
  $status = docker exec $ContainerName adb shell getprop sys.boot_completed 2>$null
  if ($status -and $status.Trim() -eq "1") {
    $booted = $true
    break
  }
  Write-Host -NoNewline "."
}

Write-Host ""
if ($booted) {
  Write-Host "🎉 Android 13 emulator is 100% ONLINE and READY!" -ForegroundColor Green
  Write-Host "ADB Address: localhost:5555" -ForegroundColor Cyan
  Write-Host "Next Step: Start stream bridge via 'python services/stream-server/stream_server.py'" -ForegroundColor Cyan
} else {
  Write-Host "⚠️ Android boot is still finalizing in background. Container is running." -ForegroundColor Yellow
}
