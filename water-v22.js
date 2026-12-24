// Match the visible lake to the reflection sampler without stretching the scenery.
function fitLake(pic,portrait){
 const horizon=.75,source=portrait?.741:.782,iw=pic.naturalWidth||pic.width,ih=pic.naturalHeight||pic.height;
 const k=Math.max(innerWidth/iw,innerHeight*horizon/(ih*source),innerHeight*(1-horizon)/(ih*(1-source)));
 const w=portrait?iw*k:Math.min(iw*k,innerWidth*1.23),h=ih*k,left=(innerWidth-w)/2,top=innerHeight*horizon-h*source;
 Object.assign(pic.style,{width:w+'px',height:h+'px',left:left+'px',top:top+'px',right:'auto',bottom:'auto'});
 return [innerWidth/w,innerHeight/h,-left/w,-top/h]
}
// The horizon is fixed in the environment map. Each water pixel traces a
// view ray to a horizontal plane and reflects it through the local wave slope.
function atmosphere(canvas) {
 const gl=canvas.getContext('webgl',{alpha:true,antialias:false,depth:false,powerPreference:'default',premultipliedAlpha:true});
 if(!gl)return softWeather(canvas);
 let active=true,scene=3,portrait=false,sky=1,liquid=false,art=null,
     time=0,last=0,frame,freeze=false,battery=false,rate=60,lag=0,
     horizon=.75,fit=[1,1,0,0],budget=8300000,mx=0,my=0,shake=[-10,0,0],aim=[0,0],meteor=-10,streak=[.2,.1,1],next=4;
 const quad=new Float32Array([-1,-1,1,-1,-1,1,1,1]);
 const plane='attribute vec2 a;varying vec2 uv; void main(){uv=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}';
 const header='precision highp float; uniform vec4 ctrl;uniform vec2 size; uniform vec2 pan;uniform vec4 fit;uniform sampler2D tex;uniform sampler2D waves;uniform vec3 tap;\n#define T ctrl.x\n#define AR ctrl.y\n#define SKY ctrl.z\n#define H ctrl.w\n';
 function program(vertex,frag,data,n){
  const p=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,frag]]){
   const shader=gl.createShader(type);gl.shaderSource(shader,header+src);gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader));
   gl.attachShader(p,shader);gl.deleteShader(shader)
  }
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
  const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  const a=gl.getAttribLocation(p,'a'),location=k=>gl.getUniformLocation(p,k);
  const ctrl=location('ctrl'),sz=location('size'),pa=location('pan'),ta=location('tap'),fi=location('fit');
  gl.useProgram(p);gl.uniform1i(location('tex'),0);gl.uniform1i(location('waves'),1);
  return function(type=gl.TRIANGLE_STRIP,count=data.length/n,tap=shake){
   gl.useProgram(p);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,n,gl.FLOAT,false,0,0);
   gl.uniform4f(ctrl,time,canvas.width/canvas.height,sky,horizon);gl.uniform2f(sz,canvas.width,canvas.height);gl.uniform2f(pa,mx,my);gl.uniform3fv(ta,tap);gl.uniform4fv(fi,fit);
   gl.drawArrays(type,0,count)
  }
 }
 function texture(unit,repeat){
  let tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);
  for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,repeat?gl.REPEAT:gl.CLAMP_TO_EDGE);
  for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);
  return tex
 }
 const env=texture(0,false);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
 texture(1,true);
 let seed=32;function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const map=new Uint8Array(256*256*4);for(let i=0;i<map.length;i++)map[i]=rnd()*256;
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,map);
 gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 const water=program(plane,`
 varying vec2 uv;
 void main(){
  float y=uv.y-H, f=y/(1.-H);
  vec2 eye=vec2((uv.x-.5)*AR,y);
  float z=1./(y+.035);
  vec2 p=vec2(eye.x*z,-z);
  vec2 w1=texture2D(waves,p*vec2(.037,.13)+T*vec2(.007,.021)).rg-.5;
  vec2 w2=texture2D(waves,p*vec2(.089,.30)-T*vec2(.011,.034)).ba-.5;
  vec2 w3=texture2D(waves,p*vec2(.013,.038)+T*vec2(-.005,.008)).rg-.5;
  vec2 normal=(w1*.6+w2*.33+w3*.72)*(.45+.55*f);
  float dt=T-tap.x;
  if(dt<3.5){
   float d=length((uv-tap.yz)*vec2(AR,2.8));
   float u=d-dt*.18;
   normal.y+=sin(u*161.)*exp(-u*u*155.)*exp(-dt*.98)*1.65;
  }
  if(SKY>2.5)normal*=1.7;
  float fade=smoothstep(0.,.045,y);
  vec2 st=vec2(uv.x,H-y)+normal*vec2(.007/AR,.041)*fade;
  vec2 base=uv+normal*vec2(.0035/AR,.012)*fade;
  vec3 c=mix(texture2D(tex,base*fit.xy+fit.zw).rgb,texture2D(tex,st*fit.xy+fit.zw).rgb,.53);
  float rip=sin(p.y*42.+p.x*8.+T*.7+normal.y*3.);
  c+=vec3(.013,.018,.026)*rip*fade*sqrt(f);
  vec3 tint=SKY<.5?vec3(.82,.89,1.):(SKY<1.5?vec3(.64,.72,.81):SKY<2.5?vec3(.83,.83,.88):vec3(.66,.69,.76));
  if(SKY>1.5)c=mix(c,vec3(dot(c,vec3(.25,.58,.17))),.48);
  c=c*tint*(.92-.31*f)+vec3(.01,.018,.03);
  float x=eye.x+normal.x*.075;
  float spark=max(0.,normal.y+.22);
  float glint=exp(-abs(x)*21./(.42+f))*spark*spark*fade;
  c+=vec3(.76,.67,.48)*glint*(SKY>1.5?.35:1.);
  if(SKY==1.)c+=vec3(.025,.137,.131)*smoothstep(.55,1.,f)*(.6+normal.y)*(.7+.3*sin(eye.x*9.+T*.21));
  gl_FragColor=vec4(c,1.)*.84*smoothstep(0.,.009,y);
 }`,quad,2);
 // A pleated curtain of light. Geometry carries the slow motion, so even
 // a wide view does not require per-pixel volumetric ray marching.
 const ribbon=new Float32Array(2*2*721);
 for(let i=0;i<=720;i++)ribbon.set([i/720,0,i/720,1],i*4);
 const aurora=program(`
 attribute vec2 a;varying vec3 beam;
 void main(){
  float x=a.x,t=T*.105+tap.x,v=x*6.+tap.y+pan.x*.1;
  float w=v+.51*sin(v*1.37+t)+.17*sin(v*3.4-t*.75)+.056*sin(v*7.+t);
  float z=.46+.075*sin(w*1.6+t)+.04*sin(w*3.1-t)+.011*sin(w*8.+t);
  z+=.06*cos(x*6.28)+tap.z+.009*pan.y;
  float env=.32+.34*cos(v*1.32-t)+.26*sin(w*2.-t*.64)+.12*cos(v*3.-1.);
  float wave=.69+.13*sin(30.*w+t)+.1*sin(w*71.-t*1.3)+.08*cos(w*131.+t);
  float y=z-(a.y-.09)*(.39+.105*sin(v+t));
  beam=vec3(a.y, (.22+max(0.,env))*wave, y);
  gl_Position=vec4((x*2.-1.)*1.09-.135*a.y*(x-.46),1.-2.*y,0.,1.);
 }`,`
 varying vec3 beam;
 void main(){
  float y=beam.x;
  float k=smoothstep(0.,.11,y)*(1.-y)*(1.-y)*beam.y*(1.-smoothstep(.30,.52,beam.z));
  vec3 c=mix(vec3(.08,.93,.69),vec3(.38,.26,.86),smoothstep(.13,.74,y));
  gl_FragColor=vec4(c*k*.63,k*.55);
 }`,ribbon,2);
 const seeds=new Float32Array(2200*4);for(let j=0;j<seeds.length;j++)seeds[j]=rnd();
 const dust=program(`
 attribute vec4 a;varying vec4 shade;
 void main(){
  float d=a.z*a.z,sz=size.y/880.;
  vec2 pos=a.xy;
  if(SKY<1.5){
   pos.y*=.54;pos+=pan*vec2(.014,.009)*a.z;
   float edge=.50-.19*abs(pos.x-.5)*2.;
   float opacity=(.32+.68*(.5+.5*sin(T*(.65+d)+a.x*900.)))*(1.-smoothstep(edge-.13,edge,pos.y));
   float m=.24+d*d*.7;
   shade=vec4(mix(vec3(.72,.85,1.),vec3(1.,.9,.73),a.w),opacity*m);
   gl_PointSize=max(1.4,(1.32+2.3*d*d)*sz);
  }else{
   bool rain=SKY>2.5;
   float speed=(.54+1.2*d)*(rain?.68:.076);
   float y=fract(a.y+T*speed);
   pos.y=y*1.08-.04;
   pos.x=fract(a.x+pan.x*.038*d + (.08+d*.21)*y/AR+
    (rain?0.:.042*sin(T*.67+a.w*65.)/AR+T*.012));
   gl_PointSize=max(1.6,sz*(rain?12.+21.*d:2.+7.*d*d));
   shade=vec4(.97,.98,1.,rain?.14+.20*d:.25+.64*d);
  }
  gl_Position=vec4(2.*pos.x-1.,1.-2.*pos.y,0.,1.);
 }`,`
 varying vec4 shade;
 void main(){
  vec2 q=gl_PointCoord-.5;
  if(SKY>2.5)q.x=(q.x-.19*q.y)*15.;
  float r=dot(q,q);
  float b=shade.a*(1.-smoothstep(.008,.24,r));
  gl_FragColor=vec4(shade.rgb*b,b);
 }`,seeds,4);
 const meteorDraw=program(`
 attribute vec2 a; varying vec2 local;
 void main(){
  float u=(a.x+1.)*.5;
  vec2 p=pan+vec2((tap.x-.35*u)*tap.y*.25/AR,(tap.x-.35*u)*.135);
  p.y+=a.y*.004;
  local=vec2(u,a.y);
  gl_Position=vec4(2.*p.x-1.,1.-2.*p.y,0.,1.);
 }`,`
 varying vec2 local;
 void main(){
  float val=(1.-abs(local.y))*(1.-local.x);
  float b=val*val*val*smoothstep(0.,.19,tap.x)*(1.-smoothstep(.36,1.,tap.x));
  gl_FragColor=vec4(.8,.92,1.,1.)*b;
 }`,quad,2);
 function render(){
  const w=canvas.width,h=canvas.height;
  gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  if(liquid){
   gl.enable(gl.SCISSOR_TEST);gl.scissor(0,0,w,Math.floor((1-horizon)*h));
   water();gl.disable(gl.SCISSOR_TEST);
  }
  if(sky===1){
   gl.blendFunc(gl.ONE,gl.ONE);
   aurora(gl.TRIANGLE_STRIP,1442,[0,0,-.075]);
   aurora(gl.TRIANGLE_STRIP,1442,[1.7,2.,-.14]);
   gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  }
  const count=Math.min(2000,Math.floor(innerWidth*innerHeight/(sky<2?1150:sky===2?2100:970))+180);
  dust(gl.POINTS,count);
  if(sky<2&&time>next){meteor=time;next=time+11+23*rnd();streak=[.08+.84*rnd(),.07+.17*rnd(),rnd()>.5?1:-1]}
  if(sky<2&&time-meteor<1){
   const x=mx,y=my;mx=streak[0];my=streak[1];meteorDraw(gl.TRIANGLE_STRIP,4,[time-meteor,streak[2],0]);mx=x;my=y
  }
 }
 function resize(){
  const ratio=Math.min(devicePixelRatio,3,Math.sqrt((battery?700000:budget)/(innerWidth*innerHeight)));
  canvas.width=Math.round(innerWidth*ratio);canvas.height=Math.round(innerHeight*ratio);
  if(liquid&&art)fit=fitLake(art,portrait);
  document.documentElement.style.setProperty('--land','100%');
  if(active)render()
 }
 function animate(now){
  if(!active||document.hidden||freeze)return;
  frame=requestAnimationFrame(animate);
  const dt=now-last,step=1000/(battery?20:rate);
  if(dt<step-1.5)return;
  if(dt>step*1.72&&dt<400)lag++;else lag=Math.max(0,lag-.18);
  if(lag>10&&!battery){
   lag=0;
   if(canvas.width*canvas.height>1200000){budget=Math.max(1150000,canvas.width*canvas.height*.68);resize()}
   else if(rate>20)rate=rate===60?30:20
  }
  time+=Math.min(.095,dt*.001);last=now;
  mx+=(aim[0]-mx)*.06;my+=(aim[1]-my)*.06;render()
 }
 function restart(){cancelAnimationFrame(frame);last=performance.now();if(active&&!document.hidden&&!freeze)frame=requestAnimationFrame(animate)}
 document.addEventListener('visibilitychange',restart);
 addEventListener('pointermove',e=>{aim=[e.clientX/innerWidth-.5,e.clientY/innerHeight-.5]},{passive:true});
 addEventListener('pointerdown',e=>{
  if(!active||freeze||e.target.closest('button,dialog,input')||document.querySelector('dialog[open]'))return;
  const x=e.clientX/innerWidth,y=e.clientY/innerHeight;
  if(y>horizon)shake=[time,x,y];else if(y<.49&&sky<2){meteor=time;next=time+19;streak=[x,y,x>.5?-1:1]}
 },{passive:true});
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();active=false;restart();canvas.classList.remove('ready');document.documentElement.style.setProperty('--land','100%')});
 return function setup(pic,lake,mobile,climate,still,eco){
  if(!active)return;
  liquid=lake;sky=climate;portrait=mobile;freeze=still;if(battery!==eco){budget=8300000;rate=60;lag=0}battery=eco;
  if(liquid&&art!==pic){
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,env);
   let source=pic,max=gl.getParameter(gl.MAX_TEXTURE_SIZE),iw=pic.naturalWidth||pic.width,ih=pic.naturalHeight||pic.height;
   if(max&&Math.max(iw,ih)>max){
    source=document.createElement('canvas');const k=max/Math.max(iw,ih);
    source.width=Math.round(iw*k);source.height=Math.round(ih*k);
    source.getContext('2d').drawImage(pic,0,0,source.width,source.height)
   }
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
   art=pic
  }
  resize();canvas.classList.add('ready');restart()
 }
}
// Low-power renderer. Cache light curtains once and re-use the reflected
// environment instead of computing surface normals on the main thread.
function softWeather(c){
 const ctx=c.getContext('2d');
 if(!ctx)return;
 let time=0,W,H,origin,climate=1,still=false,eco=false,liquid,frame,prev=0,trigger=-5,hit=[0,0],star=[.04,.08,1],shoot=3;
 let sea=document.createElement('canvas'),s=sea.getContext('2d'),curtains=[],stars=[];
 let seed=321;const random=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296);
 for(let i=0;i<1100;i++)stars.push([random(),random(),random(),random()]);
 function curtain(phase){
  const tile=document.createElement('canvas');tile.width=1300;tile.height=360;
  const g=tile.getContext('2d'),sin=Math.sin;
  const ink=g.createLinearGradient(0,0,0,-250);
  ink.addColorStop(0,'rgba(34,212,174,0)');ink.addColorStop(.105,'rgba(27,239,183,.53)');
  ink.addColorStop(.29,'rgba(40,211,185,.25)');ink.addColorStop(.61,'rgba(90,138,231,.12)');ink.addColorStop(1,'rgba(110,128,224,0)');
  g.fillStyle=ink;
  for(let i=0;i<1300;i++){
   const v=i/159+phase,w=v+.53*sin(v*1.4)+.18*sin(v*3.4)+.042*sin(v*8.8);
   const y=220+53*sin(w*1.6)+29*sin(w*3.1)+8*sin(w*8.1)+37*Math.cos(v*.89);
   const power=.24+Math.max(0,.33+.33*Math.cos(v*1.32)+.25*sin(w*2)+.11*Math.cos(v*3.-1.));
   g.globalAlpha=power*(.64+.12*sin(30*w)+.07*sin(w*71)+.12*random());
   g.setTransform(1,0,(i-630)*.00056,.75+.15*sin(v)+.1*random(),i,y);g.fillRect(0,-250,1.2,250)
  }
  return tile
 }
 function draw(){
  const T=time,rain=climate===3;ctx.clearRect(0,0,W,H);
  if(liquid){
   const limit=H-origin;
   ctx.globalAlpha=.37;
   for(let i=0;i<limit;i+=3){
    const depth=i/limit,k=i*.84;
    const wave=Math.sin(k+T*1.1)+Math.sin(k*1.6-T*1.7)*.75+Math.cos(k*.28-T)*.5;
    const off=wave*depth*2.7,sx=wave*depth*2;
    ctx.drawImage(sea,8+sx,Math.max(0,Math.min(limit-3,i+off)),W,3,0,origin+i,W,3);
   }
   ctx.globalAlpha=1;
   ctx.beginPath();
   for(let i=0;i<180;i++){
    const [a,b,d,ph]=stars[i],depth=b*b,y=origin+depth*limit;
    const x=(a+Math.sin(T*.35+ph*17)*.008*depth)*W;
    const len=(.002+d*.014)*W*(.15+.85*depth);
    ctx.moveTo(x,y);ctx.lineTo(x+len,y+Math.sin(a*11+T*.7)*.4);
   }
   ctx.lineWidth=Math.max(.55,W/2400);ctx.strokeStyle='rgba(172,205,226,.095)';ctx.stroke();
   const dt=T-trigger;
   if(dt<2.7&&dt>=0){
    ctx.save();ctx.beginPath();ctx.rect(0,origin,W,limit);ctx.clip();
    for(let i=0;i<3;i++){
     const age=dt-i*.18;if(age<0)continue;
     ctx.beginPath();ctx.ellipse(hit[0],hit[1],age*H*.105,age*H*.023,0,0,Math.PI*2);
     ctx.strokeStyle='rgba(255,222,185,'+(.32*Math.exp(-age*1.6))+')';ctx.stroke();
    }
    ctx.restore()
   }
  }
  if(climate===1){
   ctx.globalCompositeOperation='lighter';
   for(let i=0;i<2;i++){
    ctx.globalAlpha=.79+.14*Math.sin(T*.24+4*i);
    ctx.drawImage(curtains[i],W*(-.15+.084*Math.sin(.09*T+i*1.7)),H*(.015+.027*Math.sin(.14*T+i*3)-i*.055),1.3*W,.49*H);
   }
   ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1
  }
  ctx.fillStyle='#edf6ff';ctx.strokeStyle='#e1eaff';
  const count=Math.min(stars.length,Math.floor(W*H/(climate===2?2600:1160))+96);
  if(rain)ctx.beginPath();
  for(let i=0;i<count;i++){
   const [a,b,d,ph]=stars[i];
   if(climate<=1){
    const y=b*.51;if(y>.48-.34*Math.abs(a-.5))continue;
    ctx.globalAlpha=(.1+.75*d*d)*(.7+.3*Math.sin(ph*33+T*(.7+ph)));
    const r=.72+d*d*1.28;
    ctx.fillRect(a*W,y*H,r,r)
   }else{
    const y=(b+T*(rain?.75:.066)*(.52+d))%1;
    const x=(a+1+.13*y+(rain?0:.055*Math.sin(T*.65+ph*86)+T*.01))%1;
    if(rain){ctx.moveTo(x*W,y*H);ctx.lineTo(x*W-1.6-d*2,y*H-8-d*10)}
    else{ctx.globalAlpha=.24+d*.55;ctx.beginPath();ctx.arc(x*W,y*H,.65+1.7*d*d,0,6.284);ctx.fill()}
   }
  }
  if(rain){ctx.globalAlpha=.24;ctx.lineWidth=.75;ctx.stroke()}
  ctx.globalAlpha=1;
  if(climate<2&&T>shoot){
   if(T-shoot>1){star=[random()*.72+.14,random()*.1+.09,random()>.5?1:-1];shoot=T+12+random()*20}
   else{
    const age=T-shoot,x=W*star[0]+age*star[2]*H*.27,y=H*(star[1]+age*.135),u=x-star[2]*H*.108,v=y-H*.054;
    const line=ctx.createLinearGradient(x,y,u,v);line.addColorStop(0,'#fff');line.addColorStop(1,'#e6f4ff00');
    ctx.globalAlpha=Math.sin(age*Math.PI);ctx.lineWidth=1.4;ctx.strokeStyle=line;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();ctx.globalAlpha=1
   }
  }
 }
 function loop(n){
  if(document.hidden||still)return;
  frame=requestAnimationFrame(loop);
  if(n-prev<(eco?80:49))return;
  time+=Math.min(.15,(n-prev)*.001);prev=n;draw()
 }
 function restart(){cancelAnimationFrame(frame);prev=performance.now();if(!document.hidden&&!still)frame=requestAnimationFrame(loop)}
 document.addEventListener('visibilitychange',restart);
 addEventListener('pointerdown',e=>{
  if(e.target.closest('button,dialog,input')||document.querySelector('dialog[open]')||still)return;
  if(e.clientY/innerHeight>.75){trigger=time;hit=[e.clientX*W/innerWidth,e.clientY*H/innerHeight]}
  else if(e.clientY/innerHeight<.46){shoot=time;star=[e.clientX/innerWidth,e.clientY/innerHeight,e.clientX>innerWidth/2?-1:1]}
 },{passive:true});
 return function(pic,lake,mobile,sky,frozen,battery){
  climate=sky;still=frozen;eco=battery;liquid=lake;
  const ratio=Math.min(2.5,devicePixelRatio,Math.sqrt((eco?500000:2800000)/(innerWidth*innerHeight)));
  W=c.width=Math.round(innerWidth*ratio);H=c.height=Math.round(innerHeight*ratio);
  origin=Math.round(.75*H);ctx.imageSmoothingQuality='high';
  document.documentElement.style.setProperty('--land','100%');
  if(lake){
   const f=fitLake(pic,mobile),iw=pic.naturalWidth||pic.width,ih=pic.naturalHeight||pic.height;
   sea.width=W+16;sea.height=H-origin;
   s.imageSmoothingQuality='high';
   s.drawImage(pic,f[2]*iw,(f[3]+.75*f[1])*ih,f[0]*iw,.25*f[1]*ih,8,0,W,sea.height);
   // Pad the edges to prevent exposed seams during ripple offsets.
   s.drawImage(sea,8,0,1,sea.height,0,0,8,sea.height);
   s.drawImage(sea,W+7,0,1,sea.height,W+8,0,8,sea.height);
   s.fillStyle=['#06173522','#06183044','#15243c55','#09102077'][sky];s.fillRect(0,0,sea.width,sea.height)
  }
  if(sky===1&&!curtains.length)curtains=[curtain(0),curtain(1.95)];
  draw();c.classList.add('ready');restart()
 }
}
