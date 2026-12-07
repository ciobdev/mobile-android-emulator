import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseRepo,normalizeReleases} from '../public/release-format.mjs';
test('allow only unambiguous GitHub repository identifiers',()=>{
 assert.deepEqual(parseRepo('ciobdev/mobile-android-emulator'),['ciobdev','mobile-android-emulator']);
 assert.deepEqual(parseRepo('https://github.com/ciobdev/demo.git/'),['ciobdev','demo']);
 for(const url of ['https://example.test/ciobdev/demo','https://github.com.evil.test/ciobdev/demo','https://github.com/ciobdev/demo/releases','https://user@github.com/ciobdev/demo','ciobdev/..','ciobdev/a?x=3'])assert.equal(parseRepo(url),null,url);
});
test('APK matches are grouped by release and only use uploaded GitHub links',()=>{
 const asset=(name,browser_download_url, state='uploaded')=>({name,browser_download_url,state,size:100});
 const res=normalizeReleases([{tag_name:'v1',assets:[asset('a.APK','https://github.com/a/b/releases/download/v1/a.APK'),asset('readme.txt','https://github.com/a/b/releases/download/v1/readme.txt'),asset('b.apk','https://other.test/a/b/releases/download/v1/b.apk'),asset('c.apk','https://github.com/a/b/releases/download/v1/c.apk','new')]},{tag_name:'draft',draft:true,assets:[asset('a.apk','https://github.com/a/b/releases/download/v1/a.apk')]}]);
 assert.equal(res.length,1);assert.equal(res[0].tag,'v1');assert.deepEqual(res[0].assets.map(v=>v.name),['a.APK']);
});
