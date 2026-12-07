import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { selectAccountRoute } from '../public/account-ui.mjs';

test('route selection never exposes signed-in views in guest navigation', () => {
  for (const route of ['machines', 'preferences', 'releases', 'manage-account', 'unknown']) {
    assert.equal(selectAccountRoute('#' + route, false), 'sign-in');
  }
  assert.equal(selectAccountRoute('#register', false), 'register');
  assert.equal(selectAccountRoute('#reset', false), 'reset');
});

test('workspace deep links select views and guest hashes fall back to Machines', () => {
  for (const route of ['machines', 'preferences', 'releases', 'manage-account']) {
    assert.equal(selectAccountRoute('#' + route, true), route);
  }
  assert.equal(selectAccountRoute('#register', true), 'machines');
  assert.equal(selectAccountRoute('', true), 'machines');
});

test('account view controls begin hidden, inside the authenticated shell', async () => {
  const html = await readFile(new URL('../public/account.html', import.meta.url), 'utf8');
  assert.match(html, /data-account-guest hidden/);
  assert.match(html, /data-account-user hidden/);
  assert.match(html, /data-account-ready hidden/);
  assert.match(html, /id="releases"[^>]+data-workspace-panel hidden/);
  assert.match(html, /data-release-browser hidden/);
  assert.match(html, /data-sign-in-methods hidden/);
  for (const field of ['email-sign-in', 'email-sign-up', 'password-reset']) {
    assert.match(html, new RegExp('id="' + field + '"'));
  }
  assert.match(html, /name="passwordConfirmation"[^>]+required/);
});