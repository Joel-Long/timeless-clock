'use strict';
const $=id=>document.getElementById(id),pad=v=>String(v).padStart(2,'0');
const paths={
left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',
stars:'M10 3Q10 11 2 12Q10 13 10 21Q11 13 18 12Q11 11 10 3ZM18 2v6M15 5h6M19 16v4M17 18h4',
lights:'M2 18c5-2 4-12 10-14M6 20C11 18 10 5 17 4M11 20c4-2 4-12 11-14M16 20q2-6 6-8',
snow:'M12 2v20M3.34 7l17.32 10M3.34 17l17.32-10M9 4l3 3 3-3M9 20l3-3 3 3M4 11l4-1-1-4M17 18l-1-4 4-1M4 13l4 1-1 4M17 6l-1 4 4 1',
rain:'M5 15A4.5 4.5 0 0 1 5.8 6a6.25 6.25 0 0 1 12 2A4 4 0 0 1 19 16M10 12l-2 5M15 12l-4 10M17 17l-1 3',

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
const less=matchMedia('(prefers-reduced-motion: reduce)');
const prefs={zone:'',h12:false,seconds:true,scene:3,dim:0,sky:0,still:less.matches,eco:!!navigator.connection?.saveData,ultra:true,chime:false,sessions:[]};
try{
 const last=JSON.parse(localStorage.getItem('timeless-v2'));
 if(last)Object.assign(prefs,last);else{const v1=JSON.parse(localStorage.getItem('timeless-v1'));if(v1)Object.assign(prefs,v1,{scene:3})}
}catch{}
function save(){try{localStorage.setItem('timeless-v2',JSON.stringify(prefs))}catch{}}
const landscapes=['Alpine Dusk','Silver Tide','Pine Mist','Moonlake'];
const mobile=matchMedia('(max-aspect-ratio: 9/10)');
const imageURL=(i,full=false)=>{
 const base=i===3?(mobile.matches?'lake-real-p':'lake-real'):'scene'+i+'-real';
 return base+(full?'-4k':'-hd')+'.webp'
};
const fullTexture=()=>prefs.ultra&&!prefs.eco;
const thumbURL=i=>(i===3?'lake-real':'scene'+i+'-real')+'-thumb.webp';
let loadedURL='';

let skyRenderer,artwork,resizeTask;
const buttons=[...document.querySelectorAll('[data-sky]')];
function renderSky(){
 document.body.dataset.sky=prefs.sky;
 buttons.forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.sky)===prefs.sky));
 if(!artwork)return;
 try{
  if(skyRenderer===undefined){
   try{skyRenderer=atmosphere($('weather'))}catch(e){
    const c=document.createElement('canvas');c.id='weather';c.setAttribute('aria-hidden','true');$('weather').replaceWith(c);
    skyRenderer=softWeather(c)
   }
  }
  if(skyRenderer){skyRenderer(artwork,prefs.scene===3,mobile.matches,prefs.sky,prefs.still,prefs.eco);return}
 }catch(e){console.warn('Atmosphere disabled',e);skyRenderer=null}
 document.documentElement.style.setProperty('--land','100%');document.querySelector('.climate').hidden=true;
}
buttons.forEach(b=>b.onclick=()=>{prefs.sky=Number(b.dataset.sky);renderSky();save()});
let loadID=0;
function scene(i){
 const img=new Image(),id=++loadID;img.alt='';img.decoding='async';img.className=i===3?'lake':'';if(i===3)img.dataset.shore='.581';const url=imageURL(i,fullTexture());
 img.onload=()=>{
 if(id!==loadID)return;
 loadedURL=img.src;
 const old=$('back').lastElementChild;artwork=img;$('back').append(img);
 renderSky();requestAnimationFrame(()=>requestAnimationFrame(()=>img.classList.add('ready')));
 if(old)setTimeout(()=>old.remove(),900)};
 img.onerror=()=>{if(id!==loadID)return;if(!img.src.endsWith(imageURL(i))){img.src=imageURL(i);return}if(i===3){prefs.scene=0;scene(0)}};
 img.src=url;$('sceneName').textContent=landscapes[i];
 document.querySelector('.pic').style.backgroundImage='url('+thumbURL(i)+')';
}
scene(prefs.scene);
let layoutSize=[innerWidth,innerHeight,devicePixelRatio];
addEventListener('resize',()=>{clearTimeout(resizeTask);resizeTask=setTimeout(()=>{
 const next=[innerWidth,innerHeight,devicePixelRatio];if(next.every((v,i)=>v===layoutSize[i]))return;layoutSize=next;
 if(!loadedURL.endsWith(imageURL(prefs.scene,fullTexture())))scene(prefs.scene);else renderSky()
},130)});
less.onchange=()=>{prefs.still=less.matches;renderSky();save();sweep()};
function draw(){
 const canvas=$('ticks'),w=canvas.clientWidth,d=Math.min(devicePixelRatio,2.5);
 canvas.height=canvas.width=Math.round(w*d);
 if(!w)return;const c=canvas.getContext('2d');c.scale(d,d);c.translate(w/2,w/2);
 c.strokeStyle='#fff7e832';c.lineWidth=.68;c.beginPath();c.arc(0,0,w*.473,0,Math.PI*2);c.stroke();
 
 for(let j=0;j<240;j++){
 const major=j%20===0,mid=j%4===0;
 c.beginPath();c.strokeStyle=major?'#fff8ebe6':mid?'#fff9eab0':'#fff9ea55';c.lineWidth=major?1.8:mid?1.2:.82;
 c.moveTo(0,-w*.474);c.lineTo(0,-w*(major?.439:mid?.453:.464));c.stroke();
 if(major&&j%60===0){c.beginPath();c.arc(0,-w*.42,Math.max(1.2,w*.0025),0,Math.PI*2);c.fillStyle='#ffdbac';c.fill()}
 c.rotate(Math.PI/120);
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
const lunar=moonExplorer();
let motion;
function sweep(){
 motion?.cancel();motion=null;
 if(mode==='clock'&&!prefs.still&&!prefs.eco&&$('sweepArm').animate){
 motion=$('sweepArm').animate([{transform:'rotate(0deg)'},{transform:'rotate(360deg)'}],{duration:60000,iterations:Infinity,easing:'linear'});
 motion.currentTime=Date.now()%60000
 }
}
sweep();
function display(now){
 if(lastSecond<0||now%60000<1000)sessionInfo();
 const [h,m,s]=fmt.format(now).split(':');const hr=+h;
 const hm=(prefs.h12?pad(hr%12||12):h)+':'+m;if($('time').textContent!==hm)$('time').textContent=hm;
 $('seconds').textContent=s;$('seconds').hidden=!prefs.seconds;
 $('period').textContent=hr>=12?'PM':'AM';$('period').hidden=!prefs.h12;
 document.querySelector('#clock .side').hidden=!prefs.seconds&&!prefs.h12;
 const todayLabel=dateFmt.format(now);if($('date').textContent!==todayLabel)$('date').textContent=todayLabel;
 lunar.tick(now)
}
const stamp=n=>(n>=3600?pad(Math.floor(n/3600))+':':'')+pad(Math.floor(n/60)%60)+':'+pad(n%60);
const elapsed=()=>base+(started===null?0:performance.now()-started);
function update(){
 const now=Date.now(),sec=Math.floor(now/1000);
 if(end){left=Math.max(0,end-now);if(!left){finish(end);end=0;$('notice').hidden=false;$('playTimer').textContent='Restart';$('duration').disabled=false;wake()}}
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
 if(!motion&&mode!=='moon')$('sweepArm').style.transform='rotate('+turn*360+'deg)';
}
function loop(){clearTimeout(frame);update();
 const label=end?stamp(Math.ceil(left/1000))+' · Timeless':!$('notice').hidden?'Time’s up · Timeless':'Timeless — Clock, Timer, Stopwatch & Moon';if(document.title!==label)document.title=label;if(!document.hidden||end)frame=setTimeout(loop,document.hidden?Math.min(2147483647,Math.max(100,end-Date.now())):mode==='stopwatch'&&started!==null?30:mode==='timer'&&end?200:1000-Date.now()%1000+2)}
document.addEventListener('visibilitychange',()=>{sweep();loop()});
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{
 if(b.dataset.mode===mode)return;
 $(mode).hidden=true;mode=b.dataset.mode;$(mode).hidden=false;lunar.mode(mode);sweep();draw();
 document.querySelectorAll('nav button').forEach(x=>x.setAttribute('aria-pressed',x===b));loop()
});
$('phase').onclick=()=>document.querySelector('[data-mode=moon]').click();
const bell=new Audio();bell.preload='none';bell.src='bell.mp3';
function chime(){bell.currentTime=0;bell.play().catch(()=>{})}
const historyButton=document.createElement('button');historyButton.id='history';$('timer').append(historyButton);
function sessionInfo(){
 const total=prefs.sessions.filter(s=>new Date(s[0]).toDateString()===new Date().toDateString()).length;
 historyButton.textContent=total?total+(total===1?' session today':' sessions today'):'Session history'
}
sessionInfo();
function timerSave(){try{sessionStorage.setItem('countdown',JSON.stringify({end,left,duration}))}catch{}}
function finish(at){
 try{sessionStorage.removeItem('countdown')}catch{}
 prefs.sessions.unshift([at,duration]);prefs.sessions.length=Math.min(100,prefs.sessions.length);sessionInfo();save();
 if(prefs.chime&&Date.now()-at<30000)chime()
}
historyButton.onclick=()=>openPanel('Timer history','<p class="note">The last 100 completed sessions on this device, in local time.</p><div class="list">'+(prefs.sessions.map(([date,dur])=>'<div class="row">'+new Date(date).toLocaleString('en-US',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})+'<span>'+stamp(dur/1000)+'</span></div>').join('')||'<p>Finish a timer to record your first session.</p>')+'</div>');
const panel=$('panel'),content=$('content');
function openPanel(title,html){$('title').textContent=title;content.innerHTML=html;panel.showModal()}
$('close').onclick=()=>panel.close();
panel.onclick=e=>{if(e.target===panel){const b=panel.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)panel.close()}};
$('scenes').onclick=()=>{
 openPanel('Landscape',[3,0,1,2].map(i=>'<button class="'+(prefs.scene===i?'selected':'')+'"><span class="pic" style="background-image:url('+thumbURL(i)+')"></span>'+landscapes[i]+'</button>').join(''));
 [...content.children].forEach((b,j)=>b.onclick=()=>{let i=[3,0,1,2][j];if(i!==prefs.scene){prefs.scene=i;scene(i);save()}panel.close()});
 const credits=document.createElement('p');credits.className='note';credits.innerHTML='<a href="photo-credits.html" target="_blank" rel="noopener">Photography credits</a>';content.append(credits);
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
 b.onclick=()=>{prefs.zone=z;zoneSet();lunar.refresh();save();loop();panel.close()};list.append(b)
 } if(!list.childElementCount)list.textContent='No matching cities';
 }
 $('search').oninput=show;show();$('search').focus();
};
function dim(){document.querySelector('.shade').style.backgroundColor='rgba(0,0,0,'+prefs.dim/100+')'}
dim();
$('settings').onclick=()=>{
 openPanel('Display','<label class="row">12-hour clock<input type="checkbox" id="h12"></label><label class="row">Show seconds<input type="checkbox" id="showSec"></label><label class="row">Pause scenery<input type="checkbox" id="still"></label><label class="row">4K textures<input type="checkbox" id="ultra"></label><label class="row">Battery saver<input type="checkbox" id="eco"></label><label class="row">Timer chime<input type="checkbox" id="chime"></label><label class="row">Dim landscape<input type="range" min="0" max="85" id="dim"></label><p class="note">4K textures are loaded one landscape at a time. Animated effects scale with your device; battery saver uses smaller assets. Tap the lake to make ripples. Tap the clear sky or aurora to send a shooting star across it. Press F for full screen.</p>');
 for(const [id,key] of [['h12','h12'],['showSec','seconds'],['still','still'],['eco','eco'],['ultra','ultra'],['chime','chime']]){$(id).checked=prefs[key];$(id).onchange=e=>{prefs[key]=e.target.checked;if(key==='chime'){if(prefs.chime)chime();else bell.pause()}if(key==='still'||key==='eco'||key==='ultra'){if((key==='eco'||key==='ultra')&&!loadedURL.endsWith(imageURL(prefs.scene,fullTexture())))scene(prefs.scene);else renderSky();sweep();if(key==='ultra'||key==='eco')lunar.refresh()}lastSecond=-1;save();loop()}}
 $('dim').value=prefs.dim;$('dim').oninput=e=>{prefs.dim=+e.target.value;dim();save()};
};
function wake(){if(!busy&&!document.fullscreenElement&&!document.body.classList.contains("quiet"))return;document.body.classList.remove('quiet');clearTimeout(hideTimer);if(document.fullscreenElement||busy)hideTimer=setTimeout(()=>{if(!panel.open&&$('notice').hidden)document.body.classList.add('quiet')},3500)}
function screenChange(){let f=!!document.fullscreenElement||busy;$('expand').innerHTML=icon(f?'shrink':'expand');$('expand').title=f?'Exit full screen':'Full screen';$('expand').setAttribute('aria-label',$('expand').title);wake()}
$('expand').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(busy){busy=false;screenChange()}else await document.documentElement.requestFullscreen()}catch{busy=!busy;screenChange()}};
document.addEventListener('fullscreenchange',screenChange);
['pointermove','pointerdown','keydown','focusin'].forEach(k=>document.addEventListener(k,wake));panel.onclose=wake;
$('duration').onclick=()=>{
 openPanel('Set duration','<form id="choose"><div class="chips">'+[5,15,25,45].map(n=>'<button type="button" data-min="'+n+'">'+n+' min</button>').join('')+'</div><div class="row">'+['Hours','Minutes','Seconds'].map((label,i)=>'<label>'+label+'<input required type="number" min="0" max="'+(i?59:99)+'" value="'+Math.floor(duration/1000/[3600,60,1][i])%(i?60:100)+'"></label>').join('')+'</div><button class="primary">Set timer</button></form>');
 content.querySelectorAll('[data-min]').forEach(b=>b.onclick=()=>{duration=Number(b.dataset.min)*60000;$('resetTimer').click();panel.close()});
 $('choose').onsubmit=e=>{e.preventDefault();const inputs=[...$('choose').querySelectorAll('input')];const t=inputs.reduce((sum,input)=>sum*60+Number(input.value),0);
 if(!t){inputs[2].setCustomValidity('Choose at least one second.');inputs[2].reportValidity();inputs.forEach(v=>v.oninput=()=>inputs[2].setCustomValidity(''));return}
 duration=t*1000;$('resetTimer').click();panel.close()};
};
$('dismiss').onclick=()=>{$('notice').hidden=true;bell.pause();loop();wake()};
$('resetTimer').onclick=()=>{end=0;left=duration;$('playTimer').textContent='Start';$('duration').disabled=false;$('notice').hidden=true;timerSave();loop()};
$('playTimer').onclick=()=>{if(end&&Date.now()>=end){loop();return}if(prefs.chime&&!end)bell.load();if(end){left=Math.max(0,end-Date.now());end=0}else{if(!left)left=duration;end=Date.now()+left}
 $('notice').hidden=true;$('duration').disabled=!!end;$('playTimer').textContent=end?'Pause':'Resume';timerSave();loop()};
$('playWatch').onclick=()=>{
 if(started===null)started=performance.now();else{base=elapsed();started=null}
 $('playWatch').textContent=started===null?'Resume':'Pause';$('lap').textContent=started===null?'Reset':'Lap';loop()
};
$('lap').onclick=()=>{if(started===null){base=0;laps=[];$('playWatch').textContent='Start'}else laps.push(elapsed());$('lapView').textContent='Laps ('+laps.length+')';loop()};
$('lapView').onclick=()=>openPanel('Lap times','<div class="list">'+(laps.map((v,i)=>{let n=v-(laps[i-1]||0);return '<div class="row">Lap '+(i+1)+'<span>'+stamp(Math.floor(n/1000))+'.'+pad(Math.floor(n/10)%100)+'</span></div>'}).reverse().join('')||'Start the stopwatch and tap Lap to record a split.')+'</div>');

document.addEventListener('keydown',e=>{
 if(panel.open||e.altKey||e.ctrlKey||e.metaKey||e.target.matches('input'))return;
 if(e.key==='Escape'&&busy){busy=false;screenChange()}
 if(e.key===' '&&!e.repeat&&!e.target.closest('button')){if(mode==='timer'||mode==='stopwatch'){e.preventDefault();$(mode==='timer'?'playTimer':'playWatch').click()}}
 if(e.key.toLowerCase()==='f')$('expand').click();
 if(e.key==='ArrowLeft'&&mode==='moon')$('prev').click();
 if(e.key==='ArrowRight'&&mode==='moon')$('next').click();
});

try{
 const stored=JSON.parse(sessionStorage.getItem('countdown'));
 if(stored&&stored.duration>0&&stored.duration<=360000000){
  ({duration,left,end}=stored);
  $('duration').disabled=!!end;
  $('playTimer').textContent=end?'Pause':left<duration?'Resume':'Start';
  if(end||left<duration)document.querySelector('[data-mode=timer]').click();
 }
}catch{}
loop();
