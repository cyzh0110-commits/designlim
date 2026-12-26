/* 디자인림 첫 화면 인트로
   index.html의 <body> 바로 아래 짧은 스크립트가 #dl-intro(크림색 덮개)를 만들고 이 파일을 부른다.
   영상 위 절반은 색, 아래 절반은 투명도. 벽이 무너진 자리로 뒤의 홈페이지가 비친다.
   재생할 수 없는 환경이면 언제든 덮개를 걷고 홈페이지를 보여 준다. */
(function(){
  'use strict';
  var box=document.getElementById('dl-intro');if(!box)return;
  window.__dlIntro=1;
  var DIR='/assets/intro/',V='?v=1',
    // cut: 벽이 무너지기 시작하는 시각(초), logo: 영상 속 로고 위치
    KIT={m:{w:648,h:1332,cut:122/30,logo:[53,612,590,725]},l:{w:1280,h:720,cut:122/30,logo:[255,284,1014,443]}},
    id=innerWidth/innerHeight<1.14?'m':'l',k=KIT[id],L=k.logo;
  var brand=null,gone=false,leaving=false,falling=false,landed=false,raf=0,timers=[],from,lastT=-1,lastAt=0,clock=0,stamp=0,scale,gl,uc;
  function el(t,css){var e=document.createElement(t);e.style.cssText=css;box.appendChild(e);return e}
  function say(n){try{dispatchEvent(new CustomEvent('dl:'+n))}catch(e){}}
  function later(f,ms){timers.push(setTimeout(f,ms))}
  function E(t){return t<=0?0:t>=1?1:t<.5?4*t*t*t:1-Math.pow(2-2*t,3)/2}
  function showBrand(){if(brand)brand.style.visibility=''}
  function done(){
    if(gone)return;gone=true;if(!landed)say('skip');timers.forEach(clearTimeout);cancelAnimationFrame(raf);showBrand();
    removeEventListener('resize',size);removeEventListener('keydown',skip);removeEventListener('wheel',skip);document.removeEventListener('visibilitychange',hid);
    v.pause();v.removeAttribute('src');v.load();if(box.parentNode)box.parentNode.removeChild(box)}
  function skip(e){
    if(leaving||gone||landed)return;if(e&&e.type==='keydown'&&/^(Tab|Shift|Control|Alt|Meta)/.test(e.key))return;
    leaving=true;landed=true;say('skip');cancelAnimationFrame(raf);showBrand();
    box.style.pointerEvents='none';box.style.transition='opacity .6s ease';box.style.opacity='0';setTimeout(done,650)}
  function hid(){if(document.hidden)done()}

  var veil=el('div','position:absolute;top:0;left:0;width:100%;height:100%;background:#FAF8F2'),
    v=el('video','position:absolute;left:0;top:0;width:2px;height:2px;opacity:.01;pointer-events:none'),
    cv=el('canvas','position:absolute;left:0;top:0;width:100%;height:100%;opacity:0;transition:opacity .3s ease'),
    lg=el('img','position:absolute;left:0;top:0;max-width:none;transform-origin:0 0;opacity:0;will-change:transform');
  v.muted=true;v.playsInline=true;v.setAttribute('muted','');v.setAttribute('playsinline','');v.preload='auto';v.disablePictureInPicture=true;
  lg.alt='';
  var bt=el('button','position:absolute;right:calc(16px + env(safe-area-inset-right,0px));bottom:calc(22px + env(safe-area-inset-bottom,0px));min-width:44px;min-height:44px;padding:0 18px;border:1px solid rgba(41,41,41,.16);border-radius:999px;background:rgba(250,248,242,.86);color:#292929;font:600 14px/1 "Pretendard Variable",Pretendard,-apple-system,sans-serif;letter-spacing:-.01em;cursor:pointer');
  bt.type='button';bt.textContent='건너뛰기';cv.setAttribute('aria-hidden','true');lg.setAttribute('aria-hidden','true');v.setAttribute('aria-hidden','true');v.tabIndex=-1;lg.src=DIR+'logo-'+id+'.webp'+V;
  box.style.background='none';box.style.cursor='pointer';
  box.addEventListener('click',skip);addEventListener('keydown',skip);addEventListener('wheel',skip,{passive:true});
  document.addEventListener('visibilitychange',hid);

  try{gl=cv.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false})}catch(e){}
  if(!gl){skip();return}
  cv.addEventListener('webglcontextlost',done);
  function sh(t,s){var x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);return x}
  var p=gl.createProgram();
  gl.attachShader(p,sh(gl.VERTEX_SHADER,'attribute vec2 a;uniform vec2 c;varying vec2 u;void main(){u=vec2(a.x,1.-a.y);gl_Position=vec4((a*2.-1.)*c,0.,1.);}'));
  gl.attachShader(p,sh(gl.FRAGMENT_SHADER,'precision highp float;varying vec2 u;uniform sampler2D t;uniform float h;void main(){float y=clamp(u.y,h,1.-h)*.5;float a=clamp((texture2D(t,vec2(u.x,y+.5)).r-.012)*1.025,0.,1.);gl_FragColor=vec4(min(texture2D(t,vec2(u.x,y)).rgb,vec3(a)),a);}'));
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS)){skip();return}
  gl.useProgram(p);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);
  var at=gl.getAttribLocation(p,'a');gl.enableVertexAttribArray(at);gl.vertexAttribPointer(at,2,gl.FLOAT,false,0,0);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.uniform1f(gl.getUniformLocation(p,'h'),1.5/k.h);uc=gl.getUniformLocation(p,'c');gl.clearColor(0,0,0,0);

  function size(){
    var W=box.clientWidth,H=box.clientHeight,s=Math.max(W/k.w,H/k.h),d=Math.min(devicePixelRatio||1,Math.max(1,1.5/s)),x=(W-k.w*s)/2,y=(H-k.h*s)/2;
    cv.width=Math.round(W*d);cv.height=Math.round(H*d);gl.viewport(0,0,cv.width,cv.height);gl.uniform2f(uc,k.w*s/W,k.h*s/H);
    from=[x+L[0]*s,y+L[1]*s,(L[2]-L[0])*s];lg.style.width=from[2]+'px';lg.style.height=(L[3]-L[1])*s+'px';lastT=-1}
  // 홈페이지 상단 로고가 지금 실제로 놓인 자리
  function target(){var r=brand&&brand.getBoundingClientRect();return r&&r.width?[r.left,r.top,r.width]:[from[0],from[1],from[2]]}
  function tick(now){
    if(gone||leaving)return;raf=requestAnimationFrame(tick);
    if(v.readyState<2||v.currentTime===0)return;
    var vt=v.currentTime;
    if(vt!==lastT){
      gl.clear(gl.COLOR_BUFFER_BIT);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,v);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);lastT=vt;lastAt=now;cv.style.opacity=1}
    else if(now-lastAt>1500&&!v.ended){if(landed)done();else skip();return} // 인터넷이 끊겨 멈추면 기다리게 하지 않는다
    clock+=(now-stamp)/1000;stamp=now;clock+=(vt-clock)*(Math.abs(vt-clock)>.12?1:.12);
    var t=clock-k.cut;
    if(t>=-.12&&t<0){lg.style.opacity=1;lg.style.transform='translate3d('+from[0]+'px,'+from[1]+'px,0)'}
    if(t>=0){
      if(!falling){falling=true;brand=document.querySelector('#nav .brand img');if(brand)brand.style.visibility='hidden';say('fall')}
      var to=target(),a=E((t-.72)/1.35),w=from[2]*Math.pow(to[2]/from[2],a);
      if(t>2.12&&!landed){ // 로고 착지: 이때부터 홈페이지를 바로 누를 수 있다
        landed=true;showBrand();box.style.pointerEvents='none';bt.style.transition='opacity .25s';bt.style.opacity=0;say('land')}
      lg.style.opacity=t>2.12?Math.max(0,1-(t-2.12)/.2):1;
      lg.style.transform='translate3d('+(from[0]+(to[0]-from[0])*a)+'px,'+(from[1]+(to[1]-from[1])*(1-Math.pow(1-a,1.25)))+'px,0) scale('+w/from[2]+')';
      veil.style.opacity=.94*(1-E((t-.85)/1.25))}
    if(v.ended||vt>=v.duration-.02)done()}

  size();addEventListener('resize',size);
  later(function(){if(lastT<0)skip()},4000);later(done,16000);
  v.addEventListener('error',skip);v.src=DIR+'intro-'+id+'.mp4'+V;
  stamp=performance.now();var pr=v.play();if(pr&&pr.catch)pr.catch(skip);
  raf=requestAnimationFrame(tick);
})();
