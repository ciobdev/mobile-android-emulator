import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createReleaseBrowser } from '../public/release-browser.mjs';

test('public navigation and the old APK URL expose no lookup', async () => {
  for (const page of ['index', 'contact', 'legal', 'releases']) {
    const html = await readFile(new URL('../public/'+page+'.html', import.meta.url), 'utf8');
    assert.doesNotMatch(html, /release-form|release-browser\.mjs|href="\/releases(?:\.html)?"/);
  }
  const account = await readFile(new URL('../public/account.html', import.meta.url), 'utf8');
  assert.match(account, /data-release-browser hidden/);
});

test('APK lookup is closed until verified sign-in; sign-out clears and cancels', async t => {
  const handlers = {};
  const nodes = {
    'release-form': {
      addEventListener: (_, fn) => { handlers.submit = fn; },
      reset: () => { nodes.repository.value = ''; },
    },
    repository: { value: '' },
    'release-status': { textContent: '' },
    'release-results': { replaceChildren() { this.cleared = true; } },
    'more-releases': { addEventListener: (_, fn) => { handlers.more = fn; } },
  };
  const section = { hidden: true, querySelector: id => nodes[id.slice(1)] };
  const requests = [];
  t.mock.method(globalThis, 'fetch', (url, options) => {
    requests.push({ url, options });
    return new Promise(resolve => { requests.at(-1).resolve = resolve; });
  });
  const control = createReleaseBrowser(section, 'en');
  const submit = () => {
    nodes.repository.value = 'ciobdev/mobile-android-emulator';
    handlers.submit({ preventDefault() {} });
  };
  submit();
  control.setUser({ uid: 'one', email: 'test@example.test', emailVerified: false });
  submit();
  assert.equal(section.hidden, true);
  assert.equal(requests.length, 0);
  control.setUser({ uid: 'one', email: 'test@example.test', emailVerified: true });
  assert.equal(section.hidden, false);
  submit();
  assert.equal(requests.length, 1);
  assert.equal(requests[0].options.credentials, 'omit');
  assert.equal(requests[0].options.headers.Authorization, undefined);
  control.setUser(null);
  assert.equal(section.hidden, true);
  assert.equal(requests[0].options.signal.aborted, true);
  assert.equal(nodes.repository.value, '');
  assert.equal(nodes['release-results'].cleared, true);
  handlers.more();
  submit();
  assert.equal(requests.length, 1);
  requests[0].resolve({ ok: true, json: async () => [] });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(nodes['release-status'].textContent, '');
});
