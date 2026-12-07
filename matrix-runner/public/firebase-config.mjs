// Firebase Web SDK identifiers are public; Firestore Security Rules enforce data access.
// This account surface is intentionally disabled on third-party or temporary preview hostnames.
export const firebaseConfig = globalThis.location?.origin === 'https://mobile-emulator.thrivesolution.ro'
  ? Object.freeze({
  "apiKey": "AIzaSyC8DPmi07oydYMOtEM2pikUtPNTakvqQ5I",
  "authDomain": "matrix-runner.firebaseapp.com",
  "projectId": "matrix-runner",
    "githubSignInEnabled": true,
  "messagingSenderId": "1050658574139",
  "appId": "1:1050658574139:web:135332ec6c75afe1d0f11e"
})
  : null;
