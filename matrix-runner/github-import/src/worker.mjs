import { identity, AuthVerifierUnavailable } from './identity.mjs';
import { appJwt, Fault, github, installationFor, installationToken, releaseApks, repoIdValue, repoParts, repository, repositoryPage, installedRepositories } from './github.mjs';
import { listActionArtifacts } from './actions-artifacts.mjs';
const HOST='mobile-emulator.thrivesolution.ro';
const PREFIX='/api/github/';
const slugPattern=/^[a-z0-9][a-z0-9-]{0,99}$/;
const reply=(status,data)=>Response.json(data,{status,headers:{
  'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'
}});

// Preserve the Worker runtime's global fetch receiver for upstream calls.
const runtimeFetch=(url,options)=>fetch(url,options);

export function createHandler({readIdentity=identity, signApp=appJwt, fetchImpl=runtimeFetch}={}) {
  return async function handle(request,env) {
    const url=new URL(request.url);
    const route=url.pathname.slice(PREFIX.length);
    if (url.hostname!==HOST || !url.pathname.startsWith(PREFIX) ||
        !['status','repositories','releases','actions'].includes(route)) return reply(404,{error:'not_found'});
    if (request.method!=='GET') return reply(405,{error:'method_not_allowed'});
    if (request.headers.has('Origin') && request.headers.get('Origin')!=='https://'+HOST) return reply(403,{error:'origin'});
    let linked;
    try { linked=await readIdentity(request,fetchImpl); }
    catch (error) {
      if (error instanceof AuthVerifierUnavailable) return reply(503,{error:'auth_verifier_unavailable'});
      return reply(401,{error:'verified_sign_in_required'});
    }
    const configured=slugPattern.test(env.GITHUB_APP_SLUG??'') && !!env.GITHUB_APP_CLIENT_ID && !!env.GITHUB_APP_PRIVATE_KEY;
    const safeInstallUrl=configured?'https://github.com/apps/'+env.GITHUB_APP_SLUG+'/installations/new':null;
    const artifact=url.searchParams.get('artifact');
    const trustedArchiveHosts=(env.GITHUB_ARTIFACT_HOSTS??'').split(',').map(h=>h.trim().toLowerCase()).filter(Boolean);
    try {
      const inspectId=artifact===null?undefined:repoIdValue(artifact);
      if (route==='status') return reply(200,{privateReady:configured,githubLinked:!!linked,installUrl:safeInstallUrl});
      if (route==='actions' && url.searchParams.has('publicRepo')) {
        const [owner,repo]=repoParts(url.searchParams.get('publicRepo'));
        const details=await github('/repos/'+owner+'/'+repo,null,{fetchImpl});
        if (!details || details.private!==false) throw new Fault(404,'repository_not_found');
        const result=await listActionArtifacts({owner,repo,signal:AbortSignal.timeout(10000),fetchImpl});
        return reply(200,result);
      }
      if (!configured) throw new Fault(503,'not_configured');
      if (!linked) throw new Fault(403,'link_github');
      const page=route==='repositories' ? repositoryPage(url.searchParams.get('page')) : undefined;
      const jwt=await signApp(env);
      const installation=await installationFor(linked,jwt,fetchImpl);
      if (!installation) throw new Fault(404,'installation_required');
      if (route==='repositories') {
        const token=await installationToken(jwt,installation,null,fetchImpl);
        return reply(200,await installedRepositories(token,installation,page,fetchImpl));
      }
      const repoId=repoIdValue(url.searchParams.get('id'));
      const token=await installationToken(jwt,installation,repoId,fetchImpl);
      const raw=await github('/repositories/'+repoId,token,{fetchImpl});
      const selected=repository(raw,installation);
      if (!selected || selected.id!==repoId) throw new Fault(404,'repository_not_found');
      const [owner,repo]=repoParts(selected.fullName);
      if (route==='actions') {
        const result=await listActionArtifacts({owner,repo,token,inspectId,trustedArchiveHosts,signal:AbortSignal.timeout(12000),fetchImpl});
        return reply(200,{...result,inspectionAvailable:trustedArchiveHosts.length>0});
      }
      const rows=await github('/repos/'+owner+'/'+repo+'/releases?per_page=30',token,{fetchImpl});
      return reply(200,{releases:releaseApks(rows,owner,repo),truncated:rows.length===30});
    } catch (error) {
      return error instanceof Fault ? reply(error.status,{error:error.code}) : reply(502,{error:'github_unavailable'});
    }
  };
}
export default { fetch:createHandler() };
