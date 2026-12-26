// Shared exact icon paths and labels for the startup shell and the real dashboard.
export function dashboardNavMarkup(clean, loading = false) {
 const url = (route, legacy) => clean ? route : legacy;
 const nav = [
 ['home','Home',url('/home','index.html'),'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>'],
 ['my-page','My Page',url('/home/my-page','index.html?view=my-page'),'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><path d="M17.5 14v7M14 17.5h7"/>'],
 ['analytics','Analytics',url('/home/analytics','index.html?view=analytics'),'<path d="M4 20v-6h4v6M10 20V9h4v11M16 20V4h4v16M3 20h19"/>'],
 ['settings','Account',url('/home/settings','index.html?view=settings'),'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>']
 ];
 return nav.map(([id,label,href,d])=>{
  const svg='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg><span>'+label+'</span>';
  return loading?'<a data-boot-route="'+id+'" href="'+href+'">'+svg+'</a>':'<button type="button" data-nav="'+label+'" aria-label="'+label+'"'+(label==='Account'?' data-open="account"':'')+' aria-current="'+(id==='home'?'page':'false')+'">'+svg+'</button>';
 }).join('');
}
// Static first-paint shell, inserted only into authenticated builds.
export function loadingShell(page, clean) {
 if (page === 'profile-editor.html') return '';
 const url = (route, legacy) => clean ? route : legacy;

 const bar=(cls='')=>'<span class="ps-skeleton '+cls+'"></span>';
 const rows=n=>Array.from({length:n},()=>'<div class="ps-sk-row">'+bar()+'<div>'+bar()+bar()+'</div></div>').join('');
 const grid=(n,cls='')=>'<div class="ps-boot-grid '+cls+'">'+Array.from({length:n},()=>bar()).join('')+'</div>';
 const content = page==='auth.html' ? '<section class="ps-boot-group ps-boot-auth"><div class="ps-boot-brand">PaperStish</div>'+bar('ps-boot-line')+bar('ps-boot-line')+bar('ps-boot-link')+bar('ps-boot-link')+'</section>' :
 '<section class="ps-boot-group ps-boot-home"><div class="hd-top"><h1><span class="hd-brand"><img src="assets/landing/media/feather.svg" width="30" height="30" alt="">PaperStish</span><span class="hd-title">Your <em>page.</em></span></h1>'+bar('hd-boot-profile')+'</div>'+bar('hd-page')+'<div class="hd-shortcuts">'+bar()+bar()+'</div>'+bar('hd-analytics')+'</section>'+
 '<section class="ps-boot-group ps-boot-my-page"><h1>My Page</h1>'+bar('ps-boot-identity')+'<div class="ps-boot-actions">'+Array.from({length:5},()=>bar()).join('')+'</div>'+grid(2)+'</section>'+
 '<section class="ps-boot-group ps-boot-analytics"><h1>Analytics</h1>'+grid(4,'ps-boot-metrics')+bar('ps-boot-chart')+rows(3)+'</section>'+
 '<section class="ps-boot-group ps-boot-settings"><h1>Settings</h1>'+bar('ps-boot-identity')+rows(6)+'</section>';
 const initial=page==='auth.html'?'auth':'home';
 const links=page==='index.html'?'<nav class="ps-boot-nav ps-approved-nav" aria-label="Main navigation">'+dashboardNavMarkup(clean,true)+'</nav>':'';
 return '<div id="ps-boot" data-view="'+initial+'" data-ps-pending>'+links+'<main class="ps-boot-content" aria-busy="true" aria-label="Loading PaperStish">'+content+'</main></div>'+
 '<script>(function(){var b=document.getElementById("ps-boot");if(b.dataset.view==="home"){var v=location.pathname.startsWith("/home/settings/")?"settings":location.pathname.split("/").filter(Boolean).pop();if(["my-page","analytics","settings"].includes(v))b.dataset.view=v;else if(["my-page","analytics","settings"].includes(new URLSearchParams(location.search).get("view")))b.dataset.view=new URLSearchParams(location.search).get("view");var a=b.querySelector("[data-boot-route="+b.dataset.view+"]");if(a)a.setAttribute("aria-current","page");}var timer=setTimeout(function(){if(b.isConnected)b.removeAttribute("data-ps-pending");},150);window.psBootError=function(){clearTimeout(timer);b.removeAttribute("data-ps-pending");var m=b.querySelector("main");if(!b.isConnected||!m)return;m.setAttribute("aria-busy","false");m.innerHTML="<h1>Could not load PaperStish</h1><div class=ps-boot-error>Check your connection and try again.<button type=button>Retry</button></div>";m.querySelector("button").onclick=function(){location.reload()};};})();</script>';
}
