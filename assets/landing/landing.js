'use strict';
const $=s=>document.querySelector(s);
const paths = {
  menu: 'M4 7h16M4 16h16',
  close: 'M6 6l12 12M6 18 18 6',
  more: 'M5 12h.1M12 12h.1M19 12h.1',
  music: 'M9 18V6l11-2v12m-11-6 11-2M9 18a3.1 2.7 0 1 1-6.2 0 3.1 2.7 0 1 1 6.2 0M20 16a3.1 2.7 0 1 1-6.2 0 3.1 2.7 0 1 1 6.2 0',
  camera: 'M4 6h3l2-3h6l2 3h3q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V8q0-2 2-2ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  book: 'M12 6c-3-2-7-2-10-1v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1Zm0 0v14',
  ticket: 'M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4ZM15 5v3m0 3v2m0 3v3',
  ig: 'M8 3h8q5 0 5 5v8q0 5-5 5H8q-5 0-5-5V8q0-5 5-5ZM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M17.3 6.7h.1',
  spotify: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM6 9q7-2 12 1M7 12.3q5-1.6 10 1M8 15.4q4-1 8 .7',
  youtube: 'M5 5h14q3 0 3 3v8q0 3-3 3H5q-3 0-3-3V8q0-3 3-3ZM10 9l5 3-5 3z',
  play: 'M6 4q0-2 2-1l12 8q1.5 1 0 2L8 21q-2 1-2-1Z',
  pause: 'M5 4H10V20H5ZM14 4h5v16h-5Z',
  pen: 'M4 16 16 4q4-3 5 2L9 19l-6 2zM14 6l4 4'
};
const ico=(name)=>`<svg viewBox="0 0 24 24" fill="${['play','pause'].includes(name)?'currentColor':'none'}" stroke="currentColor" stroke-width="${name==='more'?3:1.9}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
const esc=(val)=>String(val??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const samplePics=['Singer in a red track jacket','Poppies in the mountains','Portrait of a photographer','Sunlit seaside architecture'];
const pic=(n,cls='')=>`<span class="pic q${n} ${cls}" role="img" aria-label="${samplePics[n]}"></span>`;
const btn=(a,label,cls='pill')=>`<button data-do="${a}" class="${cls}">${label}</button>`;
// Use the same destination for every signup link. The preview name stays on this page.
const signupLink=(content,label='Create a page',cls='pill')=>`<a class="${cls}" aria-label="${label}" href="${$('#create').getAttribute('action')}">${content}</a>`;
const tool=(a,label,ic)=>`<button type="button" class="icon" data-do="${a}" title="${label}" aria-label="${label}">${ico(ic)}</button>`;
let example=0,toastTimer;
const examples=[['Music','music','Maya Lane','Play a new single',0],['Photography','camera','Leo Park','Explore a photo series',2],['Writing','book','June Ellis','Open a book',1]];
const audio=$('#creatorAudio'),modal=$('#modal'),field=$('#nameInput');
const sparky=`<svg class="spark" viewBox="0 0 75 61" aria-hidden="true"><path d="M53 34Q39 11 34 9Q39 21 53 34M41 44Q11 28 8 31L41 44M36 53Q10 53 11 56L36 53" fill="currentColor" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
const sticker=`<svg viewBox="0 0 102 102" class="sticker" aria-hidden="true"><path fill="#ffdf53" stroke="white" stroke-width="3" stroke-linejoin="round" d="M50 5 59 17 72 9 73 25 90 23 84 39 99 45 86 56 97 67 80 70 83 87 67 82 61 98 50 86 38 98 34 82 17 87 21 69 5 67 14 54 3 44 19 39 12 22 29 25 30 8 42 18Z"/><g fill="#1a1817"><ellipse cx="40" cy="43" rx="3.5" ry="8"/><ellipse cx="59" cy="43" rx="3.5" ry="8"/></g><path d="M31 56Q50 83 69 56" fill="none" stroke="#1a1817" stroke-width="4" stroke-linecap="round"/></svg>`;
function notify(s){clearTimeout(toastTimer);$('#toast').textContent=s;$('#toast').classList.add('on');toastTimer=setTimeout(()=>$('#toast').classList.remove('on'),3000)}
function dialog(title,html){modal.innerHTML=`<div class="dialogTop"><h2 id="dialogTitle">${esc(title)}</h2>${tool('close','Close','close')}</div><div class="dialogBody">${html}</div>`;if(!modal.open)modal.showModal();modal.scrollTop=0}
function updateName(){const n=field.value.trim()||examples[example][2],t=$('.demoName');t.textContent=n;t.classList.toggle('long',n.length>14);t.title=n}
function setExample(id,animate=true){
 audio.pause();audio.currentTime=0;example=id;
 const choice=examples[id], social=`<div class="socials" aria-label="Example social profiles">${['spotify','ig','youtube'].map((t,i)=>`<button aria-label="${['Spotify','Instagram','YouTube'][i]} example" data-do="social:${i}">${ico(t)}</button>`).join('')}</div>`;
 const paper=`<div class="paper" aria-hidden="true">${pic(id===0?1:id===1?3:2)}<b>${['Daylight','July, 25','Studio'][id]}</b></div>`;
 const back=id===0?'<div class="vinyl" aria-hidden="true"></div>':`<div class="bookBack" aria-hidden="true">${pic(id===2?3:1)}</div>`;
 const strip=`<div class="strip"><button data-do="about" aria-label="About this example">${ico('more')}</button>${signupLink(ico('pen'),'Create a page','createIcon')}</div>`;
 const music=`<div class="example musician">${pic(0,'face')}${strip}<div class="mainContent"><div class="demoName"></div><div class="byline">Singer & songwriter</div>${social}<button data-do="play" class="player" aria-label="Play Daylight">${pic(1)}<span class="player-copy"><b>Daylight</b><small id="tracktime">New single</small></span><span class="play">${ico('play')}</span></button>${btn('tour',ico('ticket')+'Tour dates','tours')}</div></div>`;
 const photographer=`<div class="example photographer">${pic(2,'face')}${strip}<div class="mainContent"><div class="demoName"></div><div class="byline">Photography on 35mm</div><div class="tiles">${btn("alpine",pic(1),"")}${btn("coast",pic(3),"")}</div>${btn("gallery","View prints","tours")}</div></div>`;
 const writer=`<div class="example writer">${strip}<div class="mainContent">${pic(1,'mini')}<div class="demoName"></div><div class="byline">Fiction & field notes</div><div class="shelf">${btn('fields',pic(1)+'Late<br>Bloom','book')}${btn('quiet','Blue<br>Rooms'+pic(3),'book alt')}</div>${btn('read','Read an excerpt','tours')}</div></div>`;
 $('#display').innerHTML=`<div class="stage ${animate?'arrive':''}">${sparky}${back}${paper}${[music,photographer,writer][id]}${id===0?sticker:''}</div>`;
 document.querySelectorAll('#examples button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===id)));updateName()
}
function playback(){const play=$('.play');if(!play)return;play.innerHTML=ico(audio.paused?'play':'pause');$('.player').setAttribute('aria-label',(audio.paused?'Play':'Pause')+' Daylight');$('.vinyl')?.classList.toggle('playing',!audio.paused);if(audio.ended||audio.currentTime===0)$('#tracktime').textContent='New single'}
for(let ev of ['play','pause','ended'])audio.addEventListener(ev,playback);
audio.ontimeupdate=()=>{if($('#tracktime')&&audio.currentTime>0&&!audio.ended)$('#tracktime').textContent='0:'+String(Math.floor(audio.currentTime)).padStart(2,'0')+' / 0:18'};
const steps=[
 ['Pick a starting point','Choose a layout that fits what you make. Try your name on it and see the change as you type.'],
 ['Choose what comes first','Give your latest release, collection, or story a bigger space on the page. Move a new link to the top whenever your focus changes.'],
 ['See it as a visitor','Preview your page and test each link. When everything looks right, publish and share your PaperStish link.']
];
function step(i){
 document.querySelectorAll('.step').forEach((el,j)=>{el.firstElementChild.setAttribute('aria-expanded',i===j);el.lastElementChild.hidden=i!==j});
 $('#artboard').innerHTML=`<div class="artInner arrive">${pic([3,1,0][i])}<div class="sample">${pic(2)}<b>Leo Park</b><p>Photography on 35mm</p>${i===0?btn('choose:1','Try this layout'):i===1?'<span class="label live">Shop the summer prints</span><span class="label">Portfolio</span>':'<span class="label live">Summer collection</span>'+btn('gallery','Open collection','pill pale')}</div></div>`
}
$('#steps').innerHTML=steps.map(([title,desc],i)=>`<div class="step"><button data-do="step:${i}" aria-controls="desc${i}">${title}</button><p id="desc${i}">${desc}</p></div>`).join('');
$('#examples').innerHTML=examples.map(([name,symbol],i)=>btn("example:"+i,ico(symbol)+name,"")).join('');
document.querySelectorAll('[data-icon]').forEach(b=>b.innerHTML=ico(b.dataset.icon));
field.addEventListener('input',updateName);
$('#create').addEventListener('submit',()=>audio.pause());step(0);setExample(0,false);
const menuItems=()=>`${btn('examples','Examples','rowBtn')}<a class="rowBtn" data-do="close" href="#how">How it works</a><a class="rowBtn" data-do="close" href="#faq">FAQ</a>${signupLink('Create a page')}`;
function homeAction(key,arg,event){
 if(key==='social')return dialog(['Spotify','Instagram','YouTube'][Number(arg)]+' example','<p>This is a fictional artist profile. Sign up to add your own social links to a PaperStish page.</p>'+signupLink('Create a page'));
 if(key==='menu')return dialog('PaperStish',menuItems());
 if(key==='play'){if(audio.paused)audio.play().catch(()=>notify('Couldn’t play the sample. Try again.'));else audio.pause();return}
 if(key==='examples')return dialog('Try a creator page',examples.map(([name,,artist,description,n],i)=>btn("choose:"+i,`${pic(n)}<span><b>${name}</b><small>${description}</small></span>`,'rowBtn')).join(''));
 if(key==='example'||key==='choose'){modal.close();setExample(+arg,event.detail>0);if(key==='choose')$('#showcase').scrollIntoView({block:'center'});return}
 if(key==='step')return step(+arg);
 if(key==='about')return dialog(examples[example][0]+' example','<p>Explore this sample profile or try your own name on it. Sign up to build your page in PaperStish.</p>'+signupLink('Create a page'));
 if(key==='tour')return dialog('Tour dates','<p>Sample shows for this artist page</p>'+[['The Orbit','Apr 18'],['Echo Room','May 02'],['Parkside','May 07']].map(([a,d])=>`<div class="rowStatic">${ico('ticket')}${a}<small>${d}</small></div>`).join(''));
 if(key==='gallery')return dialog('Summer prints',btn('alpine',pic(1)+'High summer','rowBtn')+btn('coast',pic(3)+'By the sea','rowBtn'));
 if(['coast','alpine'].includes(key))return dialog(key==='coast'?'By the sea':'High summer',pic(key==='coast'?3:1)+btn('gallery','All prints','pill pale'));
 if(['fields','quiet','read'].includes(key))return dialog(key==='quiet'?'Blue Rooms':'Late Bloom',`<p>Sample excerpt</p><div class="reading">${key==='quiet'?'The house had six windows, all containing the same small piece of sea. I chose the room that caught the sound of it.':'Every year, my sister sent a letter when the first poppy opened. This year, she turned up at the gate instead.'}</div>${btn(key==='quiet'?'fields':'quiet',key==='quiet'?'Read Late Bloom':'Read Blue Rooms','pill pale')}`);
}

document.addEventListener('click',e=>{
 if(e.target.closest('a[href="/signup"], a[href="/login"]')){audio.pause();modal.close();return}
 const target=e.target.closest('[data-do]');if(!target)return;
 const [key,arg]=target.dataset.do.split(':');
 if(key==='close'){modal.close();return}
 homeAction(key,arg,e);
});
modal.addEventListener('click',e=>{if(e.target!==modal)return;let b=modal.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)modal.close()});
