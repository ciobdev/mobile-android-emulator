# Matrix Runner public preview

The site combines an illustrative Android viewport and multi-repository run-matrix concept. It does not expose a sandbox, an APK upload service, WebSocket streaming, or a Docker host. The original Android emulator source remains untouched, and no private source was imported.

## Local review

```sh
python3 -m http.server 4173 --directory public
```

Open http://localhost:4173. The placeholder Firebase configuration keeps all account and contact flows disabled. No Firebase libraries load until configured. Do not publish a live config until the private rules, applicant data handling and privacy contact are verified. No billing upgrade or analytics is needed.

## CI/CD

The Cloudflare Worker `matrix-runner` is connected to this repository with `master` as production branch, `matrix-runner` as root directory, and `matrix-runner/**` as build watch path. Preview deployments are disabled. The Worker uses a Cloudflare-managed build token; there is no deploy token stored in GitHub or in this repository.

For matching changes pushed to `master` (normally through a reviewed pull request), Workers Builds uses Node.js 22.22.1 and runs:

```sh
node --check public/auth.mjs && node --test tests/auth-fail-closed.mjs
npx --yes cf@1.0.0-rc.5 deploy ./public
```

A failing build step stops deployment. Deploy only the `public` directory, never the repository root or the emulator service. The build targets the dedicated Worker and does not change the apex or staging. After the first automatic release, verify HTTPS, home and policy pages, Firebase client initialization, and Google sign-in on `mobile-emulator.thrivesolution.ro`. In Cloudflare, compare the successful build and active version against the merged commit; the previous known-good version remains available for rollback.

For a local deploy dry run, run the same pinned CLI command with `--dry-run` from this directory. Avoid manual production uploads once the pipeline is verified.
