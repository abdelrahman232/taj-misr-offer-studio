/* ------------------------------------------------------------------
   app.js — واجهة استوديو العروض
   ------------------------------------------------------------------ */
(function () {
  'use strict';

  var INV = window.TAJ_INVENTORY;
  var IMAGES = window.TAJ_IMAGES || {};
  var LOGO = window.TAJ_LOGO || null;

  var state = {
    projectId: null,
    status: 'Available',
    areaMin: null,
    areaMax: null,
    floor: '',
    view: '',
    type: '',
    query: '',
    selected: null,        // {project, unit}
    planId: 'y15',
    custom: { down: 5, second: 5, years: 10, freq: 'quarterly', base: 'y15' },
    contractDate: new Date(),
    showCode: true,
    listLimit: 200
  };

  var $ = function (id) { return document.getElementById(id); };

  /* ---------- أدوات ---------- */
  function norm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]/g, ''); }
  function slug(s) { return String(s || '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  var fmt = PLANS.fmt;

  function projectById(id) {
    for (var i = 0; i < INV.projects.length; i++) if (INV.projects[i].id === id) return INV.projects[i];
    return null;
  }

  function allowedKeys(project, unit) {
    return ['y15', 'y10', 'y4', 'y7', 'cash'].filter(function (k) {
      return unit.prices[k] && PLANS.planAllowed(project.id, k);
    });
  }

  function unitPrice(u) {
    var order = ['y15', 'y10', 'y4', 'y7', 'cash'];
    for (var i = 0; i < order.length; i++) if (u.prices[order[i]]) return u.prices[order[i]];
    return null;
  }

  /* ---------- قياس النص للـ PDF ---------- */
  var mctx = document.createElement('canvas').getContext('2d');
  function measure(text, font, size) {
    var family = (font === 'F3' || font === 'F4') ? '"Times New Roman", Times, serif'
                                                   : '"Helvetica Neue", Helvetica, Arial, sans-serif';
    mctx.font = size + 'px ' + family;
    return mctx.measureText(String(text)).width;
  }

  /* ---------- قراءة أبعاد JPEG ---------- */
  function jpegSize(bytes) {
    var i = 2;
    while (i < bytes.length) {
      if (bytes[i] !== 0xFF) { i++; continue; }
      var marker = bytes[i + 1];
      var len = (bytes[i + 2] << 8) + bytes[i + 3];
      if (marker >= 0xC0 && marker <= 0xCF && marker !== 0xC4 && marker !== 0xC8 && marker !== 0xCC) {
        return { h: (bytes[i + 5] << 8) + bytes[i + 6], w: (bytes[i + 7] << 8) + bytes[i + 8] };
      }
      i += 2 + len;
    }
    return { w: 1000, h: 400 };
  }

  function dataUriToBytes(uri) {
    var b64 = uri.split(',')[1];
    var bin = atob(b64);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  /* هيرو المشروع: De Joya 4 عندها رندرات مختلفة، بنختار حسب الفيو */
  function heroFor(project, unit) {
    if (project.id === 'dejoya-4') {
      var v = String(unit.view || '').toLowerCase();
      if (v.indexOf('pool') >= 0 && v.indexOf('corner') >= 0) return IMAGES['dejoya-4-poolcorner'];
      if (v.indexOf('pool') >= 0) return IMAGES['dejoya-4-pool'];
      if (v.indexOf('park') >= 0 || v.indexOf('garden') >= 0) return IMAGES['dejoya-4-park'];
      if (v.indexOf('exceptional') >= 0) return IMAGES['dejoya-4-evening'];
      return IMAGES['dejoya-4-club'];
    }
    return IMAGES[project.id];
  }

  /* رقم المبنى من كود الوحدة (D4/33 B-12 → 33) */
  function buildingNo(projectId, code) {
    var m = /^D4\/(\d+)\s/.exec(String(code || '').trim());
    return m ? m[1] : null;
  }

  /* الماستر بلان + علامة المبنى — بس لو المكان متسجل ومتأكد منه */
  function masterPlanFor(project, unit) {
    var set = (window.TAJ_CUTPLANS && window.TAJ_CUTPLANS.projects) ? window.TAJ_CUTPLANS.projects[project.id] : null;
    if (!set || !set.masterPlan) return null;
    var mp = set.masterPlan;
    var b = buildingNo(project.id, unit.code);
    var mk = b && mp.markers ? mp.markers[b] : null;
    if (!mk) return null;
    var asset = imageAsset(IMAGES[mp.img]);
    if (!asset) return null;
    var out = { bytes: asset.bytes, w: asset.w, h: asset.h, mx: mk.x, my: mk.y, building: b, label: 'Building ' + b };
    if (mk.zoomImg && IMAGES[mk.zoomImg]) {
      var z = imageAsset(IMAGES[mk.zoomImg]);
      if (z) out.zoom = { bytes: z.bytes, w: z.w, h: z.h, mx: mk.zoomX, my: mk.zoomY };
      out.box = mk.box || null;
    }
    return out;
  }

  /* تحميل صورة الخطة وقت الحاجة بس (الملف بيتحمّل مرة واحدة) */
  function loadPlanImage(plan) {
    return new Promise(function (resolve) {
      var cache = window.TAJ_PLAN_IMG || {};
      if (cache[plan.id]) return resolve(cache[plan.id]);
      var sc = document.createElement('script');
      sc.src = plan.file;
      sc.onload = function () {
        var c = window.TAJ_PLAN_IMG || {};
        resolve(c[plan.id] || null);
      };
      sc.onerror = function () { resolve(null); };
      document.head.appendChild(sc);
    });
  }

  function imageAsset(uri) {
    if (!uri) return null;
    var bytes = dataUriToBytes(uri);
    var size = jpegSize(bytes);
    return { bytes: bytes, w: size.w, h: size.h };
  }

  /* ---------- القايمة والفلاتر ---------- */
  function allUnits() {
    var out = [];
    INV.projects.forEach(function (p) {
      p.units.forEach(function (u) { out.push({ project: p, unit: u }); });
    });
    return out;
  }

  function matches(u) {
    if (state.status !== '__all' && u.status !== state.status) return false;
    if (state.areaMin != null && !(u.area >= state.areaMin)) return false;
    if (state.areaMax != null && !(u.area <= state.areaMax)) return false;
    if (state.floor && (u.floor || '') !== state.floor) return false;
    if (state.view && (u.view || '') !== state.view) return false;
    if (state.type && (u.type || '') !== state.type) return false;
    return true;
  }

  function filtered() {
    var p = projectById(state.projectId);
    if (!p) return [];
    return p.units.filter(matches).sort(function (a, b) {
      return (a.area || 0) - (b.area || 0) || a.code.localeCompare(b.code);
    });
  }

  function fillSelect(sel, values, keepFirst, labels) {
    var current = sel.value;
    var head = sel.options[0] ? sel.options[0].outerHTML : '';
    sel.innerHTML = head;
    values.forEach(function (v) {
      var o = document.createElement('option');
      o.value = v;
      o.textContent = labels && labels[v] ? labels[v] : v;
      sel.appendChild(o);
    });
    if (values.indexOf(current) >= 0) sel.value = current;
  }

  function refreshFilterOptions() {
    var p = projectById(state.projectId);
    if (!p) return;
    var floors = {}, views = {}, types = {};
    p.units.forEach(function (u) {
      if (u.floor) floors[u.floor] = 1;
      if (u.view) views[u.view] = 1;
      if (u.type) types[u.type] = 1;
    });
    var floorOrder = Object.keys(floors).sort(function (a, b) {
      var na = parseFloat(a), nb = parseFloat(b);
      if (!isNaN(na) && !isNaN(nb)) return na - nb;
      return a.localeCompare(b);
    });
    fillSelect($('floorFilter'), floorOrder);
    fillSelect($('viewFilter'), Object.keys(views).sort());
    fillSelect($('typeFilter'), Object.keys(types).sort());
  }

  function renderProjects() {
    var sel = $('projectFilter');
    sel.innerHTML = '';
    INV.projects.forEach(function (p) {
      var avail = p.units.filter(function (u) { return u.status === 'Available'; }).length;
      var o = document.createElement('option');
      o.value = p.id;
      o.textContent = p.name + ' — ' + avail + ' متاح من ' + p.units.length;
      sel.appendChild(o);
    });
    sel.value = state.projectId;
  }

  function renderList() {
    var list = filtered();
    var ul = $('unitList');
    var shown = list.slice(0, state.listLimit);
    $('listCount').textContent = list.length + ' وحدة مطابقة';
    ul.innerHTML = shown.map(function (u, i) {
      var price = unitPrice(u);
      var sub = [u.area ? fmt(u.area) + ' م²' : '', u.floor ? 'دور ' + u.floor : '', u.view || '', u.type || '']
        .filter(Boolean).join(' · ');
      var sel = state.selected && state.selected.unit === u ? ' class="sel"' : '';
      return '<li data-i="' + i + '"' + sel + '>' +
             '<span class="l1">' + esc(u.code) + '</span>' +
             '<span class="price">' + (price ? fmt(price) : '—') + '</span>' +
             '<span class="l2">' + esc(sub) + '</span>' +
             '<span class="st">' + esc(u.status) + '</span>' +
             '</li>';
    }).join('') || '<li class="list-more">مفيش وحدات مطابقة للفلاتر دي</li>';

    if (list.length > shown.length) {
      ul.insertAdjacentHTML('beforeend', '<li class="list-more">معروض ' + shown.length + ' من ' + list.length + ' — ضيّق الفلاتر أكتر</li>');
    }

    Array.prototype.forEach.call(ul.querySelectorAll('li[data-i]'), function (li) {
      li.addEventListener('click', function () {
        var u = shown[+li.getAttribute('data-i')];
        selectUnit(projectById(state.projectId), u);
      });
    });
  }

  /* ---------- البحث بالكود ---------- */
  function doCodeSearch(q) {
    var box = $('searchResults');
    var nq = norm(q);
    if (!nq) { box.hidden = true; box.innerHTML = ''; return; }
    var hits = [];
    allUnits().forEach(function (row) {
      var c = norm(row.unit.code);
      if (c.indexOf(nq) >= 0) {
        var score = c === nq ? 0 : (c.indexOf(nq) === 0 ? 1 : 2);
        hits.push({ row: row, score: score });
      }
    });
    hits.sort(function (a, b) { return a.score - b.score; });
    hits = hits.slice(0, 12);
    box.hidden = false;
    if (!hits.length) {
      box.innerHTML = '<div class="none">مفيش كود فيه «' + esc(q) + '». جرّب جزء من الكود بس، زي T-01.</div>';
      return;
    }
    box.innerHTML = hits.map(function (h, i) {
      var u = h.row.unit, p = h.row.project;
      var price = unitPrice(u);
      return '<div class="row" data-i="' + i + '">' +
             '<div><div class="code">' + esc(u.code) + '</div>' +
             '<div class="meta">' + esc(p.name) + ' · ' + esc(u.area ? fmt(u.area) + ' م²' : '') +
             (u.status !== 'Available' ? ' · ' + esc(u.status) : '') + '</div></div>' +
             '<div class="price" style="font-weight:700;color:#a9853f">' + (price ? fmt(price) : '—') + '</div>' +
             '</div>';
    }).join('');
    Array.prototype.forEach.call(box.querySelectorAll('.row'), function (row) {
      row.addEventListener('click', function () {
        var h = hits[+row.getAttribute('data-i')];
        state.projectId = h.row.project.id;
        $('projectFilter').value = state.projectId;
        refreshFilterOptions();
        renderList();
        selectUnit(h.row.project, h.row.unit);
        box.hidden = true;
        $('codeSearch').value = h.row.unit.code;
      });
    });
  }

  /* ---------- اختيار وحدة ---------- */
  function selectUnit(project, unit) {
    state.selected = { project: project, unit: unit };
    var plans = allowedKeys(project, unit);
    if (plans.indexOf(state.planId) < 0) state.planId = plans[0] || 'custom';
    if (state.custom.base && !unit.prices[state.custom.base]) state.custom.base = plans[0] || null;

    $('emptyState').hidden = true;
    $('offerBody').hidden = false;
    renderUnit();
    renderPlans();
    renderMath();
    renderList();
  }

  function renderUnit() {
    var p = state.selected.project, u = state.selected.unit;
    $('uTitle').textContent = p.name;
    var bits = [u.area ? fmt(u.area) + ' م²' : '', u.type || '', u.floor ? 'دور ' + u.floor : '', u.view || '']
      .filter(Boolean).join(' · ');
    $('uSub').textContent = 'كود ' + u.code + (bits ? ' · ' + bits : '');
    var badge = $('uStatus');
    badge.textContent = u.status;
    badge.className = 'badge' + (u.status === 'Available' ? '' : (u.status === 'Contracted' || u.status === 'Block') ? ' no' : ' off');

    var facts = [
      ['المشروع', p.name],
      ['الموقع', p.location || '—'],
      ['النوع', (u.type || '—') + (u.design ? ' · ' + u.design : '') + (u.coShare ? ' · Co-Share ' + u.coShare + '%' : '')],
      ['المساحة', u.area ? fmt(u.area) + ' م²' : '—'],
      ['الدور', u.floor || u.zone || '—'],
      ['الفيو', u.view || '—'],
      ['كود الوحدة', u.code],
      ['الحالة', u.status]
    ];
    $('uFacts').innerHTML = facts.map(function (f) {
      return '<div><dt>' + esc(f[0]) + '</dt><dd>' + esc(f[1]) + '</dd></div>';
    }).join('');

    var matched = (window.PlanMatch ? PlanMatch.forUnit(p.id, u) : []);
    var note = $('planNote');
    if (note) {
      if (matched.length) {
        note.textContent = 'خطة الوحدة: ' + matched.map(function (m) { return m.floor + ' · ' + fmt(m.area) + ' م²'; }).join(' + ') +
                           ' — هتطلع صفحة خطة في آخر الأوفر.';
        note.className = 'hint plan-ok';
      } else if (window.PlanMatch && PlanMatch.hasSet(p.id)) {
        note.textContent = 'مفيش خطة مطابقة للوحدة دي — الأوفر هيطلع من غير صفحة خطة.';
        note.className = 'hint plan-no';
      } else {
        note.textContent = '';
        note.className = 'hint';
      }
    }

    var keys = allowedKeys(p, u);
    $('uPrices').innerHTML = keys.map(function (k) {
      var cur = (state.planId === k) ? ' cur' : '';
      return '<div class="chip' + cur + '">' + esc(PLANS.PRICE_LABEL[k]) +
             '<b>' + fmt(u.prices[k]) + '</b></div>';
    }).join('') || '<div class="chip">مفيش أسعار مسجلة للوحدة دي</div>';
  }

  function renderPlans() {
    var u = state.selected.unit;
    var keys = allowedKeys(state.selected.project, u);
    var html = keys.map(function (k) {
      var preset = PLANS.PRESETS.filter(function (p) { return p.id === k; })[0];
      return '<button type="button" data-plan="' + k + '" aria-pressed="' + (state.planId === k) + '">' +
             esc(preset ? preset.label : k) + '</button>';
    }).join('');
    html += '<button type="button" data-plan="custom" aria-pressed="' + (state.planId === 'custom') + '">خطة مخصصة</button>';
    $('planTabs').innerHTML = html;

    Array.prototype.forEach.call($('planTabs').querySelectorAll('button'), function (b) {
      b.addEventListener('click', function () {
        state.planId = b.getAttribute('data-plan');
        if (state.planId === 'custom') {
          if (!state.custom.base) state.custom.base = keys[0] || null;
          var preset = PLANS.PRESETS.filter(function (p) { return p.id === keys[0]; })[0];
          if (preset) { state.custom.down = preset.down; state.custom.second = preset.second; state.custom.years = preset.years; state.custom.freq = preset.freq; }
        }
        renderUnit(); renderPlans(); renderMath();
      });
    });

    var custom = $('customPlan');
    custom.hidden = state.planId !== 'custom';
    if (state.planId === 'custom') {
      var baseSel = $('cBase');
      baseSel.innerHTML = keys.map(function (k) {
        return '<option value="' + k + '">' + esc(PLANS.PRICE_LABEL[k]) + ' — ' + fmt(u.prices[k]) + '</option>';
      }).join('');
      if (state.custom.base && u.prices[state.custom.base]) baseSel.value = state.custom.base;
      $('cDown').value = state.custom.down;
      $('cSecond').value = state.custom.second;
      $('cYears').value = state.custom.years;
      $('cFreq').value = state.custom.freq;
    }
  }

  /* ---------- حساب الخطة ---------- */
  function currentPlan() {
    var u = state.selected.unit;
    if (state.planId === 'custom') {
      var base = state.custom.base || Object.keys(u.prices)[0];
      var price = u.prices[base];
      if (!price) return null;
      var cfg = {
        down: +$('cDown').value || 0,
        second: +$('cSecond').value || 0,
        years: +$('cYears').value || 0,
        freq: $('cFreq').value
      };
      state.custom.down = cfg.down; state.custom.second = cfg.second;
      state.custom.years = cfg.years; state.custom.freq = cfg.freq; state.custom.base = base;
      var built = PLANS.build(price, cfg, state.contractDate, PLANS.defaultFirstDue(cfg.freq));
      built.name = 'Custom plan';
      built.note = PLANS.planLabel(cfg);
      built.planKey = 'custom';
      return built;
    }
    var preset = PLANS.PRESETS.filter(function (p) { return p.id === state.planId; })[0];
    if (!preset) return null;
    if (!PLANS.planAllowed(state.selected.project.id, preset.id)) return null;
    var price2 = u.prices[preset.priceKey];
    if (!price2) return null;
    var cfg2 = { down: preset.down, second: preset.second, years: preset.years, freq: preset.freq };
    var b2 = PLANS.build(price2, cfg2, state.contractDate, PLANS.defaultFirstDue(preset.freq));
    b2.name = preset.long;
    b2.note = PLANS.planLabel(cfg2);
    b2.planKey = preset.id;
    return b2;
  }

  function renderMath() {
    var plan = currentPlan();
    var box = $('mathBox');
    if (!plan) { box.innerHTML = '<div class="k">مفيش سعر للخطة دي على الوحدة</div>'; $('btnPdf').disabled = true; return; }
    $('btnPdf').disabled = false;

    var instLabel = plan.n ? (plan.freq === 'monthly' ? 'قسط شهري' : 'قسط ربع سنوي') + ' × ' + plan.n : '—';
    var cells = [
      ['سعر الوحدة', fmt(plan.price), 'gold', ''],
      ['المقدم ' + plan.downPct + '%', fmt(plan.down), '', ''],
      ['بعد 3 شهور ' + plan.secondPct + '%', plan.secondPct ? fmt(plan.second) : '—', '', ''],
      [instLabel, plan.per ? fmt(plan.per) : '—', '', ''],
      ['المعادل الشهري', fmt(plan.monthly), '', ''],
      ['الإجمالي', fmt(plan.total), '', 'تم التحقق: يساوي سعر الوحدة']
    ];
    box.innerHTML = cells.map(function (c) {
      return '<div><div class="k">' + esc(c[0]) + '</div><div class="v ' + c[2] + '">' + esc(c[1]) +
             (c[3] ? '<small>' + esc(c[3]) + '</small>' : '') + '</div></div>';
    }).join('');

    /* preview */
    var rows = plan.rows;
    var head = '<tr><th>#</th><th>الاستحقاق</th><th>البيان</th><th>المبلغ</th></tr>';
    var body = '';
    var show = rows.slice(0, 5);
    show.forEach(function (r) {
      var label = r.kind === 'down' ? 'مقدم' : r.kind === 'second' ? 'دفعة بعد 3 شهور' : (r.labelAr || '');
      body += '<tr><td>' + (r.kind === 'inst' ? r.no : (r.kind === 'down' ? 'DP' : '2nd')) + '</td>' +
              '<td>' + PLANS.fmtDateShort(r.date) + '</td>' +
              '<td>' + esc(label) + '</td>' +
              '<td class="num">' + fmt(r.amount) + '</td></tr>';
    });
    if (rows.length > 6) {
      body += '<tr><td colspan="4" style="text-align:center;color:#8a8272">…</td></tr>';
      var last = rows[rows.length - 1];
      body += '<tr><td>' + (last.no || '') + '</td><td>' + PLANS.fmtDateShort(last.date) + '</td>' +
              '<td>' + esc(last.labelAr || '') + '</td><td class="num">' + fmt(last.amount) + '</td></tr>';
    }
    body += '<tr class="total"><td colspan="3">إجمالي التعاقد</td><td class="num">' + fmt(plan.total) + '</td></tr>';
    $('previewTable').innerHTML = head + body;
    $('previewNote').textContent = plan.rows.length + ' سطر · PDF بيطلع الجدول كامل';
  }

  /* ---------- التصدير ---------- */
  async function buildPdf() {
    var plan = currentPlan();
    if (!plan) return null;
    var p = state.selected.project, u = state.selected.unit;
    if (plan.planKey && plan.planKey !== 'custom' && !PLANS.planAllowed(p.id, plan.planKey)) return null;

    var planPages = [];
    var matches = (window.PlanMatch ? PlanMatch.forUnit(p.id, u) : []);
    for (var i = 0; i < matches.length; i++) {
      var m = matches[i];
      var uri = await loadPlanImage(m);
      if (!uri) continue;
      var asset = imageAsset(uri);
      planPages.push({
        bytes: asset.bytes, w: asset.w, h: asset.h,
        title: m.floor + ' Floor Plan · ' + (m.label || ''),
        caption: 'Developer\'s drawing, shown as supplied · ' + m.floor + ' floor · ' + fmt(m.area) + ' m²'
      });
    }

    var doc = {
      project: p,
      unit: u,
      plan: plan,
      planName: plan.name,
      planNote: plan.note,
      date: new Date(),
      dataDate: INV.generated ? PLANS.fmtDate(new Date(INV.generated + 'T00:00:00')) : '',
      showCode: state.showCode,
      hero: imageAsset(heroFor(p, u)),
      logo: imageAsset(LOGO),
      qr: imageAsset(IMAGES['qr-whatsapp']),
      masterPlan: masterPlanFor(p, u),
      plans: planPages
    };
    return OfferPDF.build(doc, measure);
  }

  function fileName() {
    var p = state.selected.project, u = state.selected.unit;
    return 'Offer-' + slug(p.name) + '-' + slug(u.code) + '-' + (state.planId === 'custom' ? 'custom' : state.planId) + '.pdf';
  }

  async function download() {
    var btn = $('btnPdf');
    var old = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = 'بيجهّز الملف…'; }
    var bytes = null;
    try { bytes = await buildPdf(); } catch (e) { bytes = null; }
    if (btn) { btn.disabled = false; btn.textContent = old; }
    if (!bytes) { if ($('pdfHint')) $('pdfHint').textContent = 'مش قادر أطلع الملف للوحدة دي.'; return; }
    var blob = new Blob([bytes], { type: 'application/pdf' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = fileName();
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  async function preview() {
    var bytes = await buildPdf();
    if (!bytes) return;
    var blob = new Blob([bytes], { type: 'application/pdf' });
    var url = URL.createObjectURL(blob);
    window.open(url, '_blank');
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }

  /* ---------- ربط الأحداث ---------- */
  function bind() {
    var t = null;
    $('codeSearch').addEventListener('input', function (e) {
      var v = e.target.value;
      clearTimeout(t);
      t = setTimeout(function () { doCodeSearch(v); }, 120);
    });
    $('codeSearch').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        var first = $('searchResults').querySelector('.row');
        if (first) first.click();
      }
      if (e.key === 'Escape') { $('searchResults').hidden = true; }
    });

    $('projectFilter').addEventListener('change', function (e) {
      state.projectId = e.target.value;
      state.floor = ''; state.view = ''; state.type = '';
      refreshFilterOptions();
      renderList();
    });
    $('statusFilter').addEventListener('change', function (e) { state.status = e.target.value; renderList(); });
    $('areaMin').addEventListener('input', function (e) { state.areaMin = e.target.value === '' ? null : +e.target.value; renderList(); });
    $('areaMax').addEventListener('input', function (e) { state.areaMax = e.target.value === '' ? null : +e.target.value; renderList(); });
    $('floorFilter').addEventListener('change', function (e) { state.floor = e.target.value; renderList(); });
    $('viewFilter').addEventListener('change', function (e) { state.view = e.target.value; renderList(); });
    $('typeFilter').addEventListener('change', function (e) { state.type = e.target.value; renderList(); });

    $('btnClear').addEventListener('click', function () {
      state.areaMin = state.areaMax = null; state.floor = state.view = state.type = '';
      state.status = 'Available';
      $('areaMin').value = ''; $('areaMax').value = '';
      $('statusFilter').value = 'Available';
      refreshFilterOptions(); renderList();
    });

    ['cDown', 'cSecond', 'cYears', 'cFreq', 'cBase'].forEach(function (id) {
      $(id).addEventListener('input', function () { renderMath(); });
      $(id).addEventListener('change', function () { renderMath(); });
    });

    $('contractDate').addEventListener('change', function (e) {
      var v = e.target.value;
      state.contractDate = v ? new Date(v + 'T00:00:00') : new Date();
      renderMath();
    });

    $('optCode').addEventListener('change', function (e) { state.showCode = e.target.checked; });

    $('btnPdf').addEventListener('click', function () { download(); });
    $('btnPreview').addEventListener('click', function () { preview(); });
  }

  /* ---------- إقلاع ---------- */
  function init() {
    if (!INV || !INV.projects || !INV.projects.length) {
      document.body.insertAdjacentHTML('afterbegin',
        '<div style="padding:20px;background:#fff3cd;color:#663c00">ملف البيانات data/inventory.js مش موجود أو فاضي.</div>');
      return;
    }
    if (LOGO) $('brandLogo').src = LOGO;
    $('dataStamp').textContent = 'البيانات: ' + (INV.generated || '') + ' · ' +
      INV.projects.reduce(function (n, p) { return n + p.units.length; }, 0) + ' وحدة';

    var first = INV.projects.filter(function (p) {
      return p.units.some(function (u) { return u.status === 'Available'; });
    })[0] || INV.projects[0];
    state.projectId = first.id;

    var today = new Date();
    $('contractDate').value = today.toISOString().slice(0, 10);
    state.contractDate = new Date($('contractDate').value + 'T00:00:00');

    renderProjects();
    refreshFilterOptions();
    renderList();
    bind();
  }

  document.addEventListener('DOMContentLoaded', init);
  if (document.readyState !== 'loading') init();

  window.OFFER_APP = {
    state: state,
    selectByCode: function (code) {
      var found = null;
      allUnits().forEach(function (r) { if (!found && norm(r.unit.code) === norm(code)) found = r; });
      if (!found) return null;
      state.projectId = found.project.id;
      refreshFilterOptions(); renderList(); selectUnit(found.project, found.unit);
      return found.unit;
    },
    setPlan: function (id) { state.planId = id; renderUnit(); renderPlans(); renderMath(); },
    setCustom: function (cfg) {
      state.custom = Object.assign({}, state.custom, cfg || {});
      state.planId = 'custom';
      renderUnit(); renderPlans(); renderMath();
    },
    buildPdf: buildPdf
  };
})();
