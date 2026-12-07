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
  const publicForm=get('public-form'), publicInput=get('public-repo'), results=get('results');
  const t=(ro,en)=>language==='en'?en:ro;
  let user, active, selected;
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
    const token=await getToken(signedIn);
    if (!current(request) || user!==signedIn) throw new DOMException('Aborted','AbortError');
    const url=prefix+route+(args ? '?'+new URLSearchParams(args) : '');
    const response=await fetch(url,{headers:{Authorization:'Bearer '+token,Accept:'application/json'},cache:'no-store',signal:request.signal,redirect:'error'});
    let data;
    try { data=await response.json(); } catch { throw new Error('not_ready'); }
    if (!response.ok) throw new Error(data.error??'not_ready');
    return data;
  }
  function showError(error,request) {
    if (!current(request) || error.name==='AbortError') return;
    if (error.message==='installation_required') return message('Instalează aplicația GitHub, apoi reîncarcă lista.','Install the GitHub App, then refresh the list.');
    if (error.message==='select_repositories') return message('În GitHub, acordă acces doar la repo-urile selectate.','In GitHub, grant access only to selected repositories.');
    if (error.message==='github_rate_limit') return message('GitHub a limitat cererile. Reîncearcă mai târziu.','GitHub rate limited the requests. Try again later.');
    if (error.message==='repository_not_found') return message('Repo-ul nu a fost găsit sau nu ai acces.','Repository not found or access is unavailable.');
    if (error.message==='invalid_repository') return message('Folosește formatul owner/repo.','Use the owner/repo format.');
    message('Importul nu este disponibil acum. Reîncearcă mai târziu.','Import is unavailable right now. Try again later.');
  }
  async function refresh() {
    if (!user || !isCurrent(user)) return;
    const request=begin();
    select.replaceChildren(new Option(t('Alege un repo','Choose a repository'),''));
    privatePicker.hidden=true; install.hidden=true;
    message('Verific accesul GitHub…','Checking GitHub access…');
    try {
      const flags=await api('status',null,request);
      if (!current(request)) return;
      if (!flags.privateReady) return message('Importul privat nu este configurat încă.','Private import is not configured yet.');
      if (!flags.githubLinked) return message('Conectează GitHub din Securitate pentru repo-uri private.','Connect GitHub in Security to view private repositories.');
      const installUrl=safeGitHubUrl(flags.installUrl);
      if (installUrl) { install.href=installUrl; install.hidden=false; }
      const {repositories,truncated}=await api('repositories',null,request);
      if (!current(request)) return;
      for (const entry of repositories) select.add(new Option(entry.fullName,String(entry.id)));
      privatePicker.hidden=repositories.length===0;
      if (!repositories.length) message('Nu ai selectat niciun repo în GitHub.','No repositories selected in GitHub.');
      else if (truncated) message('Sunt afișate primele 100 de repo-uri.','Showing the first 100 repositories.');
      else message('Alege un repository sau caută artefacte publice.','Choose a repository or look up public artifacts.');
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
    publicForm.reset(); results.replaceChildren(); status.textContent='';
    if (user) void refresh();
  }};
}
