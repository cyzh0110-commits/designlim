/* =====================================================================
   디자인림 DESIGN LIM · 공통 모션 (assets/anim.js)
   ---------------------------------------------------------------
   2번 스크롤 리빌 · 3번 숫자 카운트업/탄성 팝 · 4번 CTA 광택·단계 진행바
   · 페이지의 계산·클릭·모달 로직은 건드리지 않고, DOM 변화를 관찰해
     표시 숫자만 부드럽게 트윈한다.
   · <script src="/assets/anim.js" data-page="quote"></script> 로 불러온다.
   ===================================================================== */
(function () {
  'use strict';
  window.__dlAnimLoaded = true;

  var doc = document;
  var script = doc.currentScript;
  var page = (script && script.getAttribute('data-page')) || '';
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var reduce = !!(mq && mq.matches);

  function $(id) { return doc.getElementById(id); }
  function all(sel, root) {
    try { return Array.prototype.slice.call((root || doc).querySelectorAll(sel)); }
    catch (e) { return []; }
  }
  function rm(el) {
    for (var i = 1; i < arguments.length; i++) el.classList.remove(arguments[i]);
  }
  function easeOut(p) { return 1 - Math.pow(1 - p, 3); }
  function each(list, fn) { Array.prototype.forEach.call(list, fn); }

  /* ---------------- 공통 트윈 ---------------- */
  function tween(dur, from, to, onFrame, onEnd) {
    if (reduce) { onFrame(to); if (onEnd) onEnd(); return; }
    var t0 = null;
    function frame(t) {
      if (t0 === null) t0 = t;
      var p = Math.min(1, (t - t0) / dur);
      onFrame(from + (to - from) * easeOut(p));
      if (p < 1) requestAnimationFrame(frame);
      else if (onEnd) onEnd();
    }
    requestAnimationFrame(frame);
  }

  /* ---------------- 4. CTA 빛 스침 ---------------- */
  function shine(selectors) {
    if (reduce || !selectors) return;
    var n = 0;
    all(selectors.join(',')).forEach(function (el) {
      if (el.classList.contains('dl-shine')) return;
      el.classList.add('dl-shine');
      /* 여러 CTA가 한꺼번에 번쩍이지 않게 살짝 시차 */
      el.style.setProperty('--dl-s', ((n++ % 3) * 0.7).toFixed(1) + 's');
    });
  }

  /* ---------------- 3. 탄성 팝 ---------------- */
  function pop(el) {
    if (!el || reduce) return;
    el.classList.remove('dl-pop');
    void el.offsetWidth;          /* 리플로우로 애니메이션 재시작 */
    el.classList.add('dl-pop');
    clearTimeout(el.__dlPopT);
    el.__dlPopT = setTimeout(function () { el.classList.remove('dl-pop'); }, 560);
  }

  /* ---------------- 2. 스크롤 리빌 ---------------- */
  function reveal(selectors, watchSelectors) {
    if (!selectors) return;
    var els = [];

    function collect(root) {
      var added = [];
      selectors.forEach(function (sel) {
        all(sel, root).forEach(function (el) {
          if (els.indexOf(el) >= 0) return;
          els.push(el);
          added.push(el);
        });
      });
      return added;
    }

    function stagger(el) {
      var parent = el.parentNode;
      if (!parent) return;
      var group = [];
      for (var i = 0; i < parent.children.length; i++) {
        var c = parent.children[i];
        if (c.nodeType === 1 && (c.classList.contains('reveal') || c.classList.contains('dl-rev') || c.classList.contains('dl-in'))) group.push(c);
      }
      var idx = group.indexOf(el);
      if (idx > 0) el.style.setProperty('--dl-d', (Math.min(idx, 6) * 0.075).toFixed(3) + 's');
    }

    function show(el) {
      if (el.__dlShown) return;
      el.__dlShown = true;
      el.classList.add('dl-in', 'in');
      var finished = false;
      var done = function () {
        if (finished) return;
        finished = true;
        el.removeEventListener('transitionend', onEnd);
        /* 트랜지션 종료 후 클래스를 걷어내 호버 transform 등 원래 스타일을 되살린다 */
        rm(el, 'reveal', 'dl-rev', 'dl-in');
        el.style.removeProperty('--dl-d');
      };
      var onEnd = function (e) { if (e.propertyName === 'opacity') done(); };
      el.addEventListener('transitionend', onEnd);
      setTimeout(done, 900);
    }

    var io = null;
    if ('IntersectionObserver' in window && !reduce) {
      io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          io.unobserve(en.target);
          show(en.target);
        });
      }, { threshold: 0.08, rootMargin: '0px 0px -6% 0px' });
    }

    function prepare(list) {
      list.forEach(function (el) {
        if (!el.classList.contains('reveal')) el.classList.add('dl-rev');
        stagger(el);
        if (io) io.observe(el); else show(el);
      });
    }

    var first = collect(doc);
    if (reduce) return;            /* 모션 최소화: CSS가 그대로 노출 */
    prepare(first);

    /* 화면 안에 있는데 관찰이 늦은 경우 안전망 */
    setTimeout(function () {
      els.forEach(function (el) {
        if (el.__dlShown || !el.getBoundingClientRect) return;
        var r = el.getBoundingClientRect();
        if (r.width && r.height && r.top < window.innerHeight && r.bottom > 0) show(el);
      });
    }, 2400);

    /* 계산기 결과 카드처럼 나중에 DOM에 붙는 요소 */
    if (watchSelectors && 'MutationObserver' in window) {
      watchSelectors.forEach(function (sel) {
        all(sel).forEach(function (box) {
          new MutationObserver(function () {
            prepare(collect(box));
          }).observe(box, { childList: true, subtree: false });
        });
      });
    }
  }

  /* ---------------- 3. 숫자 카운트업 ---------------- */
  function fmtNum(n) { return Math.round(n).toLocaleString('ko-KR'); }

  /* 홈: 20+ 시공 현장 */
  function homeStats() {
    var el = doc.querySelector('.float.f2 .num');
    if (!el) return;
    var node = el.firstChild;
    if (!node || node.nodeType !== 3) return;
    var target = parseInt(String(node.nodeValue).replace(/[^\d]/g, ''), 10);
    if (!isFinite(target) || target <= 0) return;
    if (reduce) return;
    node.nodeValue = '0';
    pop(el);
    setTimeout(function () {
      tween(900, 0, target, function (v) { node.nodeValue = String(Math.round(v)); });
    }, 260);
  }

  /* /area/ 히어로 실적 숫자 (10개 지역 · 20개 현장 · 341장) */
  function areaStats() {
    if (reduce) return;
    all('.hero-stats li b').forEach(function (b, i) {
      var node = b.firstChild;
      if (!node || node.nodeType !== 3) return;
      var target = parseInt(String(node.nodeValue).replace(/[^\d]/g, ''), 10);
      if (!isFinite(target) || target <= 0) return;
      node.nodeValue = '0';
      pop(b);
      setTimeout(function () {
        tween(880, 0, target, function (v) { node.nodeValue = String(Math.round(v)); });
      }, 220 + i * 80);
    });
  }

  /* /quote/ 예상 공사금액 · 하단 가격바 */
  function quoteAmounts() {
    var hero = $('heroAmount');
    var bar = $('priceBarVal');
    var lastHero = 0, lastBar = 0;
    var heroSeen = false, barSeen = false;

    function parseMan(text) {
      var m = String(text).match(/([\d,]+)\s*만/);
      if (!m) return null;
      var n = parseInt(m[1].replace(/,/g, ''), 10);
      return isFinite(n) ? n : null;
    }
    function fmtMan(v) { return fmtNum(v) + '만 원'; }

    function hookHero() {
      if (!hero || hero.__dlBusy) return;
      var span = hero.querySelector('span');
      if (!span) return;
      var target = parseMan(span.textContent);
      if (target === null) return;
      if (heroSeen && target === lastHero) return;
      var from = heroSeen ? lastHero : 0;
      heroSeen = true;
      lastHero = target;
      hero.__dlBusy = true;
      tween(480, from, target, function (v) {
        span.textContent = fmtMan(v);
      }, function () {
        span.textContent = fmtMan(target);
        setTimeout(function () {
          hero.__dlBusy = false;
          hookHero();           /* 애니메이션 중 새로 계산된 값이 있으면 이어서 */
        }, 40);
      });
      pop(hero);               /* 금액 숫자 자체가 탄성으로 튄다 */
    }

    function hookBar() {
      if (!bar || bar.__dlBusy) return;
      var target = parseMan(bar.textContent);
      if (target === null) return;
      if (barSeen && target === lastBar) return;
      var from = barSeen ? lastBar : 0;
      barSeen = true;
      lastBar = target;
      bar.__dlBusy = true;
      tween(440, from, target, function (v) {
        bar.textContent = fmtMan(v);
      }, function () {
        bar.textContent = fmtMan(target);
        setTimeout(function () { bar.__dlBusy = false; hookBar(); }, 40);
      });
      pop(bar);
    }

    function watch(el, fn) {
      if (!el) return;
      new MutationObserver(function () { fn(); }).observe(el, {
        childList: true, subtree: true, characterData: true
      });
      fn();
    }
    watch(hero, hookHero);
    watch(bar, hookBar);
  }

  /* /partial/ 실시간 합계 — 공종 칩을 켜고 끌 때 숫자 트위닝 */
  function partialTotal() {
    var sheet = $('sheet');
    if (!sheet) return;
    var last = 0, seen = false;

    function fmtWan(v) {
      var s = Math.abs(v) < 10 ? v.toFixed(1) : fmtNum(v);
      return '약 ' + s + '만 원';
    }
    function hook() {
      var b = sheet.querySelector('.banner b.n');
      if (!b || b.__dlBusy) return;
      var m = String(b.textContent).match(/(-?[\d,.]+)\s*만/);
      if (!m) return;
      var target = parseFloat(m[1].replace(/,/g, ''));
      if (!isFinite(target)) return;
      if (seen && target === last) return;
      var from = seen ? last : 0;
      seen = true;
      last = target;
      b.__dlBusy = true;
      tween(560, from, target, function (v) {
        b.textContent = fmtWan(v);
      }, function () {
        b.textContent = fmtWan(target);
        setTimeout(function () { b.__dlBusy = false; hook(); }, 40);
      });
      pop(b);                  /* 합계 숫자 자체가 탄성으로 튄다 */
    }
    new MutationObserver(hook).observe(sheet, { childList: true, subtree: true, characterData: true });
    hook();
  }

  /* /support/ 최대 지원금·융자 카운트업 */
  function supportTotals() {
    ['totCash', 'totLoan'].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      var last = 0, seen = false;

      function parseWan(text) {
        var t = String(text).replace(/\s/g, '');
        if (!/[0-9]/.test(t)) return null;
        var eok = 0, man = 0;
        var me = t.match(/([\d,]+)억/);
        if (me) eok = parseInt(me[1].replace(/,/g, ''), 10) || 0;
        var mm = t.match(/([\d,]+)만/);
        if (mm) man = parseInt(mm[1].replace(/,/g, ''), 10) || 0;
        return eok * 10000 + man;
      }
      function fmt(v) {
        var n = Math.round(v);
        if (n >= 10000) {
          var e = Math.floor(n / 10000), m = n % 10000;
          return e + '억' + (m ? ' ' + m.toLocaleString('ko-KR') + '만' : '') + '원';
        }
        return n.toLocaleString('ko-KR') + '만원';
      }
      function hook() {
        if (el.__dlBusy) return;
        var target = parseWan(el.textContent);
        if (target === null) return;
        if (seen && target === last) return;
        var from = seen ? last : 0;
        seen = true;
        last = target;
        el.__dlBusy = true;
        pop(el);
        setTimeout(function () {
          tween(950, from, target, function (v) {
            el.textContent = fmt(v);
          }, function () {
            el.textContent = fmt(target);
            setTimeout(function () { el.__dlBusy = false; hook(); }, 40);
          });
        }, 120);
      }
      new MutationObserver(hook).observe(el, { childList: true, subtree: true, characterData: true });
      hook();
    });
  }

  /* /quote/ 상단 단계 진행바 — 5개 섹션 기준 */
  function quoteProgress() {
    var prog = doc.createElement('div');
    prog.className = 'dl-prog';
    prog.setAttribute('aria-hidden', 'true');
    doc.body.appendChild(prog);
    var cards = all('.col:not(.result-col) > .card');
    if (!cards.length) return;
    var ticking = false;
    function upd() {
      ticking = false;
      var done = 0;
      cards.forEach(function (c) {
        if (c.getBoundingClientRect().top <= 140) done++;
      });
      prog.style.width = (done / cards.length * 100) + '%';
    }
    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(upd);
    }, { passive: true });
    window.addEventListener('resize', upd);
    upd();
  }

  function stepbarBoot() {
    /* /partial/ 첫 화면은 HTML에 .on이 없어 진행바가 비어 보인다 — 1단계를 켜 둔다 */
    var bar = doc.getElementById('stepbar');
    if (!bar || bar.querySelector('.sb.on')) return;
    var first = bar.querySelector('.sb');
    if (first) first.classList.add('on');
  }

  /* 다음 버튼(비활성 → 활성) 미세 팝 */
  function watchEnable() {
    if (reduce || !('MutationObserver' in window)) return;
    var mo = new MutationObserver(function (muts) {
      muts.forEach(function (m) {
        var el = m.target;
        if (el && el.tagName === 'BUTTON' && !el.disabled) pop(el);
      });
    });
    all('button').forEach(function (b) {
      mo.observe(b, { attributes: true, attributeFilter: ['disabled'] });
    });
  }

  /* ---------------- 페이지별 실행 ---------------- */
  var PLAN = {
    home: {
      reveal: ['.reveal'],
      shine: ['.btn-quote', '.qa-main'],
      init: [homeStats]
    },
    quote: {
      reveal: ['.col > .card'],
      shine: ['#btnGoConsult', '.price-bar a'],
      init: [quoteAmounts, quoteProgress]
    },
    partial: {
      reveal: ['#step1 .pcard'],
      shine: ['#dockBtn', '#gcta', '#s3next'],
      init: [partialTotal, stepbarBoot]
    },
    sign: {
      shine: ['#nbBtn', '#s1next', '#s2next', '#s3next']
    },
    mood: {
      reveal: ['#resultScreen .result-head', '#resultScreen .block', '#resultScreen .actions', '#resultScreen .quote-cta'],
      shine: ['#startBtn', '.quote-cta']
    },
    support: {
      reveal: ['#result .res-head', '#result .bridge', '#result .cards > .card'],
      watch: ['#cards'],
      shine: ['#result .btn-gold'],
      init: [supportTotals]
    },
    area: {
      shine: ['.btn-quote', '.qa-main'],
      init: [areaStats]
    }
  };

  var cfg = PLAN[page];
  try {
    if (cfg) {
      shine(cfg.shine);
      reveal(cfg.reveal, cfg.watch);
      (cfg.init || []).forEach(function (fn) { try { fn(); } catch (e) {} });
    }
    watchEnable();
  } catch (e) {
    /* 모션이 실패해도 페이지 기능은 그대로 동작해야 한다 */
    if (window.console && console.warn) console.warn('[anim]', e);
  }
})();
