# Machine enrollment and APK inventory

## What exists
- `ciobdev/mobile-android-emulator`: local Android runtime, streaming bridge, browser viewport and Android-specific desktop companion. Use its own README to run it. Do not expose ADB, Docker, the APK upload endpoint or local IP addresses to the internet.
- `ciobdev/matrixrunner-desktop`: separate Matrix Runner Tauri desktop app. Local Docker diagnostics and container list; current pairing UI opens a web URL. No authenticated cloud enrollment or heartbeat. No public installers were present in Releases when checked.
- The public account's machine section has no simulated rows. It cannot manage a machine until the desktop integration provisions user-owned entries. It does not expose execution endpoints or a local runner.
- Public APK search reads GitHub Release metadata by tag. It never uploads, opens or runs APKs and does not read build artifacts, private repositories or arbitrary remote urls. A source tree or GitHub Actions artifact is not a release.

## Deliver pairing as a separate desktop + account change
1. Authenticated owner starts enrollment; generate a short-lived high-entropy single-use credential. Bind to the owner, rate limit redemption, and never print credentials in logs or store them in URLs.
2. Desktop redeems once over outbound HTTPS; keep its revocable device-scoped credential in OS credential storage and report only capabilities and heartbeat (no environment values, process list or private addresses).
3. Online/offline comes from last seen on an authenticated heartbeat, not user-editable flags. The owner can revoke a single device. Test replay, expiry, two accounts and revoked devices before enabling the UI.
4. Sign-in via GitHub is identity only. For private repositories, use a separate GitHub App installed on selected repos with permission only to read metadata/releases and optionally Actions artifacts. Keep installation credentials server-side. List artifacts by exact tag/commit with explicit download permissions.
5. Docker deployment is future work: allowlisted images or trusted repositories, secrets in a managed secret store, separate isolated runner, resource/time limits and least privilege. Do not copy private prototype code or run arbitrary public jobs.

## Low-fidelity UX decision
- Public: product and two source/setup links. No fake run dashboard.
- First sign-in: basics → how you found us → review and optional contact.
- Account: Machines / Profile / Preferences. On mobile a compact tab row; empty machines distinguish "not enrolled" from "offline". Public contact and source guide remain reachable without a session.
