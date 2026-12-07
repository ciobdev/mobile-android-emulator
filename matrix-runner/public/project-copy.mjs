const en={
skip:'Skip to content', contact:'Contact', account:'Account', status:'IN DEVELOPMENT',
hero:'Test apps on your own machines.', lead:'Run the Android emulator locally or open your account. This site does not run code or start containers on your computer.', open:'Open your account', available:'What you can use now',
android:'Android', androidReady:'Local emulator, source code and setup guide', desktop:'Desktop', desktopReady:'Local Docker checks; account pairing is not available yet',
runtime:'Projects that run locally', androidLink:'Android emulator: setup and source', androidDesc:'The emulator runs on your computer. View and interact with Android in your local browser.', desktopLink:'Matrix Runner Desktop: source code', desktopDesc:'The desktop app checks Docker and lists local containers. There is no public installer yet.',
privacy:'Privacy', cookies:'Cookies', terms:'Terms'
};
export const language=new URL(location.href).searchParams.get('lang')==='en'?'en':'ro';
document.documentElement.lang=language;
if(language==='en'){
  for(const node of document.querySelectorAll('[data-copy]')) if(Object.hasOwn(en,node.dataset.copy)) node.textContent=en[node.dataset.copy];
  const toggle=document.querySelector('#locale-toggle');
  if(toggle){toggle.textContent='Română';toggle.lang='ro';const url=new URL(location.href);url.searchParams.delete('lang');toggle.href=url.pathname+url.search+url.hash;}
  for(const link of document.querySelectorAll('a[data-local]')){const url=new URL(link.href);if(url.origin===location.origin){url.searchParams.set('lang','en');link.href=url.pathname+url.search+url.hash;}}
}
