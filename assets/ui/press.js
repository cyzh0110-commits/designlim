/* 디자인림 공통 누름 반응. 설명은 press.css 머리말 참고.
   페이지에 있는 클릭·링크 동작은 건드리지 않는다. 처음 닿는 순간에만 준비하므로 로딩 비용이 없다. */
(function(){
  'use strict';
  var W=window,D=document,root=D.documentElement;
  if(!W.PointerEvent||!W.requestAnimationFrame||!root.classList)return;
  root.classList.add('dl-ui');
  var calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
  var KIND=[
    ['card','.pcard,.svc,.pm'],
    ['ico','.cbtn,.lb-arrow,.lb-fit,.lb-close,.lb-thumb,.egg-x,.egg2-x,.map-x,.burger,.pdot,.yg-avatar,.yg-bubble,.quickbar a'],
    ['btn','.btn,.btn-quote,.chip,.fbtn,.nav-map,.nav-tel,.hero-support,.sns a,.d-cta a,.f-map-btn,.lb-sites button,.map-acts a,.map-acts button,.f-tel,.step'],
    ['link','.nav-links a,.f-col a,.d-link,.brand,.egg-trigger,.egg2-trigger']];
  var ALL='[data-press],'+KIND.map(function(k){return k[1]}).join(',');
  // 누름: 빠르고 단단하게 / 뗌: 한 번만 살짝 넘쳤다 멎는다
  var DOWN=[900,46],UP=[330,22],MOVE=[210,24];
  var live=[],raf=0,last=0,hot=null,down=null;

  function kindOf(e){var a=e.getAttribute('data-press');if(a)return a;for(var i=0;i<KIND.length;i++)if(e.matches(KIND[i][1]))return KIND[i][0];return 'btn'}
  function find(t){var e=t&&t.closest?t.closest(ALL):null;return e&&!e.disabled&&e.getAttribute('data-press')!=='off'?ready(e):null}
  function ready(e){
    if(e.__p)return e;
    var k=kindOf(e),cs=getComputedStyle(e);
    e.__p={k:k,z:1,zt:1,zv:0,x:0,xt:0,xv:0,y:0,yt:0,yv:0,a:0,at:0,av:0,b:0,bt:0,bv:0,base:cs.getPropertyValue('--dl-b').trim(),on:false,held:false};
    if(cs.position==='static')e.style.position='relative';
    if(k!=='ico'){
      if(k==='btn')e.style.setProperty('--dl-r',Math.max(2,Math.min(parseFloat(cs.borderTopLeftRadius)||0,e.offsetHeight/2)-3)+'px');
      if(k==='link'){e.style.setProperty('--dl-pl',cs.paddingLeft);e.style.setProperty('--dl-pr',cs.paddingRight)}
      e.appendChild(D.createElement('dl-f'))}
    e.classList.add('dl-p','dl-'+k);void e.offsetWidth;
    return e}
  function wake(e){var p=e.__p;if(!p.on){p.on=true;live.push(e);e.classList.add('dl-act')}if(!raf){last=0;raf=requestAnimationFrame(step)}}
  function spring(p,n,s,dt){var v=n+'v';p[v]+=((p[n+'t']-p[n])*s[0]-p[v]*s[1])*dt;p[n]+=p[v]*dt}
  function step(t){
    raf=0;var dt=last?Math.min(.034,(t-last)/1000):.016,n=Math.max(1,Math.ceil(dt/.006));last=t;
    live=live.filter(function(e){
      var p=e.__p,i,zs=p.held?DOWN:UP;
      for(i=0;i<n;i++){spring(p,'z',zs,dt/n);spring(p,'x',MOVE,dt/n);spring(p,'y',MOVE,dt/n);spring(p,'a',p.held?DOWN:MOVE,dt/n);spring(p,'b',p.held?DOWN:MOVE,dt/n)}
      var rest=p.zt===1&&!p.xt&&!p.yt&&!p.at&&!p.bt&&Math.abs(p.z-1)<.006&&Math.abs(p.zv)<.05&&Math.abs(p.x)+Math.abs(p.y)<.05&&Math.abs(p.a)+Math.abs(p.b)<.02;
      if(rest||!e.isConnected){p.on=false;p.z=1;p.zv=p.x=p.y=p.a=p.b=p.xv=p.yv=p.av=p.bv=0;e.style.transform='';['--z','--sx','--mx','--my'].forEach(function(v){e.style.removeProperty(v)});e.classList.remove('dl-act');return false}
      draw(e,p);return true});
    if(live.length)raf=requestAnimationFrame(step)}
  function draw(e,p){
    if(calm)return;
    var s=e.style,sink=1-p.z,dep=p.k==='card'?3:p.k==='ico'?1.4:2.2;
    s.transform=(p.base?p.base+' ':'')+(p.k==='link'?'translate3d('+p.x.toFixed(2)+'px,'+(p.y+sink*1.2).toFixed(2)+'px,0)':
      'perspective(720px) translate3d('+p.x.toFixed(2)+'px,'+(p.y+sink*dep).toFixed(2)+'px,0) rotateX('+p.a.toFixed(3)+'deg) rotateY('+p.b.toFixed(3)+'deg) scale('+(1-Math.max(-.2,sink)*(p.k==='ico'?.055:p.k==='card'?.010:.017)).toFixed(4)+')');
    s.setProperty('--z',Math.max(.08,p.z).toFixed(3));
    s.setProperty('--sx',((-p.x*.9-p.b*1.6)*Math.min(1,Math.max(0,p.z))).toFixed(2));
    if(p.k==='btn'){s.setProperty('--mx',p.x.toFixed(2));s.setProperty('--my',p.y.toFixed(2))}}
  function at(e,ev){var r=e.getBoundingClientRect(),p=e.__p;return{x:Math.max(-1,Math.min(1,((ev.clientX-r.left-p.x)/r.width-.5)*2)),y:Math.max(-1,Math.min(1,((ev.clientY-r.top-p.y)/r.height-.5)*2)),w:r.width}}

  /* ---------- 마우스: 자석처럼 몇 픽셀만 따라오고 그림자는 반대로 밀린다 ---------- */
  function follow(e,ev){
    var p=e.__p,o=at(e,ev);
    if(p.k==='card'){p.at=-o.y*1.1;p.bt=o.x*1.3}
    else{var m=p.k==='link'?1.5:p.k==='ico'?2:4;p.xt=o.x*m;p.yt=o.y*m*.6;if(!p.held)p.at=p.bt=0}
    wake(e)}
  function leave(){if(!hot)return;var e=hot,p=e.__p;hot=null;e.classList.remove('dl-hov');p.xt=p.yt=p.at=p.bt=0;if(!p.held)p.zt=1;wake(e)}
  D.addEventListener('pointerover',function(ev){
    if(ev.pointerType!=='mouse')return;var e=find(ev.target);if(e===hot)return;leave();if(!e)return;
    hot=e;var o=at(e,ev);e.style.setProperty('--dl-o',(o.x<0?0:100)+'%');e.classList.add('dl-hov');e.__p.zt=1.55;follow(e,ev)},{passive:true});
  D.addEventListener('pointermove',function(ev){if(hot&&ev.pointerType==='mouse'&&!(down&&down.e!==hot))follow(hot,ev);
    if(down&&down.id===ev.pointerId&&Math.abs(ev.clientX-down.x)+Math.abs(ev.clientY-down.y)>(ev.pointerType==='mouse'?14:9))release(true)},{passive:true});
  root.addEventListener('pointerleave',leave);

  /* ---------- 누름 ---------- */
  function sink(d){
    if(d.done)return;d.done=true;d.t=performance.now();var e=d.e,p=e.__p,k=p.k==='card'?1.3:p.k==='ico'||p.k==='link'?0:Math.min(2.6,420/d.o.w);
    p.held=true;p.zt=p.k==='card'?.25:.1;p.at=-d.o.y*k*.9;p.bt=d.o.x*k;e.style.setProperty('--dl-o',(d.o.x<0?0:100)+'%');e.classList.add('dl-dn');wake(e)}
  function release(cancel){
    if(!down)return;var d=down;down=null;clearTimeout(d.w);
    if(!d.done){if(cancel)return;sink(d)}
    // 짧게 톡 쳐도 눌린 모습이 한 번은 보인다
    setTimeout(function(){if(down&&down.e===d.e&&down.done)return;var e=d.e,p=e.__p;p.held=false;p.zt=hot===e?1.55:1;if(p.k!=='card'||hot!==e)p.at=p.bt=0;e.classList.remove('dl-dn');wake(e)},cancel?0:Math.max(0,120-(performance.now()-d.t)))}
  D.addEventListener('pointerdown',function(ev){
    if(ev.button||!ev.isPrimary)return;var e=find(ev.target);if(!e)return;release(true);
    var d=down={e:e,id:ev.pointerId,x:ev.clientX,y:ev.clientY,o:at(e,ev),t:0,done:false,w:0};
    // 손가락은 스크롤일 수 있어 잠깐 지켜본다
    if(ev.pointerType==='mouse')sink(d);else d.w=setTimeout(function(){sink(d)},55)},{passive:true});
  D.addEventListener('pointerup',function(){release(false)},{passive:true});
  D.addEventListener('pointercancel',function(){release(true)},{passive:true});
  D.addEventListener('dragstart',function(){release(true)});
  W.addEventListener('blur',function(){release(true);leave()});
  W.addEventListener('pagehide',function(){release(true);leave()});
  D.addEventListener('keydown',function(ev){
    if(ev.repeat||(ev.key!=='Enter'&&ev.key!==' '))return;var e=find(ev.target);if(!e||e!==ev.target)return;
    release(true);down={e:e,id:-1,x:0,y:0,o:{x:0,y:0,w:e.offsetWidth},t:0,done:false,w:0};sink(down);release(false)});
  D.addEventListener('focusin',function(ev){find(ev.target)});
})();
