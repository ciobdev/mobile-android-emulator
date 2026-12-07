const PROJECT = 'matrix-runner';
const ISSUER = 'https://securetoken.google.com/'+PROJECT;
const KEYS = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const id = /^[1-9]\d{0,15}$/;
const enc = new TextEncoder();
const dec = new TextDecoder();
const keyCaches = new WeakMap();
const requestKeyset = (url, options) => fetch(url, options);
const refreshCooldownMs = 15_000;

export class AuthVerifierUnavailable extends Error {}

export function decode(s) {
  const b64=s.replaceAll('-','+').replaceAll('_','/');
  return Uint8Array.from(atob(b64.padEnd(Math.ceil(b64.length/4)*4,'=')), c=>c.charCodeAt(0));
}
export const encode = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
export const json64 = value => encode(enc.encode(JSON.stringify(value)));
const unpack = segment => JSON.parse(dec.decode(decode(segment)));

async function findKey(kid, fetchImpl) {
  let cache=keyCaches.get(fetchImpl);
  if (!cache) { cache={keys:[],expiry:0,lastAttempt:0,pending:null}; keyCaches.set(fetchImpl,cache); }
  const get=()=>cache.keys.find(key=>key.kid===kid && key.kty==='RSA');
  const now=Date.now();
  const valid=cache.expiry>now;
  if (valid && get()) return get();
  if (cache.pending) { await cache.pending; return get(); }
  if (now-cache.lastAttempt<refreshCooldownMs) {
    if (!valid) throw new AuthVerifierUnavailable('Key lookup cooling down');
    return undefined;
  }
  cache.lastAttempt=now;
  cache.pending=(async()=>{
    try {
      const response=await fetchImpl(KEYS,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(6000),
        headers:{Accept:'application/json'}});
      if (!response.ok) throw new Error('Keys unavailable');
      const data=await response.json();
      if (!Array.isArray(data.keys) || !data.keys.length) throw new Error('Invalid keys');
      const maxAge=Number(response.headers.get('cache-control')?.match(/max-age=(\d+)/)?.[1]) || 300;
      cache.keys=data.keys;
      cache.expiry=Date.now()+1000*Math.min(3600,maxAge);
    } catch { throw new AuthVerifierUnavailable('Could not fetch Firebase signing keys'); }
    finally { cache.pending=null; }
  })();
  await cache.pending;
  return get();
}

export function linkedGitHubIdentity(claims, now) {
  if (claims.iss !== ISSUER || claims.aud !== PROJECT || typeof claims.sub !== 'string' ||
      !claims.sub.trim() || claims.sub.length > 128 ||
      !Number.isInteger(claims.exp) || claims.exp <= now ||
      !Number.isInteger(claims.iat) || claims.iat > now ||
      !Number.isInteger(claims.auth_time) || claims.auth_time > now ||
      claims.email_verified !== true || claims.firebase?.tenant) throw new Error('Invalid claims');
  const ids = claims.firebase?.identities?.['github.com'];
  return Array.isArray(ids) && ids.length === 1 && typeof ids[0] === 'string' && id.test(ids[0]) ? ids[0] : null;
}

export async function identity(request, fetchImpl = requestKeyset) {
  const match = request.headers.get('Authorization')?.match(/^Bearer ([A-Za-z0-9._-]{1,8192})$/);
  if (!match) throw new Error('Missing token');
  const parts = match[1].split('.');
  if (parts.length !== 3 || parts.some(p=>!p)) throw new Error('Malformed token');
  const head = unpack(parts[0]);
  if (head.alg !== 'RS256' || typeof head.kid !== 'string' || head.kid.length > 128) throw new Error('Invalid header');
  const key = await findKey(head.kid, fetchImpl);
  if (!key) throw new Error('Unknown key');
  const publicKey = await crypto.subtle.importKey('jwk',key,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
  if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',publicKey,decode(parts[2]),enc.encode(parts[0]+'.'+parts[1]))) throw new Error('Bad signature');
  return linkedGitHubIdentity(unpack(parts[1]),Math.floor(Date.now()/1000));
}
