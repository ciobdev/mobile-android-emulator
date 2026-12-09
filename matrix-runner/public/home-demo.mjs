const demo = document.querySelector('[data-home-demo]');
if (demo) {
  const recipes = demo.querySelector('[data-demo-recipes]');
  const detail = demo.querySelector('[data-demo-detail]');
  const heading = demo.querySelector('[data-demo-heading]');
  const open = demo.querySelector('[data-demo-open]');
  const back = demo.querySelector('[data-demo-back]');

  open.addEventListener('click', () => {
    open.setAttribute('aria-expanded', 'true');
    recipes.hidden = true;
    detail.hidden = false;
    heading.focus();
  });
  back.addEventListener('click', () => {
    detail.hidden = true;
    recipes.hidden = false;
    open.setAttribute('aria-expanded', 'false');
    open.focus();
  });
}
