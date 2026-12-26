/* 디자인림 첫 화면 빛 연출
   원칙: 기본 상태가 곧 완성 상태다. 이 파일이 없거나 실패해도 페이지는 그대로 보이고 눌린다.
   인트로가 보내는 신호: dl:fall(벽이 무너지기 시작) → dl:land(로고 착지, 0초) / dl:skip(건너뜀·실패)
   빛은 인트로와 같이 왼쪽 위에서 온다. */
(function(){
  'use strict';
  var root=document.documentElement,q=function(s){return document.querySelector(s)},qa=function(s){return [].slice.call(document.querySelectorAll(s))};
  var calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
  var robot=/bot|crawl|spider|mediapartners|google-|yeti|daum|lighthouse|preview/i.test(navigator.userAgent);
  var EASE='cubic-bezier(.22,.8,.24,1)',DIR='/assets/home/';
  function seen(k){try{return !!sessionStorage.getItem(k)}catch(e){return true}}
  function mark(k){try{sessionStorage.setItem(k,'1')}catch(e){}}

  /* ---------- 1. 원테이크: 긴 그림자가 짧아지고 밑줄이 그어진다 ---------- */
  var bg=q('.hero-bg'),shades=[],armed=false,guard=0;
  function clearTake(){clearTimeout(guard);shades.forEach(function(s){s.remove()});shades=[];root.classList.remove('dl-take','dl-draw');armed=false}
  function arm(){
    if(armed||calm||!bg||!bg.animate)return;armed=true;
    var o=bg.getBoundingClientRect(),vh=innerHeight;
    qa('.hero .chip,.hero-cta .btn,.hero-support,.hero-visual .studio,.hero-visual .float').forEach(function(e){
      var r=e.getBoundingClientRect();if(!r.width||r.top>vh)return;
      var s=document.createElement('i');s.className='dl-shade';
      s.style.cssText='left:'+(r.left-o.left)+'px;top:'+(r.top-o.top)+'px;width:'+r.width+'px;height:'+r.height+'px;border-radius:'+getComputedStyle(e).borderRadius;
      s._h=r.height;bg.appendChild(s);shades.push(s);
      s.style.transform=long(s)});
    root.classList.add('dl-take');guard=setTimeout(clearTake,7000)}
  function long(s){var d=Math.min(46,16+s._h*.32);return 'translate3d('+d*.8+'px,'+d+'px,0)'}
  function land(){
    if(!armed)return;
    shades.forEach(function(s,i){
      s.animate([{transform:long(s),opacity:1},{transform:'translate3d(2px,5px,0)',opacity:.55,offset:.8},{transform:'translate3d(0,3px,0)',opacity:0}],{duration:950,delay:Math.min(i*22,180),easing:EASE,fill:'both'})});
    var b=q('#nav .brand');
    if(b){var c=document.createElement('i');c.className='dl-touch';b.appendChild(c);
      c.animate([{opacity:0,transform:'scale(1.25,1.8)'},{opacity:.42,transform:'scale(1,1)',offset:.3},{opacity:0,transform:'scale(.96,.7)'}],{duration:620,easing:'ease-out'}).onfinish=function(){c.remove()}}
    setTimeout(function(){root.classList.add('dl-draw')},280);
    clearTimeout(guard);guard=setTimeout(clearTake,1500)}

  /* ---------- 2. 햇빛이 상담 → 도면 → 공사 → 마감으로 지나간다 ---------- */
  var FS='precision highp float;varying vec2 u;uniform sampler2D t;uniform float p,f;'+
    'void main(){vec3 c=texture2D(t,u).rgb;float l=dot(c,vec3(.3,.59,.11));'+
    // 해 뜨기 전: 차분하고 어둡게, 넷째 칸의 조명은 꺼진 상태
    'float lamp=smoothstep(.73,.78,u.x)*smoothstep(.56,.86,c.r)*smoothstep(.10,.30,c.r-c.b)*smoothstep(.62,.40,u.y);'+
    'vec3 d=pow(c,vec3(1.16))*vec3(.50,.55,.62);d=mix(d,vec3(l)*vec3(.46,.47,.50),.30);d*=1.-.52*lamp;'+
    // 빛의 앞선: 위에서 비스듬히, 물체의 밝기에 따라 조금 휘어 닿는다
    'float x=u.x+(u.y-.5)*.30+(l-.45)*.07;float e=p*1.72-.30;float on=smoothstep(e+.02,e-.24,x);'+
    // 창살 그림자가 진 햇살
    'float b=smoothstep(e-.62,e-.30,x)*smoothstep(e-.02,e-.14,x);float g=x-e;float bars=smoothstep(.0,.014,abs(fract(g*7.)-.5)-.055)*smoothstep(.0,.02,abs(fract((u.y+g*.35)*2.6)-.5)-.045);'+
    'vec3 o=mix(d,c,on);o+=o*vec3(1.,.80,.50)*b*mix(.30,1.,bars)*.62*(1.-.45*l);'+
    // 마지막 칸의 조명이 켜진다
    'float k=smoothstep(.74,.80,u.x);float s=smoothstep(.70,.80,p);float over=s*(1.-smoothstep(.84,1.,p));o=mix(o,d,k*(1.-s)*on);o+=lamp*vec3(1.,.74,.42)*over*.42;'+
    'o=mix(o,c,smoothstep(.90,1.,p));gl_FragColor=vec4(min(o,1.)*f,f);}';
  var sun=null;
  function makeSun(){
    var box=q('.hero-visual .studio'),im=box&&box.querySelector('img');
    if(calm||robot||!im||!im.complete||!im.naturalWidth)return null;
    var cv=document.createElement('canvas'),d=Math.min(devicePixelRatio||1,2);cv.className='dl-sun';cv.setAttribute('aria-hidden','true');
    cv.width=Math.min(1400,Math.round(im.clientWidth*d));cv.height=Math.round(cv.width*im.clientHeight/im.clientWidth);
    var gl;try{gl=cv.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false})}catch(e){}
    if(!gl)return null;
    function sh(t,s){var x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);return x}
    var pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,'attribute vec2 a;varying vec2 u;void main(){u=vec2(a.x,1.-a.y);gl_Position=vec4(a*2.-1.,0.,1.);}'));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pr);
    if(!gl.getProgramParameter(pr,gl.LINK_STATUS))return null;
    gl.useProgram(pr);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);
    var a=gl.getAttribLocation(pr,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]].forEach(function(z){gl.texParameteri(gl.TEXTURE_2D,z[0],z[1])});
    try{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,im)}catch(e){return null}
    var P=gl.getUniformLocation(pr,'p'),F=gl.getUniformLocation(pr,'f'),raf=0,dead=false;gl.viewport(0,0,cv.width,cv.height);
    function draw(p,f){gl.uniform1f(P,p);gl.uniform1f(F,f);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
    function end(){if(dead)return;dead=true;cancelAnimationFrame(raf);cv.remove();sun=null;var x=gl.getExtension('WEBGL_lose_context');if(x)x.loseContext()}
    cv.addEventListener('webglcontextlost',end);
    draw(0,1);box.insertBefore(cv,im.nextSibling);
    return{end:end,busy:false,play:function(ms){
      if(this.busy||dead)return;this.busy=true;mark('dlSun');var t0=0;
      raf=requestAnimationFrame(function k(n){if(dead)return;if(!t0)t0=n;var t=Math.min(1,(n-t0)/ms),p=t<.5?2*t*t:1-2*(1-t)*(1-t);p=p*.55+t*.45;draw(p,1);if(t<1)raf=requestAnimationFrame(k);else end()});
      setTimeout(end,ms+1500)}}}
  function shown(){var b=q('.hero-visual .studio');if(!b)return 0;var r=b.getBoundingClientRect();return Math.max(0,Math.min(innerHeight,r.bottom)-Math.max(0,r.top))/(r.height||1)}
  // 사진이 첫 화면 밖이면(아이폰) 스크롤해서 보일 때 한 번
  function sunOnScroll(){
    var b=q('.hero-visual .studio');if(calm||!b||!('IntersectionObserver' in window)||shown()>.02||seen('dlSun'))return;
    var near=new IntersectionObserver(function(es){if(!es[0].isIntersecting)return;near.disconnect();if(shown()<.05)sun=makeSun()},{rootMargin:'260px 0px'}),
      go=function(){io.disconnect();clearTimeout(late);late=0;if(sun)sun.play(2100)},late=0,
      // 절반쯤 보이면 재생. 끝자락만 보인 채 멈춰 있어도 어두운 상태로 두지 않는다
      io=new IntersectionObserver(function(es){var v=es[0].intersectionRatio;if(v>=.45)go();else if(v>.04&&!late)late=setTimeout(go,1300)},{threshold:[.05,.45,.6]});
    near.observe(b);io.observe(b)}

  addEventListener('dl:fall',function(){arm();if(shown()>=.45){sun=makeSun()}});
  addEventListener('dl:land',function(){land();if(sun&&!sun.busy)setTimeout(function(){if(sun)sun.play(2000)},450);else if(!sun)sunOnScroll()});
  addEventListener('dl:skip',function(){clearTake();if(sun)sun.end();sunOnScroll()});
  if(!document.getElementById('dl-intro'))sunOnScroll();

  /* ---------- 3. 견적 카드: 글자 뒤 벽에 후광이 켜진다 ---------- */
  (function(){
    var band=q('.cta-band'),h=band&&band.querySelector('h2');if(!h||!('IntersectionObserver' in window))return;
    var cv=document.createElement('canvas'),wall=new Image(),lit=false,W=0,ready=false;cv.className='dl-halo';cv.setAttribute('aria-hidden','true');
    // 상자 흐림 세 번이면 가우시안에 가깝다
    function blur(a,w,h,sig){var r=Math.max(1,Math.round(sig*.95)),b=a;for(var p=0;p<3;p++){b=pass(b,w,h,r,1,w);b=pass(b,h,w,r,w,1)}return b}
    function pass(a,n,m,r,st,ln){var o=new Float32Array(a.length),k=1/(2*r+1);for(var j=0;j<m;j++){var b=j*ln,s=0,i;for(i=0;i<=r&&i<n;i++)s+=a[b+i*st];for(i=0;i<n;i++){o[b+i*st]=s*k;if(i+r+1<n)s+=a[b+(i+r+1)*st];if(i-r>=0)s-=a[b+(i-r)*st]}}return o}
    function paint(){
      var B=band.getBoundingClientRect(),d=.5;if(!B.width)return;W=band.offsetWidth;
      var w=cv.width=Math.round(band.offsetWidth*d),H=cv.height=Math.round(band.offsetHeight*d),c=cv.getContext('2d'),cs=getComputedStyle(h),k=band.offsetWidth/B.width;
      c.font=cs.fontWeight+' '+parseFloat(cs.fontSize)*d+'px '+cs.fontFamily;c.textBaseline='alphabetic';c.fillStyle='#fff';
      var tw=document.createTreeWalker(h,NodeFilter.SHOW_TEXT),n,r=document.createRange(),m=c.measureText('가'),fs=parseFloat(cs.fontSize)*d,asc=m.fontBoundingBoxAscent||fs*.93,des=m.fontBoundingBoxDescent||fs*.25;
      while(n=tw.nextNode())for(var i=0;i<n.data.length;i++){if(!n.data[i].trim())continue;r.setStart(n,i);r.setEnd(n,i+1);var z=r.getBoundingClientRect();c.fillText(n.data[i],(z.left-B.left)*d*k,((z.top+z.height/2)-B.top)*d*k+(asc-des)/2)}
      // 글자 모양의 광원에서 벽으로 퍼지는 빛을 계산한다
      var px=c.getImageData(0,0,w,H),D=px.data,N=w*H,src=new Float32Array(N),L=new Float32Array(N);for(i=0;i<N;i++)src[i]=D[i*4+3]/255;
      [[.12,.34],[.42,.42],[1.05,.85],[2.5,2.1]].forEach(function(g){src=blur(src,w,H,g[0]*fs);for(var i=0;i<N;i++)L[i]+=src[i]*g[1]});
      // 벽 요철: 빛이 오는 방향에 따라 밝고 어두운 면이 갈린다
      var hm=null;if(wall.naturalWidth){var t=document.createElement('canvas'),s=Math.max(w/(wall.naturalWidth*d),H/(wall.naturalHeight*d),1);t.width=w;t.height=H;var x=t.getContext('2d');x.drawImage(wall,0,0,wall.naturalWidth*s*d,wall.naturalHeight*s*d);hm=x.getImageData(0,0,w,H).data}
      for(var y=0;y<H;y++)for(var X=0;X<w;X++){i=y*w+X;var v=L[i],q=1;
        if(hm&&X>1&&y>1&&X<w-2&&y<H-2){var gx=L[i+2]-L[i-2],gy=L[i+2*w]-L[i-2*w],gl=Math.sqrt(gx*gx+gy*gy)+1e-4,hx=hm[(i+1)*4]-hm[(i-1)*4],hy=hm[(i+w)*4]-hm[(i-w)*4];q=Math.max(.35,1-(hx*gx+hy*gy)/gl*.045*Math.min(1,gl*160))}
        v=1-Math.exp(-v*3.1*q);var a=v*.74,o=i*4,nz=(Math.random()-.5)*1.6;
        D[o]=255;D[o+1]=196+26*v;D[o+2]=132+44*v;D[o+3]=Math.max(0,a*255*.86+nz)}
      c.putImageData(px,0,0);
      ready=true}
    function on(){
      if(lit)return;lit=true;if(!ready)paint();
      if(calm||!cv.animate){band.classList.add('dl-lit');return}
      band.classList.add('dl-lit');
      // 등기구가 데워지듯 한 번에 차오른다. 깜빡임 없음
      cv.animate([{opacity:0},{opacity:.22,offset:.10},{opacity:.26,offset:.22},{opacity:.82,offset:.62},{opacity:1}],{duration:1500,easing:'linear'})}
    band.insertBefore(cv,band.firstChild);wall.decoding='async';
    var pre=new IntersectionObserver(function(e){if(!e[0].isIntersecting)return;pre.disconnect();
      var go=function(){(document.fonts&&document.fonts.ready||Promise.resolve()).then(paint)};wall.onload=go;wall.onerror=go;wall.src=DIR+'wall.webp?v=1'},{rootMargin:'900px 0px'});
    var io=new IntersectionObserver(function(e){if(!e[0].isIntersecting)return;io.disconnect();setTimeout(on,260)},{threshold:.9});
    pre.observe(band);io.observe(h);
    var rt=0;addEventListener('resize',function(){clearTimeout(rt);rt=setTimeout(function(){if(ready&&Math.abs(band.offsetWidth-W)>1)paint()},180)});
  })();
})();
