const API = 'https://api.github.com';
const PAGE_SIZE = 30;
const MAX_PAGES = 3;
const githubId = /^[1-9]\d{0,15}$/;
const githubLogin = /^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/i;
const githubRepo = /^[\w.-]{1,100}$/;

function matchesId(value, id) {
  return Number.isSafeInteger(value) && String(value) === id;
}

async function json(path, { fetchImpl, signal }) {
  const response = await fetchImpl(API + path, {
    signal,
    credentials: 'omit',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    headers: { Accept: 'application/vnd.github+json' },
  });
  if (response.status === 403 || response.status === 429) throw new Error('github-rate-limit');
  if (response.status === 404) throw new Error('github-account-not-found');
  if (!response.ok) throw new Error('github-request-failed');
  return response.json();
}

function project(row, id, login) {
  if (!matchesId(row?.owner?.id, id) || row.private !== false ||
      (row.visibility && row.visibility !== 'public')) return null;
  const name = row.name;
  if (typeof name !== 'string' || name === '.' || name === '..' || !githubRepo.test(name)) return null;
  const fullName = login + '/' + name;
  return {
    fullName,
    name,
    defaultBranch: typeof row.default_branch === 'string' ? row.default_branch : '',
    htmlUrl: 'https://github.com/' + fullName,
    archived: row.archived === true,
  };
}

// Pass the numeric uid of the linked Firebase github.com provider, never a token.
// This lists public metadata only; selecting a repo can prefill the APK release search.
export async function listPublicGitHubRepos(id, { signal, fetchImpl = globalThis.fetch } = {}) {
  if (typeof id !== 'string' || !githubId.test(id)) throw new TypeError('github-invalid-account');
  const request = { fetchImpl, signal };
  const account = await json('/user/' + id, request);
  const login = account?.login;
  if (!matchesId(account?.id, id) || typeof login !== 'string' || !githubLogin.test(login)) {
    throw new Error('github-invalid-identity');
  }
  const repositories = [];
  const seen = new Set();
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const rows = await json('/users/' + login + '/repos?type=owner&sort=pushed&direction=desc&per_page=' + PAGE_SIZE + '&page=' + page, request);
    if (!Array.isArray(rows) || rows.length > PAGE_SIZE) throw new Error('github-invalid-response');
    for (const row of rows) {
      const repository = project(row, id, login);
      if (!repository) continue;
      const key = repository.fullName.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      repositories.push(repository);
    }
    const scanned = (page - 1) * PAGE_SIZE + rows.length;
    const knownTotal = Number.isSafeInteger(account.public_repos) && account.public_repos >= 0;
    if (rows.length < PAGE_SIZE || (knownTotal && scanned >= account.public_repos)) {
      return { repositories, truncated: false };
    }
  }
  return { repositories, truncated: true };
}
