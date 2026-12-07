import { createTeamsUi } from './teams-ui.mjs';
import { createPendingProviderLink } from './pending-provider-link.mjs';
import { createPrivateGitHubUi } from './private-github-ui.mjs';
import { createReleaseBrowser } from './release-browser.mjs';
import { suggestOAuthName, linkedGitHubId, passwordsMatch } from './account-oauth.mjs';
import { createGitHubImport } from './github-import-ui.mjs';
import { firebaseConfig } from './firebase-config.mjs';
import { countryOptions, validPassword, profileValues, contactVersion } from './account-validation.mjs';

const $ = selector => document.querySelector(selector);
const state = name => $(`[data-${name}]`);
const formValue = (form, key) => form.elements.namedItem(key)?.value ?? '';
const language = new URLSearchParams(location.search).get('lang') === 'en' || document.documentElement.lang === 'en' ? 'en' : 'ro';
const t = (ro, en) => language === 'en' ? en : ro;
const show = (name, visible) => { if (state(name)) state(name).hidden = !visible; };
const report = (message = '', region = 'account-status') => { if (state(region)) state(region).textContent = message; };
const accountUrl = `${location.origin}/account.html?lang=${language}`;
const emailAction = { url: accountUrl, handleCodeInApp: false };
const passwordMessage = t(
  'Folosește 12–128 de caractere, cu literă mică, literă mare, cifră și simbol.',
  'Use 12–128 characters, with a lowercase letter, uppercase letter, digit and symbol.'
);
const unverified = t('Confirmă adresa de e-mail înainte de a continua.', 'Verify your email address to continue.');
const recentLogin = t('Deconectează-te, conectează-te din nou și reîncearcă imediat.', 'Sign out, sign in again and retry immediately.');
const messages = {
  'auth/invalid-email': t('Verifică adresa de e-mail.', 'Check the email address.'),
  'auth/invalid-credential': t('Nu putem confirma adresa și parola.', 'We could not confirm the email and password.'),
  'auth/user-not-found': t('Nu putem confirma adresa și parola.', 'We could not confirm the email and password.'),
  'auth/wrong-password': t('Nu putem confirma adresa și parola.', 'We could not confirm the email and password.'),
  'auth/weak-password': passwordMessage,
  'auth/password-does-not-meet-requirements': passwordMessage,
  'auth/too-many-requests': t('Prea multe încercări. Revino mai târziu.', 'Too many attempts. Try again later.'),
  'auth/popup-blocked': t('Permite ferestrele pop-up sau conectează-te cu e-mailul.', 'Allow pop-ups or use email to sign in.'),
  'auth/popup-closed-by-user': t('Autentificarea nu a fost finalizată.', 'Sign-in was not completed.'),
  'auth/account-exists-with-different-credential': t('Adresa are deja un cont. Intră cu Google sau cu e-mail și parolă, apoi mergi la Securitate → Conectează GitHub.', 'This email already has an account. Sign in with Google or email and password, then go to Security → Connect GitHub.'),
  'auth/credential-already-in-use': t('Metoda aceasta este legată de alt cont Matrix Runner.', 'This sign-in method is connected to another Matrix Runner account.'),
  'auth/email-already-in-use': t('Acea adresă este deja folosită de alt cont. Nu am mutat date între conturi.', 'That email is already in use by another account. No account data was moved.'),
  'auth/provider-already-linked': t('Metoda este deja conectată.', 'That sign-in method is already connected.'),
  'auth/operation-not-allowed': t('Această metodă de autentificare nu este încă disponibilă.', 'This sign-in method is not yet available.'),
  'auth/requires-recent-login': recentLogin,
  'permission-denied': t('Nu putem confirma accesul la cont.', 'We could not verify access to this account.'),
};
const fallback = t('Acțiunea nu a putut fi finalizată. Reîncearcă.', 'The action could not be completed. Try again.');

async function boot() {
  const guest = state('account-guest');
  if (!guest) return;
  const releases = createReleaseBrowser(state('release-browser'), language);
  const profileForm = state('profile-form');
  const contactForm = state('contact-form');
  const isConfigured = firebaseConfig?.projectId === 'matrix-runner' && ['apiKey','authDomain','appId']
    .every(key => typeof firebaseConfig[key] === 'string' && firebaseConfig[key].trim());
  for (const form of ['#email-sign-in', '#email-sign-up', '#password-reset', '[data-profile-form]', '[data-contact-form]']) {
    $(form)?.addEventListener('submit', event => event.preventDefault());
  }
  show('account-guest', false);
  show('account-user', false);
  if (!isConfigured) {
    report(t('Conturile nu sunt încă disponibile aici.', 'Accounts are not available here yet.'));
    return;
  }

  const sdk = 'https://www.gstatic.com/firebasejs/13.4.0';
  const [appApi, a, dbApi] = await Promise.all(['app','auth','firestore'].map(name => import(`${sdk}/firebase-${name}.js`)));
  const app = appApi.initializeApp(firebaseConfig);
  const auth = a.getAuth(app);
  auth.languageCode = language;
  await a.setPersistence(auth, a.browserSessionPersistence);
  const db = dbApi.getFirestore(app);
  const github = firebaseConfig.githubSignInEnabled === true;
  if ($('#github-sign-in')) $('#github-sign-in').hidden = !github;
  const githubImport = createGitHubImport({ section: state('github-import'), enabled: github, language, onSelect: releases.selectRepository });

  const pendingLink = createPendingProviderLink();
  let busy = false;
  let generation = 0;
  let profile = null;
  let profileLoaded = false;
  let consentLoaded = false;
  let editing = false;
  let suggestion = null;
  const editedNames = new Set();
  for (const key of ['givenName','familyName']) {
    profileForm?.elements.namedItem(key)?.addEventListener('input', () => editedNames.add(key));
  }
  const current = user => !!user && auth.currentUser?.uid === user.uid;
  const privateGitHub = createPrivateGitHubUi(state('private-github'), {
    language, isCurrent: current, getToken: (user, force) => a.getIdToken(user, force),
  });
  const teamsUi=createTeamsUi($('#teams'),{sdk:dbApi,db,language,isCurrent:current});
  const profileRef = user => dbApi.doc(db, 'matrixRunnerProfiles', user.uid);
  const contactRef = user => dbApi.doc(db, 'matrixRunnerContact', user.uid);
  const machines = user => dbApi.collection(db, 'matrixRunnerUsers', user.uid, 'machines');
  const fetchMachines = (user, max = 50) => dbApi.getDocsFromServer(dbApi.query(machines(user), dbApi.limit(max)));
  const blankOption = profileForm?.elements.namedItem('phoneCountry');
  if (blankOption) {
    if (!blankOption.querySelector('option[value=""]')) {
      blankOption.append(new Option(t('Alege țara', 'Select country'), ''));
    }
    for (const item of countryOptions(language)) {
      if (![...blankOption.options].some(option => option.value === item.code)) {
        blankOption.append(new Option(`${item.name} (+${item.callingCode})`, item.code));
      }
    }
  }

  function applySuggestedName(user) {
    if (!profileLoaded || profile || !current(user)) return;
    const values = suggestOAuthName(user, suggestion?.uid === user.uid ? suggestion.info : null);
    for (const key of ['givenName','familyName']) {
      const field = profileForm?.elements.namedItem(key);
      if (field && !editedNames.has(key) && values[key]) field.value = values[key];
    }
  }

  function applyProfile() {
    if (!profileForm) return;
    for (const field of ['givenName','familyName','phone','phoneCountry','source']) {
      const input = profileForm.elements.namedItem(field);
      if (input) input.value = profile?.[field] ?? (field === 'phoneCountry' && language === 'ro' ? 'RO' : '');
    }
    const label = state('profile-name');
    if (label) label.textContent = profile ? `${profile.givenName} ${profile.familyName}` : '';
  }
  function applyConsent(data) {
    const checkbox = contactForm?.elements.namedItem('consent');
    if (checkbox) checkbox.checked = data?.consent === true && data?.email === auth.currentUser?.email && data?.consentVersion === contactVersion;
    if (checkbox) checkbox.disabled = !consentLoaded;
    show('withdraw-consent', consentLoaded && !!data);
  }
  function profilePanel(edit) {
    editing = edit;
    show('account-onboarding', !profile || edit);
    show('account-ready', !!profile && !edit);
    show('onboarding-final', !!profile && !profile.onboardingFinished && !edit);
    show('cancel-profile', !!profile && edit);
    if (profileForm) profileForm.dispatchEvent(new CustomEvent('matrix:profile-edit', { detail: { editing: edit } }));
  }
  function renderMachines(rows) {
    const list = state('machine-list');
    if (list) {
      list.replaceChildren();
      for (const row of rows.docs) {
        const d = row.data();
        const item = document.createElement('li');
        const name = document.createElement('strong');
        name.textContent = typeof d.label === 'string' && d.label ? d.label.slice(0, 100) : t('Mașină fără nume', 'Unnamed machine');
        const metadata = document.createElement('span');
        const lastSeen = typeof d.lastSeenAt?.toDate === 'function' ? d.lastSeenAt.toDate() : null;
        const seen = lastSeen && !Number.isNaN(lastSeen.valueOf())
          ? new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' }).format(lastSeen)
          : t('fără semnal', 'no heartbeat');
        metadata.textContent = `${t('Ultimul semnal', 'Last heartbeat')}: ${seen}`;
        item.append(name, metadata);
        list.append(item);
      }
    }
    show('machine-empty', rows.empty);
    report(rows.size === 50 ? t('Sunt afișate primele 50 de mașini.', 'Showing the first 50 machines.') : '', 'machine-status');
  }

  function renderMethods(user) {
    const verified = !!user?.emailVerified && !!user?.email;
    const googleLinked = user?.providerData?.some(provider => provider.providerId === 'google.com');
    const githubId = linkedGitHubId(user);
    show('sign-in-methods', verified);
    show('link-google', verified && !googleLinked);
    show('google-connected', verified && !!googleLinked);
    show('link-github', verified && github && !githubId);
    show('github-connected', verified && !!githubId);
    githubImport.setIdentity(verified ? { uid: user.uid, githubId } : null);
  }

  async function renderUser(user) {
    const version = ++generation;
    profile = null;
    profileLoaded = false;
    consentLoaded = false;
    applyProfile();
    applyConsent(null);
    if (user?.uid !== suggestion?.uid) suggestion = null;
    if (!user || profileForm?.dataset.user !== user.uid) editedNames.clear();
    if (profileForm) profileForm.dataset.user = user?.uid ?? '';
    releases.setUser(user);
    teamsUi.setUser(user?.emailVerified && user.email ? user : null);
    privateGitHub.setUser(user?.emailVerified && user.email ? user : null);
    report('', 'provider-status');
    renderMethods(user);
    show('account-guest', !user);
    show('account-user', !!user);
    show('account-verify', !!user && !user.emailVerified);
    show('account-onboarding', false);
    show('account-ready', false);
    show('machine-empty', false);
    state('machine-list')?.replaceChildren();
    report('', 'machine-status');
    report('', 'profile-status');
    report('', 'contact-status');
    for (const el of document.querySelectorAll('[data-profile-email], [data-account-email]')) {
      if ('value' in el) el.value = user?.email ?? '';
      else el.textContent = user?.email ?? '';
    }
    if (!user) return;
    if (!user.emailVerified || !user.email) {
      report(unverified);
      return;
    }
    report(t('Se încarcă datele contului…', 'Loading account details…'));
    let userProfile;
    try {
      userProfile = await dbApi.getDocFromServer(profileRef(user));
    } catch (error) {
      if (version === generation) report(messages[error.code] ?? fallback);
      return;
    }
    if (version !== generation || !current(user)) return;
    report('');
    profile = userProfile.data() ?? null;
    profileLoaded = true;
    applyProfile();
    applySuggestedName(user);
    profilePanel(false);
    const [consent, machineRows] = await Promise.allSettled([
      dbApi.getDocFromServer(contactRef(user)), fetchMachines(user),
    ]);
    if (version !== generation || !current(user)) return;
    if (consent.status === 'fulfilled') {
      consentLoaded = true;
      applyConsent(consent.value.data());
    } else {
      report(t('Preferințele de contact nu s-au încărcat.', 'Contact preferences could not be loaded.'), 'contact-status');
    }
    if (machineRows.status === 'fulfilled') renderMachines(machineRows.value);
    else report(t('Lista mașinilor nu a putut fi verificată.', 'The machine list could not be checked.'), 'machine-status');
  }

  function bind(selector, event, task, region = 'account-status') {
    $(selector)?.addEventListener(event, async e => {
      e.preventDefault();
      if (busy) return;
      const element = e.currentTarget;
      const locked = [...(element.matches('form') ? element.querySelectorAll('button[type="submit"]') : [element])]
        .filter(node => 'disabled' in node && !node.disabled);
      busy = true;
      locked.forEach(node => { node.disabled = true; });
      try { await task(element); }
      catch (error) { report(messages[error.code] ?? fallback, region); }
      finally { busy = false; locked.forEach(node => { node.disabled = false; }); }
    });
  }

  async function concludeLink(linked) {
    if (!current(linked)) return;
    await a.getIdToken(linked, true);
    if (!current(linked)) return;
    renderMethods(linked);
    privateGitHub.setUser(null);
    privateGitHub.setUser(linked);
  }

  async function finishPendingLink(user) {
    if (!current(user)) return;
    const pending = pendingLink.consume(user);
    if (pending.state === 'none') return;
    if (pending.state === 'unverified') return report(t(
      'Confirmă mai întâi e-mailul contului existent. Apoi putem lega metoda nouă.',
      'Verify the email on your existing account first. Then we can connect the new method.'
    ));
    if (pending.state === 'mismatch') return report(t(
      'Ai intrat în alt cont. Nu am conectat nicio metodă.',
      'You signed into a different account. No sign-in method was connected.'
    ));
    if (pending.state === 'expired') return report(t(
      'Cererea de conectare a expirat. Leagă metoda din Securitate.',
      'The connection request expired. Link the method from Security.'
    ));
    if (pending.state === 'already-linked') return report(t('Metoda era deja conectată.', 'That sign-in method was already connected.'), 'provider-status');
    const { user: linked } = await a.linkWithCredential(user, pending.credential);
    await concludeLink(linked);
    if (current(linked)) report(t('Metoda a fost conectată la contul existent.', 'The sign-in method was connected to your existing account.'), 'provider-status');
  }

  async function signInOAuth(provider) {
    let result;
    try {
      result = await a.signInWithPopup(auth, provider);
    } catch (error) {
      if (error.code !== 'auth/account-exists-with-different-credential') throw error;
      const isGithub = provider.providerId === 'github.com';
      const parser = isGithub ? a.GithubAuthProvider : a.GoogleAuthProvider;
      let credential;
      try { credential = parser.credentialFromError(error); } catch { credential = null; }
      if (!pendingLink.remember({providerId:provider.providerId,email:error.customData?.email,credential})) throw error;
      report(isGithub
        ? t('Ai deja un cont la această adresă. Intră cu Google sau cu e-mail și parolă ca să conectăm GitHub la același cont.',
            'You already have an account for this email. Sign in with Google or email and password to connect GitHub to the same account.')
        : t('Ai deja un cont la această adresă. Intră cu GitHub sau cu e-mail și parolă ca să conectăm Google la același cont.',
            'You already have an account for this email. Sign in with GitHub or email and password to connect Google to the same account.'));
      return;
    }
    if (!current(result.user)) return;
    suggestion = { uid: result.user.uid, info: a.getAdditionalUserInfo(result) };
    applySuggestedName(result.user);
    await finishPendingLink(result.user);
  }
  bind('#google-sign-in','click',() => signInOAuth(new a.GoogleAuthProvider()));
  async function linkOAuth(provider) {
    const user = auth.currentUser;
    if (!user?.emailVerified || !user.email) return;
    report('', 'provider-status');
    const { user: linked } = await a.linkWithPopup(user, provider);
    if (!current(linked)) return;
    await concludeLink(linked);
    if (!current(linked)) return;
    report(t('Metoda a fost conectată la contul tău.', 'The sign-in method was connected to your account.'), 'provider-status');
  }
  bind('[data-link-google]','click',() => linkOAuth(new a.GoogleAuthProvider()), 'provider-status');
  if (github) {
    bind('#github-sign-in','click',() => signInOAuth(new a.GithubAuthProvider()));
    bind('[data-link-github]','click',() => linkOAuth(new a.GithubAuthProvider()), 'provider-status');
  }
  bind('#email-sign-in','submit',async form => {
    const {user} = await a.signInWithEmailAndPassword(auth, formValue(form,'email').trim(), formValue(form,'password'));
    form.reset();
    await finishPendingLink(user);
  });
  bind('#email-sign-up','submit',async form => {
    const password = formValue(form,'password');
    if (!validPassword(password)) return report(passwordMessage);
    if (!passwordsMatch(password, formValue(form,'passwordConfirmation'))) {
      form.elements.namedItem('passwordConfirmation')?.focus();
      return report(t('Parolele nu coincid.', 'The passwords do not match.'));
    }
    const { user } = await a.createUserWithEmailAndPassword(auth, formValue(form,'email').trim(), password);
    form.reset();
    try {
      await a.sendEmailVerification(user, emailAction);
      report(t('Ți-am trimis un e-mail de confirmare.', 'We sent a verification email.'));
    } catch {
      report(t('Cont creat. Retrimite e-mailul de confirmare.', 'Account created. Resend the verification email.'));
    }
  });
  bind('#password-reset','submit',async form => {
    try { await a.sendPasswordResetEmail(auth, formValue(form,'email').trim(), emailAction); }
    catch (error) { if (error.code !== 'auth/user-not-found') throw error; }
    form.reset();
    report(t('Dacă adresa are un cont, vei primi un link de resetare.', 'If the address has an account, you’ll receive a reset link.'));
  });
  bind('[data-email-resend]','click',async () => {
    const user = auth.currentUser;
    if (!user || user.emailVerified) return;
    await a.sendEmailVerification(user, emailAction);
    report(t('E-mail de confirmare trimis.', 'Verification email sent.'));
  });
  let verificationPending=false;
  async function checkEmailVerification(announce) {
    const user=auth.currentUser;
    if (!user || verificationPending) return;
    verificationPending=true;
    try {
      await a.reload(user);
      if (!current(user)) return;
      if (!user.emailVerified) {
        if (announce) report(t('Firebase încă nu vede confirmarea. Termină verificarea din e-mail și încearcă din nou.','Firebase has not confirmed the address yet. Complete verification in the email and try again.'));
        return;
      }
      await a.getIdToken(user,true);
      if (!current(user)) return;
      report('');
      await renderUser(user);
      await finishPendingLink(user);
    } finally { verificationPending=false; }
  }
  bind('[data-email-check]','click',()=>checkEmailVerification(true));
  document.addEventListener('visibilitychange',()=>{
    if (!document.hidden && auth.currentUser?.emailVerified===false) void checkEmailVerification(false).catch(()=>{});
  });
  bind('[data-sign-out]','click',() => { pendingLink.clear(); return a.signOut(auth); });
  bind('[data-edit-profile]','click',async () => { if (profile) { applyProfile(); profilePanel(true); } });
  bind('[data-cancel-profile]','click',async () => { if (editing) { applyProfile(); profilePanel(false); } });

  bind('[data-profile-form]','submit',async form => {
    const user = auth.currentUser;
    if (!user?.emailVerified || !profileLoaded) return report(unverified, 'profile-status');
    const result = profileValues(new FormData(form), language);
    if (result.field) {
      const field = form.elements.namedItem(result.field);
      field?.focus?.();
      return report(result.field === 'phone'
        ? t('Alege țara și verifică numărul și lungimea lui; îl poți lăsa gol.', 'Select a country and check the number and its length, or leave it blank.')
        : t('Verifică informațiile introduse.', 'Check the information you entered.'), 'profile-status');
    }
    const wasEditing = editing;
    profile = await dbApi.runTransaction(db, async tx => {
      const previous = (await tx.get(profileRef(user))).data();
      const saved = {
        createdAt: previous?.createdAt ?? dbApi.serverTimestamp(),
        updatedAt: dbApi.serverTimestamp(),
        onboardingFinished: previous?.onboardingFinished === true,
        ...result.data,
      };
      tx.set(profileRef(user), saved);
      return saved;
    });
    if (!current(user)) return;
    applyProfile();
    profilePanel(false);
    const target = wasEditing ? state('edit-profile') : state('finish-onboarding');
    target?.focus?.();
    if (wasEditing) report(t('Profilul a fost salvat.', 'Profile saved.'));
  }, 'profile-status');

  async function finish(user, subscribe = false) {
    const batch = dbApi.writeBatch(db);
    if (subscribe) {
      batch.set(contactRef(user), {
        email: user.email,
        consent: true,
        consentVersion: contactVersion,
        consentedAt: dbApi.serverTimestamp(),
      });
    }
    const completing = profile && !profile.onboardingFinished;
    if (completing) batch.update(profileRef(user), { onboardingFinished: true, updatedAt: dbApi.serverTimestamp() });
    if (subscribe || completing) await batch.commit();
    if (!current(user)) return;
    if (completing) profile.onboardingFinished = true;
    profilePanel(false);
  }

  bind('[data-finish-onboarding]','click',async () => {
    const user = auth.currentUser;
    if (!user?.emailVerified || !profile) return;
    // Skipping never opts a user in, and leaves any previously recorded choice unchanged.
    await finish(user);
    state('edit-profile')?.focus?.();
    report(t('Configurarea contului e gata.', 'Your account setup is complete.'));
  });
  bind('[data-contact-form]','submit',async form => {
    const user = auth.currentUser;
    if (!user?.emailVerified || !user.email || !profile || !consentLoaded) return report(unverified, 'contact-status');
    if (!form.elements.namedItem('consent').checked) return report(t('Bifează acordul dacă vrei să primești mesaje.', 'Tick the box if you want to receive messages.'), 'contact-status');
    await finish(user, true);
    if (!current(user)) return;
    applyConsent({ email: user.email, consentVersion: contactVersion, consent: true });
    report(t('Acordul tău a fost salvat.', 'Your contact preference was saved.'), 'contact-status');
  }, 'contact-status');
  bind('[data-withdraw-consent]','click',async () => {
    const user = auth.currentUser;
    if (!user) return;
    await dbApi.deleteDoc(contactRef(user));
    if (!current(user)) return;
    applyConsent(null);
    report(t('Adresa ta a fost scoasă din lista de contact.', 'Your email was removed from the contact list.'), 'contact-status');
  }, 'contact-status');
  bind('[data-delete-account]','click',async () => {
    const user = auth.currentUser;
    if (!user || !window.confirm(t('Ștergi definitiv contul, profilul și acordul de contact?', 'Permanently delete your account, profile and contact preference?'))) return;
    const token = await a.getIdTokenResult(user);
    const age = Date.now() - Date.parse(token.authTime);
    if (!Number.isFinite(age) || age > 240000 || age < -60000) return report(recentLogin);
    if (user.emailVerified && !(await fetchMachines(user, 1)).empty) {
      return report(t('Contul are mașini asociate. Contactează-ne pentru dezasociere înainte de ștergere.', 'Your account has connected machines. Contact us to unlink them before deleting your account.'));
    }
    if (!user.emailVerified && (await dbApi.getDocFromServer(profileRef(user))).exists()) return report(unverified);
    if (!current(user)) return;
    const batch = dbApi.writeBatch(db);
    batch.delete(contactRef(user));
    batch.delete(profileRef(user));
    await batch.commit();
    try { await a.deleteUser(user); report(t('Contul și datele profilului au fost șterse.', 'Your account and profile data were deleted.')); }
    catch (error) {
      await renderUser(user);
      report(`${t('Datele profilului și acordul au fost șterse.', 'Profile data and the contact preference were removed.')} ${messages[error.code] ?? fallback}`);
    }
  });

  a.onAuthStateChanged(auth, user => { report(''); void renderUser(user); });
  await auth.authStateReady();
}

void boot().catch(() => report(t('Autentificarea este temporar indisponibilă.', 'Sign-in is temporarily unavailable.')));
