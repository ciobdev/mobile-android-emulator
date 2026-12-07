import { firebaseConfig } from './firebase-config.mjs';
const $ = id => document.getElementById(id);
const show = (id, value) => { if ($(id)) $(id).hidden = !value; };
const report = (message, id = 'auth-status') => { if ($(id)) $(id).textContent = message; };
const controls = root => Array.from($(root)?.querySelectorAll('button,input,textarea') ?? []);
const guestControls = controls('auth-guest');
const consentControls = controls('verified-only');
const disable = (nodes, value) => nodes.forEach(node => { node.disabled = value; });
const version = 'matrix-runner-contact-v1';
const emailVerification = 'Confirmă adresa din mesajul primit înainte de a te înscrie pentru noutăți.';
const loginAgain = 'Ieși din cont, autentifică-te din nou și reîncearcă ștergerea.';
const errors = {
  'auth/invalid-email': 'Verifică adresa de e-mail.',
  'auth/invalid-credential': 'Nu am putut confirma adresa și parola.',
  'auth/wrong-password': 'Nu am putut confirma adresa și parola.',
  'auth/user-not-found': 'Nu am putut confirma adresa și parola.',
  'auth/email-already-in-use': 'Nu am putut crea contul. Încearcă autentificarea sau resetarea parolei.',
  'auth/account-exists-with-different-credential': 'Folosește metoda cu care ai intrat prima dată.',
  'auth/weak-password': 'Alege o parolă mai puternică.',
  'auth/password-does-not-meet-requirements': 'Parola nu îndeplinește cerințele de securitate.',
  'auth/too-many-requests': 'Prea multe încercări. Încearcă mai târziu.',
  'auth/popup-blocked': 'Browserul a blocat fereastra Google. Permite ferestrele pop-up sau folosește adresa și parola.',
  'auth/popup-closed-by-user': 'Autentificarea cu Google a fost închisă.',
  'auth/unauthorized-domain': 'Autentificarea Google nu este încă disponibilă la această adresă.',
  'auth/operation-not-allowed': 'Această metodă de autentificare nu este încă disponibilă.',
  'auth/requires-recent-login': loginAgain,
  'permission-denied': 'Nu am putut confirma accesul. Reîmprospătează verificarea adresei și reîncearcă.',
};
async function boot() {
  if (!$('auth-guest')) return;
  for (const id of ['email-sign-in','email-sign-up','password-reset','contact-form']) {
    $(id)?.addEventListener('submit', event => event.preventDefault());
  }
  disable(guestControls, true);
  disable(consentControls, true);
  show('auth-guest', false);
  show('auth-user', false);
  const c = firebaseConfig;
  if (!['apiKey','authDomain','projectId','appId'].every(k => typeof c?.[k] === 'string' && c[k].trim())
      || c.projectId === 'thrivesolution-c8a82') {
    report('Conturile nu sunt încă disponibile. Pagina publică poate fi consultată în continuare.');
    return;
  }
  const sdk = 'https://www.gstatic.com/firebasejs/13.4.0';
  const [appApi, a, dbApi] = await Promise.all(['app','auth','firestore'].map(name => import(`${sdk}/firebase-${name}.js`)));
  const app = appApi.initializeApp(c);
  const auth = a.getAuth(app);
  auth.languageCode = 'ro';
  await a.setPersistence(auth, a.browserSessionPersistence);
  const db = dbApi.getFirestore(app);
  const ref = user => dbApi.doc(db, 'matrixRunnerContact', user.uid);
  const isCurrent = user => auth.currentUser?.uid === user?.uid;
  const settings = { url: `${location.origin}/#account`, handleCodeInApp: false };
  let renderId = 0;
  let busy = false;
  function setConsent(saved, exists = saved) {
    const checkbox = $('contact-form')?.elements.namedItem('consent');
    if (checkbox) checkbox.checked = saved;
    show('withdraw-consent', exists);
    report(saved ? 'Ai ales să primești noutăți despre Matrix Runner.' : 'Nu primești noutăți fără să alegi explicit acest lucru.', 'consent-state');
  }
  async function renderUser(user) {
    const render = ++renderId;
    show('auth-guest', !user);
    show('auth-user', !!user);
    show('verified-only', !!user?.emailVerified);
    for (const id of ['resend-verification','refresh-verification']) show(id, !!user && !user.emailVerified);
    report(user?.email ?? '', 'account-email');
    report('', 'contact-status');
    setConsent(false);
    if (!user) return;
    if (!user.emailVerified) return report(emailVerification);
    report('Ești conectat. Matrix Runner este în dezvoltare.');
    disable(consentControls, true);
    try {
      const row = await dbApi.getDocFromServer(ref(user));
      if (render === renderId && isCurrent(user)) {
        const data = row.data();
        setConsent(data?.email === user.email && data?.consentVersion === version, row.exists());
      }
    } catch (error) {
      if (render === renderId) report(errors[error.code] ?? 'Nu am putut verifica opțiunea salvată.', 'contact-status');
    } finally {
      if (render === renderId) disable(consentControls, false);
    }
  }
  function bind(id, event, task, contact = false) {
    $(id)?.addEventListener(event, async e => {
      e.preventDefault();
      if (busy) return;
      busy = true;
      const nodes = contact ? consentControls : guestControls;
      disable(nodes, true);
      try { await task(e.currentTarget); }
      catch (error) {
        report(errors[error.code] ?? 'Nu am putut finaliza această acțiune. Încearcă din nou.',
          contact ? 'contact-status' : 'auth-status');
      } finally { busy = false; disable(nodes, false); }
    });
  }
  const email = form => form.elements.namedItem('email').value.trim();
  const pass = form => form.elements.namedItem('password').value;
  bind('google-sign-in','click',() => a.signInWithPopup(auth, new a.GoogleAuthProvider()));
  bind('email-sign-in','submit',async form => {
    await a.signInWithEmailAndPassword(auth, email(form), pass(form));
    form.reset();
  });
  bind('email-sign-up','submit',async form => {
    const { user } = await a.createUserWithEmailAndPassword(auth, email(form), pass(form));
    form.reset();
    try {
      await a.sendEmailVerification(user, settings);
      report('Contul a fost creat. Deschide e-mailul trimis ca să confirmi adresa.');
    } catch {
      report('Contul a fost creat, dar e-mailul de confirmare nu a putut fi trimis. Încearcă retrimiterea.');
    }
  });
  bind('password-reset','submit',async form => {
    try { await a.sendPasswordResetEmail(auth, email(form), settings); }
    catch (error) { if (error.code !== 'auth/user-not-found') throw error; }
    form.reset();
    report('Dacă adresa are un cont, vei primi un link de resetare a parolei.');
  });
  bind('resend-verification','click',async () => {
    const user = auth.currentUser;
    if (!user || user.emailVerified) return;
    await a.sendEmailVerification(user, settings);
    report('E-mailul de confirmare a fost trimis.');
  });
  bind('refresh-verification','click',async () => {
    const user = auth.currentUser;
    if (!user) return;
    await a.reload(user);
    if (!isCurrent(user)) return;
    await a.getIdToken(user, true);
    await renderUser(user);
  });
  bind('sign-out','click',async () => { await a.signOut(auth); report('Ai ieșit din cont.'); });
  bind('contact-form','submit',async form => {
    const user = auth.currentUser;
    if (!user?.emailVerified || !user.email) return report(emailVerification, 'contact-status');
    if (!form.elements.namedItem('consent').checked) return report('Bifează că vrei să primești noutăți.', 'contact-status');
    await dbApi.setDoc(ref(user), {
      email: user.email, consent: true, consentVersion: version, consentedAt: dbApi.serverTimestamp(),
    });
    if (!isCurrent(user)) return;
    setConsent(true);
    report('Opțiunea a fost salvată. Te putem contacta despre Matrix Runner.', 'contact-status');
  }, true);
  bind('withdraw-consent','click',async () => {
    const user = auth.currentUser;
    if (!user) return;
    await dbApi.deleteDoc(ref(user));
    if (!isCurrent(user)) return;
    setConsent(false);
    report('Ți-ai retras acordul. Adresa a fost eliminată din lista de contact.', 'contact-status');
  }, true);
  bind('delete-account','click',async () => {
    const user = auth.currentUser;
    if (!user || !window.confirm('Ștergi definitiv contul și înscrierea pentru noutăți?')) return;
    const token = await a.getIdTokenResult(user);
    const age = Date.now() - Date.parse(token.authTime);
    if (!Number.isFinite(age) || age > 240000) return report(loginAgain);
    await dbApi.deleteDoc(ref(user));
    try { await a.deleteUser(user); report('Contul și înscrierea pentru noutăți au fost șterse.'); }
    catch (error) {
      setConsent(false);
      report(`Înscrierea pentru noutăți a fost ștearsă. ${errors[error.code] ?? 'Contul nu a putut fi șters; încearcă din nou.'}`);
    }
  });
  a.onAuthStateChanged(auth, user => { report(''); void renderUser(user); });
  await auth.authStateReady();
  disable(guestControls, false);
}
void boot().catch(() => {
  disable(guestControls, true);
  report('Autentificarea este temporar indisponibilă.');
});
