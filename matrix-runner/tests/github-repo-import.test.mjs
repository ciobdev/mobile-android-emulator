import test from 'node:test';
import assert from 'node:assert/strict';
import { listPublicGitHubRepos } from '../public/github-repo-import.mjs';

const result = (value, status = 200) => ({ status, ok: status < 300, json: async () => value });
const repo = (name, overrides = {}) => ({
  owner: { id: 123 },
  private: false,
  visibility: 'public',
  name,
  default_branch: 'main',
  ...overrides,
});

test('maps only public repositories owned by the linked identity; sends no credentials', async () => {
  const calls = [];
  const signal = new AbortController().signal;
  const value = await listPublicGitHubRepos('123', { signal, fetchImpl: async (url, options) => {
    calls.push({ url, options });
    if (calls.length === 1) return result({ id: 123, login: 'New-Name', public_repos: 3 });
    return result([
      repo('Build.Android', { html_url: 'https://example.test/ignore-me', archived: true }),
      repo('private', { private: true }),
      repo('internal', { visibility: 'internal' }),
      repo('foreign-owner', { owner: { id: 124 } }),
      repo('BUILD.ANDROID'),
      repo('..'),
      repo('a/b'),
    ]);
  } });
  assert.equal(calls[0].url, 'https://api.github.com/user/123');
  assert.match(calls[1].url, /^https:\/\/api\.github\.com\/users\/New-Name\/repos\?/);
  for (const { options } of calls) {
    assert.equal(options.signal, signal);
    assert.equal(options.credentials, 'omit');
    assert.equal(options.redirect, 'error');
    assert.deepEqual(options.headers, { Accept: 'application/vnd.github+json' });
  }
  assert.deepEqual(value, { repositories: [{
    fullName: 'New-Name/Build.Android', name: 'Build.Android', defaultBranch: 'main',
    htmlUrl: 'https://github.com/New-Name/Build.Android', archived: true,
  }], truncated: false });
});

test('rejects invalid ID before fetch and refuses mismatched API identities', async () => {
  await assert.rejects(listPublicGitHubRepos('123/path', {
    fetchImpl: () => assert.fail('invalid ID must not leave the browser'),
  }), /github-invalid-account/);
  let queries = 0;
  await assert.rejects(listPublicGitHubRepos('123', {
    fetchImpl: async () => { queries += 1; return result({ id: 23, login: 'wrong' }); },
  }), /github-invalid-identity/);
  assert.equal(queries, 1);
});

test('bounds pagination and reports truncation; handles rate limits', async () => {
  const pages = [];
  const found = await listPublicGitHubRepos('123', { fetchImpl: async url => {
    if (url.endsWith('/user/123')) return result({ id: 123, login: 'owner', public_repos: 550 });
    const page = Number(new URL(url).searchParams.get('page'));
    pages.push(page);
    return result(Array.from({ length: 30 }, (_, index) => repo('repo-' + page + '-' + index)));
  } });
  assert.deepEqual(pages, [1, 2, 3]);
  assert.equal(found.repositories.length, 90);
  assert.equal(found.truncated, true);
  await assert.rejects(listPublicGitHubRepos('123', {
    fetchImpl: async () => result(null, 429),
  }), /github-rate-limit/);
});
