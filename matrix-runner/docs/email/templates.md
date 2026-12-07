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
