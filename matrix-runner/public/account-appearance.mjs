const defaults=Object.freeze({density:'comfortable',textSize:'standard',motion:'system'});
const storageKey='matrix-runner:display:v1';
export function normalizeAppearance(value) {
  return {
    density:['comfortable','compact'].includes(value?.density)?value.density:defaults.density,
    textSize:['standard','large'].includes(value?.textSize)?value.textSize:defaults.textSize,
    motion:['system','reduce'].includes(value?.motion)?value.motion:defaults.motion,
  };
}
function start() {
  const form=document.querySelector('[data-appearance-form]');
  if (!form) return;
  const text=(ro,en)=>new URLSearchParams(location.search).get('lang')==='en'?en:ro;
  const status=form.querySelector('[data-appearance-status]');
  function paint(value) {
    for (const [name,setting] of Object.entries(value)) form.elements.namedItem(name).value=setting;
    document.documentElement.dataset.mrDensity=value.density;
    document.documentElement.dataset.mrText=value.textSize;
    document.documentElement.dataset.mrMotion=value.motion;
  }
  let saved;
  try {saved=JSON.parse(localStorage.getItem(storageKey));} catch { saved=null; }
  paint(normalizeAppearance(saved));
  form.addEventListener('submit', event=>event.preventDefault());
  form.addEventListener('change', ()=>{
    const value=normalizeAppearance(Object.fromEntries(new FormData(form)));
    paint(value);
    try {localStorage.setItem(storageKey,JSON.stringify(value));status.textContent=text('Setările sunt salvate în acest browser.','Saved in this browser.');}
    catch {status.textContent=text('Setările se aplică doar până închizi pagina.','Settings apply until you close this page.');}
  });
  form.querySelector('[data-appearance-reset]').addEventListener('click',()=>{
    try {localStorage.removeItem(storageKey);} catch { /* browser can block local storage */ }
    paint(defaults);
    status.textContent=text('Ai revenit la setările implicite.','Default settings restored.');
  });
}
if (typeof document!=='undefined') start();
