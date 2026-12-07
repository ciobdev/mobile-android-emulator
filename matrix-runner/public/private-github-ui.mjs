const prefix='/api/github/';
const noData=()=>{};
function safeGitHubUrl(value) {
  try {
    const url=new URL(value);
    return url.origin==='https://github.com' && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

export function createPrivateGitHubUi(section, {language, getToken, isCurrent}) {
  if (!section) return {setUser:noData};
  const get=key=>section.querySelector('[data-import-'+key+']');
  const status=get('status'), install=get('install'), privatePicker=get('private-picker'), select=get('repo');
  const search=get('search'), filter=get('filter'), count=get('count');
  const publicForm=get('public-form'), publicInput=get('public-repo'), results=get('results');
  const t=(ro,en)=>language==='en'?en:ro;
  let user, active, selected, repositories=[];
  const message=(ro,en)=>{status.textContent=t(ro,en);};
  function el(tag, value) {
    const node=document.createElement(tag);
    if (value) node.textContent=value;
    return node;
  }
  function link(label,url) {
    const href=safeGitHubUrl(url);
    if (!href) return el('span',label);
    const a=el('a',label); a.href=href; a.target='_blank'; a.rel='noopener noreferrer'; return a;
  }
  function begin() {
    active?.abort();
    active=new AbortController();
    results.replaceChildren();
    return active;
  }
  function current(request) {return active===request && !request.signal.aborted && user && isCurrent(user);}
  async function api(route, args, request) {
    const signedIn=user;
    const url=prefix+route+(args ? '?'+new URLSearchParams(args) : '');
    const send=async force=>{
      const token=await getToken(signedIn,force);
      if (!current(request) || user!==signedIn) throw new DOMException('Aborted','AbortError');
      return fetch(url,{headers:{Authorization:'Bearer '+token,Accept:'application/json'},cache:'no-store',signal:request.signal,redirect:'error'});
    };
    let response=await send(false);
    if (response.status===401 && route==='status' && current(request)) response=await send(true);
    let data;
    try { data=await response.json(); } catch { throw new Error('not_ready'); }
    if (!response.ok) throw new Error(data.error??'not_ready');
    return data;
  }
  function showError(error,request) {
    if (!current(request) || error.name==='AbortError') return;
    if (error.message==='installation_required') return message('Instalează aplicația GitHub, apoi reîncarcă lista.','Install the GitHub App, then refresh the list.');
    if (error.message==='select_repositories') return message('Serverul de import nu acceptă încă accesul la toate repo-urile.','The import server does not yet support all-repository access.');
    if (error.message==='installation_not_authorized' || error.message==='github_identity_mismatch') return message('Instalarea trebuie să fie activă pe contul personal GitHub conectat.','The installation must be active on your linked personal GitHub account.');
    if (error.message==='verified_sign_in_required') return message('Serverul nu a putut valida sesiunea după reînnoire. Reîncarcă pagina; asocierea GitHub nu trebuie refăcută.','The server could not validate the refreshed session. Reload the page; you do not need to link GitHub again.');
    if (error.message==='auth_verifier_unavailable') return message('Verificarea sesiunii este temporar indisponibilă. Reîncearcă lista în câteva momente.','Sign-in verification is temporarily unavailable. Try refreshing the list in a moment.');
    if (error.message==='link_github') return message('Contul Matrix Runner nu are GitHub asociat. Deschide Securitate → Conectează GitHub.','Your Matrix Runner account is not linked to GitHub. Open Security → Connect GitHub.');
    if (error.message==='github_rate_limit') return message('GitHub a limitat cererile. Reîncearcă mai târziu.','GitHub rate limited the requests. Try again later.');
    if (error.message==='repository_not_found') return message('Repo-ul nu a fost găsit sau nu ai acces.','Repository not found or access is unavailable.');
    if (error.message==='invalid_repository') return message('Folosește formatul owner/repo.','Use the owner/repo format.');
    message('Importul nu este disponibil acum. Reîncearcă mai târziu.','Import is unavailable right now. Try again later.');
  }
  function renderRepoChoices() {
    const query=search.value.trim().toLowerCase();
    const visible=repositories.filter(item=>item.fullName.toLowerCase().includes(query) &&
      (filter.value==='all' || item.private===(filter.value==='private')));
    const previous=select.value;
    select.replaceChildren(new Option(t('Alege un repo','Choose a repository'),''));
    for (const entry of visible) {
      const label=entry.fullName+(entry.private ? t(' (privat)',' (private)') : '');
      select.add(new Option(label,String(entry.id)));
    }
    select.disabled=visible.length===0;
    count.textContent=visible.length
      ? t(visible.length+' din '+repositories.length+' repo-uri',visible.length+' of '+repositories.length+' repositories')
      : t('Niciun repo nu corespunde filtrelor.','No repositories match the filters.');
    if (visible.some(entry=>String(entry.id)===previous)) select.value=previous;
    else if (previous && selected?.id) {
      begin();
      selected=null;
      message('Alege un repo pentru a-i vedea APK-urile.','Choose a repository to see its APKs.');
    }
  }
  async function refresh() {
    if (!user || !isCurrent(user)) return;
    const request=begin();
    repositories=[]; selected=null; count.textContent='';
    select.replaceChildren();
    privatePicker.hidden=true; install.hidden=true;
    message('Verific accesul GitHub…','Checking GitHub access…');
    try {
      const flags=await api('status',null,request);
      if (!current(request)) return;
      if (!flags.privateReady) return message('Importul privat nu este configurat încă.','Private import is not configured yet.');
      if (!flags.githubLinked) return message('Conectează GitHub din Securitate pentru repo-uri private.','Connect GitHub in Security to view private repositories.');
      const installUrl=safeGitHubUrl(flags.installUrl);
      if (installUrl) { install.href=installUrl; install.hidden=false; }
      const entries=new Map();
      let page=1, truncated;
      for (;;) {
        const data=await api('repositories',{page:String(page)},request);
        if (!current(request)) return;
        for (const entry of data.repositories) entries.set(entry.id,entry);
        truncated=data.truncated;
        if (data.nextPage!==page+1 || page>=9999) break;
        page=data.nextPage;
        message('Se încarcă repo-urile GitHub ('+entries.size+')…','Loading GitHub repositories ('+entries.size+')…');
      }
      repositories=[...entries.values()].sort((a,b)=>a.fullName.localeCompare(b.fullName));
      renderRepoChoices();
      privatePicker.hidden=repositories.length===0;
      if (truncated) message('Lista de repo-uri este incompletă.','The repository list is incomplete.');
      else if (!repositories.length) message('Aplicația nu are acces la niciun repo din contul tău personal.','The app has access to no repositories in your personal account.');
      else message('Alege un repo pentru a-i vedea APK-urile.','Choose a repository to see its APKs.');
    } catch (error) { showError(error,request); }
  }
  function renderReleases(items) {
    results.append(el('h3',t('APK în Releases','Release APKs')));
    if (!items.length) { results.append(el('p',t('Niciun APK atașat unui release disponibil.','No APK is attached to the available releases.'))); return; }
    const list=el('ul');
    for (const item of items) {
      const row=el('li',item.tag), files=el('ul');
      for (const file of item.assets) { const entry=el('li'); entry.append(link(file.name,file.url)); files.append(entry); }
      row.append(files); list.append(row);
    }
    results.append(list);
  }
  function renderActions(items, inspectionAvailable) {
    results.append(el('h3',t('Artefacte GitHub Actions','GitHub Actions artifacts')));
    if (!items.length) { results.append(el('p',t('Niciun artefact neexpirat găsit.','No unexpired artifacts were found.'))); return; }
    const list=el('ul');
    for (const item of items) {
      const row=el('li'); row.append(link(item.name,item.htmlUrl));
      if (item.apkFiles?.length) row.append(el('p',item.apkFiles.join(', ')));
      else row.append(el('span',item.apkStatus==='candidate' ? t(' · Posibil APK',' · Possible APK') : item.apkStatus==='none' ? t(' · Niciun APK în arhivă',' · No APK in archive') : t(' · Conținut neverificat',' · Contents unverified')));
      const verify=el('button',t('Verifică fișierele','Check archive files'));
      verify.type='button';
      verify.className='button secondary';
      verify.addEventListener('click',()=>void lookup(selected,item.id));
      if (inspectionAvailable && ['candidate','uninspected'].includes(item.apkStatus)) row.append(verify);
      list.append(row);
    }
    results.append(list);
  }
  async function lookup(args, artifact) {
    if (!args || !user || !isCurrent(user)) return;
    selected=args;
    const request=begin();
    message('Caut fișierele…','Looking up files…');
    const query=artifact ? {...args,artifact:String(artifact)} : args;
    const operations=[api('actions',query,request)];
    if (args.id) operations.unshift(api('releases',args,request));
    const data=await Promise.allSettled(operations);
    if (!current(request)) return;
    status.textContent='';
    if (args.id && data[0].status==='fulfilled') renderReleases(data[0].value.releases);
    const actions=data.at(-1);
    if (actions.status==='fulfilled') renderActions(actions.value.artifacts, actions.value.inspectionAvailable);
    if (actions.status==='fulfilled' && actions.value.truncated) {
      results.append(el('p',t('Sunt afișate doar cele mai recente artefacte.','Only the most recent artifacts are shown.')));
    }
    const failure=data.find(item=>item.status==='rejected');
    if (failure) showError(failure.reason,request);
  }
  search.addEventListener('input',renderRepoChoices);
  filter.addEventListener('change',renderRepoChoices);
  get('refresh').addEventListener('click',()=>void refresh());
  select.addEventListener('change',()=>{ if (select.value) void lookup({id:select.value}); });
  publicForm.addEventListener('submit',event=>{
    event.preventDefault();
    if (user && isCurrent(user)) void lookup({publicRepo:publicInput.value.trim()});
  });
  return {setUser(next) {
    if (next?.uid===user?.uid) return;
    active?.abort(); active=null; selected=null; user=next;
    section.hidden=!user;
    privatePicker.hidden=true; install.hidden=true;
    repositories=[]; select.replaceChildren(); count.textContent=''; search.value=''; filter.value='all';
    install.removeAttribute('href');
    publicForm.reset(); results.replaceChildren(); status.textContent='';
    if (user) void refresh();
  }};
}
