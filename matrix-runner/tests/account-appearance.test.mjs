import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeAppearance } from '../public/account-appearance.mjs';
import { normalizeChecklist } from '../public/setup-checklist.mjs';
test('uses whitelisted display settings and recovers safe defaults',()=>{
  assert.deepEqual(normalizeAppearance({density:'compact',textSize:'large',motion:'reduce'}),{density:'compact',textSize:'large',motion:'reduce'});
  assert.deepEqual(normalizeAppearance({density:'other',textSize:99,motion:null}),{density:'comfortable',textSize:'standard',motion:'system'});
});
test('setup checklist drops unknown values and duplicate entries',()=>{
  assert.deepEqual(normalizeChecklist(['build','source','source','outside']),['source','build']);
  assert.deepEqual(normalizeChecklist({build:true}),[]);
});
