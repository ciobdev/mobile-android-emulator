const memberships='matrixRunnerTeamMemberships';
const teams='matrixRunnerTeams';

export function createTeamsUi(panel,{sdk,db,language,isCurrent}) {
  if (!panel) return {setUser(){}};
  const t=(ro,en)=>language==='en'?en:ro;
  const get=key=>panel.querySelector('[data-team-'+key+']');
  const picker=get('picker'), detail=get('detail'), status=get('status'), roster=get('roster');
  const create=get('create'), grant=get('grant'), release=get('release');
  const path=(id,...parts)=>sdk.doc(db,teams,id,...parts);
  const list=(id,key)=>sdk.collection(db,teams,id,key);
  const field=(form,key)=>form.elements.namedItem(key);
  const limit=collection=>sdk.query(collection,sdk.limit(50));
  const setStatus=(ro,en)=>{status.textContent=t(ro,en);};
  const roleLabel=role=>({admin:'Admin',manager:'Manager',developer:'Developer'})[role]??'';
  const uid=()=>user?.uid;
  let user, team, ticket=0, busy=false;
  const nameNode=(name,text)=>Object.assign(document.createElement(name),{textContent:text});
  function clearDetail() {
    detail.hidden=true; grant.hidden=true; release.hidden=true; roster.replaceChildren();
    roster.hidden=true;
    get('machine').textContent='';
    get('role').textContent='';
    get('name').textContent='';
    grant.reset(); release.reset();
    field(grant,'machine').replaceChildren();
    team=null;
  }
  function same(run, account) { return run===ticket && user===account && isCurrent(account); }
  async function loadDetail(id) {
    const run=++ticket, account=user;
    clearDetail();
    if (!id || !account) return;
    setStatus('Se încarcă echipa…','Loading team…');
    try {
      const [group,access]=await Promise.all([
        sdk.getDocFromServer(path(id)),sdk.getDocFromServer(path(id,memberships,account.uid)),
      ]);
      if (!same(run,account)) return;
      if (!group.exists() || !access.exists()) return setStatus('Nu ai acces la această echipă.','You do not have access to this team.');
      const member=access.data();
      const managing=['admin','manager'].includes(member.role);
      const data=await (managing ? Promise.all([
        sdk.getDocsFromServer(limit(list(id,memberships))),sdk.getDocsFromServer(limit(list(id,'machines'))),
      ]) : sdk.getDocFromServer(path(id,'machines',member.machineId)));
      if (!same(run,account)) return;
      team={id,role:member.role,machine:member.machineId};
      get('name').textContent=group.data().name;
      get('role').textContent=roleLabel(member.role);
      detail.hidden=false;
      if (managing) {
        const [members,machines]=data;
        const machineField=field(grant,'machine');
        machineField.replaceChildren(new Option(t('Alege mașina','Choose the machine'),''));
        for (const machine of machines.docs) machineField.add(new Option(machine.data().label??machine.id,machine.id));
        field(grant,'role').replaceChildren(...(member.role==='admin'?[new Option('Manager','manager')]:[]),new Option('Developer','developer'));
        const updateMachineField=()=>{
          const needed=field(grant,'role').value==='developer';
          machineField.disabled=!needed;
          machineField.required=needed;
        };
        field(grant,'role').onchange=updateMachineField;
        updateMachineField();
        for (const m of members.docs) {
          const info=m.data(), row=nameNode('li','');
          row.append(nameNode('strong',roleLabel(info.role)),nameNode('code',m.id));
          if (member.role==='admin' && info.role!=='admin') {
            const revoke=nameNode('button',t('Revocă accesul','Revoke access'));
            revoke.type='button'; revoke.className='button secondary';
            revoke.addEventListener('click',()=> action(()=>sdk.deleteDoc(path(id,memberships,m.id)),()=>loadDetail(id)));
            row.append(revoke);
          }
          roster.append(row);
        }
        roster.hidden=false;
        grant.hidden=false;
        if (machines.empty) get('machine').textContent=t('Nicio mașină înscrisă în echipă.','No machine has been enrolled in this team.');
      } else {
        get('machine').textContent=data.exists() ? (data.data().label??data.id) : t('Mașina atribuită nu este disponibilă.','The assigned machine is unavailable.');
        release.hidden=!data.exists();
      }
      setStatus('','');
    } catch { if (same(run,account)) setStatus('Nu am putut verifica accesul la echipă.','Team access could not be verified.'); }
  }
  async function refresh(selected='') {
    const run=++ticket, account=user;
    clearDetail();
    picker.replaceChildren(new Option(t('Alege o echipă','Choose a team'),''));
    if (!account) return;
    setStatus('Se încarcă echipele…','Loading teams…');
    try {
      const rows=await sdk.getDocsFromServer(sdk.query(sdk.collectionGroup(db,memberships),sdk.where('uid','==',account.uid),sdk.limit(50)));
      if (!same(run,account)) return;
      const named=await Promise.all(rows.docs.map(async row=>{
        const {teamId}=row.data();
        try { const snap=await sdk.getDocFromServer(path(teamId)); return snap.exists()?[teamId,snap.data().name]:null; } catch { return null; }
      }));
      if (!same(run,account)) return;
      for (const option of named.filter(Boolean).sort((a,b)=>a[1].localeCompare(b[1]))) picker.add(new Option(option[1],option[0]));
      setStatus(rows.empty?'Nu faci parte încă dintr-o echipă.':'',rows.empty?'You do not belong to a team yet.':'');
      if (selected && [...picker.options].some(option=>option.value===selected)) {
        picker.value=selected;
        await loadDetail(selected);
      }
    } catch { if (same(run,account)) setStatus('Lista echipelor nu este disponibilă.','The team list is not available.'); }
  }
  async function action(run, after, confirmation) {
    if (!user || !isCurrent(user) || busy) return;
    const account=user;
    const selection=ticket;
    busy=true;
    try {
      await run();
      if (!same(selection,account)) return;
      if (after) await after();
      if (user===account && confirmation) setStatus(...confirmation);
    } catch {
      if (same(selection,account)) setStatus('Acțiunea a fost respinsă sau datele nu sunt valide.','The action was denied or the details are invalid.');
    } finally { busy=false; }
  }
  create.addEventListener('submit',event=>{
    event.preventDefault();
    const owner=uid(), name=field(create,'name').value.trim();
    if (!owner || name.length<2) return;
    const ref=sdk.doc(sdk.collection(db,teams));
    void action(async()=>{
      const batch=sdk.writeBatch(db);
      batch.set(ref,{name,ownerUid:owner,createdAt:sdk.serverTimestamp()});
      batch.set(path(ref.id,memberships,owner),{uid:owner,teamId:ref.id,role:'admin',machineId:''});
      await batch.commit();
    },()=>{create.reset();return refresh(ref.id);});
  });
  grant.addEventListener('submit',event=>{
    event.preventDefault();
    if (!team) return;
    const memberId=field(grant,'uid').value.trim(), role=field(grant,'role').value;
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(memberId)) return;
    const id=team.id, machineId=role==='developer'?field(grant,'machine').value:'';
    void action(()=>sdk.setDoc(path(id,memberships,memberId),{uid:memberId,teamId:id,role,machineId}),()=>loadDetail(id));
  });
  release.addEventListener('submit',event=>{
    event.preventDefault();
    if (!team?.machine || team.role!=='developer') return;
    const repository=field(release,'url').value.trim(), version=field(release,'version').value.trim(), sha256=field(release,'sha256').value.trim().toLowerCase();
    void action(()=>sdk.addDoc(sdk.collection(db,teams,team.id,'machines',team.machine,'releaseRequests'),{
      requestedBy:uid(),version,artifactUrl:repository,sha256,state:'awaiting_runner',createdAt:sdk.serverTimestamp(),
    }),()=>release.reset(),['Cererea a fost salvată. APK-ul nu a fost instalat pe mașină.','The request was saved. The APK has not been installed on the machine.']);
  });
  picker.addEventListener('change',()=>void loadDetail(picker.value));
  get('reload').addEventListener('click',()=>void refresh(picker.value));
  get('uid').addEventListener('click',async()=>{
    if (!uid() || !isCurrent(user)) return;
    try { await navigator.clipboard.writeText(uid()); setStatus('ID-ul contului a fost copiat.','Your account ID was copied.'); }
    catch { setStatus('ID-ul nu a putut fi copiat.','The account ID could not be copied.'); }
  });
  return {setUser(next) {
    if(next?.uid===user?.uid) return;
    user=next; ++ticket;
    clearDetail(); create.reset();
    picker.replaceChildren();
    status.textContent='';
    if(user) void refresh();
  }};
}
