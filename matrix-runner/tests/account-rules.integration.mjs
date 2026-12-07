import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, limit, query, serverTimestamp, setDoc, updateDoc, writeBatch, where, collectionGroup } from 'firebase/firestore';

let emu;
const profile = (uid, db) => doc(db, 'matrixRunnerProfiles', uid);
const consent = (uid, db) => doc(db, 'matrixRunnerContact', uid);
const machines = (uid, db) => collection(db, 'matrixRunnerUsers', uid, 'machines');
const testProfile = () => ({
  givenName:'Test', familyName:'Person', phone:'', phoneCountry:'', source:'github', locale:'ro',
  onboardingFinished:false, createdAt:serverTimestamp(), updatedAt:serverTimestamp(),
});
const testConsent = () => ({ email:'owner@example.test', consent:true,
  consentVersion:'matrix-runner-contact-v1', consentedAt:serverTimestamp() });
const account = (uid, provider = 'password', verified = true) => emu.authenticatedContext(uid, {
  email: `${uid}@example.test`, email_verified: verified, firebase: { sign_in_provider:provider },
}).firestore();
before(async () => {
  emu = await initializeTestEnvironment({
    projectId:'demo-matrix-account', firestore:{ rules:await readFile(new URL('../firestore.rules', import.meta.url), 'utf8') },
  });
});
after(async () => { await emu?.cleanup(); });

test('profile cannot be listed or modified by another user, unauthenticated, unverified or unsupported identities', async () => {
  const owner = account('owner');
  await assertSucceeds(setDoc(profile('owner',owner), testProfile()));
  await assertSucceeds(getDoc(profile('owner',owner)));
  await assertFails(getDocs(collection(owner, 'matrixRunnerProfiles')));
  await assertFails(getDoc(profile('owner',account('other'))));
  await assertFails(updateDoc(profile('owner',account('other')), { givenName:'Wrong' }));
  await assertFails(deleteDoc(profile('owner',account('other'))));
  await assertFails(getDoc(profile('owner',emu.unauthenticatedContext().firestore())));
  await assertFails(setDoc(profile('unverified',account('unverified','password',false)), testProfile()));
  await assertFails(setDoc(profile('anonymous',account('anonymous','anonymous')), testProfile()));
});

test('fields and lifecycle are validated; GitHub owner can write and remove own record', async () => {
  const git = account('git','github.com');
  const ref = profile('git',git);
  await assertFails(setDoc(ref, {...testProfile(), email:'git@example.test'}));
  await assertFails(setDoc(ref, {...testProfile(), phone:'123', phoneCountry:'RO'}));
  await assertFails(setDoc(ref, {...testProfile(), phone:'+40712345678', phoneCountry:''}));
  await assertFails(setDoc(ref, {...testProfile(), source:'arbitrary'}));
  await assertSucceeds(setDoc(ref, {...testProfile(), phone:'+40712345678', phoneCountry:'RO'}));
  await assertFails(updateDoc(ref, { createdAt:serverTimestamp(), updatedAt:serverTimestamp() }));
  await assertSucceeds(updateDoc(ref, { onboardingFinished:true, updatedAt:serverTimestamp() }));
  await assertFails(updateDoc(ref, { onboardingFinished:false, updatedAt:serverTimestamp() }));
  await assertSucceeds(deleteDoc(ref));
});

test('only explicit verified same-address consent is writable; owner may withdraw', async () => {
  const owner = account('owner');
  const ref = consent('owner',owner);
  await assertFails(setDoc(ref, {...testConsent(), email:'different@example.test'}));
  await assertFails(setDoc(ref, {...testConsent(), consent:false}));
  await assertFails(setDoc(consent('owner',account('owner','password',false)), testConsent()));
  await assertSucceeds(setDoc(ref, testConsent()));
  await assertFails(getDoc(consent('owner',account('other'))));
  await assertSucceeds(deleteDoc(ref));
});

test('machines are trusted-writer only, and collection reads are bounded and owner-verified', async () => {
  await emu.withSecurityRulesDisabled(async context => {
    await setDoc(doc(machines('owner',context.firestore()), 'test-host'), { label:'Test host' });
  });
  const owner = account('owner');
  await assertSucceeds(getDocs(query(machines('owner',owner), limit(50))));
  await assertSucceeds(getDoc(doc(machines('owner',owner), 'test-host')));
  await assertFails(getDocs(query(machines('owner',owner), limit(51))));
  await assertFails(getDocs(machines('owner',owner)));
  await assertFails(getDocs(query(machines('owner',account('other')), limit(1))));
  await assertFails(getDocs(query(machines('owner',account('owner','password',false)), limit(1))));
  await assertFails(setDoc(doc(machines('owner',owner), 'forged-host'), { label:'Fake' }));
  await assertFails(deleteDoc(doc(machines('owner',owner),'test-host')));
});

const teamRef = (db,id='alpha')=>doc(db,'matrixRunnerTeams',id);
const teamMembers = 'matrixRunnerTeamMemberships';
const memberRef = (db,uid,id='alpha')=>doc(db,'matrixRunnerTeams',id,teamMembers,uid);
const machineRef = (db,id,team='alpha')=>doc(db,'matrixRunnerTeams',team,'machines',id);
const grant = (uid,role,machineId='',teamId='alpha')=>({uid,teamId,role,machineId});
const reqRef = (db,machine,id='sample')=>doc(db,'matrixRunnerTeams','alpha','machines',machine,'releaseRequests',id);
const release = uid => ({
  requestedBy:uid,version:'v1.2.3',artifactUrl:'https://github.com/alice/app/releases/download/v1.2.3/app.apk',
  sha256:'a'.repeat(64),state:'awaiting_runner',createdAt:serverTimestamp(),
});
test('team roles are tenant scoped, immutable for developers, with server-only settings and status',async()=>{
  const admin=account('alice'),manager=account('manager'),dev=account('alice-dev'),outsider=account('outsider');
  await assertFails(setDoc(teamRef(admin),{name:'Alpha Lab',ownerUid:'alice',createdAt:serverTimestamp()}));
  const batch=writeBatch(admin);
  batch.set(teamRef(admin),{name:'Alpha Lab',ownerUid:'alice',createdAt:serverTimestamp()});
  batch.set(memberRef(admin,'alice'),grant('alice','admin'));
  await assertSucceeds(batch.commit());
  await emu.withSecurityRulesDisabled(async context=>{
    const db=context.firestore();
    await Promise.all([
      setDoc(machineRef(db,'one'),{label:'Lab One'}),
      setDoc(machineRef(db,'two'),{label:'Lab Two'}),
      setDoc(machineRef(db,'outside','beta'),{label:'Other Team'}),
      setDoc(doc(db,'matrixRunnerTeams','alpha','runnerSettings','one'),{marker:'server-only'}),
    ]);
  });
  await assertSucceeds(setDoc(memberRef(admin,'manager'),grant('manager','manager')));
  await assertSucceeds(setDoc(memberRef(admin,'alice-dev'),grant('alice-dev','developer','one')));
  await assertFails(setDoc(memberRef(manager,'outsider'),grant('outsider','manager')));
  await assertFails(setDoc(memberRef(admin,'outsider'),grant('outsider','developer','outside')));
  await assertFails(updateDoc(memberRef(dev,'alice-dev'),{role:'manager'}));
  await assertFails(updateDoc(memberRef(manager,'alice-dev'),{role:'manager',machineId:''}));
  await assertFails(deleteDoc(memberRef(admin,'alice')));
  await assertFails(getDoc(teamRef(outsider)));
  await assertSucceeds(getDoc(teamRef(dev)));
  await assertFails(getDocs(query(collectionGroup(dev,teamMembers),where('uid','==','manager'),limit(50))));
  const found=await assertSucceeds(getDocs(query(collectionGroup(dev,teamMembers),where('uid','==','alice-dev'),limit(50))));
  if (found.size !== 1) throw new Error('Expected only the signed-in member grant');
  await assertSucceeds(getDoc(machineRef(dev,'one')));
  await assertFails(getDoc(machineRef(dev,'two')));
  await assertFails(getDocs(query(collection(dev,'matrixRunnerTeams','alpha','machines'),limit(50))));
  const settings = db=>doc(db,'matrixRunnerTeams','alpha','runnerSettings','one');
  await assertFails(getDoc(settings(dev)));
  await assertFails(updateDoc(settings(dev),{marker:'changed'}));
  await assertFails(getDoc(settings(manager)));
  await assertFails(updateDoc(machineRef(dev,'one'),{label:'Changed'}));
  await assertSucceeds(setDoc(reqRef(dev,'one'),release('alice-dev')));
  await assertSucceeds(getDoc(reqRef(dev,'one')));
  await assertFails(setDoc(reqRef(dev,'one','ssh'),{...release('alice-dev'),command:'invalid'}));
  await assertFails(setDoc(reqRef(dev,'one','settings'),{...release('alice-dev'),env:{debug:true}}));
  await assertFails(setDoc(reqRef(dev,'one','url'),{...release('alice-dev'),artifactUrl:'https://example.test/a.apk'}));
  await assertFails(setDoc(reqRef(dev,'two'),release('alice-dev')));
  await assertFails(updateDoc(reqRef(dev,'one'),{state:'installed'}));
  await assertSucceeds(updateDoc(memberRef(manager,'alice-dev'),{machineId:'two'}));
  await assertFails(getDoc(machineRef(dev,'one')));
  await assertFails(getDoc(reqRef(dev,'one')));
  await assertSucceeds(getDoc(machineRef(dev,'two')));
  await assertSucceeds(deleteDoc(memberRef(admin,'alice-dev')));
  await assertFails(getDoc(machineRef(dev,'two')));
});
