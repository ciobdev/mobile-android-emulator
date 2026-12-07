# Firebase Authentication drafts

Use Matrix Runner's dedicated project only. Name: Matrix Runner. Set only a monitored,
verified Reply-To. Keep the Firebase-managed sender and secure handler if necessary.
Do not change any shared ThriveSolution templates or DNS.

- Email verification: „Confirmă adresa de e-mail pentru Matrix Runner”.
- Password reset: „Resetează parola contului Matrix Runner”. HTML draft in password-reset.html if verified on a test account; else use plain branded text and %LINK%.
- Email address change: „S-a schimbat adresa contului tău Matrix Runner”. Keep the managed revert link; change is not offered in this beta.
- Multi-factor enrollment: „A fost configurată o metodă suplimentară de verificare pentru Matrix Runner”. Disabled; keep managed security flow if introduced.
- Authentication (email link): „Link de autentificare pentru Matrix Runner”. Disabled; no passwordless flow requested.

Firebase's built-in templates offer sender/subject customization, with body editing
only for the password reset email. Don't promise logos in locked bodies. For password
reset test that the template accepts the image and receives a functional one-time link;
retain text branding when images are blocked. No reporting pixels. Authentication mail
is separate from contact consent. No automated marketing mail is configured.
https://support.google.com/firebase/answer/7000714?hl=en

## RO / EN handoff

The Matrix Runner Firebase console previously rejected template saves. Nothing here
changes the live sender or messages. Keep the Firebase defaults until a save and
delivery are verified; this does not need a billing upgrade to keep working.

| Event | RO subject | EN subject | Required behavior |
| --- | --- | --- | --- |
| Verify e-mail | Confirmă adresa pentru Matrix Runner | Verify your email for Matrix Runner | Verify the address using the original Firebase action link. |
| Reset password | Resetează parola Matrix Runner | Reset your Matrix Runner password | See [Romanian HTML](password-reset.html) and [English HTML](password-reset-en.html); keep the one-time link in the body. |
| E-mail change | Adresa Matrix Runner a fost schimbată | Your Matrix Runner email was changed | Keep Firebase's managed recovery link, if the provider offers one. |
| MFA enrollment | O metodă de verificare a fost adăugată | A verification method was added | Draft for a future enabled feature; do not imply MFA is active. |
| Passwordless sign-in | Link de autentificare Matrix Runner | Your Matrix Runner sign-in link | Draft for a future enabled feature; do not imply passwordless login is active. |

The browser asks Firebase for the current RO/EN locale. Before activation, use a
disposable verified inbox for each language and check logo fallback, expiry, link
destination, and disabled/locked settings. Linking Google or GitHub to an existing
account must not send a marketing email or change a contact preference.

### Copy for future custom delivery

Use the Firebase-generated action URL for the specific event; do not reuse a reset
link for another action. This copy is a draft for systems supporting a custom body.

- **Verification (RO):** Confirmă această adresă pentru a termina configurarea contului Matrix Runner. Dacă nu ai solicitat confirmarea, ignoră mesajul.
- **Verification (EN):** Verify this address to finish setting up your Matrix Runner account. If you did not request verification, ignore this email.
- **E-mail change (RO):** Adresa asociată contului tău Matrix Runner a fost schimbată. Dacă nu ai făcut tu schimbarea, folosește linkul de recuperare oferit de Firebase.
- **E-mail change (EN):** The email on your Matrix Runner account changed. If that was not you, use the recovery link provided by Firebase.
- **MFA (RO):** O metodă suplimentară de verificare a fost adăugată contului tău. Dacă nu recunoști schimbarea, contactează suportul.
- **MFA (EN):** A new verification method was added to your account. If you do not recognize this change, contact support.
- **Passwordless (RO):** Folosește linkul unic ca să te conectezi la Matrix Runner. Dacă nu l-ai cerut, ignoră mesajul.
- **Passwordless (EN):** Use the one-time link to sign in to Matrix Runner. If you did not request it, ignore this email.
