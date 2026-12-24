// Orthographic ray-sphere projection with a directional light, earthshine
// and a small normal perturbation for surface relief near the terminator.
function planet(canvas) {
 const gl=canvas.getContext('webgl',{antialias:false,depth:false,powerPreference:'low-power'});
 if(!gl)return fallbackMoon(canvas);
 const p=gl.createProgram();
 function shader(type,src){let sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));gl.attachShader(p,sh)}
 shader(gl.VERTEX_SHADER,'attribute vec2 a;varying vec2 xy;void main(){xy=a;gl_Position=vec4(a,0.,1.);}');
 shader(gl.FRAGMENT_SHADER,`
 precision highp float;
 varying vec2 xy;uniform sampler2D surface;uniform vec3 sun;uniform vec2 angle;uniform float stepU;
 void main(){
  float q=dot(xy,xy);
  if(q>1.)discard;
  vec3 n=vec3(xy,sqrt(1.-q));
  float c=cos(angle.y),s=sin(angle.y);
  vec3 m=vec3(n.x,n.y*c+n.z*s,n.z*c-n.y*s);
  float lon=atan(m.x,m.z)+angle.x;
  vec2 uv=vec2(.5+lon*.159154943,.5-asin(clamp(m.y,-1.,1.))*.31830989);
  vec3 raw=texture2D(surface,uv).rgb;
  vec3 alb=clamp((raw-.45)*1.49+.37,.13,1.);
  float relief=texture2D(surface,uv+vec2(stepU,0.)).g-texture2D(surface,uv-vec2(stepU,0.)).g;
  float d=dot(n,sun);
  float side=d+relief*.5*sun.x;
  float light=smoothstep(-.028,.046,side)*(.44+.56*pow(max(0.,side),.42));
  vec3 col=alb*(vec3(.16,.2,.28)+vec3(1.11,1.00,.84)*light)+vec3(.042,.061,.09);
  col+=vec3(.07,.08,.09)*pow(1.-n.z,4.);
  gl_FragColor=vec4(col,1.);
 }`);
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
 gl.useProgram(p);
 const b=gl.createBuffer(),a=gl.getAttribLocation(p,'a');
 gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
 const max=gl.getParameter(gl.MAX_TEXTURE_SIZE);
 const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 const angle=gl.getUniformLocation(p,'angle'),sun=gl.getUniformLocation(p,'sun'),step=gl.getUniformLocation(p,'stepU');
 let art;
 const render=(img,x,y,yaw,pitch)=>{
  if(img!==art){
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
   gl.generateMipmap(gl.TEXTURE_2D);gl.uniform1f(step,1/img.width);art=img
  }
  gl.viewport(0,0,canvas.width,canvas.height);gl.uniform2f(angle,yaw,pitch);gl.uniform3f(sun,x,0,y);
  gl.drawArrays(gl.TRIANGLES,0,3)
 };render.max=max;return render
}
// Software projection for browsers with GPU acceleration disabled.
function fallbackMoon(canvas){
 const ctx=canvas.getContext('2d'),buf=document.createElement('canvas'),bc=buf.getContext('2d',{willReadFrequently:true});
 let old,pixels;
 const software=(img,x,z,yaw,pitch)=>{
  if(old!==img){buf.width=img.width;buf.height=img.height;bc.drawImage(img,0,0);pixels=bc.getImageData(0,0,img.width,img.height).data;old=img}
  const w=canvas.width,iw=img.width,ih=img.height,mask=iw-1;
  const out=ctx.createImageData(w,w),data=out.data,cp=Math.cos(pitch),sp=Math.sin(pitch);
  const inv=1/w,half=2*inv,scaleX=iw/(2*Math.PI),scaleY=ih/Math.PI;
  for(let j=0;j<w;j++){
   const b=1-(j+.5)*half,r=1-b*b;
   for(let i=0;i<w;i++){
    const a=(i+.5)*half-1,q=r-a*a;if(q<0)continue;
    const c=Math.sqrt(q),lat=Math.asin(Math.max(-1,Math.min(1,b*cp+c*sp))),lon=Math.atan2(a,c*cp-b*sp)+yaw;
    const u=iw*.5+lon*scaleX-.5,v=Math.max(0,Math.min(ih-1,ih*.5-lat*scaleY-.5));
    const ui=Math.floor(u),vi=Math.floor(v),du=u-ui,dv=v-vi,u0=ui&mask,u1=(ui+1)&mask,row=vi*iw,row2=Math.min(ih-1,vi+1)*iw;
    const p=(pixels[(row+u0)*4+1]*(1-du)+pixels[(row+u1)*4+1]*du)*(1-dv)
           +(pixels[(row2+u0)*4+1]*(1-du)+pixels[(row2+u1)*4+1]*du)*dv;
    const d=a*x+c*z,l=d<=0?0:.46+.54*Math.pow(d,.43),k=(j*w+i)*4;
    data[k]=p*(.15+1.11*l)+6;data[k+1]=p*(.18+1.00*l)+10;data[k+2]=p*(.23+.86*l)+17;
    data[k+3]=Math.min(255,q*w*100);
   }
  }
  ctx.putImageData(out,0,0)
 }
 software.cpu=true;return software
}
function moonExplorer(){
 let canvas=$('sphere'),render;
 try{render=planet(canvas)}catch(e){const next=canvas.cloneNode(false);canvas.replaceWith(next);canvas=next;render=fallbackMoon(canvas)}
 const lo=new Image(),hi=new Image(),mid=new Image(),day=86400000;
 let image,yaw=0,pitch=0,drag=null,large=false,anchor=Date.now(),showTime=anchor,live=true,raf,prevMinute=-1;
 const zone=()=>prefs.zone||localZone;
 const pretty=(time,options)=>new Intl.DateTimeFormat('en-US',{timeZone:zone(),...options}).format(time);
 const fields=n=>new Intl.DateTimeFormat('sv-SE',{timeZone:zone(),year:'numeric',month:'2-digit',day:'2-digit'}).format(n);
 function name(a){let part=Math.round(a/90)%4;return Math.abs(a-Math.round(a/90)*90)<=8?['New moon','First quarter','Full moon','Last quarter'][part]:['Waxing crescent','Waxing gibbous','Waning gibbous','Waning crescent'][Math.floor(a/90)]}
 let lx=0,lz=1;
 function draw(){
  raf=0;image=large&&prefs.ultra&&!prefs.eco&&hi.complete&&hi.naturalWidth?hi:large&&mid.complete&&mid.naturalWidth?mid:lo.complete&&lo.naturalWidth?lo:null;
  if(!image||canvas.clientWidth===0)return;
  const cap=render.cpu?(drag||scrubbing?480:1200):2048;
  const w=Math.max(1,Math.min(cap,Math.round(canvas.clientWidth*Math.min(devicePixelRatio*1.65,3.5))));
  if(w!==canvas.width)canvas.width=canvas.height=w;
  render(image,lx,lz,yaw,pitch)
 }
 function queue(){if(!raf)raf=requestAnimationFrame(draw)}
 let scrubbing=false;
 lo.onload=mid.onload=hi.onload=queue;
 hi.onerror=()=>{if(!mid.src)mid.src='lunar.jpg';queue()};
 lo.src='moon-hd.webp';
 function detail(){
  if(!large)return;
  if(prefs.ultra&&!prefs.eco&&(!render.max||render.max>=4096)){
   if(!hi.src)hi.src='lunar-4k.webp'
  }else if(!mid.src)mid.src='lunar.jpg'
 }

 function update(){
  const n=large&&!live?showTime:Date.now(),date=new Date(n);
  const phase=Astro.MoonPhase(date),info=Astro.Illumination('Moon',date),lit=info.phase_fraction;
  lz=2*lit-1;lx=Math.sqrt(Math.max(0,1-lz*lz))*(phase<180?1:-1);
  const label=name(phase),pct=(lit*100).toFixed(1)+'%';
  if(large){
   $('lunaName').textContent=label;
   $('stats').textContent=pct+' illuminated  ·  '+Math.round(info.geo_dist*149597870.7).toLocaleString('en-US')+' km';
   $('when').textContent=pretty(n,{day:'numeric',month:'short',year:'numeric'});
   $('cycle').setAttribute('aria-valuetext',pretty(n,{month:'long',day:'numeric',hour:'numeric',minute:'2-digit'}));
   $('today').textContent=live?'Live · '+nameOf(zone()):'Back to today';$('today').title='Reset view to today';
  }else $('phase').setAttribute('aria-label',label+' · '+pct+'  ↗');
  detail();queue()
 }
 function ticks(){
  if(!large)return;
  const c=$('marks'),w=c.clientWidth,h=c.clientHeight,d=Math.min(devicePixelRatio,2);
  c.width=w*d;c.height=h*d;const ctx=c.getContext('2d');ctx.scale(d,d);
  for(let i=0;i<=120;i++){
   const ht=i%20===0?21:i%4===0?13:6;
   ctx.fillStyle=i%4===0?'#fffd':'#fff6';
   ctx.fillRect(2+i*(w-4)/120,(h-ht)/2,1,ht)
  }
 }
 new ResizeObserver(()=>{ticks();queue()}).observe(canvas);
 function set(n,follow=false){anchor=showTime=n;live=follow;$('cycle').value=0;update()}
 let changing=false;$('cycle').addEventListener('pointerdown',()=>{scrubbing=true});for(const e of ['pointerup','pointercancel','change'])$('cycle').addEventListener(e,()=>{scrubbing=false;queue()});$('cycle').oninput=e=>{live=false;showTime=anchor+day*e.target.value;if(!changing){changing=true;requestAnimationFrame(()=>{changing=false;update()})}};
 $('prev').onclick=()=>set(showTime-day);$('next').onclick=()=>set(showTime+day);
 $('today').onclick=()=>{yaw=pitch=0;set(Date.now(),true)};
 $('when').onclick=()=>{
  openPanel('Moon on a date','<form id="pickDate"><input aria-label="Select date" type="date" min="1800-01-01" max="2200-12-31" required value="'+fields(showTime)+'"><button class="primary">View Moon</button></form>');
  $('pickDate').onsubmit=e=>{e.preventDefault();const value=e.target.elements[0].value;
   let when=Date.parse(value+'T12:00:00Z');
   const clock=new Intl.DateTimeFormat('en-GB',{timeZone:zone(),hourCycle:'h23',hour:'2-digit',minute:'2-digit'});
   for(let i=0;i<2;i++)when+=when-Date.parse(fields(when)+'T'+clock.format(when)+':00Z');
   set(when);panel.close()}
 };
 $('lunaMore').onclick=()=>{
  const events=[0,90,180,270].map(deg=>({date:Astro.SearchMoonPhase(deg,new Date(showTime),33).date,label:name(deg)})).sort((a,b)=>a.date-b.date);
  openPanel('Upcoming phases','<p class="note">From '+pretty(showTime,{month:'short',day:'numeric',year:'numeric'})+' · '+nameOf(zone())+'</p>'+events.map(e=>'<button class="dateRow">'+e.label+'<span>'+pretty(e.date,{day:'numeric',month:'short',hour:'numeric',minute:'2-digit',hourCycle:prefs.h12?'h12':'h23'})+'</span></button>').join('')+'<p class="note">Drag the globe to rotate it. The lighting shows the lunar phase with north up. Double-tap to reset the view.</p><p class="note">Lunar map from <a href="https://science.nasa.gov/svs/cgi-moon-kit/" target="_blank" rel="noopener">NASA’s CGI Moon Kit</a> · NASA/GSFC, Arizona State University, LROC. Calculations by <a href="https://github.com/cosinekitty/astronomy" target="_blank" rel="noopener">Astronomy Engine</a>.</p>');
  content.querySelectorAll('.dateRow').forEach((b,i)=>b.onclick=()=>{set(+events[i].date);panel.close()})
 };
 canvas.onpointerdown=e=>{if(!large)return;canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,yaw,pitch]};
 canvas.onpointermove=e=>{if(!large||!drag)return;const k=3/canvas.clientWidth;yaw=drag[2]-(e.clientX-drag[0])*k;pitch=Math.max(-1.4,Math.min(1.4,drag[3]+(e.clientY-drag[1])*k));queue()};
 canvas.onlostpointercapture=()=>{drag=null;queue()};
 canvas.ondblclick=()=>{yaw=pitch=0;queue()};
 return {
  mode(m){
   large=m==='moon';yaw=pitch=0;document.body.classList.toggle('lunar',large);
   (large?$('lunaStage'):$('phase')).append(canvas);
   detail();
   set(Date.now(),true);ticks()
  },
  refresh(){if(!large||live)showTime=Date.now();update()},
  tick(now){const min=Math.floor(now/60000);if(min!==prevMinute){prevMinute=min;if(!large||live){showTime=now;if(large)anchor=now;update()}}}
 }
}
