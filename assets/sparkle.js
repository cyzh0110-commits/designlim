/* =====================================================================
   디자인림 DESIGN LIM · 도면 정밀 인터랙션 (assets/sparkle.js)
   ---------------------------------------------------------------
   컨셉 : Architectural Blueprint Precision (건축 도면 정밀 터치)
   · 별 / 입자 / 가루 / 안개 리플 / 광택 띠 = 전혀 없음
   · 클릭 = 0.5~1px 극세사 십자선 + 모노스페이스 좌표 + 청록 1점 (0.55초)
   · 버튼·카드·닫기(X) = 네 모서리 1px 크롭 브래킷 + 묵직한 눌림(0.985)
   · 전부 pointer-events:none — 계산기·모달·입력을 절대 방해하지 않는다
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
     ① 십자선 — 클릭/터치 지점의 도면 좌표
     ========================================================= */
  var live = 0;

  function pad3(n) {
    n = Math.max(0, Math.min(999, n | 0));
    return n < 100 ? (n < 10 ? '00' + n : '0' + n) : '' + n;
  }

  /* 클릭 지점이 어두운 면 위인지 — 어두우면 백금 헤어라인으로 */
  function isDarkAt(x, y) {
    var el = null;
    try { el = doc.elementFromPoint(x, y); } catch (e) { el = null; }
    var guard = 0;
    while (el && guard++ < 24) {
      var tag = el.tagName;
      if (tag === 'IMG' || tag === 'VIDEO' || tag === 'PICTURE') return true;
      var bg = '';
      try { bg = getComputedStyle(el).backgroundColor || ''; } catch (e) { bg = ''; }
      var m = bg.match(/rgba?\(([^)]+)\)/);
      if (m) {
        var p = m[1].split(',');
        var a = p.length > 3 ? parseFloat(p[3]) : 1;
        if (a > 0.35) {
          var L = (0.2126 * parseFloat(p[0]) + 0.7152 * parseFloat(p[1]) + 0.0722 * parseFloat(p[2])) / 255;
          return L < 0.46;
        }
      }
      el = el.parentElement;
    }
    return false;
  }

  function crosshair(x, y) {
    if (!doc.body || live > 5) return;         /* 연타 시 과하지 않게 */

    var d = doc.createElement('div');
    d.className = 'dl-crosshair';
    d.setAttribute('aria-hidden', 'true');
    d.style.left = x + 'px';
    d.style.top = y + 'px';

    /* 도면 좌표 감성 : 0~999 정규화 */
    var nx = Math.round((x / Math.max(1, window.innerWidth)) * 999);
    var ny = Math.round((y / Math.max(1, window.innerHeight)) * 999);

    var h = doc.createElement('i'); h.className = 'h';
    var v = doc.createElement('i'); v.className = 'v';
    var dot = doc.createElement('b'); dot.className = 'd';
    var t = doc.createElement('em'); t.className = 't';
    t.textContent = 'X.' + pad3(nx) + ' Y.' + pad3(ny);

    if (x > window.innerWidth - 110) d.classList.add('is-flip');
    if (y < 34) d.classList.add('is-below');
    if (isDarkAt(x, y)) d.classList.add('is-dark');

    d.appendChild(h);
    d.appendChild(v);
    d.appendChild(dot);
    d.appendChild(t);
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
    setTimeout(done, 900);                      /* 안전망 */
  }

  /* =========================================================
     ② 네 모서리 크롭 브래킷 + 눌림 촉감
     ========================================================= */
  var BRACK_SEL = 'button,[role="button"],a[href^="tel:"],a[href^="sms:"],' +
    '.btn-quote,.qa-main,.d-primary,.d-ghost,.nav-map,.nav-tel,' +
    '.pcard,.lcard,.gcard,.vcard,.card,.opt,.chip,.sumcard,.livecard,' +
    '.lb-arrow,.cbtn,.close,[aria-label*="\uB2EB"]';

  var BRACK_MAX = 96, brackCount = 0, scans = 0;

  /* static 요소를 함부로 relative로 바꾸면 absolute 자식이 튀므로 먼저 확인 */
  function hasPositionedChild(el) {
    var kids = el.querySelectorAll('*');
    var n = Math.min(kids.length, 40);
    for (var i = 0; i < n; i++) {
      var p = '';
      try { p = getComputedStyle(kids[i]).position; } catch (e) { continue; }
      if (p === 'absolute' || p === 'fixed') return true;
    }
    return false;
  }

  function safeToScale(el, cs) {
    var tr = cs.transform;
    if (!tr || tr === 'none') return true;
    var m = null;
    try { m = new DOMMatrixReadOnly(tr); } catch (e) { m = null; }
    if (m) {
      if (Math.abs(m.m41) > 6 || Math.abs(m.m42) > 6) return false;
      if (Math.abs(Math.abs(m.a) - 1) > 0.02) return false;
      return true;
    }
    return /^matrix\(1,\s*0,\s*0,\s*1,\s*0,\s*0\)$/.test(tr);
  }

  function initBrackets() {
    if (brackCount >= BRACK_MAX) return;
    scans++;
    var els;
    try { els = doc.querySelectorAll(BRACK_SEL); } catch (e) { return; }

    for (var i = 0; i < els.length && brackCount < BRACK_MAX; i++) {
      var el = els[i];
      if (el.__dlBrack) continue;

      var r = el.getBoundingClientRect();
      if (r.width < 26 || r.height < 22) continue;

      var cs;
      try { cs = getComputedStyle(el); } catch (e) { continue; }
      if (cs.display === 'inline') continue;
      if (cs.position === 'static') {
        if (hasPositionedChild(el)) continue;
        el.style.position = 'relative';
      }

      var box = doc.createElement('span');
      box.className = 'dl-brackets';
      box.setAttribute('aria-hidden', 'true');
      for (var k = 0; k < 4; k++) box.appendChild(doc.createElement('i'));

      /* 알약형·원형은 네 모서리가 없으니 얇은 헤어라인 링으로 */
      var radius = parseFloat(cs.borderTopLeftRadius) || 0;
      if (radius > 0 && radius > Math.min(28, r.height * 0.32) && r.height < 120) {
        box.className = 'dl-brackets is-ring';
      }

      el.appendChild(box);
      el.__dlBrack = box;
      el.classList.add('dl-bracks');

      if (safeToScale(el, cs)) el.classList.add('dl-press');
      brackCount++;
    }
  }

  function bracketOf(el) {
    try { return el && el.closest ? el.closest('.dl-bracks') : null; } catch (e) { return null; }
  }

  function lit(el) {
    var host = bracketOf(el);
    if (!host) return;
    clearTimeout(host.__dlLitT);
    host.classList.add('is-lit');
    host.__dlLitT = setTimeout(function () { host.classList.remove('is-lit'); }, 620);
  }

  /* =========================================================
     이벤트 — 무엇을 눌러도 방해하지 않고 기록만 한다
     ========================================================= */
  function onDown(e) {
    if (e.button != null && e.button > 0) return;      /* 우클릭·가운데 버튼 제외 */
    if (!e.clientX && !e.clientY) return;
    crosshair(e.clientX, e.clientY);
    lit(e.target);
  }

  if (window.PointerEvent) {
    doc.addEventListener('pointerdown', onDown, { passive: true, capture: true });
  } else {
    doc.addEventListener('touchstart', function (e) {
      var t = e.changedTouches && e.changedTouches[0];
      if (!t) return;
      crosshair(t.clientX, t.clientY);
      lit(e.target);
    }, { passive: true, capture: true });
    doc.addEventListener('mousedown', onDown, { passive: true, capture: true });
  }

  /* 키보드 조작도 가운데에서 */
  doc.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var el = e.target;
    if (!el || !el.getBoundingClientRect) return;
    if (!bracketOf(el) && !(el.closest && el.closest('a,button'))) return;
    var r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    crosshair(r.left + r.width / 2, r.top + r.height / 2);
  }, { passive: true, capture: true });

  /* =========================================================
     부팅 · 나중에 생기는 카드/버튼도 따라간다
     ========================================================= */
  function boot() {
    try { initBrackets(); } catch (e) {}
    if (!('MutationObserver' in window)) return;
    var t = null;
    var mo = new MutationObserver(function () {
      if (scans >= 10 || brackCount >= BRACK_MAX) { mo.disconnect(); return; }
      clearTimeout(t);
      t = setTimeout(function () { try { initBrackets(); } catch (e) {} }, 360);
    });
    try { mo.observe(doc.body, { childList: true, subtree: true }); } catch (e) {}
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();

  window.__dlCrosshair = crosshair;      /* 검수용 (페이지 동작에는 영향 없음) */
  if (!page) { /* 홈·하위 페이지 동일 동작 */ }
})();
