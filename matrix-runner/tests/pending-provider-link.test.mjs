import test from 'node:test';
import assert from 'node:assert/strict';
import { createPendingProviderLink } from '../public/pending-provider-link.mjs';

for (const providerId of ['google.com','github.com']) {
  test('links '+providerId+' only to the same verified email after sign-in',()=>{
    const flow=createPendingProviderLink();
    const credential={providerId};
    assert.equal(flow.remember({providerId,email:'Existing@example.test',credential}),true);
    assert.deepEqual(flow.consume({email:'existing@example.test',emailVerified:false}),{state:'unverified'});
    assert.deepEqual(flow.consume({email:'existing@example.test',emailVerified:true}),{state:'ready',credential});
    assert.deepEqual(flow.consume({email:'existing@example.test',emailVerified:true}),{state:'none'});
  });
}
test('refuses missing provider email, wrong signed-in account and expired credentials',()=>{
  let t=0;
  const flow=createPendingProviderLink({now:()=>t,maxAgeMs:100});
  const providerId='github.com', credential={providerId};
  assert.equal(flow.remember({providerId,credential}),false);
  assert.equal(flow.remember({providerId,email:'a@example.test',credential}),true);
  assert.equal(flow.consume({email:'b@example.test',emailVerified:true}).state,'mismatch');
  assert.equal(flow.consume({email:'a@example.test',emailVerified:true}).state,'none');
  flow.remember({providerId,email:'a@example.test',credential});
  t=100;
  assert.equal(flow.consume({email:'a@example.test',emailVerified:true}).state,'expired');
});
