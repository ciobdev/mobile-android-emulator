#!/usr/bin/env bash
# ==============================================================================
# Mobile Android Emulator - Automated 1-Click Starter Script (Linux / macOS)
# ==============================================================================
set -e

echo -e "\033[1;36m==========================================================\033[0m"
echo -e "\033[1;36m   MOBILE ANDROID EMULATOR - EVALUATOR QUICK START\033[0m"
echo -e "\033[1;36m==========================================================\033[0m"

# 1. Check Docker
echo -e "\033[1;33m[1/4] Checking Docker daemon...\033[0m"
if ! docker info >/dev/null 2>&1; then
    echo -e "\033[1;31m[ERROR] Docker is not running. Please start Docker and re-run.\033[0m"
    exit 1
fi
echo -e "\033[1;32m      Docker is running.\033[0m"

# 2. Check / start container
echo -e "\033[1;33m[2/4] Checking Android 13 container (mobile-android-sdk)...\033[0m"
if [ "$(docker inspect -f '{{.State.Running}}' mobile-android-sdk 2>/dev/null)" = "true" ]; then
    echo -e "\033[1;32m      Container 'mobile-android-sdk' is already running.\033[0m"
else
    if docker ps -a -q -f name=mobile-android-sdk | grep -q .; then
        echo -e "\033[1;36m      Starting existing 'mobile-android-sdk' container...\033[0m"
        docker start mobile-android-sdk >/dev/null
    else
        echo -e "\033[1;36m      Starting new Android 13 container with /dev/kvm...\033[0m"
        docker run -d \
            --name mobile-android-sdk \
            --privileged \
            --device /dev/kvm \
            -e DEVICE="Samsung Galaxy S10" \
            -e WEB_VNC="true" \
            -p 6080:6080 \
            -p 5555:5555 \
            -p 8000:8000 \
            budtmo/docker-android:emulator_13.0
    fi
fi

# 3. Wait for Boot
echo -e "\033[1;33m[3/4] Waiting for Android 13 boot completion...\033[0m"
for i in {1..60}; do
    BOOT=$(docker exec mobile-android-sdk adb shell getprop sys.boot_completed 2>/dev/null || true)
    if [ "${BOOT//[$'\t\r\n ']}" = "1" ]; then
        echo -e "\033[1;32m      Android 13 OS booted successfully!\033[0m"
        break
    fi
    echo -n "."
    sleep 2
done
echo ""

# 4. Install aiohttp & Run Stream Server
echo -e "\033[1;33m[4/4] Starting 60 FPS Hardware Stream Bridge on port 8008...\033[0m"
pip install --quiet aiohttp || true
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
python3 "$DIR/services/stream-server/stream_server.py"
