# 📱 Mobile Android Emulator

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Android](https://img.shields.io/badge/Android-13.0%20(API%2033)-3DDC84?logo=android&logoColor=white)](https://developer.android.com/)
[![Docker](https://img.shields.io/badge/Docker-KVM%20Accelerated-2496ED?logo=docker&logoColor=white)](https://www.docker.com/)
[![WebSocket](https://img.shields.io/badge/Streaming-60%20FPS%20Canvas-010101?logo=html5&logoColor=white)](https://html.spec.whatwg.org/)
[![Academic Paper](https://img.shields.io/badge/Academic-IEEE%20Format-blue)](docs/paper.tex)

A high-performance, cloud-native Android 13 virtualization sandbox streaming directly into modern web browsers at **60 FPS** with **sub-30ms touch latency**, zero visual flickering, and zero desktop window chrome.

---

## 🌟 Key Highlights

- **Pure Borderless Viewport**: Eliminates simulated plastic bezels, artificial notches, desktop wallpapers, and VNC sidebars.
- **Hardware-Accelerated Frame Extraction**: Captures the exact Android framebuffer via an optimized `ffmpeg` X11 crop pipeline inside the container.
- **Double-Buffered Canvas Rendering**: Uses HTML5 `<canvas />` and `createImageBitmap()` to guarantee zero-flicker frame blitting.
- **Direct Web-to-ADB File Transfer**: Upload and install real-world `.apk` binaries up to 1GB with live streaming progress, automated ADB installation, and instant monkey launch.
- **Desktop Companion App**: Electron runner with automated Docker daemon diagnostics, KVM verification, and 1-click container management.
- **Interactive Setup Walkthrough**: Embedded in-app modal with copy-to-clipboard commands for Windows (PowerShell/WSL2) and Linux.
- **Formal Academic Documentation**: Complete IEEEtran LaTeX paper (`docs/paper.tex`) with performance benchmarks and bibliography for practice exam submissions.

---

## 🏗️ Architecture Overview

```
[ Host Machine (WSL2 / KVM) ]
            │
            ▼
[ Docker: budtmo/docker-android:emulator_13.0 ]
  ├── QEMU-KVM (Android 13 64-bit API 33)
  ├── SurfaceFlinger -> X11 (:0.0)
  └── ADB Server (Port 5555)
            │
            ▼ (Cropped 324x576 MJPEG stream)
[ Python Stream Bridge: stream_server.py (Port 8008) ]
  ├── WebSocket Binary Streamer (/ws/stream)
  └── Streaming APK Installer (/api/upload-apk)
            │
            ▼ (Binary WebSocket Frames)
[ Web Client: HTML5 Canvas ]
  ├── Double-Buffered createImageBitmap Blitter (<1ms)
  └── Normalized Touch & Gesture Forwarder
```

---

## 🚀 Quickstart Guide

### 1. Evaluator 1-Click Quick Start (Fastest)

**Windows (PowerShell):**
```powershell
git clone https://github.com/ciobdev/mobile-android-emulator.git; cd mobile-android-emulator; .\start.ps1
```
*(Or simply double-click `start-emulator.bat` after cloning).*

**Linux / macOS:**
```bash
git clone https://github.com/ciobdev/mobile-android-emulator.git && cd mobile-android-emulator && chmod +x start.sh && ./start.sh
```

---

### 2. Manual Container Launch
If you prefer running Docker commands manually:
```powershell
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
```

### 2. Start the Hardware Stream Bridge
```powershell
pip install -r services/stream-server/requirements.txt
python services/stream-server/stream_server.py
```

### 3. Start the Web Application
```powershell
cd services/web-app
npm install
npm run dev
```
Open **`http://localhost:5173`** in your browser to interact with the Android emulator.

### 4. (Optional) Run the Desktop Companion App
```powershell
cd services/desktop-app
npm install
npm start
```

---

## 🎓 Academic Documentation

The complete academic paper is located in [`docs/paper.tex`](docs/paper.tex) formatted in standard IEEE conference style. It details:
- Hypervisor and KVM hardware virtualization architecture.
- Real-time framebuffer extraction and latency metrics.
- Benchmark comparison against traditional VNC and polling screencap implementations.
- Reference bibliography in [`docs/references.bib`](docs/references.bib).

To compile the paper to PDF:
```bash
cd docs
pdflatex paper.tex
bibtex paper
pdflatex paper.tex
pdflatex paper.tex
```

---

## 📜 License
This project is open-source under the [MIT License](LICENSE).
Copyright (c) 2026 Ciobanu Robert Valentino.
