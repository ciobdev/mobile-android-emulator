import test from 'node:test';
import assert from 'node:assert/strict';
import { identity, json64, encode, linkedGitHubIdentity } from '../src/identity.mjs';
import { createHandler } from '../src/worker.mjs';

const root='https://mobile-emulator.thrivesolution.ro/api/github/';
const env={GITHUB_APP_SLUG:'matrix-test',GITHUB_APP_CLIENT_ID:'test',GITHUB_APP_PRIVATE_KEY:'unused in tests'};
const verify=async()=> '123';
function mock(installMode, calls, overrides={}) {
  return async (url,options) => {
    const {pathname,searchParams}=new URL(url);
    calls.push([pathname,options?.headers?.Authorization,options?.body]);
    const inst={ id:12, account:{id:123,type:'User'}, repository_selection:installMode,...overrides };
    if (pathname==='/user/123') return Response.json({id:123,login:'alice',type:'User'});
    if (pathname==='/users/alice/installation') return Response.json(inst);
    if (pathname==='/app/installations/12/access_tokens') return Response.json({token:'test-installation-token'});
    if (pathname==='/installation/repositories') {
      const privateRepo={id:32,owner:{id:123},full_name:'alice/private',private:true};
      if (searchParams.get('page')==='2') return Response.json({total_count:101,repositories:[privateRepo]});
      const publicRepo={id:77,owner:{id:123},full_name:'alice/public',private:false};
      const mixed=Array.from({length:99},(_,i)=>({...publicRepo,id:100+i,full_name:'alice/public-'+i}));
      return Response.json({total_count:101,repositories:[...mixed,{id:33,owner:{id:999},full_name:'other/private',private:true}]});
    }
    if (pathname==='/repositories/32') return Response.json({id:32,owner:{id:123},full_name:'alice/private',private:true});
    if (pathname==='/repositories/33') return Response.json({id:33,owner:{id:999},full_name:'other/private',private:true});
    if (pathname==='/repos/alice/private/releases') return Response.json([{tag_name:'v1',assets:[{name:'a.apk',state:'uploaded',browser_download_url:'https://github.com/alice/private/releases/download/v1/a.apk'}]}]);
    if (pathname==='/repos/alice/public') return Response.json({id:77,private:false});
    if (pathname==='/repos/alice/public/actions/artifacts') return Response.json({total_count:0,artifacts:[]});
    return new Response(null,{status:404});
  };
}
test('unauthenticated requests never reach GitHub',async()=>{
  const calls=[];
  const h=createHandler({readIdentity:async()=>{throw new Error('test');},fetchImpl:mock('selected',calls)});
  const r=await h(new Request(root+'repositories'),env);
  assert.equal(r.status,401); assert.equal(calls.length,0);
});
test('all repositories lists authorized public and private repos over multiple pages',async()=>{
  const calls=[];
  const h=createHandler({readIdentity:verify,signApp:async()=> 'app-token',fetchImpl:mock('all',calls)});
  const first=await h(new Request(root+'repositories'),env);
  assert.equal(first.status,200);
  assert.equal(first.headers.get('Cache-Control'),'private, no-store');
  const data=await first.json();
  assert.equal(data.repositories.length,99);
  assert.equal(data.repositories.every(item=>item.fullName.startsWith('alice/') && !item.private),true);
  assert.equal(data.nextPage,2);
  const second=await h(new Request(root+'repositories?page=2'),env);
  assert.deepEqual(await second.json(),{repositories:[{id:32,fullName:'alice/private',private:true,defaultBranch:''}],nextPage:null,truncated:false});
  assert.equal((await h(new Request(root+'repositories?page=0'),env)).status,400);
});
test('wrong-owner, organization, suspended and unknown installations cannot mint tokens',async()=>{
  for (const overrides of [{account:{id:999,type:'User'}},{account:{id:123,type:'Organization'}},{suspended_at:'now'},{repository_selection:'unknown'}]) {
    const calls=[];
    const h=createHandler({readIdentity:verify,signApp:async()=> 'app-token',fetchImpl:mock('all',calls,overrides)});
    const r=await h(new Request(root+'repositories'),env);
    assert.equal(r.status,403);
    assert.equal((await r.json()).error,'installation_not_authorized');
    assert.equal(calls.some(([p])=>p.includes('access_tokens')),false);
  }
});
test('private release lookup uses a repo-scoped token and checks ownership',async()=>{
  const calls=[];
  const h=createHandler({readIdentity:verify,signApp:async()=> 'app-token',fetchImpl:mock('selected',calls)});
  const r=await h(new Request(root+'releases?id=32'),env);
  assert.equal(r.status,200);
  assert.equal(r.headers.get('Cache-Control'),'private, no-store');
  assert.equal((await r.json()).releases[0].assets[0].name,'a.apk');
  const minted=calls.find(([p])=>p.includes('access_tokens'));
  assert.deepEqual(JSON.parse(minted[2]).repository_ids,[32]);
  assert.equal(calls.find(([p])=>p.endsWith('/releases'))[1],'Bearer test-installation-token');
  assert.equal((await h(new Request(root+'releases?id=33'),env)).status,404);
});
test('public Actions metadata never receives the Firebase or GitHub token',async()=>{
  const calls=[];
  const h=createHandler({readIdentity:async()=>null,fetchImpl:mock('selected',calls)});
  const r=await h(new Request(root+'actions?publicRepo=alice%2Fpublic',{headers:{Authorization:'Bearer internal-test'}}),{});
  assert.equal(r.status,200);
  assert.deepEqual((await r.json()).artifacts,[]);
  assert.equal(calls.every(([,token])=>token===undefined),true);
});
test('Firebase identity verifies signature and project, and refuses forged token bodies',async()=>{
  const now=Math.floor(Date.now()/1000);
  const claims={iss:'https://securetoken.google.com/matrix-runner',aud:'matrix-runner',sub:'test',iat:now-5,exp:now+60,auth_time:now-5,email_verified:true,firebase:{identities:{'github.com':['123']}}};
  assert.throws(()=>linkedGitHubIdentity({...claims,exp:now-1},now));
  assert.throws(()=>linkedGitHubIdentity({...claims,email_verified:false},now));
  assert.throws(()=>linkedGitHubIdentity({...claims,aud:'another-project'},now));
  const alg={name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'};
  const key=await crypto.subtle.generateKey(alg,true,['sign','verify']);
  const jwk=await crypto.subtle.exportKey('jwk',key.publicKey);
  const head=json64({alg:'RS256',kid:'test-key'});
  const data=head+'.'+json64(claims);
  const sig=encode(await crypto.subtle.sign(alg.name,key.privateKey,new TextEncoder().encode(data)));
  const request = jwt => new Request(root+'status',{headers:{Authorization:'Bearer '+jwt}});
  const fetchImpl=async()=>Response.json({keys:[{...jwk,kid:'test-key'}]});
  assert.equal(await identity(request(data+'.'+sig),fetchImpl),'123');
  await assert.rejects(identity(request(head+'.'+json64({...claims,sub:'changed'})+'.'+sig),fetchImpl),/Bad signature/);
});

test('unavailable Firebase keys are not reported as an unverified email',async()=>{
  const header=json64({alg:'RS256',kid:'intended-rotation-key'});
  const request=new Request(root+'status',{headers:{Authorization:'Bearer '+header+'.e30.AA'}});
  let calls=0;
  const h=createHandler({fetchImpl:async url=>{
    assert.match(url,/^https:\/\/www[.]googleapis[.]com\//);
    calls++;
    return Response.json({}, {status:503});
  }});
  const first=await h(request,env);
  assert.equal(first.status,503);
  assert.deepEqual(await first.json(),{error:'auth_verifier_unavailable'});
  assert.equal((await h(request,env)).status,503);
  assert.equal(calls,1);
});
test('unknown signing key refreshes the cached Google key set once',async()=>{
  const {mock}=await import('node:test');
  const at=new Date();
  mock.timers.enable({apis:['Date'],now:at});
  try {
    const alg={name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'};
    const key=await crypto.subtle.generateKey(alg,true,['sign','verify']);
    const jwk=await crypto.subtle.exportKey('jwk',key.publicKey);
    const now=Math.floor(at.getTime()/1000);
    const claims={iss:'https://securetoken.google.com/matrix-runner',aud:'matrix-runner',sub:'test',iat:now-5,exp:now+60,auth_time:now-5,email_verified:true,firebase:{identities:{'github.com':['123']}}};
    const request=async kid=>{
      const data=json64({alg:'RS256',kid})+'.'+json64(claims);
      const sig=encode(await crypto.subtle.sign(alg.name,key.privateKey,new TextEncoder().encode(data)));
      return new Request(root+'status',{headers:{Authorization:'Bearer '+data+'.'+sig}});
    };
    let calls=0;
    const fetchImpl=async()=>Response.json({keys:[{...jwk,kid:++calls===1?'old':'new'}]},{headers:{'cache-control':'max-age=300'}});
    assert.equal(await identity(await request('old'),fetchImpl),'123');
    await assert.rejects(identity(await request('new'),fetchImpl),/Unknown key/);
    assert.equal(calls,1);
    mock.timers.tick(15001);
    assert.equal(await identity(await request('new'),fetchImpl),'123');
    assert.equal(calls,2);
  } finally { mock.timers.reset(); }
});
