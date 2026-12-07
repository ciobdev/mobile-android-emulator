import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, limit, query, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';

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
