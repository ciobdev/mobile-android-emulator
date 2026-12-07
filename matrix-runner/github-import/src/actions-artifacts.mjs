// GitHub Actions REST list metadata and optional bounded, read-only ZIP directory inspection.
const API = 'https://api.github.com';
const PAGE_SIZE = 30;
const MAX_PAGES = 2;
const MAX_AUTO_INSPECTIONS = 4;
const MAX_ARCHIVE_BYTES = 512 * 1024 * 1024;
const MAX_DIRECTORY_BYTES = 256 * 1024;
const MAX_ZIP_TAIL = 65557; // EOCD (22 bytes) plus maximum comment (65535).
const MAX_ENTRIES = 2000;
const MAX_RETURNED_APKS = 24;
const requestHeaders = token => ({
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  ...(token ? { Authorization: 'Bearer '+token } : {}),
});
const positiveId = id => Number.isSafeInteger(id) && id > 0;
const ownerPattern = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
const repoPattern = /^[A-Za-z0-9_.-]{1,100}$/;
const apkName = /(?:^|[\s._-])apk(?:$|[\s._-])/i;

function repoPath(owner, repo) {
  if (typeof owner !== 'string' || typeof repo !== 'string' || !ownerPattern.test(owner) ||
      !repoPattern.test(repo) || repo === '.' || repo === '..') throw new TypeError('github-invalid-repo');
  return '/repos/'+encodeURIComponent(owner)+'/'+encodeURIComponent(repo);
}

function cleanDate(value) {
  if (typeof value !== 'string' || value.length > 32) return null;
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

function sanitizeArtifact(row, owner, repo, now) {
  const expiry = cleanDate(row?.expires_at);
  if (!positiveId(row?.id) || row.expired !== false || (expiry && Date.parse(expiry) <= now) ||
      typeof row.name !== 'string' || !row.name || row.name.length > 255 || /[\u0000-\u001f\u007f]/.test(row.name)) return null;
  const runId = positiveId(row.workflow_run?.id) ? row.workflow_run.id : null;
  const headSha = row.workflow_run?.head_sha;
  return {
    id: row.id,
    name: row.name,
    size: Number.isSafeInteger(row.size_in_bytes) && row.size_in_bytes >= 0 ? row.size_in_bytes : null,
    runId,
    headSha: typeof headSha === 'string' && /^[a-f0-9]{40}$/i.test(headSha) ? headSha : null,
    createdAt: cleanDate(row.created_at),
    expiresAt: expiry,
    htmlUrl: 'https://github.com/'+owner+'/'+repo+'/actions'+(runId ? '/runs/'+runId : ''),
    apkStatus: apkName.test(row.name) ? 'candidate' : 'uninspected',
    apkFiles: [],
  };
}

function archiveUrl(location, trustedArchiveHosts) {
  try {
    const url = new URL(location);
    return url.protocol === 'https:' && !url.port && !url.username && !url.password && !url.hash &&
      trustedArchiveHosts.includes(url.hostname) ? url : null;
  } catch {
    return null;
  }
}

async function cancel(response) {
  try { await response?.body?.cancel(); } catch { /* Already closed or locked. */ }
}

async function boundedBody(response, expected) {
  const reader = response.body?.getReader();
  if (!reader) throw new Error('archive-unavailable');
  const bytes = new Uint8Array(expected);
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value.byteLength > expected - length) throw new Error('archive-size-mismatch');
      bytes.set(value, length);
      length += value.byteLength;
    }
  } finally {
    try { await reader.cancel(); } catch { /* Already closed or errored. */ }
    reader.releaseLock();
  }
  if (length !== expected) throw new Error('archive-size-mismatch');
  return bytes;
}

async function range(url, { first, last, suffix }, { fetchImpl, signal }) {
  // A fresh header set at the storage host: never forward the installation token.
  const value = suffix ? 'bytes=-'+suffix : 'bytes='+first+'-'+last;
  const response = await fetchImpl(url.href, {
    headers: { Range: value, 'Accept-Encoding': 'identity' },
    redirect: 'error', credentials: 'omit', referrerPolicy: 'no-referrer', signal,
  });
  const encoding = response.headers.get('content-encoding');
  const header = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(response.headers.get('content-range') || '');
  if (response.status !== 206 || (encoding && encoding !== 'identity') || !header) {
    await cancel(response);
    throw new Error('archive-ranges-unavailable');
  }
  const [start, end, total] = header.slice(1).map(Number);
  const expectedStart = suffix ? Math.max(0, total - suffix) : first;
  const expectedEnd = suffix ? total - 1 : last;
  if (![start, end, total].every(Number.isSafeInteger) || start !== expectedStart || end !== expectedEnd ||
      start > end || end >= total || total > MAX_ARCHIVE_BYTES || end - start + 1 > MAX_DIRECTORY_BYTES) {
    await cancel(response);
    throw new Error('archive-range-mismatch');
  }
  const expected = end - start + 1;
  const length = response.headers.get('content-length');
  if (length !== null && Number(length) !== expected) {
    await cancel(response);
    throw new Error('archive-size-mismatch');
  }
  return { start, total, bytes: await boundedBody(response, expected) };
}

function centralInfo(tail) {
  const view = new DataView(tail.bytes.buffer, tail.bytes.byteOffset, tail.bytes.byteLength);
  for (let at = view.byteLength - 22; at >= 0; at -= 1) {
    if (view.getUint32(at, true) !== 0x06054b50 || at+22+view.getUint16(at+20,true) !== view.byteLength) continue;
    const disk = view.getUint16(at+4,true);
    const cdDisk = view.getUint16(at+6,true);
    const diskEntries = view.getUint16(at+8,true);
    const count = view.getUint16(at+10,true);
    const size = view.getUint32(at+12,true);
    const start = view.getUint32(at+16,true);
    if (disk || cdDisk || diskEntries !== count || count > MAX_ENTRIES || size > MAX_DIRECTORY_BYTES ||
        start + size !== at + tail.start || (count === 0) !== (size === 0)) throw new Error('archive-unsupported');
    return {start, size, count};
  }
  throw new Error('archive-invalid');
}

function names(bytes, count) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decode = new TextDecoder('utf-8', { fatal: true });
  const files = [];
  let at = 0;
  let unreadable = false;
  for (let i=0; i<count; i+=1) {
    if (at+46 > view.byteLength || view.getUint32(at,true) !== 0x02014b50) throw new Error('archive-invalid');
    const nameSize = view.getUint16(at+28,true);
    const next = at+46+nameSize+view.getUint16(at+30,true)+view.getUint16(at+32,true);
    if (!nameSize || next > view.byteLength) throw new Error('archive-invalid');
    const nameBytes = bytes.subarray(at+46,at+46+nameSize);
    at = next;
    // Test the ASCII extension without trusting legacy encodings or hidden path components.
    const extension = nameBytes.length >= 5 ? String.fromCharCode(...nameBytes.subarray(-4)).toLowerCase() : '';
    if (extension !== '.apk') continue;
    let name;
    try { name = decode.decode(nameBytes); }
    catch { unreadable = true; continue; }
    if (name.length > 255 || /[\u0000-\u001f\u007f\\]/.test(name) ||
        name.split('/').some(part => !part || part === '.' || part === '..')) { unreadable = true; continue; }
    if (files.length < MAX_RETURNED_APKS) files.push(name);
  }
  if (at !== view.byteLength) throw new Error('archive-unsupported');
  if (!files.length && unreadable) throw new Error('archive-unsupported');
  return files;
}

async function inspectArchive(artifact, path, options) {
  const { token, trustedArchiveHosts, fetchImpl, signal } = options;
  // Inspection requires a credential; public metadata still works with none.
  if (!token || !trustedArchiveHosts.length || artifact.size === null || artifact.size > MAX_ARCHIVE_BYTES) return;
  const response = await fetchImpl(API+path+'/actions/artifacts/'+artifact.id+'/zip', {
    headers: requestHeaders(token), redirect:'manual', credentials:'omit', referrerPolicy:'no-referrer', signal,
  });
  const url = response.status === 302 ? archiveUrl(response.headers.get('location'),trustedArchiveHosts) : null;
  await cancel(response);
  if (response.status === 403 || response.status === 429) throw new Error('github-artifacts-rate-or-access');
  if (!url) return;
  const tail = await range(url, {suffix: MAX_ZIP_TAIL}, options);
  const info = centralInfo(tail);
  let dir;
  if (info.start >= tail.start) {
    const offset = info.start - tail.start;
    dir = tail.bytes.subarray(offset, offset + info.size);
  } else {
    const portion = await range(url, {first: info.start, last: info.start+info.size-1}, options);
    if (portion.total !== tail.total) throw new Error('archive-range-mismatch');
    dir = portion.bytes;
  }
  artifact.apkFiles = names(dir, info.count);
  artifact.apkStatus = artifact.apkFiles.length ? 'confirmed' : 'none';
}

/**
 * List up to 60 current CI artifacts. A candidate is a name match only. ZIP
 * inspection returns filenames, never file contents, and never leaks a signed
 * storage URL to the browser. 'none' is only set after parsing the ZIP directory.
 * trustedArchiveHosts must come from deployment config, never from client input.
 */
export async function listActionArtifacts({
  owner, repo, token = '', inspect = false, inspectId,
  trustedArchiveHosts = [], signal, fetchImpl = globalThis.fetch, now = Date.now(),
}) {
  const path = repoPath(owner, repo);
  if (inspectId !== undefined && !positiveId(inspectId)) throw new TypeError('github-invalid-artifact');
  const artifacts = [];
  const seen = new Set();
  let truncated = false;
  for (let page=1; page<=MAX_PAGES; page+=1) {
    const query = '/actions/artifacts?per_page='+PAGE_SIZE+'&page='+page;
    const response = await fetchImpl(API+path+query, {
      headers: requestHeaders(token), redirect:'error', credentials:'omit', referrerPolicy:'no-referrer', signal,
    });
    if (response.status === 403 || response.status === 429) {
      await cancel(response);
      throw new Error('github-artifacts-rate-or-access');
    }
    if (!response.ok) {
      await cancel(response);
      throw new Error(response.status === 404 ? 'github-artifacts-not-found' : 'github-artifacts-unavailable');
    }
    const payload = await response.json();
    if (!Array.isArray(payload?.artifacts) || payload.artifacts.length > PAGE_SIZE) throw new Error('github-invalid-response');
    for (const row of payload.artifacts) {
      const artifact = sanitizeArtifact(row,owner,repo,now);
      if (artifact && !seen.has(artifact.id)) { seen.add(artifact.id); artifacts.push(artifact); }
    }
    const nextPage = /rel="next"/.test(response.headers.get('link') || '') ||
      (Number.isSafeInteger(payload.total_count) && payload.total_count > page*PAGE_SIZE) ||
      (payload.artifacts.length === PAGE_SIZE && !Number.isSafeInteger(payload.total_count));
    truncated = nextPage;
    if (!nextPage) break;
  }
  const chosen = inspectId !== undefined ? artifacts.filter(a=>a.id===inspectId)
    : inspect ? [...artifacts].sort((a,b)=>Number(b.apkStatus==='candidate')-Number(a.apkStatus==='candidate')).slice(0,MAX_AUTO_INSPECTIONS)
    : [];
  for (const artifact of chosen) {
    try { await inspectArchive(artifact,path,{token,trustedArchiveHosts,fetchImpl,signal}); }
    catch (error) {
      if (signal?.aborted) throw error;
      if (error.message === 'github-artifacts-rate-or-access') break;
      // Preserve the original 'candidate' or 'uninspected' status.
    }
  }
  return { artifacts, truncated };
}
