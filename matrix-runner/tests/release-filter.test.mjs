import test from 'node:test';
import assert from 'node:assert/strict';
import { filterReleaseRows } from '../public/release-format.mjs';

const rows = [
 { tag: 'v1.0-Stable', assets: [{name:'phone.apk'}, {name:'tablet.apk'}] },
 { tag: 'v2.0-Beta', assets: [{name:'phone-BETA.apk'}, {name:'tv.apk'}] },
];

test('a tag match keeps the full release; filename matches return only matching files', () => {
 assert.deepEqual(filterReleaseRows(rows,' BETA '), [rows[1]]);
 const out=filterReleaseRows(rows,'PHONE');
 assert.deepEqual(out.map(row=>row.assets.map(asset=>asset.name)), [['phone.apk'],['phone-BETA.apk']]);
 assert.equal(rows[0].assets.length,2);
});
test('a blank filter keeps all loaded records and no-match leaves no visible records', () => {
 assert.equal(filterReleaseRows(rows,'  '),rows);
 assert.deepEqual(filterReleaseRows(rows,'not present'),[]);
});
