import test from 'node:test';
import assert from 'node:assert/strict';
import { listActionArtifacts } from '../src/actions-artifacts.mjs';

const API = 'https://api.github.com';
const trust = 'artifacts.example.test';
const time = Date.parse('2026-12-01T00:00:00Z');
const artifact = (id, name, extra = {}) => ({
  id, name, size_in_bytes: 1234, expired: false, expires_at: '2027-01-01T00:00:00Z',
  workflow_run: { id: 871, head_sha:'a'.repeat(40) }, ...extra,
});
const list = (items, extra = {}) => Response.json({ artifacts:items, total_count:items.length, ...extra });

function fixture(names, padding = 0) {
  const local = Buffer.alloc(padding);
  const headers = names.map(name => {
    const bytes = Buffer.from(name);
    const header = Buffer.alloc(46);
    header.writeUInt32LE(0x02014b50);
    header.writeUInt16LE(bytes.length,28);
    return Buffer.concat([header,bytes]);
  });
  const dir = Buffer.concat(headers);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(names.length,8);
  end.writeUInt16LE(names.length,10);
  end.writeUInt32LE(dir.length,12);
  end.writeUInt32LE(local.length,16);
  return Buffer.concat([local,dir,end]);
}

const options = { owner:'ciobdev', repo:'mobile-android-emulator', now:time };

test('lists current artifacts, marks APK-name candidates and exposes only GitHub UI links', async () => {
  const result = await listActionArtifacts({ ...options, fetchImpl:async (url, init)=>{
    assert.equal(url, API+'/repos/ciobdev/mobile-android-emulator/actions/artifacts?per_page=30&page=1');
    assert.equal(init.redirect,'error');
    assert.equal(init.headers.Authorization,undefined);
    return list([artifact(9,'android-apk'), artifact(10,'release bundle'), artifact(11,'old',{ expired:true }),
      artifact(12,'also old',{expires_at:'2025-01-01T00:00:00Z'}), artifact(13,'unsafe\nlabel')]);
  }});
  assert.deepEqual(result.artifacts.map(row=>[row.id,row.apkStatus]),[[9,'candidate'],[10,'uninspected']]);
  assert.equal(result.artifacts[0].htmlUrl,'https://github.com/ciobdev/mobile-android-emulator/actions/runs/871');
  assert.equal(result.truncated,false);
});

test('proves named APK entries even when the artifact name is generic; never forwards the token', async () => {
  const zip = fixture(['outputs/build-2.apk','README.txt']);
  const calls = [];
  const result = await listActionArtifacts({
    ...options, token:'fixture-token', inspectId:9, trustedArchiveHosts:[trust],
    fetchImpl:async (url, init) => {
      calls.push(url);
      if (url.startsWith(API)) {
        assert.equal(init.headers.Authorization,'Bearer fixture-token');
        if (url.endsWith('zip')) {
          assert.equal(init.redirect,'manual');
          return new Response(null,{status:302,headers:{location:'https://'+trust+'/archive?signature=never-expose'}});
        }
        return list([artifact(9,'job output')]);
      }
      assert.equal(init.headers.Authorization,undefined);
      assert.equal(init.credentials,'omit');
      assert.equal(init.redirect,'error');
      assert.equal(init.headers.Range,'bytes=-65557');
      return new Response(zip,{status:206,headers:{'content-range':'bytes 0-'+(zip.length-1)+'/'+zip.length}});
    },
  });
  assert.equal(calls.length,3);
  assert.deepEqual(result.artifacts[0].apkFiles,['outputs/build-2.apk']);
  assert.equal(result.artifacts[0].apkStatus,'confirmed');
  assert.doesNotMatch(JSON.stringify(result),/signature|fixture-token/);
});

test('does not follow a non-allowlisted archive host and never calls HEAD', async () => {
  const result=await listActionArtifacts({
    ...options, token:'fixture-token', inspect:true, trustedArchiveHosts:[trust],
    fetchImpl:async url=>{
      assert.ok(url.startsWith(API));
      if (url.endsWith('zip')) return new Response(null,{status:302,headers:{location:'https://'+trust+'.invalid/secret'}});
      return list([artifact(9,'android-apk')]);
    },
  });
  assert.equal(result.artifacts[0].apkStatus,'candidate');
  assert.deepEqual(result.artifacts[0].apkFiles,[]);
});

test('valid directory without APK yields none, but a full-body 200 leaves it uninspected', async () => {
  for (const rangeWorks of [true,false]) {
    const zip=fixture(['outputs/test.txt']);
    const result=await listActionArtifacts({
      ...options, token:'fixture-token', inspect:true, trustedArchiveHosts:[trust],
      fetchImpl:async url=>{
        if (url.endsWith('zip')) return new Response(null,{status:302,headers:{location:'https://'+trust+'/archive'}});
        if (url.startsWith(API)) return list([artifact(9,'job output')]);
        return rangeWorks
          ? new Response(zip,{status:206,headers:{'content-range':'bytes 0-'+(zip.length-1)+'/'+zip.length}})
          : new Response(zip,{status:200});
      },
    });
    assert.equal(result.artifacts[0].apkStatus,rangeWorks?'none':'uninspected');
  }
});

test('bounds metadata pagination and never retries a GitHub access or rate-limit response', async () => {
  let calls=0;
  let result = await listActionArtifacts({ ...options, fetchImpl:async ()=>{
    calls+=1;
    return list(Array.from({length:30},(_,i)=>artifact(30*calls+i,'a')), {total_count:100});
  }});
  assert.equal(calls,2);
  assert.equal(result.artifacts.length,60);
  assert.equal(result.truncated,true);
  calls=0;
  await assert.rejects(listActionArtifacts({...options, fetchImpl:async()=>{
    calls+=1;
    return new Response(null,{status:429});
  }}),/github-artifacts-rate-or-access/);
  assert.equal(calls,1);
});
