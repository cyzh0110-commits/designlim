/* 디자인림 메인: 스케치 → 도면 → 3D → 렌더링 → 완공. 스크롤 위치가 모든 것을 정하고, 올리면 거꾸로 돌아간다.
   준비되지 않거나 실패하면 완공 사진과 글만 보인다 (기본 상태가 곧 완성 상태). */
(function(){
  'use strict';
  var W=window,D=document,box=D.getElementById('dl3d');if(!box)return;
  var calm=matchMedia('(prefers-reduced-motion:reduce)').matches,robot=/bot|crawl|spider|mediapartners|google-|yeti|daum|lighthouse|preview/i.test(navigator.userAgent);
  if(calm||robot||!W.IntersectionObserver||!W.WebGL2RenderingContext)return;
  // 자리를 먼저 잡아 둔다. 나중에 길어지면 보던 화면이 밀린다
  if(innerHeight>=500)box.classList.add('d3-live','d3-wait');
  var DIR=box.getAttribute('data-dir')||'/assets/home/3d/',V=box.getAttribute('data-v')||'',pin=box.querySelector('.d3-pin'),view=box.querySelector('.d3-view'),photo=box.querySelector('.d3-photo'),steps=[].slice.call(box.querySelectorAll('.d3-step')),bar=box.querySelector('.d3-bar i'),head=box.querySelector('.d3-head');
  var BT=26,BB=44,H=3.26,ROOM=[-.2,-.15,3.7,7.5],YM=3.1275,PI=Math.PI;
  function cl(v,a,b){return v<a?a:v>b?b:v}
  function ss(a,b,x){x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x)}
  function sm(a,b,x){x=cl((x-a)/(b-a),0,1);return x*x*x*(x*(x*6-15)+10)}
  function mix(a,b,t){return a+(b-a)*t}

  /* ---------- 셰이더 ---------- */
  // 자라기: 벽은 앞에서 뒤로 파도처럼, 가구는 하나씩. 분해: 바닥·가구·가벽·외벽·조명이 층층이 떠오른다
  var COM='uniform mat4 vp;uniform float rise[9];uniform float ex;uniform vec3 eye;const float H=3.26;'+
    'float late(float k,float d,float w){float x=clamp(k*(1.+w)-d*w,0.,1.);return x*x*x*(x*(x*6.-15.)+10.);}'+
    'vec3 grow(vec3 p,int g,float od,out float s){bool shelf=g==5&&od>.99;float k=rise[g];'+
    's=g==1||g==2?late(k,clamp(p.y/7.3,0.,1.),1.1):g==5?(shelf?late(rise[3],0.,0.):late(k,od,1.6)):g==6?late(k,clamp(p.y/7.3,0.,1.),.8):late(k,0.,0.);s=max(s,.004);'+
    'if(g==6)p.z=H-(H-p.z)*s;else if(g>0&&g<6||g==8)p.z*=s;'+
    'if(ex>0.){bool wall=g==1||g==2||g==4&&od>.1;if(wall){int w=int(od*4.25);vec2 n=w==0?vec2(0.,1.):w==1?vec2(0.,-1.):w==2?vec2(-1.,0.):vec2(1.,0.);'+
    // 외벽 네 장: 사방으로 벌어졌다가 뒤 → 옆 → 앞 차례로 붙는다
    'float e=late(ex,w==0?1.:w==1?0.:w==2?.7:.38,1.3),a=.16*e;p.xy+=n*(1.55*e+sin(a)*p.z);p.z*=cos(a);}'+
    'else{float d=g==0?0.:g==5&&!shelf?.25+.75*od:g==6?0.:.5;float e=late(ex,d,1.3);p.z+=e*(g==0?0.:g==6?1.9:g==5&&!shelf?.35+.55*fract(od*4.3):1.05);}}return p;}';
  var FV='#version 300 es\nprecision highp float;precision highp int;layout(location=0)in vec3 p;layout(location=1)in vec4 n;layout(location=2)in vec2 u;layout(location=3)in vec4 c;layout(location=4)in float od;'+
    'uniform float flip,far;out vec2 vu;out vec3 vn,vc,vp3;flat out int vg;flat out float va;'+COM+
    'void main(){vec3 q=p*vec3(4.2,7.9,3.4)-vec3(.35,.3,.05);vg=int(n.w*127.+.5);float s;q=grow(q,vg,od,s);vp3=q;vn=normalize(vec3(n.xy*s,n.z)+1e-5);vu=u;vc=c.rgb;va=c.a;'+
    'if(flip>.5)q.y=2.*3.1275-q.y;gl_Position=vp*vec4(q,1.);if(far>.5)gl_Position.z=gl_Position.w*.99999;if((vg==6||vg==4)&&rise[vg]<.01||vg==7&&eye.z>H)gl_Position=vec4(2.,2.,2.,1.);}';
  var FF='#version 300 es\nprecision highp float;precision highp int;in vec2 vu;in vec3 vn,vc,vp3;flat in int vg;flat in float va;uniform sampler2D t0,t1;uniform vec3 paper,eye;uniform float skc,skm,lamp,ink,flip,glass;out vec4 o;'+
    'float sweep(float k,float w){float d=vp3.y+vp3.x*.45+(3.2-vp3.z)*.35;return smoothstep(0.,w,k*(11.8+w)-d-0.);}'+
    'void main(){if(flip>.5&&vp3.y>3.12)discard;vec3 b=va>.9?texture(t1,vu).rgb:texture(t0,vu).rgb;if(va>.4&&va<.6)b=vu.x*vec3(1.,.972,.922);else{float gn=vg==0?1.29:vg==3?1.17:vg==4?1.14:vg==5?1.12:vg==1?1.06:vg==7?.88:1.;b+=(gn-1.)*b*(vec3(1.)-b*.35);}'+
    'float l=.80+.13*vn.z+.09*dot(vn,vec3(-.35,-.8,0.));vec3 s=vc*mix(l,1.,step(.98,max(vc.r,max(vc.g,vc.b)))*.35);'+
    'float c=sweep(skc,1.6);if(vg==1&&vn.z>.9)c=max(c,ink);vec3 q=mix(paper,s,c);'+
    // 자재가 입혀지고, 이어서 조명이 켜진다
    'float m=sweep(skm,1.3);if(vg==7)m=1.;float on=sweep(lamp,2.6);vec3 vw=normalize(eye-vp3);float fc=abs(dot(normalize(vn),vw));if(vg==6&&abs(vc.r-.851)<.004)b*=mix(vec3(.74,.725,.70),vec3(1.),smoothstep(0.,.85,fc));'+
    'vec3 d=b*vec3(.76,.775,.81)*.93;d=mix(d,b,on);'+
    'q=mix(q,d,m);float dd=vp3.y+vp3.x*.45+(3.2-vp3.z)*.35-skm*13.1;float lz=(1.-smoothstep(.0,1.,abs(dd+.02)/max(fwidth(dd)*1.5,.016)))*step(.001,skm)*step(skm,.999);q=mix(q,vec3(.349,.753,.753),lz*.95);q=mix(q,q*vec3(.90,1.,1.),smoothstep(.55,0.,abs(dd))*.5*step(.001,skm)*step(skm,.999));'+
    'if(glass>.5){o=vec4(mix(s,vec3(.86,.93,.90),m)*mix(1.,.07,m),mix(1.,.07,m))*1.;return;}o=vec4(q,1.);}';
  // 선: 화면에서 일정한 두께. 손그림일 때는 흔들리고 끝이 조금 넘친다
  var LV='#version 300 es\nprecision highp float;precision highp int;layout(location=0)in vec2 k;layout(location=1)in vec3 a;layout(location=2)in vec3 b;layout(location=3)in vec3 n1;layout(location=4)in vec4 n2;layout(location=5)in float sd;'+
    'uniform vec2 px;uniform float hand,draw,wid,pass,dim;out float al;out float ed;'+COM+
    'float h1(float x){return fract(sin(x*127.1)*43758.5453);}float ns(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f)*2.-1.;}'+
    'void main(){int code=int(n2.w*127.+.5);int g=code%10,kind=code/10;float s,od=floor(sd/100.)/255.;vec3 A=grow(a,g,od,s),B=grow(b,g,od,s);gl_Position=vec4(2.,2.,2.,1.);al=0.;ed=0.;'+
    'if((g==6||g==4)&&rise[g]<.01)return;vec3 e=eye-A;vec3 m1=vec3(n1.xy*s,n1.z),m2=vec3(n2.xyz)*vec3(s,s,1.);'+
    'if(kind==0&&dot(m1,e)*dot(m2,e)>=0.)return;'+
    'vec4 P=vp*vec4(A,1.),Q=vp*vec4(B,1.);if(P.w<.2||Q.w<.2)return;vec2 p=P.xy/P.w*px,q=Q.xy/Q.w*px;vec2 d=q-p;float L=length(d);if(L<.5)return;d/=L;vec2 nr=vec2(-d.y,d.x);'+
    'float sq=mod(sd,100.);float r1=h1(sq*7.+pass),r2=h1(sq*13.+pass*3.);float over=hand*min(9.,L*.10)*(kind==1?1.:0.);float t=k.x;'+
    'float born=(kind==4?.1:r1*.55),grown=smoothstep(born,born+.42,draw);t*=grown;'+
    'vec2 c=mix(p-d*over*(.3+r1),q+d*over*(.3+r2),t);float amp=hand*min(2.6,1.+L*.006);c+=nr*(ns(t*L*.018+sq*31.+pass*17.)*amp+(pass-.5)*hand*1.6*(r2-.3));'+
    'float w=wid*(kind==3?.55:kind==2?.7:kind==4?.8:1.)*(1.-hand*.12+hand*.25*ns(t*9.+sq));c+=nr*k.y*(w*.5+.6);ed=k.y*(w*.5+.6);'+
    'float z=mix(P.z/P.w,Q.z/Q.w,t);gl_Position=vec4(c/px,z-.00016-(kind==3?0.:.00006),1.);al=(kind==3?.30:kind==2?.55:kind==4?dim:1.)*mix(1.,.62+.3*r2,hand)*step(.002,grown)*(kind==0?mix(1.,.8,hand):1.)*(g==4?.42:1.);}';
  var LF='#version 300 es\nprecision highp float;in float al,ed;uniform float wid,alpha;uniform vec3 col;out vec4 o;void main(){float e=clamp(wid*.5+.6-abs(ed),0.,1.);float a=al*alpha*e;o=vec4(col*a,a);}';
  // 바닥 그림자
  var SV='#version 300 es\nprecision highp float;layout(location=0)in vec2 k;uniform mat4 vp;out vec2 w;void main(){w=mix(vec2(-2.2),vec2(5.7,9.6),k);gl_Position=vp*vec4(w,-.02,1.);}';
  var SF='#version 300 es\nprecision highp float;in vec2 w;uniform float s;out vec4 o;void main(){vec2 c=vec2(1.95,3.55),h=vec2(1.95,3.82);vec2 d=abs(w-c)-h;float r=length(max(d,0.))+min(max(d.x,d.y),0.);float a=exp(-max(r,0.)*2.1)*.30*s*smoothstep(1.75,.4,r);o=vec4(vec3(.16,.14,.11)*a,a);}';

  var gl,cv,PF,PL,PS,vf,vl,vs,nI,mI,nE,ready=false,started=false,cw=0,ch=0,dpr=1;
  function prog0(v,f){var p=gl.createProgram();[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]].forEach(function(z){var s=gl.createShader(z[0]);gl.shaderSource(s,z[1]);gl.compileShader(s);gl.attachShader(p,s)});gl.linkProgram(p);return p}
  function prog1(p){
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error('link');var u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(var i=0;i<n;i++){var a=gl.getActiveUniform(p,i).name;u[a.replace('[0]','')]=gl.getUniformLocation(p,a)}return{p:p,u:u}}
  function buf(t,d){var b=gl.createBuffer();gl.bindBuffer(t,b);gl.bufferData(t,d,gl.STATIC_DRAW);return b}
  function img(f){return new Promise(function(ok,no){var i=new Image();i.onload=function(){(i.decode?i.decode():Promise.resolve()).then(function(){ok(i)},function(){ok(i)})};i.onerror=no;i.src=DIR+f+V})}
  // 미리 받아 두고, 켜는 일은 여러 화면에 나눠서 한다. 스크롤이 멈추기를 기다리지 않는다 (쉬지 않고 내려도 켜져야 한다)
  var data;
  function rest(v){return new Promise(function(ok){requestAnimationFrame(function(){setTimeout(function(){ok(v)},0)})})}
  function load(){
    if(started)return;started=true;
    cv=D.createElement('canvas');cv.className='d3-cv';cv.setAttribute('aria-hidden','true');
    try{gl=cv.getContext('webgl2',{alpha:true,antialias:true,stencil:true,depth:true,premultipliedAlpha:true,powerPreference:'high-performance'})}catch(e){}
    if(!gl)return fail();
    // 휴대폰이 3D를 잠시 거둬 가면 완공 사진을 보이고, 돌려주면 다시 켠다
    cv.addEventListener('webglcontextlost',function(e){e.preventDefault();rest0()});
    cv.addEventListener('webglcontextrestored',function(){start()});
    Promise.all([fetch(DIR+'room.bin'+V).then(function(r){if(!r.ok)throw 0;return r.arrayBuffer()}),img('light-0.webp'),img('light-1.webp')]).then(function(r){data=r;return start()}).catch(fail)}
  function rest0(){ready=false;cancelAnimationFrame(raf);raf=0;stepN=-1;cv.remove();if(box.classList.contains('d3-live'))box.classList.add('d3-wait');photo.parentNode.style.opacity='';steps.forEach(function(s){s.classList.remove('on','past')})}
  var turn=0;
  function start(){
    if(!data||gl.isContextLost())return;var me=++turn;function ok(){if(me!==turn||gl.isContextLost())throw 'again'}
    var ps=[[FV,FF],[LV,LF],[SV,SF]].map(function(a){return prog0(a[0],a[1])}),par=gl.getExtension('KHR_parallel_shader_compile'),t0=performance.now();
    function made(){return rest().then(function(){ok();if(par&&performance.now()-t0<4000&&!ps.every(function(p){return gl.getProgramParameter(p,par.COMPLETION_STATUS_KHR)}))return made()})}
    return made().then(function(){PF=prog1(ps[0]);return rest()}).then(function(){ok();PL=prog1(ps[1]);PS=prog1(ps[2]);return rest()}).then(function(){ok();geo(data[0]);return rest()})
      .then(function(){ok();tex(data[1],0);return rest()}).then(function(){ok();tex(data[2],1);return rest()}).then(function(){ok();show()}).catch(function(e){if(e!=='again')fail()})}
  function fail(){ready=false;box.classList.remove('d3-live','d3-wait');box.classList.add('d3-off');if(cv)cv.remove();cancelAnimationFrame(raf);raf=0}
  function geo(ab){
    var h=new Uint32Array(ab,0,8),nv=h[1],o=32;nI=h[2];mI=h[3];nE=h[4];
    vf=gl.createVertexArray();gl.bindVertexArray(vf);var S=20;
    buf(gl.ARRAY_BUFFER,new Uint8Array(ab,o,nv*S));o+=nv*S;
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.UNSIGNED_SHORT,true,S,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.BYTE,true,S,8);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,2,gl.UNSIGNED_SHORT,true,S,12);gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,4,gl.UNSIGNED_BYTE,true,S,16);gl.enableVertexAttribArray(4);gl.vertexAttribPointer(4,1,gl.UNSIGNED_SHORT,true,S,6);
    buf(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(ab,o,nI+mI));o+=(nI+mI)*4;
    vl=gl.createVertexArray();gl.bindVertexArray(vl);var N=7,k=[];for(var i=0;i<N;i++)k.push(i/(N-1),-1,i/(N-1),1);
    buf(gl.ARRAY_BUFFER,new Float32Array(k));gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    buf(gl.ARRAY_BUFFER,new Uint8Array(ab,o,nE*36));
    [[1,3,gl.FLOAT,false,0],[2,3,gl.FLOAT,false,12],[3,3,gl.BYTE,true,24],[4,4,gl.BYTE,true,28],[5,1,gl.FLOAT,false,32]].forEach(function(a){gl.enableVertexAttribArray(a[0]);gl.vertexAttribPointer(a[0],a[1],a[2],a[3],36,a[4]);gl.vertexAttribDivisor(a[0],1)});
    vs=gl.createVertexArray();gl.bindVertexArray(vs);buf(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]));gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.bindVertexArray(null)}
  function tex(m,i){var an=gl.getExtension('EXT_texture_filter_anisotropic');
    gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB8,gl.RGB,gl.UNSIGNED_BYTE,m);gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAX_LOD,4);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);if(an)gl.texParameterf(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,4)}
  var hooked=false;
  function show(){
    view.insertBefore(cv,view.firstChild);box.classList.add('d3-live');box.classList.remove('d3-wait');ready=true;measure();x=goal();draw(x);if(hooked)return;hooked=true;W.addEventListener('scroll',wake,{passive:true});W.addEventListener('resize',measure);
    if(W.ResizeObserver)new ResizeObserver(measure).observe(view);
    D.addEventListener('visibilitychange',wake)}

  /* ---------- 카메라 ---------- */
  function norm(a){var l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]}
  function cross(a,b){return[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}
  function dot(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]}
  // f: 화면 픽셀 단위 초점거리. 렌즈 중심은 사진 칸의 가운데
  function cam(e,fw,up,f,cx,cy,near,far){
    var r=norm(cross(fw,up)),u=cross(r,fw),sx=2*f/cw,sy=2*f/ch,ox=2*cx/cw-1,oy=1-2*cy/ch,A=(far+near)/(far-near),B=-2*far*near/(far-near);
    var t=[-dot(r,e),-dot(u,e),-dot(fw,e)],m=new Float32Array(16);
    for(var i=0;i<3;i++){m[i*4]=sx*r[i]+ox*fw[i];m[i*4+1]=sy*u[i]+oy*fw[i];m[i*4+2]=A*fw[i];m[i*4+3]=fw[i]}
    m[12]=sx*t[0]+ox*t[2];m[13]=sy*t[1]+oy*t[2];m[14]=A*t[2]+B;m[15]=t[2];return m}
  var rc={x:0,y:0,w:0,h:0};
  function EX(p){return cl((p-.375)/.105,0,1)*(1-cl((p-.49)/.115,0,1))}
  function orbit(p){
    // 일정한 속도로 두 바퀴 남짓 돌고, 끝에서 부드럽게 멈춘다
    var t0=cl(p/.765,0,1),v=Math.max(0,(t0-.8)/.2),az=-PI/2-(1-(Math.min(t0,.8)+.2*(v-v*v/2))/.9)*2.25*2*PI,el=mix(1.5,1.03,sm(.15,.35,p));el=mix(el,.80,ss(.375,.46,p));el=mix(el,1.0,ss(.53,.60,p));el=mix(el,.80,ss(.67,.765,p));
    var up3=[-Math.cos(az)*Math.sin(el),-Math.sin(az)*Math.sin(el),Math.cos(el)],fw=[-Math.cos(az)*Math.cos(el),-Math.sin(az)*Math.cos(el),-Math.sin(el)],xo=sm(0,1,EX(p)*2.3),hh=H*sm(0,1,cl((p-.160)/.155,0,1)*2.1)+1.9*xo,t=[1.75,3.67,hh*.42];
    var r=norm(cross(fw,up3)),u=cross(r,fw),f=ch*2.3,aw=(cw-(cw<620?22:70))*.5,ah=(ch-BT-BB-(cw<620?8:20))*.5,d=0;
    for(var i=0;i<8;i++){var o=.62*(1-ss(.18,.34,p)),w=1.65*xo,v=[(i&1?ROOM[2]+w:ROOM[0]-o-w)-t[0],(i&2?ROOM[3]+w:ROOM[1]-o-w)-t[1],(i&4?hh:0)-t[2]],a=Math.abs(dot(v,r)),b=Math.abs(dot(v,u)),z=dot(v,fw);d=Math.max(d,f*a/aw-z,f*b/ah-z)}
    return{e:[t[0]-fw[0]*d,t[1]-fw[1]*d,t[2]-fw[2]*d],fw:fw,up:up3,f:f,d:d}}
  function place(p){
    var o=orbit(Math.min(p,.765)),k=cl((p-.765)/.162,0,1);
    if(k<=0)return{e:o.e,fw:o.fw,up:o.up,f:o.f,near:Math.max(.5,o.d-7),far:o.d+9};
    // 위에서 내려앉으며 실제 사진을 찍은 자리로 들어간다
    var s=sm(0,1,k),E=[2.0,.43,1.44],F=.3851*rc.h,q=1-s,m=[1.95,.55,5.6];
    var e=[0,1,2].map(function(i){return q*q*q*o.e[i]+3*q*q*s*mix(o.e[i],m[i],.55)+3*q*s*s*m[i]+s*s*s*E[i]});
    var a0=Math.asin(-o.fw[2]),dist=Math.hypot(e[0]-1.9,e[1]-3.15,e[2]-1.44),f=Math.exp(mix(Math.log(o.f),Math.log(F),sm(.0,.92,k)));
    // 시선: 모형 가운데에서 정면 벽으로
    var T=[mix(1.75,2.0,s),mix(3.67,3.6,s),mix(H*.42,1.44,ss(.35,1,k))],fw=norm([T[0]-e[0],T[1]-e[1],T[2]-e[2]]);
    return{e:e,fw:fw,up:[0,0,1],f:f,near:cl(dist*.12,.06,3),far:dist+12}}

  /* ---------- 그리기 ---------- */
  var x=0,raf=0,last=0,r0=0,r1=1,TAU=matchMedia('(pointer:fine)').matches?120:80,prev=-1,stepN=-1;
  var away=false;
  function measure(){
    if(!ready)return;
    // 자리와 진행 구간은 그림판 크기와 상관없이 먼저 잡는다 (멀리 있을 때도 시작 위치가 어긋나지 않게)
    var pr=photo.parentNode;rc={x:pr.offsetLeft,y:pr.offsetTop+BT,w:pr.offsetWidth,h:pr.offsetHeight};
    var y=box.getBoundingClientRect().top+W.pageYOffset;r0=y-innerHeight*.35;r1=y+box.offsetHeight-pin.offsetHeight;prev=-1;
    // 멀리 있을 때는 그림판을 접어 휴대폰 메모리를 비워 둔다
    if(away){cv.width=cv.height=1;return}
    // 가로로 눕힌 휴대폰처럼 낮은 화면에서는 완공 사진만 보여준다
    var low=innerHeight<500;box.classList.toggle('d3-live',!low);cv.style.display=low?'none':'';if(low){photo.parentNode.style.opacity='';return}
    var r=cv.getBoundingClientRect(),d=Math.min(W.devicePixelRatio||1,r.width<700?2.5:2);if(!r.width)return;
    cw=r.width;ch=r.height;var w=Math.round(cw*d),h=Math.round(ch*d);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}dpr=d;wake()}
  function goal(){
    // 화면에 들어오는 동안 선이 그려지기 시작하고, 고정된 뒤 나머지가 진행된다
    var y=W.pageYOffset;return cl((y-r0)/(r1-r0),0,1)}
  var held=false;
  function wake(){if(!raf&&ready&&!held&&innerHeight>=500&&!D.hidden){last=0;raf=requestAnimationFrame(tick)}}
  function tick(n){raf=0;if(held)return;var g=goal(),dt=last?Math.min(60,n-last):16;last=n;var d=g-x;if(Math.abs(d)<.00004)x=g;else{x+=d*(1-Math.exp(-dt/TAU));raf=requestAnimationFrame(tick)}
    if(x!==prev){var r=box.getBoundingClientRect();if(r.bottom>-80&&r.top<innerHeight+80){draw(x);prev=x}}}
  function set(p,o){gl.useProgram(p.p);for(var k in o){var u=p.u[k],v=o[k];if(u===undefined)continue;if(k==='vp')gl.uniformMatrix4fv(u,false,v);else if(k==='rise')gl.uniform1fv(u,v);else if(k==='t0'||k==='t1')gl.uniform1i(u,v);else if(v.length===3)gl.uniform3fv(u,v);else if(v.length===2)gl.uniform2fv(u,v);else gl.uniform1f(u,v)}}
  var PAPER=[250/255,248/255,242/255];
  function draw(p){
    var fly=cl((p-.765)/.162,0,1),c=place(p),vp=cam(c.e,c.fw,c.up,c.f,rc.x+rc.w/2,rc.y+rc.h*mix(.5,.5128,fly),c.near,c.far);
    function li(a,b){return cl((p-a)/(b-a),0,1)}
    var rise=new Float32Array([1,li(.165,.32),li(.175,.33),li(.22,.34),li(.27,.36),li(.235,.375),li(.31,.40),1,li(.22,.34)]),ex=EX(p);
    var photoA=ss(.925,.962,p),line=1-ss(.63,.71,p);
    if(photoA<1){
      gl.viewport(0,0,cv.width,cv.height);gl.disable(gl.SCISSOR_TEST);gl.clearColor(0,0,0,0);gl.clearStencil(0);gl.depthMask(true);gl.colorMask(true,true,true,true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT|gl.STENCIL_BUFFER_BIT);
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.disable(gl.STENCIL_TEST);
      gl.disable(gl.DEPTH_TEST);set(PS,{vp:vp,s:ss(.2,.36,p)});gl.bindVertexArray(vs);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
      gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
      var U={vp:vp,rise:rise,ex:ex,eye:c.e,paper:PAPER,skc:ss(.355,.47,p),skm:cl((p-.60)/.10,0,1),lamp:ss(.685,.76,p),ink:ss(.13,.19,p),flip:0,glass:0,far:0,t0:0,t1:1};
      set(PF,U);gl.bindVertexArray(vf);gl.drawElements(gl.TRIANGLES,nI,gl.UNSIGNED_INT,0);
      var mo=nI*4,mir=U.skm>0&&c.e[1]<YM;
      if(mir){
        gl.enable(gl.STENCIL_TEST);gl.stencilFunc(gl.ALWAYS,1,255);gl.stencilOp(gl.KEEP,gl.KEEP,gl.REPLACE);gl.colorMask(false,false,false,false);gl.depthMask(false);gl.drawElements(gl.TRIANGLES,mI,gl.UNSIGNED_INT,mo);
        gl.stencilFunc(gl.EQUAL,1,255);gl.stencilOp(gl.KEEP,gl.KEEP,gl.KEEP);gl.depthMask(true);gl.depthFunc(gl.ALWAYS);gl.uniform1f(PF.u.far,1);gl.drawElements(gl.TRIANGLES,mI,gl.UNSIGNED_INT,mo);
        gl.uniform1f(PF.u.far,0);gl.colorMask(true,true,true,true);gl.depthFunc(gl.LEQUAL);gl.uniform1f(PF.u.flip,1);gl.drawElements(gl.TRIANGLES,nI,gl.UNSIGNED_INT,0);gl.uniform1f(PF.u.flip,0);gl.depthFunc(gl.ALWAYS)}
      gl.uniform1f(PF.u.glass,U.skc>0?1:0);if(!(U.skc>0))gl.uniform1f(PF.u.glass,0);gl.drawElements(gl.TRIANGLES,mI,gl.UNSIGNED_INT,mo);gl.depthFunc(gl.LEQUAL);gl.disable(gl.STENCIL_TEST);
      if(line>0){
        var hand=1-ss(.13,.25,p),wd=(cw<620?1.05:1.2)*dpr*mix(1,1.05,hand),dk=mix(.13,.25,hand);
        gl.depthMask(false);set(PL,{vp:vp,rise:rise,ex:ex,eye:c.e,px:[cv.width/2,cv.height/2],hand:hand*dpr*.8,draw:cl(p/.125,0,1)*1.0,wid:wd,pass:0,alpha:line*mix(.92,.78,hand),col:[dk,dk,dk*1.02],dim:ss(.08,.16,p)*(1-ss(.20,.28,p))});
        gl.bindVertexArray(vl);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,14,nE);
        if(hand>.02){gl.uniform1f(PL.u.pass,1);gl.uniform1f(PL.u.alpha,line*.42*hand);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,14,nE)}
        gl.depthMask(true)}
      gl.bindVertexArray(null)}
    // 사진 칸으로 모이고, 같은 자리에서 실제 사진으로 바뀐다
    var g=sm(.42,1,fly),t=rc.y*g,l=rc.x*g,rr=(cw-rc.x-rc.w)*g,bt=(ch-rc.y-rc.h)*g;
    cv.style.clipPath=g>0?'inset('+t.toFixed(2)+'px '+rr.toFixed(2)+'px '+bt.toFixed(2)+'px '+l.toFixed(2)+'px round '+(14*g).toFixed(1)+'px)':'';
    cv.style.visibility=photoA>=1?'hidden':'visible';photo.parentNode.style.opacity=photoA.toFixed(3);
    var n=p<.125?0:p<.30?1:p<.605?2:p<.935?3:4;if(n!==stepN){stepN=n;steps.forEach(function(s,i){s.classList.toggle('on',i===n);s.classList.toggle('past',i<n)});box.setAttribute('data-step',n)}
    if(bar)bar.style.transform='scaleX('+p.toFixed(4)+')'}

  // 가까워졌을 때만 받는다
  var io=new IntersectionObserver(function(e){if(e.some(function(z){return z.isIntersecting})){io.disconnect();load()}},{rootMargin:'420% 0px 420% 0px'});io.observe(box);
  new IntersectionObserver(function(e){away=!e[e.length-1].isIntersecting;measure()},{rootMargin:'150% 0px 150% 0px'}).observe(box);
  // 이 구간에서는 안내 캐릭터를 잠시 치운다
  new IntersectionObserver(function(e){e.forEach(function(z){D.documentElement.classList.toggle('d3-in',z.isIntersecting)})},{rootMargin:'-45% 0px -45% 0px'}).observe(box);
  var sk=box.querySelector('.d3-skip');if(sk)sk.addEventListener('click',function(){var y=box.getBoundingClientRect().bottom+W.pageYOffset-innerHeight*.42;W.scrollTo({top:y,behavior:'instant'})});
  W.__dl3d={draw:function(p){held=true;x=p;prev=p;draw(p)},get ready(){return ready},get x(){return x}};
})();
