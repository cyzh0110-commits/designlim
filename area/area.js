/* designlim /area/ 3D 시공지도 — 인터랙션
   2026-12-11 최적화: 팬 rAF 스로틀 + translate3d(GPU) + 핀 스케일 갱신 최소화,
   탭 선택 시 가로 스크롤 스트립 자동 이동, 요미 영상 화면 밖 정지 */
(function () {
  "use strict";
  var DATA = JSON.parse(document.getElementById("areaData").textContent);
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  /* 요소가 없어도 스크립트 전체가 죽지 않게 */
  var on = function (el, ev, fn, opt) {
    var n = typeof el === "string" ? $(el) : el;
    if (n) n.addEventListener(ev, fn, opt);
    return n;
  };

  var RMAP = {};
  DATA.regions.forEach(function (r) { RMAP[r.id] = r; });
  var PMAP = {};
  DATA.projects.forEach(function (p) { PMAP[p.slug] = p; });

  /* ---------- nav / drawer ---------- */
  var burger = $("#burger"), drawer = $("#drawer"), scrim = $("#scrim");
  function closeDrawer() {
    if (drawer) drawer.classList.remove("on");
    if (scrim) scrim.classList.remove("on");
    if (burger) {
      burger.classList.remove("on");
      burger.setAttribute("aria-expanded", "false");
    }
    if (drawer) drawer.setAttribute("aria-hidden", "true");
    document.body.classList.remove("lock");
  }
  on(burger, "click", function () {
    var open = drawer.classList.toggle("on");
    scrim.classList.toggle("on", open); burger.classList.toggle("on", open);
    burger.setAttribute("aria-expanded", String(open)); drawer.setAttribute("aria-hidden", String(!open));
    document.body.classList.toggle("lock", open);
  });
  on(scrim, "click", closeDrawer);

  /* ---------- 요미 가이드 영상 ---------- */
  var guideVideo = $(".guide-video");
  if (guideVideo) {
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var canPlay = !reduce;
    if (reduce) {
      guideVideo.removeAttribute("autoplay");
      try { guideVideo.pause(); } catch (err) {}
      guideVideo.setAttribute("aria-label", "디자인림 홍보대사 요미가 3D 시공지도를 가리키는 모습");
    }
    /* 영상이 화면 밖으로 나가면 멈춰 지도 스크롤·팬에 CPU를 뺏기지 않게 한다 */
    var visible = true;
    function syncVideo() {
      if (!canPlay) return;
      if (visible && !document.hidden) {
        var pr = guideVideo.play();
        if (pr && pr.catch) pr.catch(function () {});
      } else {
        try { guideVideo.pause(); } catch (err) {}
      }
    }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) {
        es.forEach(function (en) { visible = en.isIntersecting; });
        syncVideo();
      }, { rootMargin: "120px 0px" }).observe(guideVideo);
    }
    document.addEventListener("visibilitychange", syncVideo);
    syncVideo();
  }

  /* ---------- map view ---------- */
  var wrap = $("#mapwrap"), stage = $("#stage"), layer = $("#pinlayer");
  var VBW = 1000, VBH = 610, ZMIN = 1, ZMAX = 3;
  var k = 0.5, z = 1, tx = 0, ty = 0, cw = 0, ch = 0;
  var scaleDrawn = 0;          // 마지막으로 핀 크기(--ps)·컬링을 반영한 배율

  function measure() {
    var r = wrap.getBoundingClientRect();
    cw = r.width; ch = r.height;
    k = Math.min((cw - 14) / VBW, (ch - 12) / VBH);
    if (!isFinite(k) || k <= 0) k = 0.4;
  }
  function clamp() {
    var w = VBW * k * z, h = VBH * k * z;
    if (w <= cw) { tx = (cw - w) / 2; }
    else { tx = Math.min(0, Math.max(cw - w, tx)); }
    if (h <= ch) { ty = (ch - h) / 2; }
    else { ty = Math.min(0, Math.max(ch - h, ty)); }
  }
  /* force=true → 핀 크기·컬링까지 갱신. 팬 중에는 배율이 안 변하므로 건너뛴다. */
  function paint(force) {
    clamp();
    var s = k * z;
    stage.style.transform = "translate3d(" + tx.toFixed(1) + "px," + ty.toFixed(1) + "px,0) scale(" + (+s.toFixed(4)) + ")";
    if (force || Math.abs(s - scaleDrawn) > 0.0008) {
      scaleDrawn = s;
      layer.style.setProperty("--ps", String(1 / s));
      cullPins();
    }
  }
  var rafPending = false;
  function schedulePaint() {
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(function () { rafPending = false; paint(false); });
  }
  function cullPins() {
    var pad = 21;
    Array.prototype.forEach.call(layer.children, function (p) {
      var px = parseFloat(p.style.left) * k * z + tx;
      var py = parseFloat(p.style.top) * k * z + ty;
      // 핀 동그라미가 잘리지 않는 범위만 보여준다
      p.style.visibility = (px < pad || px > cw - pad || py < 4 || py > ch) ? "hidden" : "";
    });
  }
  function reset(keepRegion) {
    measure();
    z = 1;
    tx = (cw - VBW * k) / 2; ty = (ch - VBH * k) / 2;
    paint(true); scheduleRebuild();
    if (!keepRegion) selectRegion("all", true);
  }
  function zoomTo(nz, px, py) {
    nz = Math.min(ZMAX, Math.max(ZMIN, nz));
    if (!cw) measure();
    var s0 = k * z, s1 = k * nz;
    var cx = (px == null ? cw / 2 : px), cy = (py == null ? ch / 2 : py);
    tx = cx - (cx - tx) * (s1 / s0);
    ty = cy - (cy - ty) * (s1 / s0);
    z = nz; paint(true); scheduleRebuild();
  }
  on("#zIn", "click", function () { zoomTo(z * 1.45); });
  on("#zOut", "click", function () { zoomTo(z / 1.45); });
  on("#zFit", "click", function () { reset(true); });
  on(wrap, "dblclick", function (e) {
    var r = wrap.getBoundingClientRect();
    zoomTo(z * 1.5, e.clientX - r.left, e.clientY - r.top);
  });
  on(wrap, "wheel", function (e) {
    if (!e.ctrlKey) return;
    e.preventDefault();
    var r = wrap.getBoundingClientRect();
    zoomTo(z * (e.deltaY > 0 ? 0.9 : 1.12), e.clientX - r.left, e.clientY - r.top);
  }, { passive: false });

  var drag = null, suppressClick = false;
  on(wrap, "pointerdown", function (e) {
    if (e.target.closest(".pin") || e.target.closest(".zbtn")) return;
    drag = { x: e.clientX, y: e.clientY, tx: tx, ty: ty, moved: 0, target: e.target };
    suppressClick = false;
    wrap.classList.add("grabbing");
    try { wrap.setPointerCapture(e.pointerId); } catch (err) {}
  });
  on(wrap, "pointermove", function (e) {
    if (!drag) return;
    tx = drag.tx + (e.clientX - drag.x);
    ty = drag.ty + (e.clientY - drag.y);
    var d = Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y);
    if (d > drag.moved) drag.moved = d;
    if (drag.moved > 6) suppressClick = true;
    schedulePaint();
  });
  function endDrag(e, canceled) {
    if (!drag) return;
    var d = drag, t = d.target;
    drag = null;
    wrap.classList.remove("grabbing");
    cullPins();
    if (canceled || suppressClick || !t) return;
    var dist = t.closest ? t.closest(".dist[data-region]") : null;
    if (dist) selectRegion(dist.dataset.region);
  }
  on(wrap, "pointerup", function (e) { endDrag(e, false); });
  on(wrap, "pointercancel", function (e) { endDrag(e, true); });

  /* ---------- pins ---------- */
  var clusters = [], selected = "all", rebuildTimer = null;

  function scheduleRebuild() {
    clearTimeout(rebuildTimer);
    rebuildTimer = setTimeout(function () {
      buildPins(); hideCollidingLabels(); applySelection();
    }, 110);
  }

  function pinEl(cls, x, y, html, label, aria) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "pin " + cls;
    b.style.left = x + "px";
    b.style.top = y + "px";
    b.setAttribute("aria-label", aria);
    b.innerHTML = '<span class="pin-dot" aria-hidden="true"></span>' +
      '<span class="pin-pulse" aria-hidden="true"></span>' +
      '<span class="pin-head"><span class="pin-in">' + html + '</span><i class="pin-tip" aria-hidden="true"></i></span>' +
      (label ? '<span class="pin-label">' + label + "</span>" : "");
    return b;
  }

  function buildPins() {
    layer.innerHTML = "";
    var regionMode = (k * z) < 0.52;   // 넓게 보면 지역 핀, 확대하면 현장 핀
    var groups = [];

    function pushGroup(g) { groups.push(g); }

    if (regionMode) {
      DATA.regions.forEach(function (r) {
        var ps = DATA.projects.filter(function (p) { return p.region === r.id; });
        var t = r.hq ? "hq" : (ps.length ? "region" : "consult");
        pushGroup({ type: t, region: r.id, projects: ps, x: r.x, y: r.y, r: r });
      });
    } else {
      var thresh = 44 / (k * z);
      DATA.regions.forEach(function (r) {
        var ps = DATA.projects.filter(function (p) { return p.region === r.id; });
        if (!ps.length) {
          pushGroup({ type: "consult", region: r.id, projects: [], x: r.x, y: r.y, r: r });
          return;
        }
        var used = new Array(ps.length).fill(false);
        for (var i = 0; i < ps.length; i++) {
          if (used[i]) continue;
          var g = [ps[i]]; used[i] = true;
          for (var j = i + 1; j < ps.length; j++) {
            if (used[j]) continue;
            if (Math.hypot(ps[j].x - ps[i].x, ps[j].y - ps[i].y) < thresh) { g.push(ps[j]); used[j] = true; }
          }
          var cx = g.reduce(function (s, o) { return s + o.x; }, 0) / g.length;
          var cy = g.reduce(function (s, o) { return s + o.y; }, 0) / g.length;
          pushGroup({ type: "p", region: r.id, projects: g, x: cx, y: cy, r: r });
        }
      });
      pushGroup({ type: "hq", region: "gwangju", projects: [], x: DATA.hq.x, y: DATA.hq.y, r: RMAP.gwangju });
    }

    // 겹치면 서로 밀어내기
    var minD = (k * z < 0.55 ? 58 : 50) / (k * z), MAXSHIFT = (k * z < 0.55 ? 110 : 92);
    groups.forEach(function (g) { g.ox = g.x; g.oy = g.y; });
    for (var it = 0; it < 10; it++) {
      var moved = false;
      for (var a = 0; a < groups.length; a++) {
        for (var b = a + 1; b < groups.length; b++) {
          var A = groups[a], B = groups[b];
          var dx = B.x - A.x, dy = B.y - A.y;
          var d = Math.hypot(dx, dy) || 0.01;
          if (d >= minD) continue;
          var push = (minD - d) / 2 + 0.5;
          var ux = dx / d, uy = dy / d;
          A.x -= ux * push; A.y -= uy * push;
          B.x += ux * push; B.y += uy * push;
          moved = true;
        }
      }
      if (!moved) break;
    }
    groups.forEach(function (g) {
      var dx = g.x - g.ox, dy = g.y - g.oy, d = Math.hypot(dx, dy);
      if (d > MAXSHIFT) { g.x = g.ox + dx / d * MAXSHIFT; g.y = g.oy + dy / d * MAXSHIFT; }
    });

    groups.forEach(function (g) {
      var el;
      if (g.type === "hq") {
        el = pinEl("hq", g.x, g.y, "★", "본사", "디자인림 본사 — 경기 광주 곤지암, 시공 사례와 출장 안내 보기");
        (function (id) { el.addEventListener("click", function () { openRegion(id); }); })(g.region);
      } else if (g.type === "consult") {
        el = pinEl("consult", g.x, g.y, "+", g.r.name,
          g.r.name + " — 실측·상담 가능 지역, 출장 안내 보기");
        (function (id) { el.addEventListener("click", function () { openRegion(id); }); })(g.r.id);
      } else if (g.type === "region" || g.projects.length > 1) {
        var n = g.projects.length;
        el = pinEl("cluster", g.x, g.y, n + "<small>곳</small>",
          g.r.name + " <em>" + n + "</em>", g.r.name + " " + n + "곳 시공 사례 보기");
        (function (id, gg) {
          el.addEventListener("click", function () {
            if (regionMode) openRegion(id);
            else openCluster(gg, RMAP[id]);
          });
        })(g.region, g.projects);
      } else {
        var p = g.projects[0];
        el = pinEl("photo", g.x, g.y,
          '<img src="/assets/portfolio/all/' + String(p.num).padStart(2, "0") + '/01.jpg" alt="" loading="lazy">',
          p.short, p.name + " — 시공 사진 " + p.shots + "장과 출장 안내 보기");
        (function (pp) { el.addEventListener("click", function () { openProject(pp.slug, RMAP[pp.region]); }); })(p);
      }
      el.dataset.regions = g.region;
      layer.appendChild(el);
    });
    scaleDrawn = 0;            // 새 핀은 다음 paint에서 크기·컬링을 다시 적용
    paint(false);
  }

  function hideCollidingLabels() {
    var boxes = [];
    $$(".pin-label", layer).forEach(function (l) {
      var r = l.getBoundingClientRect();
      var hit = boxes.some(function (b) {
        return !(r.right < b.left - 4 || r.left > b.right + 4 || r.bottom < b.top - 2 || r.top > b.bottom + 2);
      });
      l.classList.toggle("hide", hit);
      if (!hit) boxes.push(r);
    });
  }

  /* ---------- selection ---------- */
  var bubbleText = $("#bubbleText"), riTitle = $("#riTitle"), riBadge = $("#riBadge"),
      riSub = $("#riSub"), riCta = $("#riCta");
  var BASE_BUBBLE = "어느 지역이 궁금하세요? 지도 핀을 눌러보시면 시공 사진이랑 출장 안내가 같이 열려요!";

  function applySelection() {
    $$(".pin", layer).forEach(function (p) {
      var inSel = selected === "all" || p.dataset.regions.split(",").indexOf(selected) > -1;
      p.classList.toggle("dim", selected !== "all" && !inSel);
      p.classList.toggle("active", selected !== "all" && inSel);
    });
    $$(".mapsvg .dist").forEach(function (d) {
      var rid = d.dataset.region;
      d.classList.toggle("on", selected !== "all" && rid === selected);
      d.classList.toggle("dim", selected !== "all" && rid !== selected);
    });
    var tabsBox = $("#tabs"), actTab = null;
    $$(".rtab").forEach(function (b) {
      var isOn = b.dataset.region === selected;
      b.classList.toggle("on", isOn);
      b.setAttribute("aria-selected", String(isOn));
      if (isOn) actTab = b;
    });
    /* 지역을 고르면 가로 스크롤 탭 스트립도 그 탭이 보이게 이동 (탭이 안 눌린 것처럼 보이던 문제) */
    if (actTab && tabsBox && tabsBox.scrollWidth > tabsBox.clientWidth + 4) {
      var tr = tabsBox.getBoundingClientRect(), ar = actTab.getBoundingClientRect();
      var delta = (ar.left - tr.left) - (tr.width - ar.width) / 2;
      if (Math.abs(delta) > 6) {
        if (tabsBox.scrollBy) tabsBox.scrollBy({ left: delta, behavior: "smooth" });
        else tabsBox.scrollLeft += delta;
      }
    }
  }

  /* 지도 블록을 눌러도 그 지역으로 선택 (pointerup에서 처리) */

  function selectRegion(id, silent) {
    selected = id;
    applySelection();
    if (id === "all") {
      riTitle.textContent = "전체 지역";
      riBadge.textContent = "11개 지역 · 20곳";
      riBadge.className = "rbadge";
      riSub.innerHTML = "핀을 누르면 그 지역 시공 사례와 <b>출장 안내</b>가 열립니다. 아래 지역 탭으로도 찾을 수 있어요.";
      riCta.textContent = "지역별 사례 보기";
      riCta.dataset.act = "all";
      bubbleText.innerHTML = BASE_BUBBLE;
      return;
    }
    var r = RMAP[id], n = r.count;
    riTitle.textContent = r.name;
    riBadge.textContent = r.hq ? "본사" : r.mins + " · " + r.km;
    riBadge.className = "rbadge" + (r.hq ? " hq" : "");
    riSub.innerHTML = n > 0
      ? r.full + " · 시공 <b>" + n + "곳</b> · 방문 실측 <b>무료</b>"
      : r.full + " · 시공 사례는 아직 없지만 <b>실측·상담 가능</b>한 지역이에요";
    riCta.textContent = n > 0 ? "이 지역 사례 " + n + "곳 보기" : "상담 가능 지역 안내";
    riCta.dataset.act = id;
    bubbleText.innerHTML = r.yline;
    if (!silent) {
      if (!cw) measure();
      var nz = Math.max(z, 1.75), s = k * nz;
      tx = cw / 2 - r.x * s; ty = ch / 2 - r.y * s;
      z = nz; paint(true); scheduleRebuild();
    }
  }

  on("#tabs", "click", function (e) {
    var b = e.target.closest(".rtab"); if (!b) return;
    if (b.dataset.region === "all") { reset(true); selectRegion("all"); return; }
    selectRegion(b.dataset.region);
  });

  on(riCta, "click", function () {
    var id = riCta.dataset.act;
    if (!id || id === "all") {
      var t = document.getElementById("regions");
      if (t) t.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    openRegion(id);
  });

  /* ---------- sheet ---------- */
  var sheet = $("#sheet"), sheetBody = $("#sheetBody"), sheetBack = $("#sheetBack"),
      sheetCrumb = $("#sheetCrumb"), lastFocus = null, backRegion = null;

  function openSheet() {
    lastFocus = document.activeElement;
    sheet.classList.add("open");
    document.body.classList.add("lock");
    setTimeout(function () { var c = $("#sheetClose"); if (c) c.focus(); }, 40);
  }
  function closeSheet() {
    sheet.classList.remove("open");
    document.body.classList.remove("lock");
    sheetBody.innerHTML = "";
    backRegion = null;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  on("#sheetClose", "click", closeSheet);
  on(sheet, "click", function (e) { if (e.target.hasAttribute("data-close")) closeSheet(); });
  document.addEventListener("keydown", function (e) {
    if (!sheet) return;
    if (e.key === "Escape" && sheet.classList.contains("open")) closeSheet();
    if (!sheet.classList.contains("open")) return;
    if (e.key === "ArrowRight" && sheet._go) sheet._go(1);
    if (e.key === "ArrowLeft" && sheet._go) sheet._go(-1);
  });

  function visitBlock(r) {
    return '<div class="visit">' +
      "<h4>🚗 출장·방문 실측 안내</h4>" +
      '<div class="visit-route"><span>곤지암 본사 →</span> <b>' + r.name + "</b>" +
      '<span class="km">' + (r.hq ? "본사" : "차로 " + r.mins + " · " + r.km) + "</span></div>" +
      "<ul>" +
      "<li>방문 실측 <b>무료</b> — 현장 보고 확정 견적</li>" +
      "<li>시공 진행 시 이동·출장비는 <b>견적서에 포함</b></li>" +
      (r.far ? "<li>40km 넘는 <b>원거리</b> — 일정·출장비는 상담으로 조정</li>" : "") +
      "<li>실측 일정은 전화·문자로 맞춰요 (" + r.full + ")</li>" +
      "</ul></div>";
  }

  function openProject(slug, fromRegion) {
    var p = PMAP[slug]; if (!p) return;
    var r = RMAP[p.region];
    backRegion = fromRegion || null;
    sheetBack.classList.toggle("on", !!backRegion);
    sheetCrumb.textContent = r.name + " · " + p.name;

    var base = "/assets/portfolio/all/" + String(p.num).padStart(2, "0") + "/";
    var shots = [];
    for (var i = 1; i <= p.shots; i++) shots.push(base + String(i).padStart(2, "0") + ".jpg");

    sheetBody.innerHTML =
      '<div class="sh-grid"><div class="sh-gal">' +
      '<div class="gal-main"><img id="galImg" src="' + shots[0] + '" alt="' + p.name + ' 시공 사진 1" width="999" height="758">' +
      '<button class="gal-arrow prev" type="button" id="galPrev" aria-label="이전 사진">‹</button>' +
      '<button class="gal-arrow next" type="button" id="galNext" aria-label="다음 사진">›</button>' +
      '<div class="gal-count" id="galCount">1 / ' + p.shots + "</div></div>" +
      '<div class="gal-thumbs" id="galThumbs">' + shots.map(function (s, i) {
        return '<button type="button" data-i="' + i + '" class="' + (i === 0 ? "on" : "") + '" aria-label="' + (i + 1) + '번째 사진"><img src="' + s + '" alt="" loading="lazy"></button>';
      }).join("") + "</div></div>" +
      '<div class="sh-info">' +
      '<span class="sh-cat">' + p.icon + " " + p.catlabel + "</span>" +
      '<h3 id="shTitle">' + p.name + "</h3>" +
      '<p class="sh-en">' + p.en + "</p>" +
      '<p class="sh-place"><svg viewBox="0 0 24 24"><path d="M12 2a7 7 0 00-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 00-7-7zm0 9.5A2.5 2.5 0 1112 6a2.5 2.5 0 010 5.5z"/></svg>' +
      p.area + " · " + r.name + "</p>" +
      '<p class="sh-desc">' + p.desc + "</p>" +
      '<ul class="sh-points">' + p.points.map(function (v) { return "<li>" + v + "</li>"; }).join("") + "</ul>" +
      visitBlock(r) +
      '<div class="sh-acts">' +
      '<a class="btn btn-mint" href="/quote/">📐 이 느낌으로 견적 문의</a>' +
      '<a class="btn btn-line" href="sms:010-3033-0629?&body=' + encodeURIComponent("[디자인림] " + p.name + " 같은 느낌으로 상담 문의드립니다.") + '">💬 문자 문의</a>' +
      "</div>" +
      '<p class="sh-note">사진은 ' + p.area + " 현장의 실제 시공 기록 " + p.shots + "장입니다. 같은 업종·평수 상담 때 더 자세히 보여드려요.</p>" +
      "</div></div>";

    var i2 = 0, img = $("#galImg"), cnt = $("#galCount"), thumbs = $("#galThumbs");
    function go(n) {
      i2 = (n + p.shots) % p.shots;
      img.src = shots[i2];
      img.alt = p.name + " 시공 사진 " + (i2 + 1);
      cnt.textContent = (i2 + 1) + " / " + p.shots;
      $$("button", thumbs).forEach(function (b) { b.classList.toggle("on", +b.dataset.i === i2); });
      var act = thumbs.querySelector("button.on");
      if (act && act.scrollIntoView) act.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
    sheet._go = go;
    on("#galPrev", "click", function () { go(i2 - 1); });
    on("#galNext", "click", function () { go(i2 + 1); });
    on(thumbs, "click", function (e) {
      var b = e.target.closest("button"); if (b) go(+b.dataset.i);
    });
    openSheet();
    sheetBody.scrollTop = 0;
  }

  function openRegion(id) {
    var r = RMAP[id]; if (!r) return;
    var ps = DATA.projects.filter(function (p) { return p.region === id; });
    backRegion = null;
    sheetBack.classList.remove("on");
    sheet._go = null;
    sheetCrumb.textContent = r.name + " · 출장 안내";
    var cards = ps.map(function (p) {
      return '<button class="rproj" type="button" data-slug="' + p.slug + '">' +
        '<div class="rproj-img"><img src="/assets/portfolio/all/' + String(p.num).padStart(2, "0") + '/01.jpg" alt="' + p.name + '" loading="lazy"></div>' +
        '<div class="rproj-body"><b>' + p.name + "</b><span>" + p.desc + " · 사진 " + p.shots + "장</span></div></button>";
    }).join("");
    sheetBody.innerHTML = '<div class="rsheet">' +
      '<div class="rsheet-head"><h3 id="shTitle">' + r.name + "</h3>" +
      '<span class="rsub">' + r.full + "</span>" +
      '<span class="rbadge' + (r.hq ? " hq" : "") + '">' + (r.hq ? "본사" : r.mins + " · " + r.km) + "</span></div>" +
      visitBlock(r) +
      (ps.length ? '<div class="rprojs">' + cards + "</div>"
        : '<div class="empty-note"><b>' + r.name + "은 아직 시공 사례가 없어요.</b><br>그래도 방문 실측은 무료로 다녀갑니다. 업종과 평수만 알려주시면 일정부터 잡아드릴게요.</div>") +
      '<div class="sh-acts" style="margin-top:18px">' +
      '<a class="btn btn-mint" href="/quote/">📐 ' + r.name + " 견적 문의</a>" +
      '<a class="btn btn-line" href="sms:010-3033-0629?&body=' + encodeURIComponent("[디자인림] " + r.name + " 현장 방문 실측 문의드립니다.") + '">💬 실측 예약 문자</a>' +
      "</div></div>";
    openSheet();
    sheetBody.scrollTop = 0;
    selectRegion(id, true);
  }

  function openCluster(list, region) {
    backRegion = null;
    sheetBack.classList.remove("on");
    sheet._go = null;
    var r = region || RMAP[list[0].region];
    sheetCrumb.textContent = r.name + " · 시공 사례 " + list.length + "곳";
    sheetBody.innerHTML = '<div class="rsheet">' +
      '<div class="rsheet-head"><h3 id="shTitle">' + r.name + " " + list.length + "곳</h3>" +
      '<span class="rsub">' + r.full + "</span>" +
      '<span class="rbadge' + (r.hq ? " hq" : "") + '">' + (r.hq ? "본사" : r.mins + " · " + r.km) + "</span></div>" +
      visitBlock(r) +
      '<div class="rprojs">' + list.map(function (p) {
        return '<button class="rproj" type="button" data-slug="' + p.slug + '">' +
          '<div class="rproj-img"><img src="/assets/portfolio/all/' + String(p.num).padStart(2, "0") + '/01.jpg" alt="' + p.name + '" loading="lazy"></div>' +
          '<div class="rproj-body"><b>' + p.name + "</b><span>" + p.area + " · 사진 " + p.shots + "장</span></div></button>";
      }).join("") + "</div>" +
      '<div class="sh-acts" style="margin-top:16px">' +
      '<a class="btn btn-mint" href="/quote/">📐 ' + r.name + " 견적 문의</a>" +
      '<a class="btn btn-line" href="sms:010-3033-0629?&body=' + encodeURIComponent("[디자인림] " + r.name + " 현장 방문 실측 문의드립니다.") + '">💬 실측 예약 문자</a>' +
      "</div></div>";
    openSheet();
    sheetBody.scrollTop = 0;
    selectRegion(r.id, true);
  }

  on(sheetBody, "click", function (e) {
    var b = e.target.closest(".rproj");
    if (!b) return;
    var p = PMAP[b.dataset.slug];
    if (p) openProject(p.slug, RMAP[p.region]);
  });
  on(sheetBack, "click", function () {
    if (backRegion) openRegion(backRegion.id);
  });

  /* ---------- static cards ---------- */
  $$(".lcard").forEach(function (c) {
    c.addEventListener("click", function () {
      var p = PMAP[c.dataset.project];
      if (p) openProject(p.slug, RMAP[p.region]);
    });
    c.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); c.click(); }
    });
  });
  $$(".rgroup-more").forEach(function (b) {
    b.addEventListener("click", function () { openRegion(b.dataset.regionOpen); });
  });

  /* ---------- reveal ---------- */
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    $$(".reveal").forEach(function (el) { io.observe(el); });
  } else {
    $$(".reveal").forEach(function (el) { el.classList.add("in"); });
  }

  /* ---------- boot ---------- */
  var rt = null;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      measure();
      if (z === 1) { tx = (cw - VBW * k) / 2; ty = (ch - VBH * k) / 2; }
      paint(true); buildPins(); hideCollidingLabels(); applySelection();
    }, 160);
  });
  window.addEventListener("orientationchange", function () {
    setTimeout(function () { measure(); paint(true); buildPins(); hideCollidingLabels(); }, 260);
  });

  measure();
  if (cw < 640) {
    // 좁은 화면: 서울~이천 축이 한 번에 보이도록 살짝 당겨서 시작
    z = Math.min(ZMAX, Math.max(1.5, 0.5 / k));
    var vx = (DATA.view && DATA.view.x) || 300, vy = (DATA.view && DATA.view.y) || 342;
    tx = cw / 2 - vx * k * z; ty = ch / 2 - vy * k * z;
  } else {
    z = 1; tx = (cw - VBW * k) / 2; ty = (ch - VBH * k) / 2;
  }
  paint(true);
  buildPins();
  applySelection();
  selectRegion("all", true);
  hideCollidingLabels();
  /* 웹폰트·이미지로 높이가 바뀌면 한 번 더 맞춘다 */
  setTimeout(function () { measure(); paint(true); hideCollidingLabels(); }, 1200);
})();
