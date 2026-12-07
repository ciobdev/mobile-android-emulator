# Matrix Runner GitHub import API

Dedicated Cloudflare Worker on the existing Matrix Runner host, limited to
`/api/github/*`. The current assets-only deployment and Cloudflare Worker stay intact.
The higher-priority route can be removed independently if needed.

## Configure

1. Register a **GitHub App**, separate from the GitHub OAuth sign-in app. Start
   owner-only for the pilot, disable webhook, and grant repository **Contents: read**
   and **Actions: read** (Metadata: read is automatic). No write scopes; no user or
   organization permissions. A personal account owner can authorize all repositories
   in GitHub or restrict the installation to selected repositories.
2. Set `GITHUB_APP_SLUG` and `GITHUB_APP_CLIENT_ID` in the Worker. Generate a dedicated
   private key and store it as Worker secret `GITHUB_APP_PRIVATE_KEY`. Convert the
   GitHub-generated RSA PEM to PKCS#8 in a controlled local environment before saving:
   `openssl pkcs8 -topk8 -nocrypt -in input.pem -out output.pem`.
   Never put a PEM, an installation token, or an OAuth credential in Git, chat or the browser.
3. Deploy the independent Worker with Wrangler configuration in this directory.
   Leave the existing static Pipeline settings unchanged. For staging use a separately
   configured test route and test-only Firebase project/App rather than exposing the
   production credentials.
4. Sign in, verify e-mail, link GitHub, and follow the installation link. Choose all
   repositories or explicitly select a smaller set, then return to the account page;
   verify the list, release APKs, Actions artifacts,
   removal of access after uninstall, and isolation from a second account.
5. The Actions ZIP inspection option requires the operator to allowlist exact artifact
   storage hosts in `GITHUB_ARTIFACT_HOSTS` only after independently validating the
   provider. No wildcard hosts. Without this setting, the metadata still works and
   the UI directs users to the original GitHub workflow to inspect/download archives.

## Boundaries

- Verify Firebase signature, issuer, audience, freshness, email and GitHub identity.
  Resolve installation from the signed-in GitHub user's stable ID, never trust an
  installation ID or repository string submitted by the browser for private access.
- Personal account installations only: include public and private repositories
  actually authorized by GitHub, including future repositories when all access is
  granted. No organization/team repositories. Paginate repository metadata with a
  short-lived installation token; release and Actions reads use a one-repository token.
- No repository code, archives, or credentials are hosted by Matrix Runner. Releases
  and Actions assets download through GitHub under the visitor's GitHub access. An
  Actions artifact archive is not an APK; don't run or extract anything automatically.
- Public Actions metadata uses GitHub's unauthenticated API, only after Matrix Runner
  sign-in; access to a GitHub download may still require the user's GitHub session.

Official docs: [Firebase token verification](https://firebase.google.com/docs/auth/admin/verify-id-tokens),
[GitHub installations](https://docs.github.com/en/rest/apps/installations),
[GitHub installation tokens](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app),
[Cloudflare route precedence](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/).
