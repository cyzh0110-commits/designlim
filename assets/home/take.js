/* 디자인림 메인 빛 연출 2 — 스크롤에 맞춰 앞으로도 뒤로도 움직인다
   원칙: 기본 상태가 곧 완성 상태다. 이 파일이 없거나 실패해도 페이지는 그대로 보이고 눌린다.
   인트로 신호: dl:fall(벽이 무너지기 시작) → dl:land(로고 착지) / dl:skip(건너뜀·실패). 인트로만 1회, 나머지는 전부 스크롤 위치가 정한다.
   한 개의 requestAnimationFrame이 모든 연출을 움직이고, 멈추면 같이 쉰다. */
(function(){
  'use strict';
  var W=window,D=document,root=D.documentElement,q=function(s){return D.querySelector(s)},qa=function(s){return [].slice.call(D.querySelectorAll(s))};
  var calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
  var robot=/bot|crawl|spider|mediapartners|google-|yeti|daum|lighthouse|preview/i.test(navigator.userAgent);
  var still=calm||robot,EASE='cubic-bezier(.22,.8,.24,1)',DIR='/assets/home/',NAV=66;
  var fine=matchMedia('(hover:hover) and (pointer:fine)').matches,TAU=fine?105:70;
  function cl(v,a,b){return v<a?a:v>b?b:v}
  function soft(t){return t*t*(3-2*t)}
  function top(e){var y=0;while(e){y+=e.offsetTop;e=e.offsetParent}return y}   // 변형(translate)의 영향을 받지 않는 문서 위치

  /* ---------- 스크롤 엔진 ---------- */
  var T=[],raf=0,last=0,vh=innerHeight,vw=innerWidth,maxY=0,lastMove=0;
  // range(): [시작, 끝] 스크롤 위치. null이면 항상 완성 상태
  function add(o){o.x=1;o.p=-1;o.on=true;T.push(o);return o}
  function measure(){
    // 아이폰 주소창이 접히며 높이가 조금 바뀌는 것은 무시한다 (연출이 튀지 않게)
    if(fine||innerWidth!==vw||Math.abs(innerHeight-vh)>130){vw=innerWidth;vh=innerHeight}
    maxY=Math.max(0,root.scrollHeight-innerHeight);
    T.forEach(function(t){t.r=t.range()});wake()}
  function target(t,y){if(t.goal)return t.goal(y);if(!t.r)return 1;var a=t.r[0],b=t.r[1];return b-a<1?(y>=a?1:0):cl((y-a)/(b-a),0,1)}
  function wake(){if(!raf&&!still){last=0;raf=requestAnimationFrame(tick)}}
  function tick(n){
    raf=0;var y=cl(W.pageYOffset,0,1e7),dt=last?Math.min(60,n-last):16,k=1-Math.exp(-dt/TAU),busy=false;last=n;
    for(var i=0;i<T.length;i++){var t=T[i];if(!t.on)continue;
      if(t.own&&t.own(n)){busy=true}
      else{var g=target(t,y),d=g-t.x;if(Math.abs(d)>.0012){t.x+=d*k;busy=true}else t.x=g}
      if(t.x!==t.p){t.p=t.x;t.set(t.x)}}
    if(busy)raf=requestAnimationFrame(tick)}
  function snap(){var y=cl(W.pageYOffset,0,1e7);T.forEach(function(t){if(t.on&&!t.own){t.x=target(t,y);t.p=t.x;t.set(t.x)}})}
  // 무거운 준비는 손이 멈춘 사이에 한다. 쉬지 않고 움직이면 0.6초까지만 기다린다
  function idle(f,wait){var t0=0;setTimeout(function w(){var n=performance.now();if(!t0)t0=n;if(n-lastMove<260&&n-t0<600)return setTimeout(w,140);f()},wait)}

  /* ---------- 카드·제목 등장: 흐린 상태에서도 글씨는 읽힌다 ---------- */
  var LOW=.42;
  function rises(){
    qa('.dl-rise,.pcard').forEach(function(e){
      add({el:e,range:function(){
        if(!e.offsetParent)return null;var a=top(e),c=0,s=e.previousElementSibling;
        while(s&&c<3){if(s.offsetTop===e.offsetTop&&s.offsetLeft<e.offsetLeft)c++;s=s.previousElementSibling}
        var from=a-vh*(1-.035*c),to=a-vh*(.80-.035*c);
        if(from<=0)return null;                       // 첫 화면에 보이는 것은 처음부터 완성
        if(to>maxY-4)to=Math.max(from+1,maxY-4);return[from,to]},
        set:function(x){var s=e.style;if(x>=1){s.opacity=s.translate=s.willChange='';return}
          var v=1-(1-x)*(1-x);s.willChange=x>0?'translate,opacity':'';s.opacity=(LOW+(1-LOW)*v).toFixed(3);s.translate='0 '+((1-v)*38).toFixed(2)+'px'}})})}

  /* ---------- 노란 밑줄 ---------- */
  function marks(){
    var h=q('.hero h1 .mark'),set=function(e){return function(x){x>=1?e.style.removeProperty('--u'):e.style.setProperty('--u',x.toFixed(4))}};
    // 첫인상: 제목이 화면 위로 나가며 되감기고, 돌아오면 다시 그어진다
    if(h)add({el:h,range:function(){return null},goal:function(y){var a=top(h),e=a-NAV-6,s=Math.max(24,e-vh*.17);return 1-cl((y-s)/Math.max(40,e-s),0,1)},set:set(h)});
    qa('.sec-title .mark').forEach(function(m){add({el:m,range:function(){var a=top(m);return[a-vh*.84,Math.min(maxY-2,a-vh*.56)]},set:set(m)})})}

  /* ---------- 첫 화면 그림자: 착지 때 짧아지고, 내려가면 해가 기울듯 길어진다 ---------- */
  var bg=q('.hero-bg'),hero=q('.hero'),shades=[],shadeT=null,armed=false,guard=0;
  function long(s,k){var d=Math.min(46,16+s._h*.32)*k;return 'translate3d('+(d*.8).toFixed(2)+'px,'+(3+d).toFixed(2)+'px,0)'}
  function buildShades(){
    if(!bg)return;shades.forEach(function(s){s.remove()});shades=[];var o=bg.getBoundingClientRect(),Q=.34,M=26;
    qa('.hero .chip,.hero-cta .btn,.hero-support,.hero-visual .studio,.hero-visual .float').forEach(function(e){
      var r=e.getBoundingClientRect();if(!r.width)return;
      // 흐린 그림자를 작은 그림으로 한 번만 만든다. 이후엔 옮기기만 하므로 가볍다
      var s=D.createElement('canvas'),c=s.getContext('2d'),w=r.width,h=r.height,rad=Math.min(parseFloat(getComputedStyle(e).borderTopLeftRadius)||0,h/2);if(!c)return;
      s.width=Math.ceil((w+2*M)*Q);s.height=Math.ceil((h+2*M)*Q);s.className='dl-shade';s._h=h;
      s.style.cssText='left:'+(r.left-o.left-M)+'px;top:'+(r.top-o.top-M)+'px;width:'+(w+2*M)+'px;height:'+(h+2*M)+'px;opacity:0';
      c.scale(Q,Q);c.shadowColor='rgba(74,58,34,1)';c.shadowBlur=20*Q;c.shadowOffsetX=4000*Q;c.fillStyle='#000';c.beginPath();
      var x=M-4000,y=M;c.moveTo(x+rad,y);c.arcTo(x+w,y,x+w,y+h,rad);c.arcTo(x+w,y+h,x,y+h,rad);c.arcTo(x,y+h,x,y,rad);c.arcTo(x,y,x+w,y,rad);c.closePath();c.fill();
      bg.appendChild(s);shades.push(s)})}
  function setShades(x){for(var i=0;i<shades.length;i++){var s=shades[i].style;s.opacity=(.27*Math.min(1,x*1.6)).toFixed(3);s.transform=long(shades[i],x)}}
  function endTake(){clearTimeout(guard);armed=false;root.classList.remove('dl-take','dl-draw');shades.forEach(function(s){if(s._a){s._a.cancel();s._a=null}});if(shadeT){shadeT.own=null;shadeT.p=-1}if(markT)markT.p=-1;wake()}
  function arm(){
    if(armed||still||!bg||!bg.animate)return;armed=true;buildShades();if(shadeT)shadeT.own=function(){return true};
    shades.forEach(function(s){s.style.opacity=.3;s.style.transform=long(s,1)});root.classList.add('dl-take');guard=setTimeout(endTake,7000)}
  function land(){
    if(!armed)return;
    shades.forEach(function(s,i){s._a=s.animate([{transform:long(s,1),opacity:.3},{transform:long(s,.05),opacity:.17,offset:.8},{transform:long(s,0),opacity:0}],{duration:950,delay:Math.min(i*22,180),easing:EASE,fill:'both'})});
    var b=q('#nav .brand');
    if(b){var c=D.createElement('i');c.className='dl-touch';b.appendChild(c);
      c.animate([{opacity:0,transform:'scale(1.25,1.8)'},{opacity:.42,transform:'scale(1,1)',offset:.3},{opacity:0,transform:'scale(.96,.7)'}],{duration:620,easing:'ease-out'}).onfinish=function(){c.remove()}}
    setTimeout(function(){root.classList.add('dl-draw')},280);clearTimeout(guard);guard=setTimeout(endTake,1300)}

  /* ---------- 햇빛: 아침 → 낮 → 저녁. 내리면 해가 가고, 올리면 되돌아온다 ---------- */
  var FS='precision highp float;varying vec2 u;uniform sampler2D t;uniform float p,w;'+
    'void main(){vec3 c=texture2D(t,u).rgb;float l=dot(c,vec3(.3,.59,.11));'+
    'float lamp=smoothstep(.73,.78,u.x)*smoothstep(.56,.86,c.r)*smoothstep(.10,.30,c.r-c.b)*smoothstep(.62,.40,u.y);'+
    'float k=smoothstep(.74,.80,u.x);float x=u.x+(u.y-.5)*.30+(l-.45)*.07;vec3 o=c;'+
    'if(p<1.){'+
    // 해 뜨기 전: 차분하고 어둡게, 넷째 칸의 조명은 꺼진 상태
    'vec3 d=pow(c,vec3(1.14))*vec3(.56,.60,.67);d=mix(d,vec3(l)*vec3(.50,.51,.54),.28);d*=1.-.50*lamp;'+
    'float e=p*1.72-.30;float on=smoothstep(e+.02,e-.24,x);'+
    'float b=smoothstep(e-.62,e-.30,x)*smoothstep(e-.02,e-.14,x);float g=x-e;float bars=smoothstep(.0,.014,abs(fract(g*7.)-.5)-.055)*smoothstep(.0,.02,abs(fract((u.y+g*.35)*2.6)-.5)-.045);'+
    'o=mix(d,c,on);o+=o*vec3(1.,.80,.50)*b*mix(.30,1.,bars)*.62*(1.-.45*l);'+
    'float s=smoothstep(.70,.80,p);float over=s*(1.-smoothstep(.84,1.,p));o=mix(o,d,k*(1.-s)*on);o+=lamp*vec3(1.,.74,.42)*over*.42;'+
    'o=mix(o,c,smoothstep(.90,1.,p));}'+
    // 저녁: 왼쪽 칸부터 서늘해지고, 마감 칸의 조명만 따뜻하게 남는다
    'if(w>0.){float e=w*1.72-.30;float off=smoothstep(e+.02,e-.34,x);float gold=smoothstep(e-.40,e-.10,x)*smoothstep(e+.16,e-.06,x);'+
    'vec3 n=mix(c,vec3(l),.22)*vec3(.60,.65,.76);vec3 r=mix(c*vec3(.86,.78,.70),c*vec3(1.10,.96,.78),lamp);n=mix(n,r,k);'+
    'o=mix(o,n,off);o+=o*vec3(.62,.30,.04)*gold*.55*(1.-k*.6);}'+
    'gl_FragColor=vec4(min(o,1.),1.);}';
  var box=q('.hero-visual .studio'),im=box&&box.querySelector('img'),sun=null,making=false,lost=0,markT=null;
  function makeSun(){
    if(sun||still||!im||!im.complete||!im.naturalWidth)return;
    var cv=D.createElement('canvas'),d=Math.min(devicePixelRatio||1,2);cv.className='dl-sun';cv.setAttribute('aria-hidden','true');
    cv.width=Math.min(1400,Math.round(im.clientWidth*d));cv.height=Math.round(cv.width*im.clientHeight/im.clientWidth);
    var gl;try{gl=cv.getContext('webgl',{alpha:false,antialias:false,depth:false,powerPreference:'low-power'})}catch(e){}
    if(!gl)return;
    function sh(t,s){var x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);return x}
    var pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,'attribute vec2 a;varying vec2 u;void main(){u=vec2(a.x,1.-a.y);gl_Position=vec4(a*2.-1.,0.,1.);}'));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pr);
    if(!gl.getProgramParameter(pr,gl.LINK_STATUS))return;
    gl.useProgram(pr);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);
    var a=gl.getAttribLocation(pr,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]].forEach(function(z){gl.texParameteri(gl.TEXTURE_2D,z[0],z[1])});
    try{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,im)}catch(e){return}
    var P=gl.getUniformLocation(pr,'p'),F=gl.getUniformLocation(pr,'w');gl.viewport(0,0,cv.width,cv.height);
    var t=add({el:box,range:function(){
        var a=top(box),h=box.offsetHeight,mid=a+h/2,inA=a-vh*.94,inB=mid-vh*.62;
        // 첫 화면에 이미 절반쯤 보이면(PC) 처음부터 낮
        var first=cl((vh-a)/h,0,1)>=.45;if(first)inA=inB=-1;
        var outA=Math.max(first?30:inB+vh*.12,a-vh*.30),outB=Math.max(outA+120,mid-NAV);
        t.k=[inA,inB,outA,outB];return null},
      goal:function(y){var k=t.k;if(!k)return 1;var i=k[1]<0?1:cl((y-k[0])/(k[1]-k[0]),0,1);return i+(i<1?0:cl((y-k[2])/(k[3]-k[2]),0,1))},
      set:function(x){
        // 정확히 낮이면 원본 사진을 그대로 보여준다
        if(Math.abs(x-1)<.0015){cv.style.visibility='hidden';return}
        gl.uniform1f(P,Math.min(x,1));gl.uniform1f(F,Math.max(0,x-1));gl.drawArrays(gl.TRIANGLE_STRIP,0,4);cv.style.visibility='visible'}});
    cv.addEventListener('webglcontextlost',function(e){e.preventDefault();cv.remove();T.splice(T.indexOf(t),1);t.on=false;sun=null;making=false;
      // 휴대폰이 메모리 때문에 거둬 가면 잠시 뒤 다시 켠다
      if(lost++<4)sunSoon(700*lost)});
    cv.style.visibility='hidden';t.set(.5);cv.style.visibility='hidden';box.insertBefore(cv,im.nextSibling);sun=t;measure();
    // 이미 보고 있는 중이면 지금 모습에서 부드럽게 이어 간다
    t.x=shown()>.05?1:target(t,W.pageYOffset);wake()}
  function shown(){if(!box)return 0;var r=box.getBoundingClientRect();return Math.max(0,Math.min(innerHeight,r.bottom)-Math.max(0,r.top))/(r.height||1)}
  function sunSoon(wait){if(still||!im||making||sun)return;making=true;idle(function(){im.complete?makeSun():im.addEventListener('load',makeSun,{once:true})},wait)}
  // PC 인트로 직후 한 번은 시간으로 지나가고, 스크롤을 시작하면 바로 스크롤에 넘긴다
  function sunPass(){
    if(!sun)return;var t=sun,t0=0,y0=W.pageYOffset;t.x=0;
    t.own=function(n){if(!t0)t0=n+450;if(Math.abs(W.pageYOffset-y0)>16){t.own=null;return false}
      var z=cl((n-t0)/2000,0,1),e=z<.5?2*z*z:1-2*(1-z)*(1-z);t.x=e*.55+z*.45;if(z>=1)t.own=null;return true};wake()}

  /* ---------- 견적 카드: 글자 뒤 벽의 후광 ---------- */
  function halo(){
    var band=q('.cta-band'),h=band&&band.querySelector('h2');if(!h)return;
    var cv=D.createElement('canvas'),wall=new Image(),w0=0,job=0,ready=false,begun=false;cv.className='dl-halo';cv.setAttribute('aria-hidden','true');
    function blur(a,w,h,sig){var r=Math.max(1,Math.round(sig*.95)),b=a;for(var p=0;p<3;p++){b=pass(b,w,h,r,1,w);b=pass(b,h,w,r,w,1)}return b}
    function pass(a,n,m,r,st,ln){var o=new Float32Array(a.length),k=1/(2*r+1);for(var j=0;j<m;j++){var b=j*ln,s=0,i;for(i=0;i<=r&&i<n;i++)s+=a[b+i*st];for(i=0;i<n;i++){o[b+i*st]=s*k;if(i+r+1<n)s+=a[b+(i+r+1)*st];if(i-r>=0)s-=a[b+(i-r)*st]}}return o}
    // 글자 모양의 광원에서 벽으로 퍼지는 빛. 화면이 멎지 않게 여러 번에 나눠 계산한다
    function paint(){
      var B=band.getBoundingClientRect(),d=.5,my=++job;if(!B.width)return;w0=band.offsetWidth;
      var t=D.createElement('canvas'),w=t.width=Math.round(band.offsetWidth*d),H=t.height=Math.round(band.offsetHeight*d),c=t.getContext('2d',{willReadFrequently:true}),cs=getComputedStyle(h),k=band.offsetWidth/B.width;if(!c)return;
      c.font=cs.fontWeight+' '+parseFloat(cs.fontSize)*d+'px '+cs.fontFamily;c.textBaseline='alphabetic';c.fillStyle='#fff';
      var tw=D.createTreeWalker(h,NodeFilter.SHOW_TEXT),n,r=D.createRange(),m=c.measureText('가'),fs=parseFloat(cs.fontSize)*d,asc=m.fontBoundingBoxAscent||fs*.93,des=m.fontBoundingBoxDescent||fs*.25,i;
      while(n=tw.nextNode())for(i=0;i<n.data.length;i++){if(!n.data[i].trim())continue;r.setStart(n,i);r.setEnd(n,i+1);var z=r.getBoundingClientRect();c.fillText(n.data[i],(z.left-B.left)*d*k,((z.top+z.height/2)-B.top)*d*k+(asc-des)/2)}
      var px=c.getImageData(0,0,w,H),A=px.data,N=w*H,src=new Float32Array(N),L=new Float32Array(N),G=[[.12,.34],[.42,.42],[1.05,.85],[2.5,2.1]],hm=null;for(i=0;i<N;i++)src[i]=A[i*4+3]/255;
      (function next(){if(my!==job)return;
        if(G.length){var g=G.shift();src=blur(src,w,H,g[0]*fs);for(var i=0;i<N;i++)L[i]+=src[i]*g[1];return setTimeout(next,8)}
        if(wall.naturalWidth){var s=Math.max(w/(wall.naturalWidth*d),H/(wall.naturalHeight*d),1);c.clearRect(0,0,w,H);c.drawImage(wall,0,0,wall.naturalWidth*s*d,wall.naturalHeight*s*d);hm=c.getImageData(0,0,w,H).data}
        rows(0)})();
      function rows(y){if(my!==job)return;
        for(var e=Math.min(H,y+90);y<e;y++)for(var X=0;X<w;X++){var i=y*w+X,v=L[i],q=1;
          if(hm&&X>1&&y>1&&X<w-2&&y<H-2){var gx=L[i+2]-L[i-2],gy=L[i+2*w]-L[i-2*w],gl=Math.sqrt(gx*gx+gy*gy)+1e-4,hx=hm[(i+1)*4]-hm[(i-1)*4],hy=hm[(i+w)*4]-hm[(i-w)*4];q=Math.max(.35,1-(hx*gx+hy*gy)/gl*.045*Math.min(1,gl*160))}
          v=1-Math.exp(-v*3.1*q);var a=v*.74,o=i*4,nz=(Math.random()-.5)*1.6;A[o]=255;A[o+1]=196+26*v;A[o+2]=132+44*v;A[o+3]=Math.max(0,a*255*.86+nz)}
        if(y<H)return setTimeout(function(){rows(y)},8);
        cv.width=w;cv.height=H;cv.getContext('2d').putImageData(px,0,0);
        if(!ready){ready=true;if(still){band.classList.add('dl-lit');return}
          var t=add({el:h,range:function(){var a=top(h)+h.offsetHeight/2;return[a-vh*.86,Math.min(maxY-4,a-vh*.54)]},
            // 등기구가 데워지듯: 은은하게 시작해 한 번에 차오른다
            set:function(x){var o=x<.24?x/.24*.24:.24+.76*soft((x-.24)/.76);cv.style.willChange=x>0&&x<1?'opacity':'';cv.style.opacity=o.toFixed(3)}});
          var r=band.getBoundingClientRect(),see=r.top<innerHeight&&r.bottom>0;measure();t.x=see?0:target(t,W.pageYOffset);wake()}}}
    function begin(){if(begun)return;begun=true;var go=function(){(D.fonts&&D.fonts.ready||Promise.resolve()).then(paint)};wall.onload=go;wall.onerror=go;wall.src=DIR+'wall.webp?v=1'}
    band.insertBefore(cv,band.firstChild);wall.decoding='async';
    if('IntersectionObserver' in W){var io=new IntersectionObserver(function(e){if(e[0].isIntersecting){io.disconnect();begin()}},{rootMargin:'1200px 0px'});io.observe(band)}else begin();
    halo.idle=function(){idle(begin,900)};
    halo.size=function(){if(ready&&Math.abs(band.offsetWidth-w0)>1)paint()}}

  /* ---------- 시작 ---------- */
  halo();
  if(still)return;
  rises();marks();markT=T.filter(function(t){return t.el===q('.hero h1 .mark')})[0]||null;
  // 사진 위 두 장의 카드는 저 혼자 떠다니지 않고 스크롤 깊이만큼만 어긋난다
  [['.float.f1',-16],['.float.f2',-30]].forEach(function(f){var e=q(f[0]);if(e)add({el:e,range:function(){return null},goal:function(y){return vw>640?cl(y/(hero.offsetHeight||1),0,1):0},set:function(x){e.style.translate=x?'0 '+(x*f[1]).toFixed(2)+'px':''}})});
  shadeT=add({el:hero,range:function(){return null},goal:function(y){return cl(y/Math.max(200,hero.offsetHeight-NAV-120),0,1)*.8},set:setShades});
  measure();snap();

  addEventListener('scroll',function(){lastMove=performance.now();wake()},{passive:true});
  var rt=0;function resized(){clearTimeout(rt);rt=setTimeout(function(){var w=vw;measure();if(w!==vw&&!armed&&shades.length){buildShades();shadeT.p=-1}halo.size()},120)}
  addEventListener('resize',resized);
  if('ResizeObserver' in W)new ResizeObserver(resized).observe(D.body);
  addEventListener('load',measure);addEventListener('pageshow',function(e){if(e.persisted){measure();snap()}});
  if(D.fonts&&D.fonts.ready)D.fonts.ready.then(measure);

  function after(){if(!shades.length)idle(function(){if(!shades.length&&!armed){buildShades();shadeT.p=-1;wake()}},300);sunSoon(500);halo.idle()}
  addEventListener('dl:fall',function(){arm();if(shown()>=.45){makeSun();if(sun){sun.own=function(){return true};sun.x=0;wake()}}});
  addEventListener('dl:land',function(){land();if(sun)sunPass();setTimeout(after,1500)});
  addEventListener('dl:skip',function(){endTake();if(sun)sun.own=null;wake();after()});
  if(!D.getElementById('dl-intro'))after();
})();
