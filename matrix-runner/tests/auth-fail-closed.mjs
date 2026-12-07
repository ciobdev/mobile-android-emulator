import './account-appearance.test.mjs';
import './release-filter.test.mjs';
import './pending-provider-link.test.mjs';
import '../github-import/tests/worker.test.mjs';
import '../github-import/tests/actions-artifacts.test.mjs';
import './account-navigation.test.mjs';
import './site-navigation.test.mjs';
// Cloudflare Workers Builds runs this entry point.
import './account-validation.test.mjs';
import './release-format.mjs';
import './release-access.test.mjs';
import './account-oauth.test.mjs';
import './github-repo-import.test.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
test('disabled without a dedicated project', async () => {
  const button = {};
  const elements = {'auth-guest':{querySelectorAll:() => [button]},'auth-user':{},'auth-status':{}};
  globalThis.document = {getElementById:id=>elements[id]};
  await import('../public/auth.mjs');
  assert.equal(button.disabled,true);
  assert.equal(elements['auth-guest'].hidden,true);
  assert.equal(elements['auth-user'].hidden,true);
  assert.match(elements['auth-status'].textContent,/nu sunt încă disponibile/);
});

