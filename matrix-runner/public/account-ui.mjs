const GUEST_ROUTES = ['sign-in', 'register', 'reset'];
const WORKSPACE_ROUTES = ['machines', 'teams', 'preferences', 'releases', 'manage-account'];

export function selectAccountRoute(hash, signedIn) {
  const routes = signedIn ? WORKSPACE_ROUTES : GUEST_ROUTES;
  const key = hash.startsWith('#') ? hash.slice(1) : hash;
  return routes.includes(key) ? key : routes[0];
}

function initAccountUi() {
  const query = new URLSearchParams(location.search);
  const language = query.get('lang') === 'en' ? 'en' : 'ro';
  const english = language === 'en';
  document.documentElement.lang = language;
  if (english) {
    for (const element of document.querySelectorAll('[data-en]')) {
      element.textContent = element.dataset.en;
    }
    for (const element of document.querySelectorAll('[data-en-aria]')) {
      element.setAttribute('aria-label', element.dataset.enAria);
    }
    for (const anchor of document.querySelectorAll('[data-local-link]')) {
      const link = new URL(anchor.href);
      if (link.origin !== location.origin) continue;
      link.searchParams.set('lang', language);
      anchor.href = link.href;
    }
  }
  function syncLanguageLinks() {
    for (const anchor of document.querySelectorAll('[data-lang]')) {
      const alternate = new URL(location.pathname + location.search + location.hash, location.origin);
      alternate.searchParams.set('lang', anchor.dataset.lang);
      anchor.href = alternate.href;
      if (anchor.dataset.lang === language) anchor.setAttribute('aria-current', 'true');
    }
  }
  
  const guest = document.querySelector('[data-account-guest]');
  const workspace = document.querySelector('[data-account-ready]');
  const authHeading = document.querySelector('[data-auth-heading]');
  const authIntro = document.querySelector('[data-auth-intro]');
  const authCopy = {
    'sign-in': ['Intră în cont', 'Alege o metodă de autentificare sau folosește adresa de e-mail.', 'Sign in', 'Choose a sign-in method or use your email address.'],
    register: ['Creează un cont', 'Îți vom trimite un link pentru confirmarea adresei.', 'Create an account', 'We’ll send you a link to verify your email address.'],
    reset: ['Resetează parola', 'Introdu adresa de e-mail folosită la înregistrare.', 'Reset password', 'Enter the email address you signed up with.'],
  };
  function paintAuth(moveFocus = false) {
    if (!guest) return;
    const route = selectAccountRoute(location.hash, false);
    const copy = authCopy[route];
    for (const panel of guest.querySelectorAll('[data-auth-panel]')) panel.hidden = panel.dataset.authPanel !== route;
    authHeading.textContent = copy[english ? 2 : 0];
    authIntro.textContent = copy[english ? 3 : 1];
    if (moveFocus && !guest.hidden) authHeading.focus({preventScroll:true});
  }
  function paintWorkspace(moveFocus = false) {
    if (!workspace) return;
    const route = selectAccountRoute(location.hash, true);
    let title;
    for (const panel of workspace.querySelectorAll('[data-workspace-panel]')) {
      panel.hidden = panel.id !== route;
      if (!panel.hidden) title = panel.querySelector('h2');
    }
    for (const link of workspace.querySelectorAll('[data-workspace-link]')) {
      if (link.dataset.workspaceLink === route) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    if (moveFocus && !workspace.hidden && title) {
      title.tabIndex = -1;
      title.focus({preventScroll:true});
    }
  }
  function paintRoute(focus = false) {
    syncLanguageLinks();
    paintAuth(focus);
    paintWorkspace(focus);
  }
  if (guest) {
    for (const link of guest.querySelectorAll('[data-auth-link]')) {
      link.addEventListener('click', event => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
        const status = document.querySelector('[data-account-status]');
        if (status) status.textContent = '';
      });
    }
  }
  paintRoute();
  window.addEventListener('hashchange', () => paintRoute(location.hash !== '#main'));
  const form = document.querySelector('[data-profile-form]');
  if (form) {
    const steps = Array.from(form.querySelectorAll('[data-profile-step]'));
    const progress = document.querySelector('[data-wizard-progress]');
    const heading = document.getElementById('setup-heading');
    const intro = document.querySelector('.setup-aside p');
    const next = form.querySelector('[data-wizard-next]');
    const back = form.querySelector('[data-wizard-back]');
    const submit = form.querySelector('[data-wizard-submit]');
    const labels = Array.from(document.querySelectorAll('[data-wizard-label]'));
    let current = 0;
    let editing = false;
    function paint({moveFocus = false} = {}) {
      for (const [index, section] of steps.entries()) section.hidden = !editing && index !== current;
      for (const [index, label] of labels.entries()) {
        if (index === current) label.setAttribute('aria-current', 'step');
        else label.removeAttribute('aria-current');
      }
      progress.hidden = editing;
      intro.hidden = editing;
      heading.textContent = editing ? (english ? 'Edit profile' : 'Editează profilul') : (english ? 'Set up your account' : 'Configurează contul');
      next.hidden = editing || current === steps.length - 1;
      submit.hidden = !next.hidden;
      back.hidden = editing || current === 0;
      if (moveFocus) {
        const legend = steps[current]?.querySelector('legend');
        if (legend) {
          legend.tabIndex = -1;
          legend.focus();
        }
      }
    }
    function forward() {
      const fields = steps[current]?.querySelectorAll('input, select, textarea') ?? [];
      for (const field of fields) if (!field.reportValidity()) return;
      current = Math.min(steps.length - 1, current + 1);
      paint({moveFocus:true});
    }
    next.addEventListener('click', forward);
    back.addEventListener('click', () => { current = Math.max(0, current - 1); paint({moveFocus:true}); });
    form.addEventListener('submit', event => {
      if (editing || current === steps.length - 1) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      forward();
    }, true);
    form.addEventListener('matrix:profile-edit', event => {
      editing = event.detail?.editing === true;
      current = 0;
      paint({moveFocus:editing});
    });
    const finalStep = document.querySelector('[data-onboarding-final]');
    if (finalStep) {
      new MutationObserver(() => {
        if (finalStep.hidden || workspace?.hidden) return;
        if (location.hash !== '#preferences') {
          const target = new URL(location.href);
          target.hash = 'preferences';
          history.replaceState(null, '', target);
          paintRoute();
        }
        const title = finalStep.querySelector('h3');
        title.tabIndex = -1;
        title.focus();
      }).observe(finalStep,{attributes:true,attributeFilter:['hidden']});
    }
    paint();
  }
}

if (typeof document !== 'undefined') initAccountUi();
