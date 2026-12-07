import { decode, encode, json64 } from './identity.mjs';
const enc = new TextEncoder();
const API='https://api.github.com';
const accountPattern=/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
const repoPattern=/^[A-Za-z0-9_.-]{1,100}$/;
const decimal=/^[1-9]\d{0,15}$/;
export class Fault extends Error {
  constructor(status, code) { super(code); this.status=status; this.code=code; }
}

export function repoParts(name) {
  const [owner, repo, extra] = typeof name === 'string' ? name.split('/') : [];
  if (extra !== undefined || !accountPattern.test(owner ?? '') ||
      !repoPattern.test(repo ?? '') || repo === '.' || repo === '..') throw new Fault(400,'invalid_repository');
  return [owner, repo];
}

export async function appJwt(env) {
  const pem = env.GITHUB_APP_PRIVATE_KEY?.replaceAll('\\n','\n');
  if (!env.GITHUB_APP_CLIENT_ID || !pem?.includes('-----BEGIN PRIVATE KEY-----')) throw new Fault(503,'not_configured');
  const body = pem.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s+/g,'');
  const key=await crypto.subtle.importKey('pkcs8',decode(body),{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);
  const now=Math.floor(Date.now()/1000);
  const input=json64({alg:'RS256',typ:'JWT'})+'.'+json64({iat:now-30,exp:now+480,iss:env.GITHUB_APP_CLIENT_ID});
  return input+'.'+encode(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,enc.encode(input)));
}

export async function github(path, token, options={}) {
  const response=await (options.fetchImpl ?? fetch)(API+path,{
    method:options.body ? 'POST' : 'GET',
    headers:{Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','User-Agent':'Matrix-Runner',
      ...(token ? {Authorization:'Bearer '+token}:{}), ...(options.body ? {'Content-Type':'application/json'}:{})},
    ...(options.body ? {body:JSON.stringify(options.body)}:{}),
    redirect:'error', signal:AbortSignal.timeout(7000)
  });
  if (response.status===429 || (response.status===403 && response.headers.get('x-ratelimit-remaining')==='0')) throw new Fault(503,'github_rate_limit');
  if (response.status===404) return null;
  if (!response.ok) throw new Fault(502,'github_unavailable');
  return response.json();
}

export function authorizedInstallation(inst, id) {
  return inst && Number.isSafeInteger(inst.id) && inst.id > 0 && String(inst.account?.id)===id &&
    inst.account?.type==='User' && !inst.suspended_at && ['selected','all'].includes(inst.repository_selection);
}

export async function installationFor(id, jwt, fetchImpl) {
  const account=await github('/user/'+id,null,{fetchImpl});
  if (!account || String(account.id)!==id || account.type!=='User' || !accountPattern.test(account.login)) throw new Fault(403,'github_identity_mismatch');
  const inst=await github('/users/'+account.login+'/installation',jwt,{fetchImpl});
  if (!inst) return null;
  if (!authorizedInstallation(inst,id)) throw new Fault(403,'installation_not_authorized');
  return inst;
}

export async function installationToken(jwt, installation, repoId, fetchImpl) {
  const body={permissions:{contents:'read',actions:'read'}, ...(repoId ? {repository_ids:[repoId]}:{})};
  const credentials=await github('/app/installations/'+installation.id+'/access_tokens',jwt,{body,fetchImpl});
  if (typeof credentials?.token!=='string') throw new Fault(502,'github_unavailable');
  return credentials.token;
}

export function repository(row, installation) {
  if (!Number.isSafeInteger(row?.id) || row.id <= 0 ||
      typeof row.private!=='boolean' || row.owner?.id!==installation.account.id) return null;
  try { repoParts(row.full_name); } catch { return null; }
  return {id:row.id,fullName:row.full_name,private:row.private,defaultBranch:row.default_branch ?? ''};
}

export function repositoryPage(value) {
  if (value===null) return 1;
  if (!/^[1-9]\d{0,3}$/.test(value)) throw new Fault(400,'invalid_repository_page');
  return Number(value);
}

export async function installedRepositories(token, installation, page, fetchImpl) {
  const size=100;
  const data=await github('/installation/repositories?per_page='+size+'&page='+page,token,{fetchImpl});
  if (!Array.isArray(data?.repositories) || !Number.isSafeInteger(data.total_count)) throw new Fault(502,'github_unavailable');
  const more=data.repositories.length===size && page*size<data.total_count;
  return {repositories:data.repositories.map(r=>repository(r,installation)).filter(Boolean),
    nextPage:more && page<9999 ? page+1 : null, truncated:more};
}

export function releaseApks(rows, owner, repo) {
  if (!Array.isArray(rows)) throw new Fault(502,'github_unavailable');
  const prefix='/'+owner.toLowerCase()+'/'+repo.toLowerCase()+'/releases/download/';
  function cleanAsset(asset) {
    if (asset?.state!=='uploaded' || typeof asset.name!=='string' || !/\.apk$/i.test(asset.name)) return null;
    try {
      const url=new URL(asset.browser_download_url);
      if (url.origin!=='https://github.com' || url.username || url.password || !url.pathname.toLowerCase().startsWith(prefix)) return null;
      return {name:asset.name,size:asset.size,url:url.href};
    } catch { return null; }
  }
  return rows.filter(r=>!r.draft).map(r=>({tag:r.tag_name,date:r.published_at,assets:(r.assets??[]).map(cleanAsset).filter(Boolean)})).filter(r=>r.assets.length);
}

export const repoIdValue = value => {if (!decimal.test(value??'') || !Number.isSafeInteger(Number(value))) throw new Fault(400,'invalid_repository');return Number(value);};
