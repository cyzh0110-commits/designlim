/* 디자인림 메인: 스크롤로 넘기는 3D 장면 두 개 (01 공간, 02 간판).
   미리 그려 둔 그림을 스크롤 위치에 맞춰 보여 준다. 준비되지 않거나 실패하면 완성된 그림과 글만 보인다. */
(function(){
  'use strict';
  var W=window,D=document,all=[].slice.call(D.querySelectorAll('.sc'));if(!all.length)return;
  var calm=matchMedia('(prefers-reduced-motion:reduce)').matches,robot=/bot|crawl|spider|mediapartners|google-|yeti|daum|lighthouse|preview/i.test(navigator.userAgent),cn=navigator.connection;
  if(calm||robot||!W.IntersectionObserver||!W.createImageBitmap||!W.fetch||(cn&&cn.saveData))return;
  function cl(v,a,b){return v<a?a:v>b?b:v}
  var api=W.__dlsc={},TAU=matchMedia('(pointer:fine)').matches?110:75;
  all.forEach(function(box){
    var DIR=box.getAttribute('data-dir'),V=box.getAttribute('data-v')||'',N=+box.getAttribute('data-n'),CUT=box.getAttribute('data-cut').split(',').map(Number);
    var pin=box.querySelector('.sc-pin'),frame=box.querySelector('.sc-obj'),photo=box.querySelector('img'),steps=[].slice.call(box.querySelectorAll('.sc-step')),bar=box.querySelector('.sc-bar i');
    var cv,cx,started=false,ready=false,held=false,near=false,x=0,raf=0,last=0,r0=0,r1=1,stepN=-1,shown='',cs=0;
    var blob=[],low=[],hi={},busy=0,fast=false,want=0,dir=1,KEEP=7;
    // 자리를 먼저 잡아 둔다. 나중에 길어지면 보던 화면이 밀린다
    if(innerHeight>=500)box.classList.add('sc-live','sc-wait');
    function fail(){ready=false;box.classList.remove('sc-live','sc-wait');if(cv)cv.remove();cancelAnimationFrame(raf);raf=0;drop(true)}
    function drop(a){for(var k in hi)if(a||Math.abs(k-want)>KEEP+3){if(hi[k].close)hi[k].close();delete hi[k]}}
    // 한 파일에 모아 둔 그림을 나눠 쓴다: 앞부분은 길이표
    function load(){
      if(started)return;started=true;
      fetch(DIR+'.bin'+V).then(function(r){if(!r.ok)throw 0;return r.arrayBuffer()}).then(function(b){
        var t=new Uint32Array(b,0,N),o=N*4;for(var i=0;i<N;i++){blob.push(new Blob([new Uint8Array(b,o,t[i])],{type:'image/webp'}));o+=t[i]}
        cv=D.createElement('canvas');cv.setAttribute('aria-hidden','true');cx=cv.getContext('2d');if(!cx)throw 0;
        want=goalN();return createImageBitmap(blob[want])}).then(function(b){
        hi[want]=b;frame.appendChild(cv);box.classList.add('sc-live');box.classList.remove('sc-wait');ready=true;measure();x=goal();draw(x);
        W.addEventListener('scroll',wake,{passive:true});W.addEventListener('resize',measure);if(W.ResizeObserver)new ResizeObserver(measure).observe(frame);D.addEventListener('visibilitychange',wake);
        small()}).catch(fail)}
    // 작은 그림은 전부 펼쳐 둔다. 아주 빠르게 넘겨도 빈 칸이 없다
    var q=[],qi=0,ql=0;
    function small(){q=[];qi=0;[[0,8],[4,8],[2,4],[1,2]].forEach(function(a){for(var i=a[0];i<N;i+=a[1])if(!low[i])q.push(i)});while(ql<2&&qi<q.length)one()}
    // 멀어지면 비운다. 휴대폰 메모리를 다음 장면에 넘긴다
    function thin(){q=[];qi=0;low.forEach(function(c){c.width=c.height=0});low=[]}
    function one(){ql++;var i=q[qi++];createImageBitmap(blob[i]).then(function(b){
        if(!near){b.close();return}
        var c=D.createElement('canvas');c.width=c.height=300;c.getContext('2d').drawImage(b,0,0,300,300);low[i]=c;if(near&&Math.abs(i-want)<=KEEP&&!hi[i])hi[i]=b;else b.close()}).catch(function(){}).then(function(){ql--;if(qi<q.length&&ql<2)setTimeout(function(){if(ql<2&&qi<q.length)one()},0)})}
    // 지금 자리와 가는 방향의 그림을 미리 펼친다
    function feed(){
      // 빠르게 지나가는 동안에는 큰 그림을 펼치지 않는다. 금방 지나갈 것을 펼치느라 끊긴다
      if(!near||fast)return;
      while(busy<3){var p=-1;for(var j=0;j<=KEEP;j++){var a=want+dir*j,b=want-dir*j;if(a>=0&&a<N&&!hi[a]){p=a;break}if(j<=KEEP/2&&b>=0&&b<N&&!hi[b]){p=b;break}}
        if(p<0)return;hi[p]={};busy++;get(p)}}
    function get(p){createImageBitmap(blob[p]).then(function(b){busy--;if(!near||Math.abs(p-want)>KEEP+3){b.close();delete hi[p]}else{hi[p]=b;if(p===want){shown='';paint()}}feed()},function(){busy--;delete hi[p]})}
    function measure(){
      if(!ready)return;var lowH=innerHeight<500;box.classList.toggle('sc-live',!lowH);cv.style.display=lowH?'none':'';if(lowH)return;
      var w=frame.clientWidth;if(!w)return;var s=Math.min(1200,Math.round(w*Math.min(W.devicePixelRatio||1,3)));if(cv.width!==s){cv.width=cv.height=s;shown=''}
      var y=box.getBoundingClientRect().top+W.pageYOffset;r0=y-innerHeight*.10;r1=y+box.offsetHeight-pin.offsetHeight;wake()}
    function goal(){return cl((W.pageYOffset-r0)/((r1-r0)*.95),0,1)}
    function goalN(){var y=box.getBoundingClientRect().top;return y>0?0:cl(Math.round(-y/Math.max(1,box.offsetHeight-pin.offsetHeight)*(N-1)),0,N-1)}
    function wake(){if(!raf&&ready&&near&&!held&&!D.hidden){last=0;raf=requestAnimationFrame(tick)}}
    function tick(n){raf=0;if(held)return;var g=goal(),dt=last?Math.min(60,n-last):16;last=n;var d=g-x;fast=Math.abs(d)*(N-1)>7;if(Math.abs(d)<.0002)x=g;else{x+=d*(1-Math.exp(-dt/TAU));raf=requestAnimationFrame(tick)}draw(x)}
    function draw(p){
      var n=Math.round(p*(N-1));if(n!==want){dir=n>want?1:-1;want=n;drop(false);feed()}else if(!hi[n])feed();
      paint();
      var s=0;while(s<CUT.length&&p>=CUT[s])s++;if(s!==stepN){stepN=s;steps.forEach(function(e,i){e.classList.toggle('on',i===s);e.classList.toggle('past',i<s)})}
      bar.style.transform='scaleX('+p.toFixed(4)+')'}
    function paint(){
      var b=hi[want],k='h'+want,s=cv.width;if(!b||!b.width){b=null;for(var j=0;j<N&&!b;j++){var u=want-j,v=want+j;b=low[u]||low[v];k='l'+(low[u]?u:v)}
        // 바로 옆 큰 그림이 있으면 그쪽이 낫다
        for(j=1;j<3;j++){u=hi[want-j]&&hi[want-j].width?want-j:hi[want+j]&&hi[want+j].width?want+j:-1;if(u>=0){b=hi[u];k='h'+u;break}}}
      if(!b||k===shown)return;shown=k;cx.imageSmoothingQuality=k[0]==='l'?'low':'medium';cx.clearRect(0,0,s,s);cx.drawImage(b,0,0,s,s);api.last=k}
    new IntersectionObserver(function(e){near=e[e.length-1].isIntersecting;if(near){load();if(ready){measure();feed();small()}}else{drop(true);thin()}},{rootMargin:'110% 0px 110% 0px'}).observe(box);
    new IntersectionObserver(function(e){D.documentElement.classList.toggle('in-'+box.id,e[e.length-1].isIntersecting)},{rootMargin:'-45% 0px -45% 0px'}).observe(box);
    box.querySelector('.sc-skip').addEventListener('click',function(){W.scrollTo({top:box.getBoundingClientRect().bottom+W.pageYOffset-innerHeight*.42,behavior:'instant'})});
    api[box.id]={draw:function(p){held=true;x=p;draw(p)},free:function(){held=false;wake()},get ready(){return ready},get x(){return x},get sharp(){return shown==='h'+want},get full(){return low.filter(Boolean).length===N},get canvas(){return cv}};
  });
})();
