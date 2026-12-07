import {parseRepo,normalizeReleases,filterReleaseRows} from './release-format.mjs';

// This gates the account UI, not the underlying public GitHub data.
export function createReleaseBrowser(section, language) {
  if (!section) return { setUser() {}, selectRepository() {} };
  const eng=language==='en';
  const form=section.querySelector('#release-form'), input=section.querySelector('#repository');
  const status=section.querySelector('#release-status'), list=section.querySelector('#release-results'), more=section.querySelector('#more-releases');
  let repo=null, page=1, rows=[], controller, uid=null;
  const filter = installFilter();
  function clear(){list.replaceChildren();more.hidden=true;page=1;rows=[];if(filter){filter.input.value='';filter.region.hidden=true;filter.count.textContent='';}}
  function text(el,content){const node=document.createElement(el);node.textContent=content;return node;}
  function installFilter() {
   if (typeof status.before!=='function') return null;
   const region=text('div',''), field=text('label',''), input=text('input','');
   const clearButton=text('button',eng?'Clear filter':'Șterge filtrul');
   const count=text('p','');
   region.className='utility-form';
   region.hidden=true;
   field.className='field';
   field.append(text('span',eng?'Filter loaded APKs by tag or filename':'Filtrează APK-urile încărcate după tag sau nume'));
   input.type='search';input.maxLength=120;
   field.append(input);
   clearButton.type='button';clearButton.className='button secondary';clearButton.hidden=true;
   count.setAttribute('role','status');
   region.append(field,clearButton,count);
   status.before(region);
   input.addEventListener('input',render);
   clearButton.addEventListener('click',()=>{input.value='';render();input.focus();});
   return {region,input,clearButton,count};
  }
  function render(){
   const term=filter?.input.value.trim()??'';
   const visible=filterReleaseRows(rows,term);
   const matchingAssets=term ? visible.reduce((n,row)=>n+row.assets.length,0) : 0;
   if(filter){
    filter.region.hidden=!rows.length;
    filter.clearButton.hidden=!term;
    filter.count.textContent=term
      ? (eng?matchingAssets+' matching APK files on loaded pages.':matchingAssets+' fișiere APK potrivite pe paginile încărcate.')
      : '';
   }
   list.replaceChildren();
   for(const r of visible){
    const li=text('li',''),title=text('h2',r.tag);
    li.append(title);
    const date=new Date(r.date);
    if(r.date&&!Number.isNaN(date.getTime()))li.append(text('small',new Intl.DateTimeFormat(language,{dateStyle:'medium',timeZone:'UTC'}).format(date)+(r.prerelease?' · Pre-release':'')));
    const files=text('ul','');
    for(const a of r.assets){const line=text('li',''),link=text('a',a.name);link.href=a.url;link.referrerPolicy='no-referrer';line.append(link);if(Number.isFinite(a.size)&&a.size>=0)line.append(text('small',' · '+new Intl.NumberFormat(language,{maximumFractionDigits:1}).format(a.size/1048576)+' MB'));files.append(line);}
    li.append(files);list.append(li);
   }
  }
  async function load(){
   if(!uid || !repo)return;
   controller?.abort();
   const request=new AbortController();controller=request;
   status.textContent=eng?'Loading GitHub releases…':'Verific release-urile GitHub…';
   more.disabled=true;
   try{
    const path=repo.map(encodeURIComponent).join('/');
    const res=await fetch('https://api.github.com/repos/'+path+'/releases?per_page=30&page='+page,{signal:request.signal,credentials:'omit',referrerPolicy:'no-referrer',headers:{Accept:'application/vnd.github+json'}});
    if(res.status===404)throw new Error('not-found');
    if(res.status===403||res.status===429)throw new Error('rate');
    if(!res.ok)throw new Error('network');
    const raw=await res.json(); if(!Array.isArray(raw))throw new Error('network');
    if(!uid||request!==controller)return;
    rows.push(...normalizeReleases(raw));
    render();
    const hasNext=/rel="next"/.test(res.headers.get('link')||'')||raw.length===30;
    more.hidden=!hasNext;more.disabled=false;page+=1;
    status.textContent=rows.length?(eng?'Releases with APKs found: ':'Versiuni cu APK găsite: ')+rows.length:(hasNext?(eng?'No APK on these pages. More releases are available.':'Niciun APK pe paginile verificate. Mai sunt versiuni.'):(eng?'No APKs attached to the available releases.':'Niciun APK atașat la release-urile disponibile.'));
   }catch(error){
    if(request!==controller||error.name==='AbortError')return;
    more.disabled=false;
    status.textContent=error.message==='not-found'?(eng?'GitHub could not find this repository or it is not public.':'Repo-ul nu a fost găsit sau nu este public.'):error.message==='rate'?(eng?'GitHub limited the requests. Try again later.':'GitHub a limitat cererile. Reîncearcă mai târziu.'):(eng?'The lookup failed. Check the connection and try again.':'Căutarea nu a reușit. Verifică conexiunea și reîncearcă.');
   }
  }
  form.addEventListener('submit',e=>{e.preventDefault();if(!uid)return;controller?.abort();clear();repo=parseRepo(input.value);if(!repo){status.textContent=eng?'Use owner/repo or a GitHub repository URL.':'Folosește owner/repo sau linkul unui repo GitHub.';return;}void load();});
  more.addEventListener('click',()=>{if(uid&&repo)void load();});
  function setUser(user) {
    const next = user?.emailVerified === true && user.email ? user.uid : null;
    if (uid !== next) {
      controller?.abort();
      controller = undefined;
      repo = null;
      form.reset();
      clear();
      status.textContent = '';
      more.disabled = false;
    }
    uid = next;
    section.hidden = !uid;
  }
  setUser(null);
  function selectRepository(fullName) {
    if (!uid || !parseRepo(fullName)) return;
    input.value = fullName;
    form.requestSubmit();
  }
  return { setUser, selectRepository };
}
