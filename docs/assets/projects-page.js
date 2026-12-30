/* صفحات المشروعات: صور المشروع ومخططاته وبروشوره ولوحة الطباعة. */
(function () {
  'use strict';
  var MEDIA = window.TAJ_MEDIA;
  var page = document.getElementById('projectPage');
  if (!MEDIA || !page) return;

  var elCover = document.getElementById('ppCover'),
      elName = document.getElementById('ppName'),
      elLoc = document.getElementById('ppLoc'),
      elTag = document.getElementById('ppTag'),
      elFacts = document.getElementById('ppFacts'),
      elCrumb = document.getElementById('ppCrumb'),
      gal = document.getElementById('ppGallery'),
      plans = document.getElementById('ppPlans'),
      noPlans = document.getElementById('ppNoPlans'),
      plansSec = document.getElementById('ppPlansSec'),
      brochureBox = document.getElementById('ppBrochure'),
      brochureSec = document.getElementById('ppBrochureSec'),
      light = document.getElementById('ppLight'),
      lightImg = document.getElementById('ppLightImg'),
      grid = document.getElementById('luxProjects'),
      sheet = document.getElementById('ppPrintSheet'),
      printBtn = document.getElementById('ppPrintGo'),
      printMsg = document.getElementById('ppPrintMsg');

  var current = null;
  var currentPlans = [];
  var planCache = {};

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(n) { return (n || 0).toLocaleString('en-US'); }

  function projectStats(id) {
    var inv = window.TAJ_INVENTORY;
    if (!inv || !inv.projects) return null;
    for (var i = 0; i < inv.projects.length; i++) {
      if (inv.projects[i].id === id) {
        var units = inv.projects[i].units || [];
        var avail = units.filter(function (u) {
          var s = String(u.status || '').toLowerCase();
          return s === 'available' || s === 'new release';
        });
        return { total: units.length, avail: avail.length };
      }
    }
    return null;
  }

  function cutPlans(id) {
    var set = window.TAJ_CUTPLANS && window.TAJ_CUTPLANS.projects ? window.TAJ_CUTPLANS.projects[id] : null;
    if (!set || !set.plans || !set.plans.length) return [];
    var seen = {}, out = [];
    set.plans.forEach(function (p) {
      if (!p || !p.file || seen[p.file]) return;
      seen[p.file] = 1;
      var bits = [];
      if (p.floor) bits.push(p.floor);
      if (p.t) bits.push('Type ' + p.t);
      if (p.area) bits.push(p.area + ' m²');
      out.push({ label: bits.join(' · ') || p.label || p.id, file: p.file, key: p.img || p.id });
    });
    return out;
  }

  function loadPlanImage(plan) {
    return new Promise(function (resolve) {
      var cache = window.TAJ_PLAN_IMG || {};
      if (cache[plan.key]) return resolve(cache[plan.key]);
      if (planCache[plan.file]) {
        var wait = setInterval(function () {
          var c = window.TAJ_PLAN_IMG || {};
          if (c[plan.key]) { clearInterval(wait); resolve(c[plan.key]); }
        }, 120);
        setTimeout(function () { clearInterval(wait); resolve((window.TAJ_PLAN_IMG || {})[plan.key] || null); }, 8000);
        return;
      }
      planCache[plan.file] = true;
      var sc = document.createElement('script');
      sc.src = plan.file;
      sc.onload = function () { resolve((window.TAJ_PLAN_IMG || {})[plan.key] || null); };
      sc.onerror = function () { resolve(null); };
      document.head.appendChild(sc);
    });
  }

  function lightbox(src) {
    if (!src) return;
    lightImg.src = src;
    light.hidden = false;
  }
  function closeLight() { light.hidden = true; lightImg.removeAttribute('src'); }

  function fill(id) {
    var p = MEDIA.projects[id];
    if (!p) return;
    if (p.page) { window.location.href = p.page; return; }
    current = id;
    elCrumb.textContent = p.name;
    elName.textContent = p.name;
    elLoc.textContent = p.location || '';
    elTag.textContent = p.tagline || '';
    var hero = page.querySelector('.pp-hero');
    if (p.placeholder) {
      if (hero) { hero.classList.add('pp-hero-empty'); hero.setAttribute('data-mono', (p.name||'T').replace(/[^A-Za-z]/g,'').charAt(0) || 'T'); }
      elCover.removeAttribute('src');
    } else {
      if (hero) hero.classList.remove('pp-hero-empty');
      elCover.src = p.cover;
      elCover.alt = p.name;
    }

    var st = projectStats(id);
    elFacts.innerHTML = st
      ? '<div><span>وحدات المشروع</span><strong>' + num(st.total) + '</strong></div>' +
        '<div><span>متاح الآن</span><strong>' + num(st.avail) + '</strong></div>'
      : '';

    gal.innerHTML = (p.gallery || []).map(function (src, i) {
      return '<button type="button" class="pp-shot" data-full="' + esc(src) + '"><img loading="lazy" src="' + esc(src) + '" alt="' + esc(p.name) + ' ' + (i + 1) + '"></button>';
    }).join('');

    var list = (p.plates && p.plates.length) ? p.plates.map(function (x) {
      return { label: x.label, file: x.file, key: x.key };
    }) : (p.cutplans ? cutPlans(id) : []);
    currentPlans = list;

    if (!list.length) {
      plans.innerHTML = '';
      if (noPlans) noPlans.hidden = false;
      if (plansSec) plansSec.classList.add('pp-no-plans');
    } else {
      if (noPlans) noPlans.hidden = true;
      if (plansSec) plansSec.classList.remove('pp-no-plans');
      plans.innerHTML = list.map(function (x, i) {
        return '<button type="button" class="pp-plan" data-i="' + i + '"><span class="pp-plan-img"><em>تحميل…</em></span><small>' + esc(x.label) + '</small></button>';
      }).join('');
      lazilyLoadPlans(list);
    }

    if (brochureBox) {
      if (p.brochure) {
        brochureBox.innerHTML = '<a class="pp-file" href="' + esc(p.brochure) + '" target="_blank" rel="noopener">' +
          '<span class="pp-file-ico">PDF</span><span><b>بروشور ' + esc(p.name) + '</b><small>افتح أو نزّل البروشور الجاهز</small></span></a>';
        if (brochureSec) brochureSec.hidden = false;
      } else {
        brochureBox.innerHTML = '<p class="pp-empty">مفيش بروشور محفوظ للمشروع ده. تقدر تطلعه من لوحة الطباعة على اليمين — «بروشور المشروع».</p>';
        if (brochureSec) brochureSec.hidden = false;
      }
    }
    if (printMsg) printMsg.textContent = '';
  }

  function lazilyLoadPlans(list) {
    var cards = plans.querySelectorAll('.pp-plan');
    var done = {};
    function loadCard(card) {
      var i = Number(card.dataset.i);
      if (done[i]) return;
      done[i] = true;
      loadPlanImage(list[i]).then(function (uri) {
        var box = card.querySelector('.pp-plan-img');
        if (!uri) { box.innerHTML = '<em>مش متاح</em>'; return; }
        box.innerHTML = '<img loading="lazy" src="' + uri + '" alt="">';
        card.dataset.full = uri;
      });
    }
    if (!('IntersectionObserver' in window)) {
      Array.prototype.forEach.call(cards, loadCard);
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { loadCard(e.target); io.unobserve(e.target); }
      });
    }, { root: page, rootMargin: '300px' });
    Array.prototype.forEach.call(cards, function (c) { io.observe(c); });
  }

  function open(id) {
    fill(id);
    page.hidden = false;
    var sc = page.querySelector('.pp-scroll');
    if (sc) sc.scrollTop = 0;
    document.body.classList.add('pp-open');
  }
  function close() {
    page.hidden = true;
    closeLight();
    document.body.classList.remove('pp-open');
    current = null;
  }

  function buildGrid() {
    if (!grid) return;
    grid.innerHTML = MEDIA.groups.map(function (g) {
      var items = Object.keys(MEDIA.projects).filter(function (k) { return MEDIA.projects[k].group === g.id; });
      if (!items.length) return '';
      return '<div class="lux-group-label"><small>' + esc(g.label) + '</small></div>' +
        items.map(function (id) {
          var p = MEDIA.projects[id];
          var st = projectStats(id);
          return '<button class="lux-project" type="button" data-project="' + esc(id) + '">' +
            '<img loading="lazy" src="' + esc(p.cover) + '" alt="">' +
            '<span><b>' + esc(p.name) + '</b><small>' + (st ? (num(st.avail) + ' متاح من ' + num(st.total)) : '') + '</small></span></button>';
        }).join('');
    }).join('');
  }

  /* ---------- الطباعة ---------- */
  var MAX_PLAN_PAGES = 60;

  function pageStyle(paper, orient) {
    var size = (paper === 'A3' ? 'A3' : 'A4') + ' ' + (orient === 'landscape' ? 'landscape' : 'portrait');
    var st = document.getElementById('ppPrintStyle');
    if (!st) { st = document.createElement('style'); st.id = 'ppPrintStyle'; document.head.appendChild(st); }
    st.textContent = '@page{size:' + size + ';margin:10mm}';
  }

  function sheetHead(p, sub) {
    return '<div class="pr-head"><b>' + esc(p.name) + '</b><span>' + esc(p.location || '') + (sub ? ' · ' + esc(sub) : '') + '</span></div>';
  }

  async function buildSheet(format, paper, orient) {
    var p = MEDIA.projects[current];
    var st = projectStats(current) || { total: 0, avail: 0 };
    var imgs = p.gallery || [];
    var html = '';

    if (format === 'summary') {
      html += '<section class="pr-page">' + sheetHead(p, 'ملخص المشروع') +
        '<img class="pr-cover" src="' + esc(p.cover) + '">' +
        '<div class="pr-facts"><div><span>وحدات المشروع</span><b>' + num(st.total) + '</b></div>' +
        '<div><span>متاح الآن</span><b>' + num(st.avail) + '</b></div>' +
        '<div><span>مخططات</span><b>' + num(currentPlans.length) + '</b></div></div>' +
        '<p class="pr-tag">' + esc(p.tagline || '') + '</p>' +
        '<div class="pr-strip">' + imgs.slice(0, 3).map(function (s) { return '<img src="' + esc(s) + '">'; }).join('') + '</div>' +
        '</section>';
    } else if (format === 'brochure') {
      html += '<section class="pr-page pr-cover-page">' + sheetHead(p, 'بروشور المشروع') +
        '<img class="pr-cover" src="' + esc(p.cover) + '">' +
        '<h1>' + esc(p.name) + '</h1><p class="pr-tag">' + esc(p.tagline || '') + '</p></section>';
      html += '<section class="pr-page">' + sheetHead(p, 'نظرة عامة') +
        '<div class="pr-facts"><div><span>وحدات المشروع</span><b>' + num(st.total) + '</b></div>' +
        '<div><span>متاح الآن</span><b>' + num(st.avail) + '</b></div>' +
        '<div><span>مخططات</span><b>' + num(currentPlans.length) + '</b></div></div>' +
        '<div class="pr-grid2">' + imgs.slice(0, 6).map(function (s) { return '<img src="' + esc(s) + '">'; }).join('') + '</div></section>';
      imgs.slice(6).forEach(function (s) {
        html += '<section class="pr-page"><img class="pr-full" src="' + esc(s) + '"></section>';
      });
      var loaded = await planImagesFor(currentPlans);
      loaded.forEach(function (x) {
        html += '<section class="pr-page pr-plan-page"><div class="pr-plan-cap">' + esc(x.label) + '</div><img class="pr-plan" src="' + x.uri + '"></section>';
      });
    } else if (format === 'gallery') {
      html += '<section class="pr-page">' + sheetHead(p, 'ألبوم الصور') +
        '<div class="pr-grid2">' + imgs.map(function (s) { return '<img src="' + esc(s) + '">'; }).join('') + '</div></section>';
    } else if (format === 'plans') {
      var loaded2 = await planImagesFor(currentPlans);
      if (!loaded2.length) {
        html += '<section class="pr-page">' + sheetHead(p, 'المخططات') + '<p class="pr-tag">مفيش مخططات محفوظة للمشروع ده.</p></section>';
      }
      loaded2.forEach(function (x, i) {
        html += '<section class="pr-page pr-plan-page">' + (i === 0 ? sheetHead(p, 'المخططات') : '') +
          '<div class="pr-plan-cap">' + esc(x.label) + '</div><img class="pr-plan" src="' + x.uri + '"></section>';
      });
    }
    return html;
  }

  async function planImagesFor(list) {
    var out = [];
    var capped = list.slice(0, MAX_PLAN_PAGES);
    for (var i = 0; i < capped.length; i++) {
      var uri = await loadPlanImage(capped[i]);
      if (uri) out.push({ label: capped[i].label, uri: uri });
    }
    return out;
  }

  async function doPrint() {
    if (!current) return;
    var fmt = (document.querySelector('input[name="ppFormat"]:checked') || {}).value || 'summary';
    var paper = (document.getElementById('ppPaper') || {}).value || 'A4';
    var orient = (document.getElementById('ppOrient') || {}).value || 'portrait';
    pageStyle(paper, orient);
    if (printMsg) printMsg.textContent = 'جاري تجهيز الصفحات…';
    if (printBtn) printBtn.disabled = true;
    try {
      sheet.innerHTML = await buildSheet(fmt, paper, orient);
      sheet.hidden = false;
      document.body.classList.add('pp-printing');
      if (printMsg) printMsg.textContent = 'لو الصفحات مش ظاهرة في نافذة الطباعة، اختار «حفظ كـ PDF» وكمّل.';
      setTimeout(function () { window.print(); }, 350);
    } catch (e) {
      if (printMsg) printMsg.textContent = 'تعذر تجهيز الطباعة: ' + (e && e.message ? e.message : 'خطأ');
    } finally {
      if (printBtn) printBtn.disabled = false;
    }
  }

  window.addEventListener('afterprint', function () {
    document.body.classList.remove('pp-printing');
    if (sheet) { sheet.hidden = true; sheet.innerHTML = ''; }
  });

  document.addEventListener('click', function (e) {
    var tile = e.target.closest ? e.target.closest('[data-project]') : null;
    if (tile) { open(tile.getAttribute('data-project')); return; }
    var shot = e.target.closest ? e.target.closest('.pp-shot, .pp-plan') : null;
    if (shot && shot.dataset.full) { lightbox(shot.dataset.full); return; }
  });

  if (document.getElementById('ppBack')) document.getElementById('ppBack').addEventListener('click', close);
  if (document.getElementById('ppLightClose')) document.getElementById('ppLightClose').addEventListener('click', closeLight);
  if (light) light.addEventListener('click', function (e) { if (e.target === light) closeLight(); });
  if (printBtn) printBtn.addEventListener('click', doPrint);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !page.hidden) close(); });
  window.addEventListener('taj:logout', close);

  buildGrid();
  window.TAJ_PROJECTS = { open: open, close: close, print: doPrint };
})();
