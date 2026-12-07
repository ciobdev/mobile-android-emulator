const slug=/^([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}))\/([A-Za-z0-9_.-]{1,100})$/;
export function parseRepo(input){
 let value=input.trim();
 if(/^https:\/\//i.test(value)){
  let url;try{url=new URL(value)}catch{return null}
  if(url.origin!=='https://github.com'||url.username||url.password||url.search||url.hash)return null;
  value=url.pathname.slice(1).replace(/\/$/,'');
 }
 const parts=slug.exec(value.replace(/\.git$/,''));
 if(!parts||['.','..'].includes(parts[2]))return null;
 return parts.slice(1);
}
export function normalizeReleases(releases){
 if(!Array.isArray(releases))return [];
 return releases.filter(r=>!r.draft&&typeof r.tag_name==='string').map(r=>({
  tag:r.tag_name, date:r.published_at, prerelease:r.prerelease===true,
  assets:(Array.isArray(r.assets)?r.assets:[]).filter(a=>a.state==='uploaded'&&typeof a.name==='string'&&/\.apk$/i.test(a.name)).map(a=>{let url=null;try{let u=new URL(a.browser_download_url);if(u.origin==='https://github.com'&&u.pathname.includes('/releases/download/')&&!u.username&&!u.password)url=u.href;}catch{}return {name:a.name,url,size:Number(a.size)};}).filter(a=>a.url)
 })).filter(r=>r.assets.length);
}

export function filterReleaseRows(releases, query) {
 const term = query.trim().toLowerCase();
 if (!term) return releases;
 return releases.flatMap(row => {
  if (row.tag.toLowerCase().includes(term)) return [row];
  const assets = row.assets.filter(asset => asset.name.toLowerCase().includes(term));
  return assets.length ? [{...row, assets}] : [];
 });
}
