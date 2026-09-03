import os
import asyncio
import json
import logging
from aiohttp import web

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("android-stream-bridge")

CONTAINER_CANDIDATES = ["mobile-android-sdk", "matrixrunner-android-sdk"]
ACTIVE_CONTAINER = "mobile-android-sdk"

connected_clients = set()
background_tasks = set()
latest_jpeg_frame = None

def _schedule_background_task(coro):
    task = asyncio.create_task(coro)
    background_tasks.add(task)
    task.add_done_callback(background_tasks.discard)
    return task

async def get_active_container():
    global ACTIVE_CONTAINER
    for name in CONTAINER_CANDIDATES:
        try:
            proc = await asyncio.create_subprocess_exec(
                "docker", "inspect", "-f", "{{.State.Running}}", name,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.DEVNULL
            )
            out, _ = await proc.communicate()
            if out.decode().strip() == "true":
                ACTIVE_CONTAINER = name
                return name
        except Exception:
            pass
    return ACTIVE_CONTAINER

async def execute_adb_async(args):
    try:
        container = await get_active_container()
        proc = await asyncio.create_subprocess_exec(
            "docker", "exec", container, "adb", "shell", *args,
            stdout=asyncio.subprocess.DEVNULL,
            stderr=asyncio.subprocess.DEVNULL
        )
        await proc.wait()
    except Exception:
        logger.exception("Async ADB command failed")

CROP_VIDEO_SIZE = os.environ.get("CROP_VIDEO_SIZE", "324x576")
CROP_OFFSET = os.environ.get("CROP_OFFSET", "143,158")
STREAM_FPS = os.environ.get("STREAM_FPS", "60")

async def continuous_x11_streamer():
    global latest_jpeg_frame
    logger.info("Starting ultra-fast hardware Android stream pipeline at %s FPS...", STREAM_FPS)

    while True:
        try:
            container = await get_active_container()
            proc = await asyncio.create_subprocess_exec(
                "docker", "exec", container,
                "ffmpeg", "-f", "x11grab", "-framerate", STREAM_FPS, "-video_size", CROP_VIDEO_SIZE, "-i", f":0.0+{CROP_OFFSET}",
                "-f", "image2pipe", "-vcodec", "mjpeg", "-q:v", "4", "-",
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.DEVNULL
            )

            buffer = bytearray()
            while True:
                chunk = await proc.stdout.read(65536)
                if not chunk:
                    break
                buffer.extend(chunk)

                while True:
                    start = buffer.find(b"\xff\xd8")
                    if start == -1:
                        buffer.clear()
                        break
                    end = buffer.find(b"\xff\xd9", start + 2)
                    if end == -1:
                        if start > 0:
                            del buffer[:start]
                        break

                    jpeg_bytes = bytes(buffer[start:end + 2])
                    del buffer[:end + 2]
                    latest_jpeg_frame = jpeg_bytes

                    for ws in list(connected_clients):
                        if not ws.closed:
                            try:
                                await ws.send_bytes(jpeg_bytes)
                            except Exception:
                                pass
            await proc.wait()
        except asyncio.CancelledError:
            break
        except Exception:
            await asyncio.sleep(0.5)

async def screencap_handler(_):
    global latest_jpeg_frame
    if latest_jpeg_frame:
        return web.Response(body=latest_jpeg_frame, content_type="image/jpeg", headers={"Access-Control-Allow-Origin": "*"})
    return web.Response(status=503, text="Live screencap warming up...", headers={"Access-Control-Allow-Origin": "*"})

async def mjpeg_handler(request):
    response = web.StreamResponse(
        status=200,
        reason='OK',
        headers={
            'Content-Type': 'multipart/x-mixed-replace; boundary=frame',
            'Cache-Control': 'no-cache',
            'Connection': 'close',
            'Access-Control-Allow-Origin': '*'
        }
    )
    await response.prepare(request)

    try:
        while True:
            if latest_jpeg_frame:
                await response.write(
                    b'--frame\r\n'
                    b'Content-Type: image/jpeg\r\n\r\n' + latest_jpeg_frame + b'\r\n'
                )
            await asyncio.sleep(0.033)
    except asyncio.CancelledError:
        pass
    except Exception:
        logger.exception("Error in MJPEG stream")
    return response

async def upload_apk_handler(request):
    reader = await request.multipart()
    field = await reader.next()
    if not field:
        return web.json_response({"error": "No file field"}, status=400, headers={"Access-Control-Allow-Origin": "*"})

    filename = getattr(field, 'filename', 'uploaded_app.apk') or 'uploaded_app.apk'
    logger.info("Streaming APK '%s' into emulator container...", filename)

    try:
        container = await get_active_container()
        proc = await asyncio.create_subprocess_exec(
            "docker", "exec", "-i", container, "tee", "/tmp/uploaded_app.apk",
            stdin=asyncio.subprocess.PIPE,
            stdout=asyncio.subprocess.DEVNULL,
            stderr=asyncio.subprocess.DEVNULL
        )
        while True:
            chunk = await field.read_chunk()
            if not chunk:
                break
            proc.stdin.write(chunk)
            await proc.stdin.drain()
        proc.stdin.close()
        await proc.wait()

        inst_proc = await asyncio.create_subprocess_exec(
            "docker", "exec", container, "adb", "install", "-r", "-g", "/tmp/uploaded_app.apk",
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE
        )
        stdout, stderr = await inst_proc.communicate()
        raw_out = stdout.decode().strip()
        raw_err = stderr.decode().strip()
        inst_log = f"{raw_out} {raw_err}".strip()
        logger.info("ADB install result (exit %s): %s", inst_proc.returncode, inst_log)

        if inst_proc.returncode != 0 or "Success" not in inst_log or "Failure" in inst_log:
            err_msg = inst_log
            if "INSTALL_FAILED_NO_MATCHING_ABIS" in inst_log:
                err_msg = (
                    "INSTALL_FAILED_NO_MATCHING_ABIS: This APK only contains ARM native libraries (arm64-v8a/armeabi-v7a). "
                    "The x86_64 emulator requires an x86_64 or universal APK package."
                )
            elif "INSTALL_FAILED_ALREADY_EXISTS" in inst_log:
                err_msg = "Package already exists. Use -r flag or uninstall the old version first."
            elif "INSTALL_PARSE_FAILED" in inst_log:
                err_msg = f"Corrupted or invalid APK: {inst_log}"

            logger.warning("APK installation failed: %s", err_msg)
            return web.json_response({
                "success": False,
                "error": err_msg,
                "raw_output": inst_log
            }, status=400, headers={"Access-Control-Allow-Origin": "*"})

        # Fetch third-party packages to find newly installed package
        pm_proc = await asyncio.create_subprocess_exec(
            "docker", "exec", container, "adb", "shell", "pm", "list", "packages", "-3",
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE
        )
        pm_out, _ = await pm_proc.communicate()
        pkgs = [p.replace("package:", "").strip() for p in pm_out.decode().splitlines() if p.strip()]

        launched_pkg = pkgs[-1] if pkgs else None
        if launched_pkg:
            safe_pkg = "".join(c for c in launched_pkg if c.isalnum() or c in "._")
            if safe_pkg:
                await asyncio.create_subprocess_exec(
                    "docker", "exec", container, "adb", "shell", "monkey", "-p", safe_pkg, "-c", "android.intent.category.LAUNCHER", "1",
                    stdout=asyncio.subprocess.DEVNULL,
                    stderr=asyncio.subprocess.DEVNULL
                )

        return web.json_response({
            "success": True,
            "message": f"Successfully installed and launched {filename} via ADB.",
            "installed_packages": pkgs,
            "launched_package": launched_pkg,
            "raw_output": inst_log
        }, headers={"Access-Control-Allow-Origin": "*"})
    except Exception as e:
        logger.exception("Failed to install uploaded APK")
        return web.json_response({"success": False, "error": str(e)}, status=500, headers={"Access-Control-Allow-Origin": "*"})

async def ws_handler(request):
    ws = web.WebSocketResponse()
    await ws.prepare(request)
    connected_clients.add(ws)
    logger.info("Client connected to Android stream socket.")

    if latest_jpeg_frame:
        try:
            await ws.send_bytes(latest_jpeg_frame)
        except Exception:
            pass

    try:
        async for msg in ws:
            if msg.type == web.WSMsgType.TEXT:
                data = json.loads(msg.data)
                action = data.get("action")
                if action == "touch":
                    x = str(int(data.get("x", 0)))
                    y = str(int(data.get("y", 0)))
                    _schedule_background_task(execute_adb_async(["input", "tap", x, y]))
                elif action == "key":
                    keycode = str(int(data.get("keycode", 3)))
                    _schedule_background_task(execute_adb_async(["input", "keyevent", keycode]))
                elif action == "swipe":
                    x1 = str(int(data.get("x1", 0)))
                    y1 = str(int(data.get("y1", 0)))
                    x2 = str(int(data.get("x2", 0)))
                    y2 = str(int(data.get("y2", 0)))
                    dur = str(int(data.get("duration", 300)))
                    _schedule_background_task(execute_adb_async(["input", "swipe", x1, y1, x2, y2, dur]))
                elif action == "text":
                    raw_text = str(data.get("text", "")).replace(" ", "%s")
                    _schedule_background_task(execute_adb_async(["input", "text", raw_text]))
            elif msg.type == web.WSMsgType.ERROR:
                logger.warning("WebSocket closed with exception: %s", ws.exception())
    finally:
        connected_clients.discard(ws)
        logger.info("Client disconnected from Android stream socket.")
    return ws

async def get_packages_handler(_):
    try:
        container = await get_active_container()
        proc = await asyncio.create_subprocess_exec(
            "docker", "exec", container, "adb", "shell", "pm", "list", "packages", "-3",
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE
        )
        out, _ = await proc.communicate()
        raw_lines = [line.strip().replace("package:", "") for line in out.decode().splitlines() if line.strip().startswith("package:")]
        apps = []
        for pkg in raw_lines:
            short_name = pkg.split(".")[-1].capitalize()
            apps.append({
                "app_name": short_name,
                "package_name": pkg,
                "icon": "📱",
                "version": "Installed"
            })
        return web.json_response({"packages": apps}, headers={"Access-Control-Allow-Origin": "*"})
    except Exception as e:
        return web.json_response({"packages": [], "error": str(e)}, headers={"Access-Control-Allow-Origin": "*"})

async def launch_app_handler(request):
    try:
        data = await request.json()
        package_name = data.get("package")
        if not package_name:
            return web.json_response({"error": "Missing package"}, status=400, headers={"Access-Control-Allow-Origin": "*"})
        container = await get_active_container()
        proc = await asyncio.create_subprocess_exec(
            "docker", "exec", container, "adb", "shell", "monkey", "-p", package_name, "-c", "android.intent.category.LAUNCHER", "1",
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE
        )
        out, _ = await proc.communicate()
        return web.json_response({"status": "launched", "output": out.decode().strip()}, headers={"Access-Control-Allow-Origin": "*"})
    except Exception as e:
        return web.json_response({"error": str(e)}, status=500, headers={"Access-Control-Allow-Origin": "*"})

async def uninstall_apk_handler(request):
    try:
        data = await request.json()
        package_name = data.get("package")
        if not package_name:
            return web.json_response({"error": "Missing package"}, status=400, headers={"Access-Control-Allow-Origin": "*"})
        container = await get_active_container()
        proc = await asyncio.create_subprocess_exec(
            "docker", "exec", container, "adb", "shell", "pm", "uninstall", package_name,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE
        )
        out, _ = await proc.communicate()
        return web.json_response({"status": "uninstalled", "output": out.decode().strip()}, headers={"Access-Control-Allow-Origin": "*"})
    except Exception as e:
        return web.json_response({"error": str(e)}, status=500, headers={"Access-Control-Allow-Origin": "*"})

async def health_check(_):
    container = await get_active_container()
    return web.json_response({
        "status": "ONLINE",
        "android_sdk": "API 33 (Android 13.0)",
        "active_container": container,
        "resolution": "1080x1920 Pure Display (30-60 FPS)"
    }, headers={"Access-Control-Allow-Origin": "*"})

async def on_startup(app_instance):
    _schedule_background_task(continuous_x11_streamer())

async def options_handler(_):
    return web.Response(headers={
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
        "Access-Control-Allow-Headers": "*"
    })

app = web.Application(client_max_size=1024 * 1024 * 1024)
app.on_startup.append(on_startup)
app.router.add_get("/ws/stream", ws_handler)
app.router.add_get("/stream.mjpeg", mjpeg_handler)
app.router.add_get("/screencap.png", screencap_handler)
app.router.add_get("/screencap.jpg", screencap_handler)
app.router.add_post("/api/upload-apk", upload_apk_handler)
app.router.add_options("/api/upload-apk", options_handler)
app.router.add_get("/api/packages", get_packages_handler)
app.router.add_options("/api/packages", options_handler)
app.router.add_post("/api/launch-app", launch_app_handler)
app.router.add_options("/api/launch-app", options_handler)
app.router.add_post("/api/uninstall-apk", uninstall_apk_handler)
app.router.add_options("/api/uninstall-apk", options_handler)
app.router.add_get("/health", health_check)

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8008))
    web.run_app(app, host="0.0.0.0", port=port)
