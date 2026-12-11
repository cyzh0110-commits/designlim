/* =====================================================================
   디자인림 DESIGN LIM · 광학 인터랙션 (assets/sparkle.js)
   ---------------------------------------------------------------
   방향: Apple · 하이엔드 건축 스튜디오 · 럭셔리 브랜드의 절제된 빛.
   ① 클릭/터치 → 테두리 없는 부드러운 빛 번짐 (soft specular ripple)
   ② 버튼·카드·모달 → 유리 표면을 스치는 얇은 반사광 + 눌림 촉감
   ③ 배경 → 거의 느껴질 듯 말 듯 숨 쉬는 웜 스튜디오 광원
   페이지의 계산·클릭·모달 로직은 건드리지 않는다 (전부 pointer-events:none)
   · <script src="/assets/sparkle.js" data-page="home" defer></script>
   ===================================================================== */
(function () {
  'use strict';
  if (window.__dlSparkle) return;
  window.__dlSparkle = true;

  var doc = document;
  var script = doc.currentScript;
  var page = (script && script.getAttribute('data-page')) || '';
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* =========================================================
     ① 클릭 지점의 부드러운 빛 번짐
     ========================================================= */
  var live = 0;

  function ripple(x, y, bright) {
    if (!doc.body) return;
    if (live > 5) return;                    /* 연타 시 과하지 않게 */

    var d = doc.createElement('span');
    d.className = 'dl-ripple' + (bright ? ' is-bright' : '');
    d.setAttribute('aria-hidden', 'true');
    d.style.left = x + 'px';
    d.style.top = y + 'px';
    doc.body.appendChild(d);
    live++;

    var gone = false;
    function done() {
      if (gone) return;
      gone = true;
      live = Math.max(0, live - 1);
      if (d.parentNode) d.parentNode.removeChild(d);
      d.removeEventListener('animationend', done);
    }
    d.addEventListener('animationend', done);
    setTimeout(done, 1500);                  /* 안전망 */
  }

  /* =========================================================
     무엇을 눌렀는지 — 버튼/링크/카드/닫기/X/빈 화면
     ========================================================= */
  var HOT = 'a,button,summary,label,input,select,textarea,[role="button"],[role="tab"],[onclick],' +
            '.pcard,.lcard,.gcard,.vcard,.card,.opt,.chip,.sel,.sumcard,.livecard,' +
            '.lb-arrow,.cbtn,.lb-card,.map-card,.sheet-card,.egg-card,.egg2-card,.svc-pop-card';

  function isHot(el) {
    try { return !!(el && el.closest && el.closest(HOT)); } catch (e) { return false; }
  }

  function onDown(e) {
    if (e.button != null && e.button > 0) return;          /* 우클릭·가운데 버튼 제외 */
    if (!e.clientX && !e.clientY) return;
    ripple(e.clientX, e.clientY, isHot(e.target));
    markPress(PRESS_TARGET(e.target));
  }

  if (window.PointerEvent) {
    doc.addEventListener('pointerdown', onDown, { passive: true, capture: true });
  } else {
    doc.addEventListener('touchstart', function (e) {
      var t = e.changedTouches && e.changedTouches[0];
      if (!t) return;
      ripple(t.clientX, t.clientY, isHot(e.target));
      markPress(PRESS_TARGET(e.target));
    }, { passive: true, capture: true });
    doc.addEventListener('mousedown', onDown, { passive: true, capture: true });
  }

  /* 키보드로 누른 버튼도 가운데에서 은은하게 */
  doc.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var el = e.target;
    if (!isHot(el) || !el.getBoundingClientRect) return;
    var r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    ripple(r.left + r.width / 2, r.top + r.height / 2, true);
  }, { passive: true, capture: true });

  /* =========================================================
     ② 눌림 촉감 (scale 0.982 + 그림자 깊이)
     ========================================================= */
  var PRESSABLE = 'button,.btn-quote,.qa-main,.d-primary,.d-ghost,.nav-map,.nav-tel,' +
                  '.opt,.chip,.pcard,.lcard,.gcard,.vcard,.sumcard,.livecard,' +
                  '.lb-arrow,.cbtn,.lb-card,.map-card,.sheet-card,[role="button"],a[class*="btn"]';

  function PRESS_TARGET(el) {
    try { return el && el.closest ? el.closest(PRESSABLE) : null; } catch (e) { return null; }
  }

  function markPress(el) {
    if (!el || el.__dlPressChecked) return;
    el.__dlPressChecked = true;

    var cs;
    try { cs = getComputedStyle(el); } catch (e) { return; }
    if (cs.display === 'inline') return;

    /* 위치·크기 잡으려고 쓰는 transform(예: translateY(-50%))은 건드리지 않는다 */
    var tr = cs.transform;
    if (tr && tr !== 'none') {
      var m = null;
      try { m = new DOMMatrixReadOnly(tr); } catch (e) { m = null; }
      if (m) {
        if (Math.abs(m.m41) > 6 || Math.abs(m.m42) > 6) return;
        if (Math.abs(Math.abs(m.a) - 1) > .02) return;
      } else if (!/^matrix\(1,\s*0,\s*0,\s*1,\s*0,\s*0\)$/.test(tr)) {
        return;
      }
    }
    el.classList.add('dl-press');
  }

  /* =========================================================
     ③ 유리 표면 반사광
     ========================================================= */
  var SHEEN_SEL = [
    '.pcard', '.lcard', '.gcard', '.vcard', '.sumcard', '.livecard', '.promise',
    '.card', '.result-card', '.sheet-card',
    '.btn-quote', '.qa-main', '.nav-map', '.nav-tel', '.d-primary', '.d-ghost',
    '.lb-card', '.map-card', '.svc-pop-card', '.egg-card', '.egg2-card'
  ].join(',');

  var sheenCount = 0, sheenScans = 0;

  function initSheen() {
    if (reduce || sheenCount >= 24) return;
    sheenScans++;
    var els;
    try { els = doc.querySelectorAll(SHEEN_SEL); } catch (e) { return; }

    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (sheenCount >= 24) break;
      if (el.__dlWane) continue;
      if (el.classList.contains('dl-shine')) continue;      /* 기존 CTA 광택과 중복 금지 */

      var r = el.getBoundingClientRect();
      if (r.width < 54 || r.height < 26) continue;          /* 아주 작은 칩·아이콘 제외 */

      var cs;
      try { cs = getComputedStyle(el); } catch (e) { continue; }
      if (cs.position === 'static') el.style.position = 'relative';

      var span = doc.createElement('span');
      span.className = 'dl-wane';
      span.setAttribute('aria-hidden', 'true');
      span.style.setProperty('--dl-wn', ((sheenCount * 1.71) % 11).toFixed(2) + 's');
      el.appendChild(span);
      el.__dlWane = span;
      el.classList.add('dl-sheen-host');
      sheenCount++;
    }
  }

  /* 무드 테스트 결과 카드처럼 나중에 생기는 표면도 따라간다 */
  function watchDom() {
    if (!('MutationObserver' in window)) return;
    var t = null;
    var mo = new MutationObserver(function () {
      if (sheenScans >= 8) { mo.disconnect(); return; }
      clearTimeout(t);
      t = setTimeout(function () { try { initSheen(); } catch (e) {} }, 380);
    });
    mo.observe(doc.body, { childList: true, subtree: true });
  }

  /* =========================================================
     ④ 숨 쉬는 웜 스튜디오 광원
     ========================================================= */
  var ambWrap = null;

  function initAmbient() {
    if (reduce || ambWrap || !doc.body) return;
    var wrap = doc.createElement('div');
    wrap.className = 'dl-ambient';
    wrap.setAttribute('aria-hidden', 'true');
    wrap.appendChild(doc.createElement('i'));
    wrap.appendChild(doc.createElement('i'));
    wrap.appendChild(doc.createElement('i'));
    doc.body.insertBefore(wrap, doc.body.firstChild);
    ambWrap = wrap;
    sizeAmbient();
    window.addEventListener('resize', debounce(sizeAmbient, 220), { passive: true });
    window.addEventListener('orientationchange', debounce(sizeAmbient, 280), { passive: true });
  }

  function sizeAmbient() {
    if (!ambWrap) return;
    var h = Math.round(window.innerHeight * 1.04);
    ambWrap.style.height = Math.max(620, h) + 'px';
  }

  function debounce(fn, ms) {
    var t;
    return function () { clearTimeout(t); t = setTimeout(fn, ms); };
  }

  /* =========================================================
     부팅
     ========================================================= */
  function boot() {
    try { initAmbient(); } catch (e) {}
    try { initSheen(); } catch (e) {}
    try { watchDom(); } catch (e) {}
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();

  window.__dlRipple = ripple;      /* 검수용 (페이지 동작에는 영향 없음) */
  if (!page) { /* 홈·하위 페이지 동일 동작 */ }
})();
