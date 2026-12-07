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
for (const anchor of document.querySelectorAll('[data-lang]')) {
  const alternate = new URL(location.pathname + location.search + location.hash, location.origin);
  alternate.searchParams.set('lang', anchor.dataset.lang);
  anchor.href = alternate.href;
  if (anchor.dataset.lang === language) anchor.setAttribute('aria-current', 'true');
}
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
      if (finalStep.hidden || finalStep.closest('[hidden]')) return;
      const title = finalStep.querySelector('h3');
      title.tabIndex = -1;
      title.focus();
    }).observe(finalStep,{attributes:true,attributeFilter:['hidden']});
  }
  paint();
}
