# Matrix Runner public preview

The site combines an illustrative Android viewport and multi-repository run-matrix concept. It does not expose a sandbox, an APK upload service, WebSocket streaming, or a Docker host. The original Android emulator source remains untouched, and no private source was imported.

## Local review

```sh
python3 -m http.server 4173 --directory public
```

Open http://localhost:4173. The placeholder Firebase configuration keeps all account and contact flows disabled. No Firebase libraries load until configured. Do not publish a live config until the private rules, applicant data handling and privacy contact are verified. No billing upgrade or analytics is needed.

## Deploy

Use the Cloudflare CLI, from this directory, with authorization for the dedicated `matrix-runner` Worker and `mobile-emulator.thrivesolution.ro` only. Preview the deployment first:

```sh
npx cf deploy ./public --dry-run
npx cf deploy ./public
```

Verify the hostname, HTTPS, home/legal/assets and that the deployment did not change apex, www or staging. Do not deploy the repository root.
