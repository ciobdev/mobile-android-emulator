# Matrix Runner / Firebase Spark

Use a dedicated Firebase project, not the existing ThriveSolution project. Keep Spark,
no Cloud Billing, Analytics, phone, Anonymous, MFA, email links or Extensions. Register
a web app and place its public SDK config in firebase-config.mjs; never place service
account or SMTP credentials there. Add mobile-emulator.thrivesolution.ro under
Authentication Authorized Domains. Enable Google and email/password, set Matrix Runner
as public name, confirm dedicated project OAuth consent and actual support address.
Leave the Firebase-managed account action URL in place for verification/reset.

Create the default Firestore Standard Native database in an EU region where supported.
Start locked, then deploy firestore.rules exclusively to the dedicated project. The
contact document is created only after separate positive consent by a verified user
and contains signed identity email, server timestamp and consent version. Users cannot
list records or read/write another UID's. Withdrawing deletes the document; deleting
the account deletes it first, then deletes the Firebase Auth user, after recent login.
No anonymous collection, runner, processing backend or automatic outreach.

Before enabling real accounts confirm operator, monitored privacy contact and published
retention/access handling. Verify Google, signup, verification, reset, consent, withdrawal
and account deletion on controlled accounts. Check privacy policy against actual services.
Keep Firebase CLI config/rules, tests and docs outside the public asset manifest.
CSP: permit gstatic pinned SDK, identitytoolkit.googleapis.com, securetoken.googleapis.com,
firestore.googleapis.com and dedicated auth iframe host. COOP same-origin-allow-popups.

Spark documented quotas: 1 GiB, 50k reads/day, 20k writes/day and 20k deletes/day for one
eligible Firestore database/project. Firebase Auth: 1000 verification emails/day and
150 password reset emails/day. Official sources:
https://firebase.google.com/docs/firestore/quotas
https://firebase.google.com/docs/auth/limits
