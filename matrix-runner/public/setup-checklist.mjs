const key='matrix-runner:setup-checklist:v1';
export const checklistKeys=Object.freeze(['source','docker','local','build']);
export function normalizeChecklist(value) {
  return checklistKeys.filter(item=>Array.isArray(value) && value.includes(item));
}
function init() {
  const form=document.querySelector('[data-setup-checklist]');
  if (!form) return;
  const status=form.querySelector('[data-checklist-status]');
  const fields=checklistKeys.map(name=>form.elements.namedItem(name));
  const english=new URLSearchParams(location.search).get('lang')==='en';
  const display=()=>{ const count=fields.filter(field=>field.checked).length;
    status.textContent=english ? count+'/'+fields.length+' completed' : count+'/'+fields.length+' finalizate';
  };
  let saved=[];
  try {saved=normalizeChecklist(JSON.parse(localStorage.getItem(key)));} catch { /* storage unavailable */ }
  for(const field of fields) field.checked=saved.includes(field.name);
  display();
  form.addEventListener('submit',event=>event.preventDefault());
  form.addEventListener('change',()=>{
    try {localStorage.setItem(key,JSON.stringify(fields.filter(field=>field.checked).map(field=>field.name)));} catch { /* state remains usable */ }
    display();
  });
  form.querySelector('[data-checklist-reset]').addEventListener('click',()=>{
    for(const field of fields) field.checked=false;
    try {localStorage.removeItem(key);} catch { /* state remains usable */ }
    display();
  });
}
if (typeof document!=='undefined') init();
