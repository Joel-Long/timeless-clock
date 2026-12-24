'use strict';
const $=id=>document.getElementById(id),pad=v=>String(v).padStart(2,'0');
const paths={
settings:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
expand:'M3 9V4q0-1 1-1h5m6 0h5q1 0 1 1v5M3 15v5q0 1 1 1h5m6 0h5q1 0 1-1v-5',
shrink:'M9 3v6H3m12-6v6h6M9 21v-6H3m12 6v-6h6',
globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-8 10 0 20 8-10 0-20Z',
up:'M6 15l6-6 6 6',down:'M6 9l6 6 6-6',close:'M6 6l12 12M18 6L6 18',reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',edit:'M4 16L17 3l4 4L8 20l-5 1Z M14 6l4 4',
night:'M19.8 14A8.8 8.8 0 0 1 10 3a9 9 0 1 0 9.8 11ZM17 2v5m-2.5-2.5h5M21 8v3m-1.5-1.5h3',
day:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
dusk:'M2 17h20M6 20h12M6 17a6 6 0 0 1 12 0M12 3v4M2 8l3 3m17-3-3 3M1 14h2m18 0h2'};
const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.55" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
const prefs={zone:'',h12:false,seconds:true,scene:0,dim:0};
try{Object.assign(prefs,JSON.parse(localStorage.getItem('timeless-v1')))}catch{}
function save(){try{localStorage.setItem('timeless-v1',JSON.stringify(prefs))}catch{}}
const landscapes=['Alpine Dusk','Silver Tide','Pine Mist'];
function scene(i){
 const img=new Image();img.alt='';img.onload=()=>{if(prefs.scene!==i)return;
 const old=$('back').lastElementChild;$('back').append(img);
 requestAnimationFrame(()=>requestAnimationFrame(()=>img.classList.add('ready')));
 if(old)setTimeout(()=>old.remove(),900)};
 img.src='scene'+i+'.webp';$('sceneName').textContent=landscapes[i];
 document.querySelector('.pic').style.backgroundImage='url('+img.src+')';
}
scene(prefs.scene);
function draw(){
 const canvas=$('ticks'),w=canvas.clientWidth,d=Math.min(devicePixelRatio,2.5);
 canvas.height=canvas.width=Math.round(w*d);
 const c=canvas.getContext('2d');c.scale(d,d);c.translate(w/2,w/2);
 for(let j=0;j<240;j++){
 const major=j%20===0,mid=j%4===0;
 c.beginPath();c.strokeStyle=major?'#fff8ebe6':mid?'#fff9eab0':'#fff9ea55';c.lineWidth=major?1.8:mid?1.2:.82;
 c.moveTo(0,-w*.474);c.lineTo(0,-w*(major?.439:mid?.453:.464));c.stroke();c.rotate(Math.PI/120);
 }
}
new ResizeObserver(draw).observe($('dial'));draw();
let mode='clock',lastSecond=-1,phase='',fmt,dateFmt,hideTimer,frame,busy=false;
let duration=1500000,left=duration,end=0,base=0,started=null,laps=[];
const localZone=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
const nameOf=z=>z.split('/').at(-1).replaceAll('_',' ');
function zoneSet(){
 const z=prefs.zone||localZone;
 fmt=new Intl.DateTimeFormat('en-GB',{timeZone:z,hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit'});
 dateFmt=new Intl.DateTimeFormat('en-US',{timeZone:z,weekday:'long',month:'long',day:'numeric'});
 $('city').textContent=nameOf(z);lastSecond=-1;
}
zoneSet();
function display(now){
 const [h,m,s]=fmt.format(now).split(':');const hr=+h;
 $('time').textContent=(prefs.h12?pad(hr%12||12):h)+':'+m;
 $('seconds').textContent=s;$('seconds').hidden=!prefs.seconds;
 $('period').textContent=hr>=12?'PM':'AM';$('period').hidden=!prefs.h12;
 document.querySelector('#clock .side').hidden=!prefs.seconds&&!prefs.h12;
 $('date').textContent=dateFmt.format(now);
 let next=hr<5||hr>=19?'night':hr<7||hr>=17?'dusk':'day';
 if(phase!==next){phase=next;$('phase').innerHTML=icon(phase)}
}
const stamp=n=>(n>=3600?pad(Math.floor(n/3600))+':':'')+pad(Math.floor(n/60)%60)+':'+pad(n%60);
const elapsed=()=>base+(started===null?0:performance.now()-started);
function update(){
 const now=Date.now(),sec=Math.floor(now/1000);
 if(end){left=Math.max(0,end-now);if(!left){end=0;$('notice').hidden=false;$('playTimer').textContent='Restart';$('duration').disabled=false;wake()}}
 if(lastSecond!==sec){display(now);lastSecond=sec}
 let turn=now%60000/60000;
 if(mode==='timer'){
 const n=Math.ceil(left/1000);
 if($('count').textContent!==stamp(n))$('count').textContent=stamp(n);
 $('count').classList.toggle('long',n>=3600);turn=1-left/duration;
 }else if(mode==='stopwatch'){
 const t=elapsed(),s=Math.floor(t/1000);
 $('elapsed').textContent=stamp(s);$('elapsed').parentElement.classList.toggle('long',s>=3600);
 $('fraction').textContent='.'+pad(Math.floor(t/10)%100);turn=t%60000/60000;
 }
 $('orbit').style.transform='rotate('+turn*360+'deg)';
}
function loop(){clearTimeout(frame);update();if(!document.hidden)frame=setTimeout(loop,mode==='stopwatch'&&started!==null?30:mode==='clock'?1000-Date.now()%1000+2:200)}
document.addEventListener('visibilitychange',loop);loop();
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{
 $(mode).hidden=true;mode=b.dataset.mode;$(mode).hidden=false;
 document.querySelectorAll('nav button').forEach(x=>x.setAttribute('aria-pressed',x===b));loop()
});
const panel=$('panel'),content=$('content');
function openPanel(title,html){$('title').textContent=title;content.innerHTML=html;panel.showModal()}
$('close').onclick=()=>panel.close();
panel.onclick=e=>{if(e.target===panel){const b=panel.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)panel.close()}};
$('scenes').onclick=()=>{
 openPanel('Landscape',landscapes.map((name,i)=>'<button class="'+(prefs.scene===i?'selected':'')+'"><span class="pic" style="background-image:url(scene'+i+'.webp)"></span>'+name+'</button>').join(''));
 [...content.children].forEach((b,i)=>b.onclick=()=>{if(i!==prefs.scene){prefs.scene=i;scene(i);save()}panel.close()});
};
$('zones').onclick=()=>{
 const all=Intl.supportedValuesOf?.('timeZone')||['Asia/Dhaka','Asia/Tokyo','America/New_York','Europe/London','Australia/Sydney'];
 openPanel('Time zone','<input id="search" type="search" placeholder="Search cities or regions" aria-label="Search time zones"><div class="list" id="results"></div>');
 function show(){
 const q=$('search').value.toLowerCase().trim().replaceAll(' ','_'),list=$('results');list.replaceChildren();
 const zones=[...new Set(['','UTC','Europe/London','America/New_York','Asia/Dhaka','Asia/Tokyo','Australia/Sydney',...all])];
 for(const z of zones.filter(z=>(z||'local_'+localZone).toLowerCase().includes(q))){
 const b=document.createElement('button');b.className='zone';b.textContent=z?z.replaceAll('_',' '):'Local · '+nameOf(localZone);
 if(prefs.zone===z)b.textContent+=' ✓';
 b.onclick=()=>{prefs.zone=z;zoneSet();save();loop();panel.close()};list.append(b)
 } if(!list.childElementCount)list.textContent='No matching cities';
 }
 $('search').oninput=show;show();$('search').focus();
};
function dim(){document.querySelector('.shade').style.backgroundColor='rgba(0,0,0,'+prefs.dim/100+')'}
dim();
$('settings').onclick=()=>{
 openPanel('Display','<label class="row">12-hour clock<input type="checkbox" id="h12"></label><label class="row">Show seconds<input type="checkbox" id="showSec"></label><label class="row">Dim landscape<input type="range" min="0" max="85" id="dim"></label>');
 for(const [id,key] of [['h12','h12'],['showSec','seconds']]){$(id).checked=prefs[key];$(id).onchange=e=>{prefs[key]=e.target.checked;lastSecond=-1;save();loop()}}
 $('dim').value=prefs.dim;$('dim').oninput=e=>{prefs.dim=+e.target.value;dim();save()};
};
function wake(){document.body.classList.remove('quiet');clearTimeout(hideTimer);if(document.fullscreenElement||busy)hideTimer=setTimeout(()=>{if(!panel.open&&$('notice').hidden)document.body.classList.add('quiet')},3500)}
function screenChange(){let f=!!document.fullscreenElement||busy;$('expand').innerHTML=icon(f?'shrink':'expand');$('expand').title=f?'Exit full screen':'Full screen';$('expand').setAttribute('aria-label',$('expand').title);wake()}
$('expand').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(busy){busy=false;screenChange()}else await document.documentElement.requestFullscreen()}catch{busy=!busy;screenChange()}};
document.addEventListener('fullscreenchange',screenChange);
['pointermove','pointerdown','keydown','focusin'].forEach(k=>document.addEventListener(k,wake));panel.onclose=wake;
$('duration').onclick=()=>{
 openPanel('Set duration','<form id="choose"><div class="row">'+['Hours','Minutes','Seconds'].map((label,i)=>'<label>'+label+'<input required type="number" min="0" max="'+(i?59:99)+'" value="'+Math.floor(duration/1000/[3600,60,1][i])%(i?60:100)+'"></label>').join('')+'</div><button class="primary">Set timer</button></form>');
 $('choose').onsubmit=e=>{e.preventDefault();const inputs=[...$('choose').querySelectorAll('input')];const t=inputs.reduce((sum,input)=>sum*60+Number(input.value),0);
 if(!t){inputs[2].setCustomValidity('Choose at least one second.');inputs[2].reportValidity();inputs.forEach(v=>v.oninput=()=>inputs[2].setCustomValidity(''));return}
 duration=t*1000;$('resetTimer').click();panel.close()};
};
$('dismiss').onclick=()=>{$('notice').hidden=true;wake()};
$('resetTimer').onclick=()=>{end=0;left=duration;$('playTimer').textContent='Start';$('duration').disabled=false;$('notice').hidden=true;loop()};
$('playTimer').onclick=()=>{if(end){left=Math.max(0,end-Date.now());end=0}else{if(!left)left=duration;end=Date.now()+left}
 $('notice').hidden=true;$('duration').disabled=!!end;$('playTimer').textContent=end?'Pause':'Resume';loop()};
$('playWatch').onclick=()=>{
 if(started===null)started=performance.now();else{base=elapsed();started=null}
 $('playWatch').textContent=started===null?'Resume':'Pause';$('lap').textContent=started===null?'Reset':'Lap';loop()
};
$('lap').onclick=()=>{if(started===null){base=0;laps=[];$('playWatch').textContent='Start'}else laps.push(elapsed());$('lapView').textContent='Laps ('+laps.length+')';loop()};
$('lapView').onclick=()=>openPanel('Lap times','<div class="list">'+(laps.map((v,i)=>{let n=v-(laps[i-1]||0);return '<div class="row">Lap '+(i+1)+'<span>'+stamp(Math.floor(n/1000))+'.'+pad(Math.floor(n/10)%100)+'</span></div>'}).reverse().join('')||'Start the stopwatch and tap Lap to record a split.')+'</div>');
