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
    sort: 'area',          /* area | price-asc | price-desc | code */
    premium: false,        /* كوشير = Co-Share: فلتر الوحدات اللي ليها أسهم — اختياري، مش بيغيّر القايمة الافتراضية */
    query: '',
    selected: null,        // {project, unit}
    multi: [],             // عرض مجمّع: [{project, unit}] — وحدات من مشروع واحد
    planStates: {},        // مفتاح الخطة -> { on, price, down, second, per, monthly, touched }
    contractDate: new Date(),
    showCode: false,
    showSchedules: false,   /* جداول الأقساط الكاملة: اختيارية، والأوفر الافتراضي ست صفحات */
    theme: 'light',        /* ستايل ملف الأوفر: أبيض (الافتراضي) أو أسود وذهبي */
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
  /* كود الوحدة يتكتب LTR معزول — صفحة عربي كانت بتقلب 16/B-86 لـ B-86/16 */
  function codeHTML(c) { return '<bdi dir="ltr" style="unicode-bidi:isolate">' + esc(c) + '</bdi>'; }
  function setCodeText(el, c) {
    if (!el) return;
    el.textContent = c;
    el.setAttribute('dir', 'ltr');
    el.style.unicodeBidi = 'isolate';
    el.style.display = 'inline-block';
  }
  var fmt = PLANS.fmt;

  function projectById(id) {
    for (var i = 0; i < INV.projects.length; i++) if (INV.projects[i].id === id) return INV.projects[i];
    return null;
  }

  function allowedKeys(project, unit) {
    /* الأعمدة المعروضة في كل المشاريع: 15 سنة، 10 سنين، كاش (و7 سنين لإزدان لأنها خطتها الوحيدة) */
    return ['y15', 'y10', 'y7', 'cash'].filter(function (k) {
      if (!PLANS.planAllowed(project.id, k)) return false;
      if (k === 'cash') return true;          // الكاش بيتحسب من نسبة الشيت، وممكن يتكتب بيده
      return !!unit.prices[k];
    });
  }

  function unitPrice(u) {
    var order = ['y15', 'y10', 'y7', 'cash'];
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
    if (project.id === 'taj-tower-2-admin' || project.id === 'taj-tower-2-commercial') {
      var tt = String(unit.type || '').toLowerCase();
      var tf = parseInt(unit.floor, 10);
      if (tt.indexOf('bank') >= 0) return IMAGES['tt2-retail-terraces'];
      if (tt.indexOf('hilton') >= 0) return IMAGES['tt2-retail-corridor'];
      if (tt.indexOf('commercial') >= 0) {
        if (tf >= 50) return IMAGES['tt2-exterior'];         /* أدوار 55 و56: صورة البرج من بره */
        if (tf === 0 || isNaN(tf)) return IMAGES['tt2-retail-corridor'];  /* أرضي: واجهات محلات */
        if (unit.area >= 120) return IMAGES['tt2-foodcourt'];               /* مساحات كبيرة: مطعم/لاونج */
        if (tf <= 3) return IMAGES['tt2-retail-terraces'];
        return IMAGES['tt2-exterior'];
      }
      if (tt.indexOf('clinic') >= 0) return IMAGES['tt2-office-small'];
      if (tt.indexOf('admin') >= 0) {
        if (tf === 7) return IMAGES['tt2-lobby'];            /* أول دور إداري: بنك المصاعد */
        return (unit.area >= 60 ? IMAGES['tt2-office'] : IMAGES['tt2-office-small']);
      }
      return IMAGES['tt2-exterior'];
    }
    return IMAGES[project.id];
  }

  /* رقم المبنى من كود الوحدة (D4/33 B-12 → 33) */
  function buildingNo(projectId, code) {
    var c = String(code || '').trim();
    var m = /^D4\/(\d+)\s/.exec(c);
    if (m) return m[1];
    var m2 = /^(\d+)\s*\//.exec(c);
    return m2 ? m2[1] : null;
  }

  /* الماستر بلان + علامة المبنى — بس لو المكان متسجل ومتأكد منه */
  function masterPlanFor(project, unit) {
    var set = (window.TAJ_CUTPLANS && window.TAJ_CUTPLANS.projects) ? window.TAJ_CUTPLANS.projects[project.id] : null;
    if (!set || !set.masterPlan) return null;
    var mp = set.masterPlan;

    /* خريطة الموقع: الصورة زي ما هي، من غير أي علامة — اللوجو/الليبل بتاع المطوّر هو اللي بيعرّف البرج */
    if (mp.plain) {
      var mapAsset = imageAsset(IMAGES[mp.img]);
      if (!mapAsset) return null;
      var plainOut = { bytes: mapAsset.bytes, w: mapAsset.w, h: mapAsset.h, plain: true,
                       label: project.name, caption: mp.caption || '' };
      if (mp.extraImg && IMAGES[mp.extraImg]) {
        var extraAsset = imageAsset(IMAGES[mp.extraImg]);
        if (extraAsset) plainOut.extra = { bytes: extraAsset.bytes, w: extraAsset.w, h: extraAsset.h,
                                           caption: mp.extraCaption || '' };
      }
      return plainOut;
    }

    var b = buildingNo(project.id, unit.code);
    var mk = b && mp.markers ? mp.markers[b] : null;
    var asset = imageAsset(IMAGES[mp.img]);
    if (!asset) return null;

    /* المبنى مش متعلّم على الخطة: الصفحة بتطلع برضه، والمبنى مكتوب باسمه
       من غير دايرة. دايرة على مبنى غلط أسوأ من مفيش دايرة. */
    if (!mk) {
      return { bytes: asset.bytes, w: asset.w, h: asset.h, building: b,
               label: b ? ('Building ' + b) : project.name,
               noRing: true };
    }
    var out = { bytes: asset.bytes, w: asset.w, h: asset.h, mx: mk.x, my: mk.y, building: b, pos: mk.pos || null, code: unit.code, label: 'Building ' + b };
    if (mk.zoomImg && IMAGES[mk.zoomImg]) {
      var z = imageAsset(IMAGES[mk.zoomImg]);
      if (z) out.zoom = { bytes: z.bytes, w: z.w, h: z.h, mx: mk.zoomX, my: mk.zoomY };
      out.box = mk.box || null;
    }
    return out;
  }


  /* ---------- مكان الوحدة على الخطة ---------- */
  var POS_KEY = 'taj-misr-offer-positions-v1';
  var PROJPLAN_KEY = 'taj-misr-project-plans-v1';

  function readStore(key) {
    try { return JSON.parse(window.localStorage.getItem(key) || '{}') || {}; } catch (e) { return {}; }
  }
  function writeStore(key, val) {
    try { window.localStorage.setItem(key, JSON.stringify(val)); return true; } catch (e) { return false; }
  }
  function posKey(project, unit) { return project.id + '|' + unit.code; }
  function getPos(project, unit) {
    var all = readStore(POS_KEY), p = all[posKey(project, unit)];
    return (p && typeof p.x === 'number' && typeof p.y === 'number') ? p : null;
  }
  function setPos(project, unit, val) {
    var all = readStore(POS_KEY);
    if (val) all[posKey(project, unit)] = val; else delete all[posKey(project, unit)];
    return writeStore(POS_KEY, all);
  }
  function projectPlan(project) { return readStore(PROJPLAN_KEY)[project.id] || null; }
  function setProjectPlan(project, val) {
    var all = readStore(PROJPLAN_KEY);
    if (val) all[project.id] = val; else delete all[project.id];
    return writeStore(PROJPLAN_KEY, all);
  }
  /* خطة الوحدة اللي المستخدم بيرفعها: بتاخد مكان خطة الوحدة الجاهزة في الأوفر */
  var UNITPLAN_KEY = 'taj-misr-unit-plans-v1';
  function unitPlan(project, unit) {
    if (!project || !unit) return null;
    return readStore(UNITPLAN_KEY)[posKey(project, unit)] || null;
  }
  function setUnitPlan(project, unit, val) {
    var all = readStore(UNITPLAN_KEY);
    if (val) all[posKey(project, unit)] = val; else delete all[posKey(project, unit)];
    return writeStore(UNITPLAN_KEY, all);
  }

  function cutSet(project) {
    return (window.TAJ_CUTPLANS && window.TAJ_CUTPLANS.projects) ? window.TAJ_CUTPLANS.projects[project.id] : null;
  }

  /* الخطة اللي بنحدد عليها: بلاطة الدور لو موجودة، وإلا خريطة المشروع اللي اتضافت */
  function placePlanFor(project, unit) {
    var set = cutSet(project);
    if (set) {
      var bands = (window.PlanMatch ? PlanMatch.bandFor(project.id, unit) : []);
      if (bands.length) {
        var b = bands[0];
        return { kind: 'plate', id: b.id, band: b, file: b.file, title: b.title || 'Floor plate' };
      }
    }
    var custom = projectPlan(project);
    if (custom) return { kind: 'custom', id: 'custom', uri: custom.uri, w: custom.w, h: custom.h, title: custom.name || 'Project plan' };
    return null;
  }

  /* اللي الملف هيعرضه فعلاً للوحدة دي — نفس اللي بيتبني في الـPDF */
  function offerPagesSummary(project, unit) {
    var bits = [];
    var mp = masterPlanFor(project, unit);
    var b = buildingNo(project.id, unit.code);
    if (mp && mp.plain) {
      bits.push('خريطة المشروع');
    } else if (mp && mp.noRing) {
      bits.push('خريطة الموقع وفيها اسم المبنى ' + (b || '') + ' من غير دايرة (مكانه على الخريطة لسه مش متأكد)');
    } else if (mp) {
      bits.push('خريطة الموقع ودايرة على المبنى ' + (b || ''));
    }
    var ms = (window.PlanMatch ? PlanMatch.forUnit(project.id, unit) : []);
    if (ms.length) {
      var lab = ms[0].label && String(ms[0].label).indexOf(ms[0].floor) < 0 ? ms[0].label + ' · ' : '';
      var ar = ms[0].area || unit.area;
      bits.push('خطة الوحدة (' + lab + ms[0].floor + (ar ? ' · ' + fmt(ar) + ' م²' : '') + ')');
    }
    var bands = (window.PlanMatch ? PlanMatch.bandFor(project.id, unit) : []);
    if (bands.length) bits.push('بلاطة الدور');
    return bits.length ? 'الملف فيه: ' + bits.join('، ') + '.' : '';
  }

  function placeMessage(project, unit) {
    var set = cutSet(project);
    if (set && set.bands && set.bands.length) {
      var r = set.bands.map(function (b) { return b.from + ' – ' + b.to; }).join(' · ');
      return 'مفيش بلانة للدور ده. البلانات الموجودة للمشروع: ' + r + '.';
    }
    if (set && set.plans && set.plans.length) {
      return 'رسمات المشروع ده للوحدة نفسها، مفيش خريطة تحدد عليها.';
    }
    return 'مفيش خريطة للمشروع ده لسه. ضيف خريطة المشروع من الزرار اللي تحت، وبعدها اضغط على مكان الوحدة مرة واحدة وهتفضل محفوظة.';
  }

  function renderUnitPlanCard() {
    var btn = $('btnUnitPlanAdd'), clr = $('btnUnitPlanClear'), prev = $('unitPlanPrev'), hint = $('unitPlanHint');
    if (!btn) return;
    var sel = state.selected;
    if (!sel) { if (clr) clr.hidden = true; if (prev) { prev.hidden = true; prev.removeAttribute('src'); } return; }
    var up = unitPlan(sel.project, sel.unit);
    btn.textContent = up ? 'غيّر خطة الوحدة' : 'أضف خطة الوحدة';
    if (clr) clr.hidden = !up;
    if (prev) {
      if (up) { prev.src = up.uri; prev.hidden = false; } else { prev.removeAttribute('src'); prev.hidden = true; }
    }
    if (hint) {
      hint.textContent = up
        ? 'خطة الوحدة اللي رفعتها هي اللي هتطلع في الأوفر مكان الخطة الجاهزة.'
        : 'ارفع صورة خطة الوحدة وهتاخد مكان الخطة الجاهزة في الأوفر. لو مرفعتش، الخطة الجاهزة بتطلع زي ما هي.';
      hint.className = up ? 'hint plan-ok' : 'hint';
    }
  }

  async function renderPlaceCard() {
    renderUnitPlanCard();
    var wrap = $('placeWrap'), img = $('placeImg'), mark = $('placeMark'), tag = $('placeMarkTag');
    if (!wrap || !img) return;
    var sel = state.selected;
    if (!sel) { wrap.hidden = true; return; }
    var p = sel.project, u = sel.unit;
    var plan = placePlanFor(p, u);
    state.placePlan = plan;

    var hint = $('placeHint'), st = $('placeState');
    var addBtn = $('btnPlaceAdd'), clrBtn = $('btnPlaceClear');

    if (!plan) {
      wrap.hidden = true;
      img.removeAttribute('src');
      var sum = offerPagesSummary(p, u);
      if (st) st.textContent = sum ? 'الصفحات اللي هتطلع' : 'مفيش خطة';
      if (hint) {
        hint.textContent = sum
          ? sum + ' مفيش خريطة تحدد عليها في اللوحة، وتقدر تضيفها من الزرار لو حبيت.'
          : placeMessage(p, u);
        hint.className = sum ? 'hint plan-ok' : 'hint plan-no';
      }
      if (addBtn) { addBtn.hidden = false; addBtn.textContent = projectPlan(p) ? 'غيّر خريطة المشروع' : 'أضف خريطة المشروع'; }
      if (clrBtn) clrBtn.hidden = true;
      return;
    }

    var uri = plan.uri || await loadPlanImage(plan.band || plan);
    if (!uri) {
      wrap.hidden = true;
      if (st) st.textContent = 'مفيش خطة';
      if (hint) { hint.textContent = 'صورة الخطة مش موجودة في الملف.'; hint.className = 'hint plan-no'; }
      return;
    }
    img.src = uri;
    wrap.hidden = false;
    if (addBtn) { addBtn.hidden = plan.kind !== 'custom'; addBtn.textContent = 'غيّر خريطة المشروع'; }

    var pos = getPos(p, u);
    var marked = !!(pos && pos.plan === plan.id);
    if (marked) {
      mark.hidden = false;
      mark.style.left = (pos.x * 100) + '%';
      mark.style.top = (pos.y * 100) + '%';
      if (tag) setCodeText(tag, u.code);
      if (st) st.textContent = 'العلامة متسجلة';
      if (hint) { hint.textContent = 'العلامة محفوظة للوحدة دي وهتطلع في كل أوفر. دوس على أي مكان تاني على الخطة لو عايز تنقلها.'; hint.className = 'hint plan-ok'; }
      if (clrBtn) clrBtn.hidden = false;
    } else {
      mark.hidden = true;
      if (st) st.textContent = 'العلامة مش متحددة';
      if (hint) { hint.textContent = 'اضغط على مكان الوحدة على الخطة — هتتحفظ على طول وتفضل مع كل أوفر للوحدة دي.'; hint.className = 'hint'; }
      if (clrBtn) clrBtn.hidden = true;
    }
  }

  function placeAt(ev) {
    var sel = state.selected, plan = state.placePlan;
    if (!sel || !plan) return;
    var wrap = $('placeWrap');
    var r = wrap.getBoundingClientRect();
    var x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
    if (x < 0 || x > 1 || y < 0 || y > 1) return;
    setPos(sel.project, sel.unit, {
      x: Math.round(x * 10000) / 10000, y: Math.round(y * 10000) / 10000,
      plan: plan.id, at: new Date().toISOString()
    });
    renderPlaceCard();
    renderUnit();
  }

  function exportPositions() {
    var all = readStore(POS_KEY);
    var body = JSON.stringify({ savedAt: new Date().toISOString(), positions: all }, null, 1);
    var blob = new Blob([body], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = 'unit-positions.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function readImageFile(file) {
    return new Promise(function (resolve) {
      var fr = new FileReader();
      fr.onload = function () {
        var im = new Image();
        im.onload = function () {
          resolve({ uri: fr.result, w: im.naturalWidth, h: im.naturalHeight, name: file.name });
        };
        im.onerror = function () { resolve(null); };
        im.src = fr.result;
      };
      fr.onerror = function () { resolve(null); };
      fr.readAsDataURL(file);
    });
  }

  /* تحميل صورة الخطة وقت الحاجة بس (الملف بيتحمّل مرة واحدة) */
  function loadPlanImage(plan) {
    return new Promise(function (resolve) {
      var cache = window.TAJ_PLAN_IMG || {};
      var key = plan.img || plan.id;
      if (cache[key]) return resolve(cache[key]);
      var sc = document.createElement('script');
      sc.src = plan.file;
      sc.onload = function () {
        var c = window.TAJ_PLAN_IMG || {};
        resolve(c[key] || null);
      };
      sc.onerror = function () { resolve(null); };
      document.head.appendChild(sc);
    });
  }

  /* ---------- صورة الغلاف في الثيم الغامق: قص + تعتيم + لوجو أبيض ---------- */
  function loadImage(uri) {
    return new Promise(function (res) {
      var im = new Image();
      im.onload = function () { res(im); };
      im.onerror = function () { res(null); };
      im.src = uri;
    });
  }

  function whiteLogoCanvas(lg, w) {
    var lw = Math.round(w), lh = Math.round(lw * lg.naturalHeight / lg.naturalWidth);
    var c = document.createElement('canvas'); c.width = lw; c.height = lh;
    var g = c.getContext('2d');
    g.drawImage(lg, 0, 0, lw, lh);
    var id = g.getImageData(0, 0, lw, lh), px = id.data;
    for (var i = 0; i < px.length; i += 4) {
      var lum = px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114;
      px[i] = 255; px[i + 1] = 255; px[i + 2] = 255;
      px[i + 3] = Math.max(0, Math.min(255, Math.round((255 - lum) * 1.7)));
    }
    g.putImageData(id, 0, 0);
    return c;
  }

  async function logoAsset(theme) {
    var plain = imageAsset(LOGO);
    if (!plain || theme !== 'dark') return plain;
    try {
      var lg = await loadImage(LOGO);
      if (!lg) return plain;
      var lc = whiteLogoCanvas(lg, 470);
      var c = document.createElement('canvas');
      c.width = lc.width; c.height = lc.height;
      var g = c.getContext('2d');
      g.fillStyle = '#0E0D0B'; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(lc, 0, 0);
      var a = imageAsset(c.toDataURL('image/jpeg', 0.92));
      a.chip = false;
      return a;
    } catch (e) { return plain; }
  }

  async function heroAsset(uri, theme, planCount) {
    var plain = imageAsset(uri);
    if (!plain || theme !== 'dark') return plain;
    try {
      var im = await loadImage(uri);
      if (!im) return plain;
      var heroH = 320;                      /* شريط الصورة تحت صفحة 1، لآخر الصفحة */
      var aspect = 595.28 / heroH;
      var sh = im.naturalHeight, sw = Math.round(sh * aspect);
      if (sw > im.naturalWidth) { sw = im.naturalWidth; sh = Math.round(sw / aspect); }
      var sx = Math.round((im.naturalWidth - sw) / 2), sy = Math.round((im.naturalHeight - sh) / 2);

      var c = document.createElement('canvas'); c.width = sw; c.height = sh;
      var g = c.getContext('2d');
      g.drawImage(im, sx, sy, sw, sh, 0, 0, sw, sh);

      /* تعتيم من تحت (عشان العنوان) ومن فوق (عشان اللوجو الأبيض) */
      var grad = g.createLinearGradient(0, sh * 0.28, 0, sh);
      grad.addColorStop(0, 'rgba(14,13,11,0)');
      grad.addColorStop(0.55, 'rgba(14,13,11,0.66)');
      grad.addColorStop(1, 'rgba(14,13,11,0.97)');
      g.fillStyle = grad; g.fillRect(0, 0, sw, sh);
      var top = g.createLinearGradient(0, 0, 0, sh * 0.46);
      top.addColorStop(0, 'rgba(14,13,11,0.72)');
      top.addColorStop(1, 'rgba(14,13,11,0)');
      g.fillStyle = top; g.fillRect(0, 0, sw, Math.round(sh * 0.46));

      /* الصورة تحت الصفحة، فمش محتاجة تعتيم تحت: بس تلاشي بسيط من فوق عشان تندمج */
      var fade = g.createLinearGradient(0, 0, 0, sh * 0.18);
      fade.addColorStop(0, 'rgba(14,13,11,0.85)');
      fade.addColorStop(1, 'rgba(14,13,11,0)');
      g.fillStyle = fade; g.fillRect(0, 0, sw, Math.round(sh * 0.18));
      return imageAsset(c.toDataURL('image/jpeg', 0.9));
    } catch (e) { return plain; }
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

  /* كوشير = Co-Share: الوحدات اللي ليها أسهم (٥٠٪ / ٣٣٪) — الأرخص، مش الأغلى.
     الوحدة بتتحسب Co-Share من الشيت، وبتظهر بس لما سهمها نفسه متاح. */
  var PREMIUM_WORDS = ['كوشير', 'كوتشير', 'كوشيرة', 'koshir', 'kosher', 'kocher', 'coshare', 'co share', 'premium'];

  function isPremiumQuery(q) {
    return PREMIUM_WORDS.indexOf(norm(q)) >= 0;
  }

  function isCoShare(u) { return !!(u && u.cs); }

  function coShareList() {
    var p = projectById(state.projectId);
    if (!p) return [];
    return p.units.filter(matches).filter(isCoShare);
  }

  function setPremium(on) {
    state.premium = !!on;
    var b = $('btnKoshir');
    if (b) { b.classList.toggle('on', state.premium); b.setAttribute('aria-pressed', state.premium ? 'true' : 'false'); b.title = 'وحدات Co-Share (الأسهم)'; }
    if (state.premium) { state.sort = 'price-asc'; if ($('sortFilter')) $('sortFilter').value = 'price-asc'; }
    renderList();
    /* الشريحة بتتطبع تحت الفلاتر، فبنوديه عليها عشان يشوف إن الفلتر اشتغل */
    if (state.premium) {
      var band = $('koshirBand');
      if (band && band.scrollIntoView) setTimeout(function () { band.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 60);
    }
  }

  function sortList(list) {
    var mode = state.sort || 'area';
    return list.sort(function (a, b) {
      var pa = unitPrice(a), pb = unitPrice(b);
      if (mode === 'price-asc') {
        return ((pa == null ? Infinity : pa) - (pb == null ? Infinity : pb)) || String(a.code).localeCompare(String(b.code));
      }
      if (mode === 'price-desc') {
        return ((pb == null ? -1 : pb) - (pa == null ? -1 : pa)) || String(a.code).localeCompare(String(b.code));
      }
      if (mode === 'code') {
        return String(a.code).localeCompare(String(b.code), 'en', { numeric: true });
      }
      return (a.area || 0) - (b.area || 0) || String(a.code).localeCompare(String(b.code), 'en', { numeric: true });
    });
  }

  function filtered() {
    var p = projectById(state.projectId);
    if (!p) return [];
    var list = p.units.filter(matches);
    if (state.premium) list = list.filter(isCoShare);
    return sortList(list);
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
    if ($('projectFilter')) $('projectFilter').value = state.projectId;
    fillSelect($('floorFilter'), floorOrder);
    fillSelect($('viewFilter'), Object.keys(views).sort());

    /* نوع الوحدة: بنقراه من عمود النوع في تاب المشروع.
       مشروع مالوش عمود نوع = مفيش فلتر نوع. مشروع بنوع واحد = الفلتر مقفول وبنقول السبب. */
    var typeVals = Object.keys(types).sort();
    var tf = $('typeFilter'), tfield = $('typeField'), tnote = $('typeNote');
    if (tf) fillSelect(tf, typeVals);
    if (tfield) tfield.hidden = typeVals.length === 0;
    if (tf) {
      tf.disabled = typeVals.length < 2;
      if (typeVals.length < 2) { tf.value = typeVals.length ? typeVals[0] : ''; state.type = ''; }
    }
    if (tnote) {
      if (typeVals.length === 1) { tnote.textContent = 'المشروع ده نوع واحد (' + typeVals[0] + ') — مفيش تنويع تختار منه.'; tnote.hidden = false; }
      else if (!typeVals.length) { tnote.textContent = ''; tnote.hidden = true; }
      else { tnote.textContent = ''; tnote.hidden = true; }
    }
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

  function renderKoshirBand() {
    var band = $('koshirBand');
    if (!band) return;
    if (!state.premium) { band.hidden = true; band.innerHTML = ''; return; }
    var p = projectById(state.projectId);
    var all = p ? p.units.filter(isCoShare) : [];
    band.hidden = false;
    if (!all.length) {
      band.innerHTML = '<span class="kb-text"><b>كوشير</b> · مفيش وحدات Co-Share في المشروع ده.</span>' +
        '<button type="button" class="link" id="koshirOff">شيلها</button>';
    } else if (!coShareList().length) {
      band.innerHTML = '<span class="kb-text"><b>كوشير</b> · فيه ' + all.length + ' وحدة Co-Share في المشروع، بس مفيش ولا واحدة مطابقة للفلاتر الحالية (الحالة أو النوع أو المساحة).</span>' +
        '<button type="button" class="link" id="koshirOff">شيلها</button>';
    } else {
      var n = coShareList().length;
      band.innerHTML = '<span class="kb-text"><b>كوشير</b> · وحدات Co-Share بس (' + n + ' وحدة) · الأرخص الأول</span>' +
        '<button type="button" class="link" id="koshirOff">شيلها</button>';
    }
    var off = $('koshirOff');
    if (off) off.addEventListener('click', function () { setPremium(false); });
  }

  function renderList() {
    var list = filtered();
    var ul = $('unitList');
    var shown = list.slice(0, state.listLimit);
    $('listCount').textContent = list.length + ' وحدة مطابقة';
    renderKoshirBand();
    ul.innerHTML = shown.map(function (u, i) {
      var price = unitPrice(u);
      var sub = [u.area ? fmt(u.area) + ' م²' : '', u.floor ? 'دور ' + u.floor : '', u.view || '', u.type || '']
        .filter(Boolean).join(' · ');
      var cls = [];
      if (state.selected && state.selected.unit === u) cls.push('sel');
      var inb = inMulti(u);
      if (inb) cls.push('inbundle');
      var sel = cls.length ? ' class="' + cls.join(' ') + '"' : '';
      return '<li data-i="' + i + '"' + sel + '>' +
             '<span class="l1">' + codeHTML(u.code) + '</span>' +
             '<span class="price">' + (price ? fmt(price) : '—') + '</span>' +
             '<span class="l2">' + esc(sub) + '</span>' +
             '<span class="st-wrap"><span class="st">' + esc(u.status) + '</span>' + addBtnHTML('' + i, inb) + '</span>' +
             '</li>';
    }).join('') || '<li class="list-more">مفيش وحدات مطابقة للفلاتر دي</li>';

    if (list.length > shown.length) {
      ul.insertAdjacentHTML('beforeend', '<li class="list-more">معروض ' + shown.length + ' من ' + list.length + ' — ضيّق الفلاتر أكتر</li>');
    }

    /* الوحدة المختارة تفضل ظاهرة حتى لو مكانها بعد أول ٢٠٠ صف */
    if (state.selected) {
      var su = state.selected.unit;
      var inside = shown.some(function (x) { return x === su; });
      if (!inside) {
        var sp = unitPrice(su);
        var ssub = [su.area ? fmt(su.area) + ' م²' : '', su.floor ? 'دور ' + su.floor : '', su.view || '', su.type || '']
          .filter(Boolean).join(' · ');
        ul.insertAdjacentHTML('afterbegin',
          '<li class="sel pinned' + (inMulti(su) ? ' inbundle' : '') + '"><span class="l1">' + codeHTML(su.code) + '</span>' +
          '<span class="price">' + (sp ? fmt(sp) : '—') + '</span>' +
          '<span class="l2">' + esc(ssub) + '</span>' +
          '<span class="st-wrap"><span class="st">' + esc(su.status) + '</span>' + addBtnHTML('pin', inMulti(su)) + '</span></li>');
      }
    }

    Array.prototype.forEach.call(ul.querySelectorAll('li[data-i]'), function (li) {
      li.addEventListener('click', function () {
        var u = shown[+li.getAttribute('data-i')];
        selectUnit(projectById(state.projectId), u);
      });
    });

    /* زر + على كل صف: يضيف الوحدة للعرض المجمّع من غير ما يختارها */
    Array.prototype.forEach.call(ul.querySelectorAll('button.addb'), function (b) {
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var k = b.getAttribute('data-add');
        var u2 = k === 'pin' ? (state.selected && state.selected.unit) : shown[+k];
        var p2 = k === 'pin' ? (state.selected && state.selected.project) : projectById(state.projectId);
        multiToggle(p2, u2, b);
      });
    });

    renderMultiBar();
    updateFilterWarn();
  }

  /* الوحدة المفتوحة في الأوفر لو خرجت من الفلاتر: تتعلّم بوضوح، مش تفضل ساكتة */
  function updateFilterWarn() {
    var host = document.querySelector('#offerBody .unit-head');
    if (!host) return;
    var el = document.getElementById('filterWarn');
    var u = state.selected && state.selected.unit;
    if (!u || matches(u)) { if (el) el.hidden = true; return; }
    if (state.warnDismissedFor === u.code + '|' + filterSig()) { if (el) el.hidden = true; return; }
    if (!el) {
      el = document.createElement('div');
      el.id = 'filterWarn';
      el.className = 'filter-warn';
      host.parentNode.insertBefore(el, host.nextSibling);
    }
    el.hidden = false;
    el.innerHTML = '<span>الوحدة المفتوحة <b>' + codeHTML(u.code) + '</b> (' + esc(u.status) +
      ') خارج الفلاتر الحالية — مش ظاهرة في القايمة.</span>' +
      '<button type="button" class="link" id="filterWarnClose">اقفلها</button>';
    var btn = document.getElementById('filterWarnClose');
    if (btn) btn.addEventListener('click', function () {
      /* اقفلها = تقفل التنبيه بس. الوحدة المفتوحة تفضل زي ما هي. */
      state.warnDismissedFor = u.code + '|' + filterSig();
      el.hidden = true;
    });
  }

  function filterSig() {
    return [state.status, state.areaMin, state.areaMax, state.floor, state.view, state.type, state.premium ? 'koshir' : ''].join('~');
  }

  /* ---------- البحث: كود، اسم مشروع، نوع، فيو، حالة، أو كوشير ---------- */
  function searchScore(u, p, nq) {
    var code = norm(u.code);
    if (code === nq) return 0;
    if (code.indexOf(nq) === 0) return 1;
    if (code.indexOf(nq) >= 0) return 2;
    var fields = [u.type, u.view, u.status, p.name];
    var i;
    for (i = 0; i < fields.length; i++) if (norm(fields[i]) === nq) return 3;
    for (i = 0; i < fields.length; i++) { var f = norm(fields[i]); if (f && f.indexOf(nq) >= 0) return 4; }
    return -1;
  }

  function doCodeSearch(q) {
    var box = $('searchResults');
    var nq = norm(q);
    if (!nq) { box.hidden = true; box.innerHTML = ''; return; }
    /* كلمة كوشير في خانة البحث = فلتر الشريحة الغالية، مش بحث كود */
    if (isPremiumQuery(q)) {
      box.hidden = true; box.innerHTML = '';
      var inp0 = $('codeSearch');
      if (inp0) inp0.value = '';
      setPremium(!state.premium);
      return;
    }

    var projHits = [];
    INV.projects.forEach(function (p) { if (norm(p.name).indexOf(nq) >= 0) projHits.push(p); });

    var csOnly = state.premium;

    var hits = [], hidden = 0;
    allUnits().forEach(function (row) {
      var sc = searchScore(row.unit, row.project, nq);
      if (sc < 0) return;
      if (!matches(row.unit)) { hidden++; return; }
      if (csOnly && !isCoShare(row.unit)) return;
      hits.push({ row: row, score: sc });
    });
    hits.sort(function (a, b) {
      return a.score - b.score || String(a.row.unit.code).localeCompare(String(b.row.unit.code), 'en', { numeric: true });
    });
    var total = hits.length;
    hits = hits.slice(0, 20);
    projHits = projHits.slice(0, 3);

    box.hidden = false;
    if (!hits.length && !projHits.length) {
      box.innerHTML = '<div class="none">' + (hidden
        ? 'مفيش نتيجة لـ «' + esc(q) + '» جوه الفلاتر الحالية، وفيه ' + hidden + ' نتيجة خارجها. ' +
          '<button type="button" class="link" id="resClear">امسح الفلاتر</button>'
        : 'مفيش نتيجة لـ «' + esc(q) + '». جرّب كود وحدة، اسم مشروع، نوع (Admin / Clinic)، فيو (Iconic)، أو كلمة كوشير.') + '</div>';
      var rc0 = $('resClear');
      if (rc0) rc0.addEventListener('click', function () { clearFilters(); renderList(); box.hidden = true; $('codeSearch').value = ''; });
      return;
    }

    var html = '';
    if (projHits.length) {
      html += '<div class="res-h">مشاريع</div>';
      html += projHits.map(function (p, i) {
        var avail = p.units.filter(function (u) { return u.status === 'Available'; }).length;
        return '<div class="row pj" data-p="' + i + '">' +
               '<div><div class="code" style="direction:rtl;text-align:right">' + esc(p.name) + '</div>' +
               '<div class="meta">' + avail + ' متاح من ' + p.units.length + (p.location ? ' · ' + esc(p.location) : '') + '</div></div>' +
               '<div class="price" style="font-weight:700;color:#a9853f;font-size:14px">افتح</div></div>';
      }).join('');
    }
    if (hits.length) {
      html += '<div class="res-h">وحدات' + (total > hits.length ? ' — أول ' + hits.length + ' من ' + total : '') + '</div>';
      html += hits.map(function (h, i) {
        var u = h.row.unit, p = h.row.project;
        var price = unitPrice(u);
        var meta = [p.name, u.type, u.view, u.status !== 'Available' ? u.status : ''].filter(Boolean).join(' · ');
        return '<div class="row" data-i="' + i + '">' +
               '<div><div class="code">' + codeHTML(u.code) + '</div>' +
               '<div class="meta">' + esc(meta) + '</div></div>' +
               '<div class="price" style="font-weight:700;color:#a9853f">' + (price ? fmt(price) : '—') + '</div>' +
               '</div>';
      }).join('');
    }
    if (hidden) {
      html += '<div class="none">' + (hits.length ? 'وفيه ' + hidden + ' نتيجة تانية برّه الفلاتر الحالية · ' : '') +
              '<button type="button" class="link" id="resClear">امسح الفلاتر وشوف الكل</button></div>';
    }
    box.innerHTML = html;

    Array.prototype.forEach.call(box.querySelectorAll('.row.pj'), function (row) {
      row.addEventListener('click', function () {
        var p = projHits[+row.getAttribute('data-p')];
        state.projectId = p.id;
        $('projectFilter').value = p.id;
        state.floor = ''; state.view = ''; state.type = '';
        refreshFilterOptions();
        renderList();
        box.hidden = true;
        $('codeSearch').value = '';
      });
    });
    Array.prototype.forEach.call(box.querySelectorAll('.row[data-i]'), function (row) {
      row.addEventListener('click', function () {
        var h = hits[+row.getAttribute('data-i')];
        state.projectId = h.row.project.id;
        $('projectFilter').value = state.projectId;
        refreshFilterOptions();
        renderList();
        selectUnit(h.row.project, h.row.unit);
        box.hidden = true;
        $('codeSearch').value = '';
      });
    });
    var rc = $('resClear');
    if (rc) rc.addEventListener('click', function () { clearFilters(); renderList(); box.hidden = true; $('codeSearch').value = ''; });
  }

  /* ---------- اختيار وحدة ---------- */
  /* اختيار وحدة بيمسح الفلاتر كلها — القايمة ترجع كاملة والوحدة المختارة تبان فيها */
  function clearFilters() {
    state.status = '__all';
    state.areaMin = state.areaMax = null;
    state.floor = state.view = state.type = '';
    state.premium = false;
    var kb = $('btnKoshir');
    if (kb) { kb.classList.remove('on'); kb.setAttribute('aria-pressed', 'false'); }
    if ($('typeFilter')) $('typeFilter').value = '';
    if ($('statusFilter')) $('statusFilter').value = '__all';
    if ($('areaMin')) $('areaMin').value = '';
    if ($('areaMax')) $('areaMax').value = '';
    if ($('floorFilter')) $('floorFilter').value = '';
    if ($('viewFilter')) $('viewFilter').value = '';
    if ($('typeFilter')) $('typeFilter').value = '';
  }

  function selectUnit(project, unit) {
    state.selected = { project: project, unit: unit };
    clearFilters();
    state.planStates = {};
    allowedKeys(project, unit).forEach(function (k) {
      state.planStates[k] = defaultPlanState(project, unit, k);
    });

    $('emptyState').hidden = true;
    $('offerBody').hidden = false;
    document.body.classList.add('sheet-open');
    if ($('sheetTitle')) $('sheetTitle').innerHTML = 'أوفر ' + codeHTML(unit.code);
    renderUnit();
    renderPlaceCard();
    updatePdfHint();
    renderPlanCards();
    renderPreview();
    renderList();
  }

  function renderUnit() {
    var p = state.selected.project, u = state.selected.unit;
    $('uTitle').textContent = p.name;
    var bits = [u.area ? fmt(u.area) + ' م²' : '', u.type || '', u.floor ? 'دور ' + u.floor : '', u.view || '']
      .filter(Boolean).join(' · ');
    $('uSub').innerHTML = 'كود ' + codeHTML(u.code) + (bits ? ' · ' + esc(bits) : '');
    var badge = $('uStatus');
    badge.textContent = u.status;
    badge.className = 'badge' + (u.status === 'Available' ? '' : (u.status === 'Contracted' || u.status === 'Block') ? ' no' : ' off');

    var facts = [
      ['المشروع', p.name],
      ['الموقع', p.location || '—'],
      ['النوع', (u.cs ? 'Co-Share' : (u.type || '—')) + (u.design ? ' · ' + u.design : '')],
      ['المساحة', u.area ? fmt(u.area) + ' م²' : '—'],
      ['الدور', u.floor || u.zone || '—'],
      ['الفيو', u.view || '—'],
      ['كود الوحدة', u.code],
      ['الحالة', u.status]
    ];
    $('uFacts').innerHTML = facts.map(function (f) {
      var v = (f[0] === 'كود الوحدة') ? codeHTML(f[1]) : esc(f[1]);
      return '<div><dt>' + esc(f[0]) + '</dt><dd>' + v + '</dd></div>';
    }).join('');

    var matched = (window.PlanMatch ? PlanMatch.forUnit(p.id, u) : []);
    var band = (window.PlanMatch ? PlanMatch.bandFor(p.id, u) : []);
    var note = $('planNote');
    if (note) {
      if (!matched.length && band.length) {
        var bpos = getPos(p, u);
        var bmarked = !!(bpos && bpos.plan === band[0].id);
        note.textContent = 'بلاطة الدور: ' + band[0].title + ' — هتطلع صفحة في آخر الأوفر، ' +
          (bmarked ? 'والوحدة متعلّمة عليها بعلامة ذهبي.' : 'والوحدة مش متعلّمة عليها لسه — حدد مكانها تحت.');
        note.className = 'hint plan-ok';
      } else if (matched.length) {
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
    if (!keys.length) {
      var note0 = $('planNote');
      if (note0) { note0.textContent = 'مفيش أسعار مسجلة للوحدة دي في الشيت.'; note0.className = 'hint plan-no'; }
    }

    /* خطة ممنوعة على المشروع ده: بنقول السبب صريح بدل ما الخطة تختفي من غير كلام */
    var blockedMap = PLANS.PLAN_BLOCKS[p.id] || {};
    var blockedKeys = Object.keys(blockedMap);
    if (blockedKeys.length) {
      var msg = (p.id === 'dejoya-3' && blockedMap.y10)
        ? 'خطة الـ10 سنين على De Joya 3 متوقفة لحد ما تتأكد شروطها من المطوّر — مش هتطلع في الأوفر.'
        : 'خطط متوقفة على المشروع ده لحد التأكد: ' + blockedKeys.map(function (k) { return PLAN_LABEL_AR[k] || k; }).join(' · ') + ' — مش هتطلع في الأوفر.';
      var nb = $('planNote');
      if (nb) {
        nb.textContent = nb.textContent ? (nb.textContent + ' ' + msg) : msg;
        nb.className = 'hint plan-no';
      }
    }
    syncCardFields();

  }

  /* ---------- حالات الخطط ---------- */
  function r2(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }

  function presetOf(key) {
    return PLANS.PRESETS.filter(function (p) { return p.id === key; })[0];
  }

  /* أول مرة: الأرقام كلها من الشيت (والكاش من نسبة الشيت) */
  function defaultPlanState(project, unit, key) {
    var st = { key: key, on: true, touched: {}, contractDate: isoDate(state.contractDate) };
    if (key === 'cash') {
      var q = PLANS.cashQuote(project.id, unit);
      st.price = q ? q.price : 0;
      st.down = st.price; st.second = 0; st.per = 0; st.monthly = 0;
      st.cashDiscount = q ? q.discount : null;
      st.cashBase = q ? (q.baseKey === 'y10' ? '10-year' : '15-year') : null;
      st.noSheet = !q;
      st.on = !!q;                       // مفيش أساس للسعر: مبيتحسبش غير لما يكتبه بيده
      st.freq = 'none'; st.years = 0; st.n = 0;
      st.downPct = 100; st.secondPct = 0;
      return st;
    }
    var preset = presetOf(key);
    var price = unit.prices[preset.priceKey] || 0;
    st.price = price;
    st.noSheet = !(price > 0);
    if (st.noSheet) { st.on = false; price = 0; }   // مفيش سعر في الشيت: مبيتحسبش غير لما يكتبه بيده
    st.downPct = preset.down; st.secondPct = preset.second;
    st.freq = preset.freq; st.years = preset.years;
    st.n = preset.years * (preset.freq === 'monthly' ? 12 : 4);
    st.down = r2(price * preset.down / 100);
    st.second = r2(price * preset.second / 100);
    var rest = Math.max(0, r2(price - st.down - st.second));
    st.per = st.n ? r2(rest / st.n) : 0;
    st.monthly = r2(st.per / 3);
    return st;
  }

  /* ---------- الدفعات: بيد المستخدم ---------- */
  function isoDate(d) {
    var x = (d instanceof Date) ? d : new Date();
    return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
  }
  function parseISO(s) { return s ? new Date(String(s) + 'T00:00:00') : new Date(); }
  function planDate(st) { return st.contractDate ? parseISO(st.contractDate) : state.contractDate; }

  /* الدفعات اللي بتتعرض دلوقتي: اللي عدّلها بيده، أو المحسوبة من النسب */
  function planRowsNow(st) {
    if (st.rows && st.rows.length) return st.rows;
    var b = buildPlan(state.selected.project, state.selected.unit, st);
    return (b.rows || []).map(function (r) {
      return { kind: r.kind, date: isoDate(r.date), amount: r.amount };
    });
  }

  function rowCount(st) { return planRowsNow(st).length; }

  /* رجوع لحساب الخطة بالنسب والأعداد، من غير ما يلمس أرقام الشيت */
  function regenRows(key) {
    var st = state.planStates[key];
    if (!st) return;
    st.rows = null;
    delete st.touched.rows;
    renderPlanCards(); renderPreview();
  }

  function resetPlanState(key) {
    var p = state.selected.project, u = state.selected.unit;
    var keep = state.planStates[key] ? state.planStates[key].on : true;
    state.planStates[key] = defaultPlanState(p, u, key);
    state.planStates[key].on = keep;
    renderPlanCards(); renderPreview();
  }

  /* أي تعديل بيده بيعيد حساب اللي بعده، إلا اللي هو عدّله بنفسه */
  function editPlan(key, field, value) {
    var st = state.planStates[key];
    if (!st) return;
    if (field === 'contractDate') {
      st.contractDate = String(value || '');
      st.touched.contractDate = true;
      renderPlanCards(); renderPreview();
      return;
    }
    if (field === 'rows') {
      st.rows = (value && value.length) ? value : null;
      if (st.rows) st.touched.rows = true; else delete st.touched.rows;
      renderPlanCards(); renderPreview();
      return;
    }
    var v = Number(value);
    if (isNaN(v) || v < 0) v = 0;
    st[field] = v;
    st.touched[field] = true;
    var p = st.price || 0;

    if (field === 'price') {
      if (v > 0 && st.noSheet) { st.noSheet = false; st.on = true; }
      if (!st.touched.down && st.downPct) st.down = r2(p * st.downPct / 100);
      if (!st.touched.second && st.secondPct) st.second = r2(p * st.secondPct / 100);
      var rest = Math.max(0, r2(p - st.down - st.second));
      if (st.n) {
        if (st.touched.monthly && !st.touched.per) st.per = r2(st.monthly * 3);
        else if (!st.touched.per) st.per = r2(rest / st.n);
        if (!st.touched.monthly) st.monthly = r2(st.per / 3);
      }
    } else if (field === 'down' || field === 'second') {
      var rest2 = Math.max(0, r2(p - st.down - st.second));
      if (st.n) {
        if (!st.touched.per && !st.touched.monthly) st.per = r2(rest2 / st.n);
        if (!st.touched.monthly) st.monthly = r2(st.per / 3);
      }
    } else if (field === 'per') {
      if (!st.touched.monthly) st.monthly = r2(v / 3);
    } else if (field === 'monthly') {
      if (!st.touched.per) st.per = r2(v * 3);
    } else if (field === 'downPct') {
      st.downPct = v;
      st.down = r2(p * v / 100);
      delete st.touched.down;
      var rest3 = Math.max(0, r2(p - st.down - st.second));
      if (st.n) {
        if (!st.touched.per && !st.touched.monthly) st.per = r2(rest3 / st.n);
        if (!st.touched.monthly) st.monthly = r2(st.per / 3);
      }
    } else if (field === 'secondPct') {
      st.secondPct = v;
      st.second = r2(p * v / 100);
      delete st.touched.second;
      var rest4 = Math.max(0, r2(p - st.down - st.second));
      if (st.n) {
        if (!st.touched.per && !st.touched.monthly) st.per = r2(rest4 / st.n);
        if (!st.touched.monthly) st.monthly = r2(st.per / 3);
      }
    } else if (field === 'n') {
      st.n = Math.max(0, Math.round(v));
      st.years = Math.round(st.n / 4 * 100) / 100;
      delete st.touched.per;
      var rest5 = Math.max(0, r2(p - st.down - st.second));
      st.per = st.n ? r2(rest5 / st.n) : 0;
      if (!st.touched.monthly) st.monthly = r2(st.per / 3);
    }
    renderPlanCards(); renderPreview();
  }

  /* خطة متبنية من الدفعات اللي عدّلها بيده */
  function buildFromRows(st) {
    var rows = (st.rows || []).map(function (r) {
      return { kind: r.kind || 'custom', date: parseISO(r.date), amount: r2(Number(r.amount) || 0) };
    });
    var cum = 0;
    rows.forEach(function (r, i) {
      cum = r2(cum + r.amount);
      r.cumulative = cum;
      if (r.kind === 'down') {
        r.label = 'Down payment'; r.labelAr = 'المقدم';
      } else if (r.kind === 'second') {
        r.label = 'Payment after 3 months'; r.labelAr = 'دفعة بعد 3 شهور';
      } else {
        r.no = i + 1; r.n = rows.length; r.kind = r.kind || 'custom';
        r.label = 'Instalment ' + (i + 1); r.labelAr = 'قسط ' + (i + 1);
      }
    });
    var inst = rows.filter(function (r) { return r.kind !== 'down' && r.kind !== 'second'; });
    var downRow = rows.filter(function (r) { return r.kind === 'down'; })[0];
    var secondRow = rows.filter(function (r) { return r.kind === 'second'; })[0];
    var uniform = inst.length > 0 && inst.every(function (r) { return Math.abs(r.amount - inst[0].amount) <= 0.5; });
    var per = uniform ? inst[0].amount : null;
    return {
      price: r2(st.price), downPct: st.downPct, secondPct: st.secondPct,
      freq: st.freq, years: st.years, n: inst.length, step: 3,
      down: downRow ? downRow.amount : 0, second: secondRow ? secondRow.amount : 0,
      rest: r2((st.price || 0) - (downRow ? downRow.amount : 0) - (secondRow ? secondRow.amount : 0)),
      per: per, last: inst.length ? inst[inst.length - 1].amount : 0,
      monthly: per ? r2(per / 3) : null,
      rows: rows, total: cum, custom: true
    };
  }

  /* يحوّل حالة الخطة لخطة كاملة جاهزة للـPDF */
  function buildPlan(project, unit, st) {
    var built;
    if (st.rows && st.rows.length) {
      built = buildFromRows(st);
    } else {
      var cfg = {
        down: st.downPct, second: st.secondPct, years: st.years, freq: st.freq,
        downAmount: st.down, secondAmount: st.second, per: st.per
      };
      built = PLANS.build(st.price, cfg, planDate(st), PLANS.defaultFirstDue(st.freq));
    }
    built.planKey = st.key;
    var structural = !!(st.touched.n || st.touched.downPct || st.touched.secondPct || st.touched.rows || st.touched.down || st.touched.second);
    if (st.key === 'cash') {
      built.name = 'Cash Payment';
    } else if (structural) {
      built.name = 'Payment plan' + (built.n ? ' · ' + built.n + ' quarters' : '');
    } else {
      built.name = presetOf(st.key) ? presetOf(st.key).long : st.key;
    }
    built.cashDiscount = st.cashDiscount || null;
    built.cashBase = st.cashBase || null;
    built.sub = planSub(built);
    built.manual = Object.keys(st.touched).length > 0;
    return built;
  }

  function trimPct(n) {
    var v = Math.round((Number(n) || 0) * 100) / 100;
    return (Math.abs(v - Math.round(v)) < 1e-9) ? String(Math.round(v)) : String(v);
  }

  function planSub(built) {
    if (built.planKey === 'cash') {
      return 'paid on the contract date' + (built.cashDiscount ? ' · ' + trimPct(built.cashDiscount) + '% cash discount' : '');
    }
    var bits = [];
    if (built.downPct) bits.push(trimPct(built.downPct) + '% down');
    if (built.secondPct) bits.push(trimPct(built.secondPct) + '% at 3 months');
    if (built.n) bits.push(built.n + ' quarters');
    return bits.join(' · ');
  }

  /* كل الخطط الداخلة في الأوفر، بالترتيب */
  function planList() {
    if (!state.selected) return [];
    var p = state.selected.project, u = state.selected.unit;
    var out = [];
    ['y15', 'y10', 'y7', 'cash'].forEach(function (k) {
      var st = state.planStates[k];
      if (!st || !st.on) return;
      if (!PLANS.planAllowed(p.id, k)) return;
      if (!(st.price > 0)) return;
      out.push(buildPlan(p, u, st));
    });
    return out;
  }

  /* ---------- كروت الخطط ---------- */
  var openRows = {};      /* الخطة اللي جدول دفعاتها مفتوح */

  /* رقم نضيف للخانات: مفيش كسور عشرية زايدة ولا float noise */
  function cleanNum(n) {
    var v = Math.round((Number(n) || 0) * 100) / 100;
    return String(v);
  }

  function rowsEditorHTML(k, st) {
    var rows = planRowsNow(st);
    var custom = !!(st.rows && st.rows.length);
    var body = rows.map(function (r, i) {
      var kind = r.kind === 'down' ? 'DP' : r.kind === 'second' ? '2nd' : String(i + 1);
      return '<tr>' +
        '<td class="rn">' + esc(kind) + '</td>' +
        '<td><input type="date" data-row-date="' + i + '" value="' + esc(r.date) + '"></td>' +
        '<td><input type="number" inputmode="decimal" step="100" min="0" data-row-amount="' + i + '" value="' + cleanNum(r.amount) + '"></td>' +
        '<td><button type="button" class="rowdel" data-row-del="' + i + '" title="امسح الدفعة">×</button></td>' +
        '</tr>';
    }).join('');
    return '<div class="prows">' +
      '<div class="prows-head"><span>' + rows.length + ' دفعة</span>' +
        (custom ? '<button type="button" class="link" data-row-regen>رجوع لحساب الخطة</button>' : '') +
      '</div>' +
      '<div class="prows-box"><table><thead><tr><th>#</th><th>التاريخ</th><th>المبلغ</th><th></th></tr></thead>' +
      '<tbody>' + body + '</tbody></table></div>' +
      '<div class="prows-foot"><button type="button" class="link" data-row-add>+ إضافة دفعة</button>' +
        (custom ? '<span class="phint">الدفعات دي بيدك — النسب والأعداد مش بتتحسب عليها. ارجع لحساب الخطة لو عايزها تتولد تاني.</span>' : '') +
      '</div>' +
    '</div>';
  }

  function renderPlanCards() {
    var p = state.selected.project, u = state.selected.unit;
    var keys = allowedKeys(p, u);
    var box = $('planCards');
    if (!box) return;

    if (!keys.length) {
      box.innerHTML = '<p class="hint">مفيش أسعار مسجلة للوحدة دي في الشيت.</p>';
      return;
    }

    box.innerHTML = keys.map(function (k) {
      var st = state.planStates[k];
      if (!st) return '';
      var preset = presetOf(k);
      var name = k === 'cash' ? 'Cash Payment' : (preset ? preset.long : k);
      var manual = Object.keys(st.touched).length > 0;
      var note = '';
      if (k === 'cash') {
        if (st.noSheet) note = 'الشيت مفيهوش سعر 15 سنة للوحدة دي، فمفيش سعر كاش محسوب — اكتبه بيدك.';
        else if (st.cashDiscount != null) note = 'خصم ' + trimPct(st.cashDiscount) + '% على سعر ' + st.cashBase + '.';
      } else if (st.n) {
        note = st.n + ' قسط ربع سنوي · إجمالي التعاقد ' + fmt(st.price);
      }
      return '<div class="pcard' + (st.on ? ' on' : '') + '" data-k="' + k + '">' +
        '<div class="phead">' +
          '<label class="pon"><input type="checkbox" data-on ' + (st.on ? 'checked' : '') + '> <b dir="ltr">' + esc(name) + '</b></label>' +
          (manual ? '<span class="pmanual">أرقام بيدك</span>' : '') +
          '<button type="button" class="link" data-reset>أرقام الشيت</button>' +
        '</div>' +
        '<div class="pgrid">' +
          '<label>السعر<input type="number" inputmode="decimal" step="1000" min="0" data-f="price" value="' + cleanNum(st.price) + '"></label>' +
          (k === 'cash'
            ? '<label>المقدم<input type="number" value="' + (st.price || 0) + '" disabled></label>' +
              '<label>بعد 3 شهور<input type="number" value="0" disabled></label>' +
              '<label>القسط الربع سنوي<input type="number" value="0" disabled></label>' +
              '<label>المعادل الشهري<input type="number" value="0" disabled></label>'
            : '<label>المقدم<input type="number" inputmode="decimal" step="1000" min="0" data-f="down" value="' + cleanNum(st.down) + '"></label>' +
              '<label>بعد 3 شهور<input type="number" inputmode="decimal" step="1000" min="0" data-f="second" value="' + cleanNum(st.second) + '"></label>' +
              '<label>القسط الربع سنوي<input type="number" inputmode="decimal" step="100" min="0" data-f="per" value="' + cleanNum(st.per) + '"></label>' +
              '<label>المعادل الشهري<input type="number" inputmode="decimal" step="100" min="0" data-f="monthly" value="' + cleanNum(st.monthly) + '"></label>') +
        '</div>' +
        (k === 'cash' ? '' :
          '<div class="pedit">' +
            '<div class="pgrid2">' +
              '<label>المقدم %<input type="number" min="0" max="100" step="0.5" data-f="downPct" value="' + trimPct(st.downPct) + '"' + (st.rows ? ' disabled' : '') + '></label>' +
              '<label>بعد 3 شهور %<input type="number" min="0" max="100" step="0.5" data-f="secondPct" value="' + trimPct(st.secondPct) + '"' + (st.rows ? ' disabled' : '') + '></label>' +
              '<label>عدد الأقساط<input type="number" min="0" step="1" data-f="n" value="' + (st.n || 0) + '"' + (st.rows ? ' disabled' : '') + '></label>' +
              '<label class="wide">تاريخ التعاقد<input type="date" data-f="contractDate" value="' + esc(st.contractDate || isoDate(state.contractDate)) + '"></label>' +
            '</div>' +
            '<button type="button" class="link prow-toggle" data-rows="' + k + '">' +
              (openRows[k] ? 'اقفل الدفعات' : 'الدفعات (' + rowCount(st) + ')') + '</button>' +
            (openRows[k] ? rowsEditorHTML(k, st) : '') +
          '</div>') +
        (note ? '<p class="pnote">' + esc(note) + '</p>' : '') +
      '</div>';
    }).join('');

    Array.prototype.forEach.call(box.querySelectorAll('.pcard'), function (card) {
      var k = card.getAttribute('data-k');
      var st = state.planStates[k];
      card.querySelector('[data-on]').addEventListener('change', function (e) {
        st.on = e.target.checked;
        renderPlanCards(); renderPreview();
      });
      card.querySelector('[data-reset]').addEventListener('click', function () { resetPlanState(k); });
      Array.prototype.forEach.call(card.querySelectorAll('input[data-f]'), function (inp) {
        inp.addEventListener('change', function () {
          editPlan(k, inp.getAttribute('data-f'), inp.value);
        });
      });

      var toggle = card.querySelector('[data-rows]');
      if (toggle) {
        toggle.addEventListener('click', function () {
          openRows[k] = !openRows[k];
          renderPlanCards();
        });
      }

      function applyRows(rows) { editPlan(k, 'rows', rows); }

      Array.prototype.forEach.call(card.querySelectorAll('[data-row-date]'), function (inp) {
        inp.addEventListener('change', function () {
          var rows = planRowsNow(state.planStates[k]).map(function (r) { return { kind: r.kind, date: r.date, amount: r.amount }; });
          var i = +inp.getAttribute('data-row-date');
          if (!rows[i]) return;
          rows[i].date = inp.value;
          applyRows(rows);
        });
      });
      Array.prototype.forEach.call(card.querySelectorAll('[data-row-amount]'), function (inp) {
        inp.addEventListener('change', function () {
          var rows = planRowsNow(state.planStates[k]).map(function (r) { return { kind: r.kind, date: r.date, amount: r.amount }; });
          var i = +inp.getAttribute('data-row-amount');
          if (!rows[i]) return;
          rows[i].amount = Number(inp.value) || 0;
          applyRows(rows);
        });
      });
      Array.prototype.forEach.call(card.querySelectorAll('[data-row-del]'), function (btn) {
        btn.addEventListener('click', function () {
          var rows = planRowsNow(state.planStates[k]).map(function (r) { return { kind: r.kind, date: r.date, amount: r.amount }; });
          var i = +btn.getAttribute('data-row-del');
          rows.splice(i, 1);
          applyRows(rows);
        });
      });
      var addBtn = card.querySelector('[data-row-add]');
      if (addBtn) {
        addBtn.addEventListener('click', function () {
          var st2 = state.planStates[k];
          var rows = planRowsNow(st2).map(function (r) { return { kind: r.kind, date: r.date, amount: r.amount }; });
          var last = rows[rows.length - 1];
          var nextDate = last ? PLANS.addMonths(parseISO(last.date), 3) : planDate(st2);
          var amt = (st2.per && st2.per > 0) ? st2.per : (last ? last.amount : 0);
          rows.push({ kind: 'custom', date: isoDate(nextDate), amount: r2(amt) });
          applyRows(rows);
        });
      }
      var regen = card.querySelector('[data-row-regen]');
      if (regen) regen.addEventListener('click', function () { regenRows(k); });
    });
  }

  /* ---------- معاينة أول الأقساط (أول خطة داخلة) ---------- */
  function renderPreview() {
    var plans = planList();
    var box = $('previewTable');
    if (!box) return;
    var plan = plans[0];
    if (!plan) {
      box.innerHTML = '';
      var opts = state.selected ? planOptions(state.selected.project, state.selected.unit) : [];
      $('previewNote').textContent = !state.selected ? 'اختار وحدة الأول'
        : opts.length
          ? 'الوحدة دي مفيهاش سعر للخطة المختارة — ليها سعر في: ' + opts.map(function (o) { return o.label; }).join(' · ')
          : 'الوحدة دي مفيهاش أي سعر في الشيت — اكتب السعر بيدك';
      $('btnPdf').disabled = false;
      if (state.selected && opts.length) offerPlans(state.selected.project, state.selected.unit);
      return;
    }
    $('btnPdf').disabled = false;
    updatePdfHint();
    var rows = plan.rows;
    var head = '<tr><th>#</th><th>الاستحقاق</th><th>البيان</th><th>المبلغ</th></tr>';
    var body = '';
    rows.slice(0, 5).forEach(function (r) {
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
    body += '<tr class="total"><td colspan="3">إجمالي التعاقد</td><td class="num">' + fmt(plan.price) + '</td></tr>';
    box.innerHTML = head + body;
    $('previewNote').textContent = plan.name + ' · ' + rows.length + ' سطر · الـPDF بيطلع الجدول كامل';
  }

  /* ---------- التصدير ---------- */
  /* تعريف المشروع في صفحة 2: نص موثّق للمشروع + أرقام محسوبة من الشيت نفسه */
  var INTRO_COPY = {
    'dejoya-residence': [
      'Dejoya Residence is the residential phase of Taj Misr in New Zayed: low-rise blocks of five floors, ground to fourth, set in landscaped gardens around a lagoon pool, with a clubhouse for the residents.',
      'Apartments run from one to three bedrooms, 74 m² to 290 m², with duplex layouts among them. Ground floor units open onto a private garden of their own. Every unit is delivered to the developer\'s finishing specification, and garage and club membership are included in the price.'
    ]
  };

  /* الخطط الموقوفة على المشروع: بتطلع في صفحة الخطط بعنوانها وبكلمة withheld */
  var BLOCKED_NAME_EN = { y15: '15-Year Plan', y10: '10-Year Plan', y8: '8-Year Plan',
                          y4: '4-Year Plan', y7: '7-Year Plan', cash: 'Cash Payment' };
  function blockedPlansFor(p) {
    var map = PLANS.PLAN_BLOCKS[p.id] || {};
    return Object.keys(map).map(function (k) {
      return { key: k, name: BLOCKED_NAME_EN[k] || k,
               why: k === 'y10'
                 ? 'The ten-year terms for this project have not been confirmed by the developer, so no figure is quoted for it here.'
                 : 'The terms of this plan for this project have not been confirmed by the developer yet, so no figure is quoted for it here.' };
    });
  }

  function introFor(p, u) {
    var units = p.units || [];
    var areas = units.map(function (x) { return Number(x.area) || 0; }).filter(function (x) { return x > 0; });
    var minA = areas.length ? Math.min.apply(null, areas) : 0;
    var maxA = areas.length ? Math.max.apply(null, areas) : 0;
    var avail = units.filter(function (x) { return String(x.status) === 'Available'; }).length;
    var paras = (INTRO_COPY[p.id] || []).slice();
    paras.push(p.name + ' is a Taj Misr development' + (p.location ? ' in ' + p.location : '') + '. ' +
      'The availability sheet carries ' + units.length + ' units' +
      (minA ? ', from ' + fmt(minA) + ' m² to ' + fmt(maxA) + ' m²' : '') +
      ', ' + avail + ' of them available now.');

    var plans = planList();
    var priceLine = plans.map(function (pl) { return pl.name + ' ' + fmt(pl.price); }).join('  ·  ');
    var rows = [
      ['Project', p.name + (p.location ? ' · ' + p.location : '')],
      ['Layout', (u.cs ? 'Co-Share' : (u.type ? titleCase(u.type) : '')) + (u.area ? ' · ' + fmt(u.area) + ' m²' : '')],
      ['Floor', u.floor || u.zone || '—'],
      ['View', u.view || '—'],
      ['Included', 'Garage & club membership']
    ];
    if (priceLine) rows.push(['Prices', priceLine]);
    return { paragraphs: paras, rows: rows };
  }

  /* صورة الإقفال: صورة تانية للمشروع لو موجودة، وإلا صورة المشروع نفسها */
  function closingAsset(p) {
    var uri = IMAGES[p.id + '-2'] || IMAGES[p.id];
    return imageAsset(uri);
  }

  function titleCase(s) {
    return String(s || '').replace(/\w\S*/g, function (t) { return t.charAt(0).toUpperCase() + t.slice(1).toLowerCase(); });
  }

  /* ---------- كلمة نوع الوحدة + كابشن الرسالة ---------- */
  var cardPage = { caption: '', dirty: false };
  var cardLast = null;

  /* كلمة نوع الوحدة اللي بتتطبع في الكارت والكابشن: كلمة الشيت بالحروف اللاتينية، مش مترجمة */
  function typeWordFor(project) {
    var id = project.id;
    if (id === 'dejoya-villas') return 'Villa';
    if (id.indexOf('taj-tower') === 0) return 'Office';
    if (id.indexOf('strip-mall') === 0 || id === 'plaza' || id === 'primero' || id === 'ezdan-mall') return 'Commercial';
    return 'Apartment';
  }

  function arabicDigits(s) {
    return String(s).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.charAt(Number(d)); });
  }

  function ltr(s) { return '\u200e' + s + '\u200e'; }

  function autoCaption(project, unit) {
    var plans = planList();
    var pl = plans.length ? plans[0] : null;
    var pct = Number(project.incentive || 0);
    var price = pl ? Number(pl.price) || 0 : 0;
    var lines = ['صباح الخير يا شباب', 'الأوفر لسه مكمل لحد آخر الشهر', ''];
    lines.push('مثال: ' + typeWordFor(project) + ' ' + ltr(arabicDigits(Math.round(unit.area || 0))) + ' متر');
    lines.push('الفيو: ' + (unit.view || '—'));
    if (price > 0) {
      lines.push('حافز السيلز ' + ltr(pct + '%') + ' = ' + ltr(fmt(Math.round(price * pct / 100))));
      lines.push('حافز المدير ' + ltr('1%') + ' = ' + ltr(fmt(Math.round(price / 100))));
    }
    return lines.join('\n');
  }

  function cardHint(msg) { var el = $('pdfHint'); if (el) el.textContent = msg; }

  function syncCardFields() {
    if (!state.selected) return;
    var p = state.selected.project, u = state.selected.unit;
    var key = p.id + '|' + u.code;
    var d = headlineDefaults(p, u);
    var h1 = $('cardH1'), h2 = $('cardH2'), ta = $('cardPageCaption');
    if (cardLast !== key) {
      if (h1) h1.value = d.h1;
      if (h2) h2.value = d.h2;
      if (ta) { cardPage.caption = autoCaption(p, u); ta.value = cardPage.caption; cardPage.dirty = false; }
      cardLast = key;
    } else if (ta && !cardPage.dirty) {
      cardPage.caption = autoCaption(p, u); ta.value = cardPage.caption;
    }
  }

  /* ---------- كارت الصورة: بيتولد في المتصفح لكل خطة، وينزل لوحده ---------- */
  function headlineDefaults(project, unit) {
    var t = typeWordFor(project).toLowerCase();
    var v = String(unit.view || '').trim();
    return { h1: 'Your own ' + t, h2: v ? ('with a ' + v.toLowerCase()) : 'at Taj Misr' };
  }

  function trackedText(g, text, cx, y, spacing) {
    var w = 0, i;
    for (i = 0; i < text.length; i++) w += g.measureText(text.charAt(i)).width + spacing;
    w -= spacing;
    var x = cx - w / 2;
    for (i = 0; i < text.length; i++) {
      g.fillText(text.charAt(i), x, y);
      x += g.measureText(text.charAt(i)).width + spacing;
    }
    return w;
  }

  /* اللوجو أسود على أبيض: بنقلبه أبيض على شفاف */
  var _logoCanvas = null;
  function whiteLogo() {
    if (_logoCanvas) return _logoCanvas;
    if (!LOGO) return null;
    try {
      var im = new Image();
      im.src = LOGO;
      var c = document.createElement('canvas');
      c.width = im.naturalWidth || 600; c.height = im.naturalHeight || 300;
      var g = c.getContext('2d');
      g.drawImage(im, 0, 0, c.width, c.height);
      var d = g.getImageData(0, 0, c.width, c.height);
      var px = d.data;
      for (var i = 0; i < px.length; i += 4) {
        var lum = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
        var a = Math.max(0, Math.min(255, (255 - lum) * 1.7));
        px[i] = 245; px[i + 1] = 245; px[i + 2] = 245; px[i + 3] = a;
      }
      g.putImageData(d, 0, 0);
      _logoCanvas = c;
      return c;
    } catch (e) { return null; }
  }

  /* بيرسم الكارت ويرجع canvas 1200x1500 */
  function renderCard(project, unit, plan, cb) {
    var W = 1200, H = 1500;
    var im = new Image();
    im.onload = function () {
      try {
        var c = document.createElement('canvas');
        c.width = W; c.height = H;
        var g = c.getContext('2d');

        /* الصورة: قص لتغطية 4:5 */
        var ar = W / H, sw = im.naturalWidth, sh = im.naturalHeight;
        var cw = sw, ch = Math.round(sw / ar);
        if (ch > sh) { ch = sh; cw = Math.round(sh * ar); }
        var sx = Math.round((sw - cw) / 2), sy = Math.round((sh - ch) / 2);
        g.drawImage(im, sx, sy, cw, ch, 0, 0, W, H);

        /* تعتيم فوق وتحت */
        var gr = g.createLinearGradient(0, 0, 0, H);
        gr.addColorStop(0, 'rgba(8,9,12,0.80)');
        gr.addColorStop(0.42, 'rgba(8,9,12,0.05)');
        gr.addColorStop(0.52, 'rgba(8,9,12,0.10)');
        gr.addColorStop(1, 'rgba(8,9,12,0.94)');
        g.fillStyle = gr; g.fillRect(0, 0, W, H);

        var WHITE = '#f0f0f2', DIM = '#cdcdd2';
        var projName = String(project.name || '').toUpperCase().replace(/·/g, ' ');
        g.fillStyle = WHITE;
        g.font = '300 44px "DejaVu Sans", Arial, sans-serif';
        trackedText(g, projName, W / 2, 130, 16);
        g.fillStyle = DIM;
        g.font = '17px "DejaVu Sans", Arial, sans-serif';
        trackedText(g, String(project.location || '').toUpperCase(), W / 2, 172, 7);

        var h1 = ($('cardH1') && $('cardH1').value) || headlineDefaults(project, unit).h1;
        var h2 = ($('cardH2') && $('cardH2').value) || headlineDefaults(project, unit).h2;
        g.fillStyle = WHITE;
        g.font = '300 40px "DejaVu Sans", Arial, sans-serif';
        g.textAlign = 'center';
        g.fillText(h1, W / 2, 296);
        g.font = 'italic 46px "DejaVu Serif", Georgia, serif';
        g.fillText(h2, W / 2, 360);
        g.textAlign = 'left';

        /* البانل */
        var PX0 = 74, PX1 = W - 74, PY0 = 940, PY1 = 1268;
        g.beginPath();
        var r = 26;
        g.moveTo(PX0 + r, PY0);
        g.arcTo(PX1, PY0, PX1, PY1, r);
        g.arcTo(PX1, PY1, PX0, PY1, r);
        g.arcTo(PX0, PY1, PX0, PY0, r);
        g.arcTo(PX0, PY0, PX1, PY0, r);
        g.closePath();
        g.fillStyle = 'rgba(22,23,26,0.70)';
        g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.11)'; g.lineWidth = 1; g.stroke();

        var x0 = PX0 + 38;
        var tw = typeWordFor(project);
        var fact1 = tw + ' · ' + Math.round(unit.area || 0) + ' m²';
        g.fillStyle = WHITE;
        g.font = 'bold 42px "DejaVu Sans", Arial, sans-serif';
        var size = 42;
        while (size > 24 && g.measureText(fact1).width > 560) {
          size -= 1; g.font = 'bold ' + size + 'px "DejaVu Sans", Arial, sans-serif';
        }
        g.fillText(fact1, x0, PY0 + 62);

        var bits = [];
        if (unit.floor || unit.zone) bits.push('Floor ' + (unit.floor || unit.zone));
        if (unit.view) bits.push(unit.view);
        g.fillStyle = DIM;
        g.font = '21px "DejaVu Sans", Arial, sans-serif';
        g.fillText(bits.join('  ·  '), x0, PY0 + 100);

        /* البيل */
        if (unit.view) {
          var pill = String(unit.view).toUpperCase();
          g.font = '14px "DejaVu Sans", Arial, sans-serif';
          var pw = g.measureText(pill).width + 44;
          var px1 = PX1 - 36, px0 = px1 - pw;
          g.strokeStyle = 'rgba(255,255,255,0.59)'; g.lineWidth = 2;
          g.beginPath();
          var rr = 21, py0 = PY0 + 30, py1 = py0 + 42;
          g.moveTo(px0 + rr, py0);
          g.arcTo(px1, py0, px1, py1, rr);
          g.arcTo(px1, py1, px0, py1, rr);
          g.arcTo(px0, py1, px0, py0, rr);
          g.arcTo(px0, py0, px1, py0, rr);
          g.closePath(); g.stroke();
          g.fillStyle = '#ebebf0';
          g.fillText(pill, px0 + 22, py0 + 27);
        }

        g.strokeStyle = 'rgba(255,255,255,0.24)'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(x0, PY0 + 160); g.lineTo(PX1 - 36, PY0 + 160); g.stroke();

        var price = plan ? Number(plan.price) || 0 : 0;
        var down = plan ? Number(plan.down) || 0 : 0;
        var q = plan ? Number(plan.per) || 0 : 0;
        var years = plan && plan.n ? Math.round(plan.n / 4) : 0;

        g.fillStyle = DIM; g.font = '15px "DejaVu Sans", Arial, sans-serif';
        g.fillText('DOWN PAYMENT 5%', x0, PY0 + 190);
        g.fillStyle = WHITE; g.font = 'bold 38px "DejaVu Sans", Arial, sans-serif';
        g.fillText('EGP ' + fmt(down), x0, PY0 + 234);
        g.fillStyle = DIM; g.font = '16px "DejaVu Sans", Arial, sans-serif';
        g.fillText('+ 5% after 3 months', x0, PY0 + 268);

        var midx = (PX0 + PX1) / 2;
        g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(midx, PY0 + 182); g.lineTo(midx, PY0 + 300); g.stroke();
        var cx2 = midx + 34;
        g.fillStyle = DIM; g.font = '15px "DejaVu Sans", Arial, sans-serif';
        g.fillText('QUARTERLY', cx2, PY0 + 190);
        g.fillStyle = WHITE; g.font = 'bold 38px "DejaVu Sans", Arial, sans-serif';
        g.fillText('EGP ' + fmt(q), cx2, PY0 + 234);
        g.fillStyle = DIM; g.font = '16px "DejaVu Sans", Arial, sans-serif';
        g.fillText(years ? ('over ' + years + ' years') : (plan ? plan.name : ''), cx2, PY0 + 268);

        var lg = whiteLogo();
        if (lg) {
          var lw = 240, lh = Math.round(lg.height * lw / lg.width);
          g.drawImage(lg, 74, H - 96 - lh, lw, lh);
        }
        g.fillStyle = DIM; g.font = '15px "DejaVu Sans", Arial, sans-serif';
        var site = 'WWW.TAJMISR.COM';
        g.fillText(site, W - 74 - g.measureText(site).width, H - 96);

        cb(c);
      } catch (e) { cb(null); }
    };
    im.onerror = function () { cb(null); };
    im.src = heroFor(project, unit);
  }

  function cardFileName(project, unit, plan) {
    var bits = ['Offer card', docName(project.name)];
    var fl = unit.floor || unit.zone || '';
    if (fl) bits.push(docName(fl));
    if (unit.area) bits.push(String(Math.round(Number(unit.area) || 0)) + ' m2');
    if (plan && plan.n) bits.push(Math.round(plan.n / 4) + ' years');
    return bits.join(' - ') + '.png';
  }

  function downloadCard() {
    if (!state.selected) return;
    var p = state.selected.project, u = state.selected.unit;
    var plans = planList();
    /* الكارت دايمًا على خطة الـ15 سنة */
    var plan = null;
    for (var i = 0; i < plans.length; i++) { if (plans[i] && plans[i].n === 60) { plan = plans[i]; break; } }
    if (!plan) plan = plans.length ? plans[0] : null;
    renderCard(p, u, plan, function (canvas) {
      if (!canvas) { cardHint('مش قادر أرسم الكارت — جرّب تاني.'); return; }
      var name = cardFileName(p, u, plan);
      canvas.toBlob(function (blob) {
        if (!blob) return;
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url; a.download = name; a.rel = 'noopener';
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
        cardHint('الكارت نزل: ' + name);
      }, 'image/png');
    });
  }

  /* مكان العلامة جوّه مساحة الوحدة نفسها: أبعد نقطة عن أي حيطة أو نواة،
     مش مركز الشكل. الوحدة على L بتاخد العلامة في أوسع جزء منها بدل الزاوية. */
  var SMART_CACHE = {};

  function smartMarkPoint(uri, pos) {
    var key = String(uri).slice(-80) + '|' + pos[0].toFixed(4) + ',' + pos[1].toFixed(4);
    if (SMART_CACHE[key]) return Promise.resolve(SMART_CACHE[key]);
    return new Promise(function (resolve) {
      var im = new Image();
      im.onload = function () {
        var out = null;
        try { out = computeSmartPoint(im, pos); } catch (e) { out = null; }
        if (out) SMART_CACHE[key] = out;
        resolve(out);
      };
      im.onerror = function () { resolve(null); };
      im.src = uri;
    });
  }

  function computeSmartPoint(im, pos) {
    var W0 = im.naturalWidth || im.width, H0 = im.naturalHeight || im.height;
    if (!W0 || !H0) return null;
    var scale = Math.min(1, 900 / W0);
    var w = Math.max(1, Math.round(W0 * scale)), h = Math.max(1, Math.round(H0 * scale));
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    var g = cv.getContext('2d');
    g.drawImage(im, 0, 0, w, h);
    var cx = Math.round(pos[0] * w), cy = Math.round(pos[1] * h);
    var win = {
      x0: Math.max(0, cx - Math.round(w * 0.055)), x1: Math.min(w - 1, cx + Math.round(w * 0.055)),
      y0: Math.max(0, cy - Math.round(h * 0.07)),  y1: Math.min(h - 1, cy + Math.round(h * 0.07))
    };
    var ww = win.x1 - win.x0 + 1, wh = win.y1 - win.y0 + 1;
    if (ww < 14 || wh < 14) return null;
    var data = g.getImageData(win.x0, win.y0, ww, wh).data;

    /* لون أرضية الوحدة = أكتر لون متكرر في النافذة، بعد استبعاد الورق الأبيض والخطوط السودة */
    var hist = {}, best = null, bestN = 0, i, j;
    for (i = 0; i < ww * wh; i++) {
      var r = data[i * 4], gg = data[i * 4 + 1], b = data[i * 4 + 2];
      if (r > 230 && gg > 230 && b > 230) continue;
      if (r < 70 && gg < 70 && b < 70) continue;
      var k = ((r >> 4) << 8) | ((gg >> 4) << 4) | (b >> 4);
      hist[k] = (hist[k] || 0) + 1;
      if (hist[k] > bestN) { bestN = hist[k]; best = k; }
    }
    if (best == null || bestN < ww * wh * 0.04) return null;
    var br = ((best >> 8) & 15) * 16 + 8, bgc = ((best >> 4) & 15) * 16 + 8, bb = (best & 15) * 16 + 8;

    var mask = new Uint8Array(ww * wh);
    for (j = 0; j < ww * wh; j++) {
      var dr = data[j * 4] - br, dg = data[j * 4 + 1] - bgc, db = data[j * 4 + 2] - bb;
      mask[j] = (dr * dr + dg * dg + db * db) < 1200 ? 1 : 0;
    }

    /* الجزء المتصل اللي فيه أقرب بكسل أرضية لنقطة العلامة */
    var sx = Math.min(ww - 1, Math.max(0, cx - win.x0)), sy = Math.min(wh - 1, Math.max(0, cy - win.y0));
    var seed = -1, bestD = 1e9;
    for (j = 0; j < wh; j++) for (i = 0; i < ww; i++) {
      var idx = j * ww + i;
      if (!mask[idx]) continue;
      var dd = (i - sx) * (i - sx) + (j - sy) * (j - sy);
      if (dd < bestD) { bestD = dd; seed = idx; }
    }
    if (seed < 0) return null;
    var comp = new Uint8Array(ww * wh), stack = [seed];
    comp[seed] = 1;
    while (stack.length) {
      var cur = stack.pop(), cxx = cur % ww, cyy = (cur - cxx) / ww;
      for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
        var nx = cxx + dx, ny = cyy + dy;
        if (nx < 0 || ny < 0 || nx >= ww || ny >= wh) continue;
        var ni = ny * ww + nx;
        if (!mask[ni] || comp[ni]) continue;
        comp[ni] = 1; stack.push(ni);
      }
    }

    /* مسافة كل بكسل عن أقرب حيطة (chamfer)، وناخد أبعد نقطة */
    var INF = 1e9, dist = new Float32Array(ww * wh);
    for (j = 0; j < ww * wh; j++) dist[j] = comp[j] ? INF : 0;
    var d1 = 1, d2 = 1.4142;
    for (j = 0; j < wh; j++) for (i = 0; i < ww; i++) {
      var id = j * ww + i;
      if (!comp[id]) continue;
      var v = dist[id];
      if (i > 0) v = Math.min(v, dist[id - 1] + d1);
      if (j > 0) v = Math.min(v, dist[id - ww] + d1);
      if (i > 0 && j > 0) v = Math.min(v, dist[id - ww - 1] + d2);
      if (i < ww - 1 && j > 0) v = Math.min(v, dist[id - ww + 1] + d2);
      dist[id] = v;
    }
    for (j = wh - 1; j >= 0; j--) for (i = ww - 1; i >= 0; i--) {
      var id2 = j * ww + i;
      if (!comp[id2]) continue;
      var v2 = dist[id2];
      if (i < ww - 1) v2 = Math.min(v2, dist[id2 + 1] + d1);
      if (j < wh - 1) v2 = Math.min(v2, dist[id2 + ww] + d1);
      if (i < ww - 1 && j < wh - 1) v2 = Math.min(v2, dist[id2 + ww + 1] + d2);
      if (i > 0 && j < wh - 1) v2 = Math.min(v2, dist[id2 + ww - 1] + d2);
      dist[id2] = v2;
    }
    var bi = -1, bv = 0;
    for (j = 0; j < ww * wh; j++) if (comp[j] && dist[j] > bv && dist[j] < INF / 2) { bv = dist[j]; bi = j; }
    if (bi < 0 || bv < 8) return null;   /* مساحة ضيقة: نسيب النقطة الأصلية */
    var fx = (win.x0 + (bi % ww) + 0.5) / w, fy = (win.y0 + Math.floor(bi / ww) + 0.5) / h;
    /* لو الحركة بسيطة، منتحركش */
    if (Math.abs(fx - pos[0]) < 0.0006 && Math.abs(fy - pos[1]) < 0.0006) return null;
    return [fx, fy];
  }

  /* كل صفحات وحدة واحدة: الرسمات، الخطط، والصورة — من غير ما يبني ملف لوحده */
  async function unitDocFor(p, u, plans) {

    var bandPages = [];
    var matchPages = [];
    /* خطة رفعها المستخدم للوحدة دي: بتاخد مكان خطة الوحدة الجاهزة، والجاهزة بتبقى الاحتياطي */
    var uplan = unitPlan(p, u);
    if (uplan && uplan.uri) {
      var uasset = imageAsset(uplan.uri);
      if (uasset) {
        matchPages.push({
          bytes: uasset.bytes, w: uasset.w, h: uasset.h,
          heading: 'UNIT PLAN',
          title: p.name + (u.area ? ' · ' + fmt(u.area) + ' m²' : ''),
          subtitle: 'Floor ' + (u.floor || u.zone || '—'),
          caption: ['Unit plan supplied for this offer, shown as supplied.'],
          mark: null
        });
      }
    }
    var matches = (matchPages.length || !window.PlanMatch) ? [] : PlanMatch.forUnit(p.id, u);
    var bands = (window.PlanMatch ? PlanMatch.bandFor(p.id, u) : []);
    for (var bi = 0; bi < bands.length; bi++) {
      var bd = bands[bi];
      var buri = await loadPlanImage(bd);
      if (!buri) continue;
      var basset = imageAsset(buri);
      var bpos = getPos(p, u);
      var bmarked = !!(bpos && bpos.plan === bd.id);
      bandPages.push({
        bytes: basset.bytes, w: basset.w, h: basset.h,
        heading: bd.heading || 'FLOOR PLATE',
        title: bd.title || '',
        subtitle: p.name + ' · Floor ' + u.floor + (state.showCode ? ' · Unit ' + u.code : ''),
        /* كود الوحدة وكود الشير مبيطلعوش على الأوفر — العلامة دايرة من غير تاج */
        caption: bmarked
          ? (state.showCode ? (bd.captionMarked || bd.caption)
                            : ['The gold ring marks the unit this offer is for.'].concat((bd.caption || []).slice(1)))
          : (bd.caption || ''),
        mark: bmarked ? { x: bpos.x, y: bpos.y, code: state.showCode ? u.code : '' } : null
      });
    }
    for (var i = 0; i < matches.length; i++) {
      var m = matches[i];
      var uri = await loadPlanImage(m);
      if (!uri) continue;
      var asset = imageAsset(uri);
      var mpos = (m.pos && m.pos[u.code]) || null;
      /* خطة مكتوب عليها crop:false بتتعرض كاملة مع علامة على الدكان نفسه — أطول من إنها تتقص */
      var cropMode = !!(mpos && m.crop !== false);
      /* في صفحة الزوم: العلامة تتحط في أوسع جزء من الوحدة نفسها، مش في مركز الشكل */
      if (cropMode) {
        var smart = await smartMarkPoint(uri, mpos);
        if (smart) mpos = smart;
      }
      matchPages.push({
        bytes: asset.bytes, w: asset.w, h: asset.h,
        pos: cropMode ? mpos : null,
        mark: (!cropMode && mpos) ? { x: mpos[0], y: mpos[1], code: u.code } : null,
        marks: (m.marks && m.marks.length) ? m.marks.map(function (mk) { return { x: mk.x, y: mk.y, code: u.code }; }) : null,
        title: (m.floor || u.floor) + ' Floor Plan' + (m.label ? ' · ' + m.label : ''),
        mirror: false,   /* الفليب الكامل بيقلب نص الورقة كمان — بيتقص على الرسم بس بعدين */
        caption: cropMode
          ? 'Unit plan, shown as supplied.'
          : ((!cropMode && mpos)
              ? 'The developer\'s whole ' + m.floor + ' floor plate, shown as supplied. ' +
                'The gold ring is this offer\'s shop' + (state.showCode ? ', tagged with its code.' : '.')
              : (m.marks && m.marks.length
              ? 'The developer\'s whole ' + m.floor + ' floor plate, shown as supplied. ' +
                'The ringed ' + (m.marks.length > 1 ? 'units are' : 'unit is') + ' this offer\'s unit at ' +
                fmt(m.area) + ' m².'
              : (m.mirror
              ? 'Mirrored type · this unit is the other hand of the developer\'s ' + (m.label ? m.label + ' ' : '') + m.floor +
                ' sheet, at the same ' + fmt(m.area) + ' m². The drawing is shown as supplied, unflipped.'
              : (m.area
                  ? 'Developer\'s drawing, shown as supplied · ' + m.floor + ' floor · ' + fmt(m.area) + ' m²'
                  : 'Developer\'s sheet, shown as supplied · ' + m.floor + ' floor' + (m.label ? ' · ' + m.label : '') +
                    (state.showCode ? ' · the unit code is printed on the sheet.' : '')))))
      });
      /* ملاحظة الخطة: بتتضاف على التعليق زي ما هي — بتقول المطابقة على إيه بالظبط */
      if (m.note) {
        var pg = matchPages[matchPages.length - 1];
        pg.caption = ((pg.caption || '') + ' ' + m.note).trim();
      }
    }

    var planPages = matchPages.concat(bandPages);

    /* خريطة المشروع اللي اتضافت من الإعدادات: صفحة خطة + علامة الوحدة */
    if (!planPages.length || planPages.every(function (pg) { return !pg.mark; })) {
      var cplan = projectPlan(p);
      var cpos = getPos(p, u);
      if (cplan && cpos && cpos.plan === 'custom') {
        var cbytes = dataUriToBytes(cplan.uri);
        planPages.push({
          bytes: cbytes, w: cplan.w, h: cplan.h,
          heading: 'UNIT PLAN',
          title: '',
          subtitle: p.name + ' · Floor ' + (u.floor || '—') + (state.showCode ? ' · Unit ' + u.code : ''),
          caption: ['The marked unit is the unit this offer is for - gold ring, tagged with its code.',
                    'Project plan supplied for this offer, shown as supplied.'],
          mark: { x: cpos.x, y: cpos.y, code: u.code }
        });
      }
    }

    var doc = {
      project: p,
      unit: u,
      plans: plans,
      date: new Date(),
      dataDate: INV.generated ? PLANS.fmtDate(new Date(INV.generated + 'T00:00:00')) : '',
      showCode: state.showCode,
      theme: state.theme,
      hero: await heroAsset(heroFor(p, u), state.theme, plans.filter(function (x) { return x && x.price; }).length),
      logo: await logoAsset(state.theme),
      anyManual: plans.some(function (x) { return x.manual; }),
      masterPlan: masterPlanFor(p, u),
      blockedPlans: blockedPlansFor(p),
      intro: introFor(p, u),
      closing: closingAsset(p),
      schedules: !!state.showSchedules,
      planPages: planPages
    };
    return doc;
  }

  async function buildPdf() {
    if (!state.selected) return null;
    syncCardFields();
    var p = state.selected.project, u = state.selected.unit;
    var plans = planList();
    if (!plans.length) return null;
    var doc = await unitDocFor(p, u, plans);
    return OfferPDF.build(doc, measure);
  }

  /* ---------- عرض مجمّع: أكتر من وحدة في ملف واحد ---------- */
  var MULTI_MAX = 6;

  function addBtnHTML(key, on) {
    return '<button class="addb" type="button" data-add="' + key + '" aria-pressed="' + (on ? 'true' : 'false') +
           '" title="' + (on ? 'شيله من العرض المجمّع' : 'ضيفه للعرض المجمّع') + '">' + (on ? '\u2713' : '+') + '</button>';
  }

  function multiIndex(u) {
    for (var i = 0; i < state.multi.length; i++) if (state.multi[i].unit === u) return i;
    return -1;
  }
  function inMulti(u) { return multiIndex(u) >= 0; }

  function multiNote(msg) {
    var el = $('multiNote');
    if (!el) return;
    el.textContent = msg || '';
    el.hidden = !msg;
  }

  function multiToggle(p, u, btn) {
    if (!p || !u) return;
    var i = multiIndex(u);
    if (i >= 0) {
      state.multi.splice(i, 1);
    } else {
      if (state.multi.length && state.multi[0].project.id !== p.id) {
        multiNote('العرض المجمّع بضم وحدات من مشروع واحد بس — امسح الاختيار الحالي الأول.');
        return;
      }
      if (state.multi.length >= MULTI_MAX) {
        multiNote('الحد الأقصى ' + MULTI_MAX + ' وحدات في العرض الواحد.');
        return;
      }
      state.multi.push({ project: p, unit: u });
    }
    multiNote('');
    if (btn) {
      var on = inMulti(u);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.textContent = on ? '\u2713' : '+';
      btn.title = on ? 'شيله من العرض المجمّع' : 'ضيفه للعرض المجمّع';
      var li = btn.closest ? btn.closest('li') : null;
      if (li) { if (on) li.classList.add('inbundle'); else li.classList.remove('inbundle'); }
    }
    renderMultiBar();
  }

  function renderMultiBar() {
    var bar = $('multiBar');
    if (!bar) return;
    bar.hidden = state.multi.length === 0;
    /* شريط التثبيت ميقفش فوق لوحة العرض المجمّع */
    try { document.dispatchEvent(new CustomEvent('taj:multibar', { detail: { open: state.multi.length > 0 } })); } catch (e) {}
    if (!state.multi.length) { multiNote(''); return; }
    var p = state.multi[0].project;
    var cnt = $('multiCount');
    if (cnt) cnt.textContent = state.multi.length + ' وحدات · ' + p.name;
    var chips = $('multiChips');
    if (chips) {
      chips.innerHTML = state.multi.map(function (x, i) {
        return '<span class="multi-chip">' + codeHTML(x.unit.code) +
               (x.unit.area ? ' · ' + fmt(x.unit.area) + ' م²' : '') +
               '<button type="button" data-rm="' + i + '" title="شيل من العرض">\u00d7</button></span>';
      }).join('');
      Array.prototype.forEach.call(chips.querySelectorAll('button[data-rm]'), function (b) {
        b.addEventListener('click', function () {
          state.multi.splice(+b.getAttribute('data-rm'), 1);
          multiNote(''); renderMultiBar(); renderList();
        });
      });
    }
    var build = $('btnMultiBuild');
    if (build) {
      build.disabled = state.multi.length < 2;
      build.textContent = state.multi.length < 2
        ? 'محتاج وحدتين على الأقل'
        : 'اعمل عرض مجمّع (' + state.multi.length + ')';
    }
  }

  function multiAddCodes(raw) {
    var codes = String(raw == null ? ($('multiCodes') ? $('multiCodes').value : '') : raw)
      .split(/[,\u060c\s]+/).filter(Boolean);
    var missed = [], added = 0;
    codes.forEach(function (c) {
      var f = findSelection(c);
      if (!f || inMulti(f.unit)) { missed.push(c); return; }
      if (state.multi.length && state.multi[0].project.id !== f.project.id) { missed.push(c); return; }
      if (state.multi.length >= MULTI_MAX) { missed.push(c); return; }
      state.multi.push({ project: f.project, unit: f.unit }); added++;
    });
    if ($('multiCodes')) $('multiCodes').value = '';
    renderMultiBar(); renderList();
    if (missed.length) multiNote('مش لقيته أو مش مناسب: ' + missed.join(', '));
    else if (added) multiNote('');
  }

  function multiClear() { state.multi = []; multiNote(''); renderMultiBar(); renderList(); }

  async function multiBuild() {
    if (state.multi.length < 2) return { ok: false, why: 'need at least two units' };
    var btn = $('btnMultiBuild'), old = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = 'بيجهّز…'; }
    try {
      var bytes = await buildBundlePdf(state.multi.slice());
      if (!bytes) { multiNote('واحدة من الوحدات مفيهاش سعر في الشيت — مش هينفع تدخل العرض.'); return { ok: false, why: 'no plan price' }; }
      var p = state.multi[0].project;
      var name = 'Offer - ' + docName(p.name) + ' - ' + state.multi.length + ' units' +
                 (state.theme === 'light' ? ' - white' : '') + '.pdf';
      deliverBytes(bytes, name);
      multiNote('نزل الملف: غلاف مجمّع فيه الوحدتين والإجمالي، صفحة لكل وحدة، وإقفال واحد.');
      return { ok: true, bytes: bytes.length, units: state.multi.length };
    } catch (e) {
      multiNote('حصلت مشكلة وأنا بجهّز الملف — جرّب تاني.');
      return { ok: false, why: String(e && e.message || e) };
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = old; }
      renderMultiBar();
    }
  }

  /* خطط الوحدة من الشيت نفسه — مش من الخطة المختارة في الشاشة */
  function plansForUnit(p, u) {
    var out = [];
    ['y15', 'y10', 'cash'].forEach(function (k) {
      if (!PLANS.planAllowed(p.id, k)) return;
      var st = defaultPlanState(p, u, k);
      if (!st || !st.on || !(st.price > 0)) return;
      out.push(buildPlan(p, u, st));
    });
    return out;
  }

  function findSelection(code) {
    var want = String(code || '').trim().toLowerCase(), found = null;
    allUnits().forEach(function (r) {
      if (String(r.unit.code || '').trim().toLowerCase() === want) found = r;
    });
    if (!found) allUnits().forEach(function (r) { if (!found && norm(r.unit.code) === norm(code)) found = r; });
    return found;
  }

  /* عرض واحد فيه أكتر من وحدة: غلاف مجمّع + صفحات كل وحدة + إقفال واحد */
  async function buildBundlePdf(list) {
    var docs = [];
    for (var i = 0; i < list.length; i++) {
      var plans = plansForUnit(list[i].project, list[i].unit);
      if (!plans.length) return null;
      docs.push(await unitDocFor(list[i].project, list[i].unit, plans));
    }
    var first = docs[0];
    return OfferPDF.buildBundle({
      units: docs, theme: state.theme, showCode: state.showCode,
      date: new Date(), dataDate: first.dataDate, hero: first.hero, logo: first.logo
    }, measure);
  }

  /* اسم الملف هو اللي العميل بيشوفه في واتساب: مستند، مش اسم داخلي */
  function docName(s) {
    return String(s || '')
      .replace(/[\\/:*?"<>|]+/g, '-')
      .replace(/[·–—]+/g, '-')
      .replace(/\s+/g, ' ')
      .replace(/-{2,}/g, '-')
      .replace(/^[ -]+|[ -]+$/g, '');
  }
  /* اسم الملف بيمشي للعميل، فمن غير كود الوحدة: المشروع والدور والمساحة بس */
  function fileName() {
    var p = state.selected.project, u = state.selected.unit;
    var bits = ['Offer', docName(p.name)];
    var fl = u.floor || u.zone || '';
    if (fl) bits.push(docName(fl));
    if (u.area) bits.push(String(Math.round(Number(u.area) || 0)) + ' m2');
    return bits.join(' - ') + (state.theme === 'light' ? ' - white' : '') + '.pdf';
  }

  function hintText() {
    var base = state.theme === 'dark'
      ? 'الستايل الأساسي: أسود وذهبي. صفحة A4، بيتحمل على جهازك مباشرة، من غير أي نت.'
      : 'النسخة البيضا للطبع على ورق أبيض. صفحة A4، بيتحمل على جهازك مباشرة، من غير أي نت.';
    if (!state.selected) return base;
    return base + ' هيتحمل باسم ' + '\u2066' + fileName() + '\u2069';
  }
  function updatePdfHint() { if ($('pdfHint')) $('pdfHint').textContent = hintText(); }

  function setTheme(name) {
    state.theme = (name === 'dark') ? 'dark' : 'light';
    var wrap = $('optTheme');
    if (wrap) Array.prototype.forEach.call(wrap.querySelectorAll('.seg-btn'), function (b) {
      b.classList.toggle('active', b.getAttribute('data-theme') === state.theme);
    });
    updatePdfHint();
    return state.theme;
  }

  /* الوحدة دي مفيهاش سعر للخطة المختارة؟ نقول له الخطط اللي ليها سعر ونديله زرار يختار منها */
  var PLAN_LABEL_AR = { y15: '15 سنة', y10: '10 سنين', y8: '8 سنين', y4: '4 سنين', y7: '7 سنين', cash: 'كاش' };

  function planOptions(p, u) {
    var out = [];
    ['y15', 'y10', 'y7', 'cash'].forEach(function (k) {
      if (!PLANS.planAllowed(p.id, k)) return;
      var st = defaultPlanState(p, u, k);
      if (st && st.price > 0) out.push({ k: k, label: PLAN_LABEL_AR[k] || k });
    });
    return out;
  }

  function offerPlans(p, u) {
    var hint = $('pdfHint');
    if (!hint || !p || !u) return;
    var opts = planOptions(p, u);
    hint.textContent = '';
    if (!opts.length) {
      /* الوحدة ممكن يكون لها سعر في عمود 8 سنين أو 4 سنين — دي مش "مفيش سعر"، بنقول الحقيقة */
      var extra = [];
      if (u.prices && u.prices.y8) extra.push('8 سنين ' + fmt(u.prices.y8));
      if (u.prices && u.prices.y4) extra.push('4 سنين ' + fmt(u.prices.y4));
      hint.textContent = extra.length
        ? 'الوحدة دي مفيهاش سعر 15 سنة ولا 10 سنين في الشيت. السعر موجود في: ' + extra.join(' · ') +
          '. اكتب سعر الخطة اللي عايزها بيدك في كارت الخطة، وبعدها الملف هيطلع.'
        : 'الوحدة دي مفيهاش أي سعر في الشيت — اكتب السعر بيدك في الخطة اللي عايزها، وبعدها الملف هيطلع.';
      return;
    }
    hint.appendChild(document.createTextNode('الوحدة '));
    var codeEl = document.createElement('bdi');
    codeEl.setAttribute('dir', 'ltr');
    codeEl.style.unicodeBidi = 'isolate';
    codeEl.textContent = u.code;
    hint.appendChild(codeEl);
    hint.appendChild(document.createTextNode(' مفيهاش سعر للخطة المختارة. عندها سعر في: '));
    opts.forEach(function (o, i) {
      if (i) hint.appendChild(document.createTextNode(' · '));
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = 'خطة ' + o.label;
      b.style.cssText = 'margin:0 2px;padding:1px 8px;border:1px solid #c9a227;border-radius:10px;' +
                        'background:transparent;color:inherit;font:inherit;cursor:pointer;';
      b.addEventListener('click', function () {
        includeOnly([o.k]);
        renderPlanCards();
        updatePdfHint();
        download();
      });
      hint.appendChild(b);
    });
  }

  /* الفلاتر بتحكم القايمة بس. الوحدة المختارة بتتصدّر دايماً —
     الحاجة الوحيدة اللي تمنع التصدير هي إن مفيش سعر للخطة المختارة. */
  async function download() {
    var btn = $('btnPdf');
    var old = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = 'بيجهّز الملف…'; }
    var hint0 = $('pdfHint');
    if (hint0) { hint0.className = 'hint'; hint0.textContent = 'بنجهّز الملف… الرسمات بتتحمّل، ثانية أو اتنين.'; }
    var bytes = null;
    try { bytes = await buildPdf(); } catch (e) { bytes = null; }
    finally {
      if (btn) { btn.disabled = false; btn.textContent = old; }
    }
    if (!bytes) {
      if (state.selected) offerPlans(state.selected.project, state.selected.unit);
      return;
    }
    deliverBytes(bytes);
  }

  /* تنزيل البايتس: تحميل مباشر، وفي الويب فيو تاب جديد بعرض الملف */
  function deliverBytes(bytes, nameOverride) {
    var blob = new Blob([bytes], { type: 'application/pdf' });
    var url = URL.createObjectURL(blob);
    var name = nameOverride || fileName();

    /* متصفح عادي: تحميل مباشر. ويب فيو (تطبيق الموبايل): تاب جديد بعرض الملف. */
    var inApp = /Instinct|wv\)|; wv/i.test(navigator.userAgent || '');
    if (!inApp) {
      var a = document.createElement('a');
      a.href = url; a.download = name; a.rel = 'noopener';
      document.body.appendChild(a);
      try { a.click(); } catch (e) {}
      a.remove();
    }
    showOpenFallback(url, name, inApp);
    setTimeout(function () { URL.revokeObjectURL(url); }, 120000);
  }

  /* ---------- زيب في المتصفح من غير أي مكتبة: الكارت + الكابشن + الأوفر ---------- */
  var CRC_TABLE = (function () {
    var t = [], c, n, k;
    for (n = 0; n < 256; n++) {
      c = n;
      for (k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function zipStore(files) {
    var enc = new TextEncoder();
    var parts = [], central = [], offset = 0;
    files.forEach(function (f) {
      var nameBytes = enc.encode(f.name);
      var crc = crc32(f.data);
      var lh = new Uint8Array(30 + nameBytes.length);
      var dv = new DataView(lh.buffer);
      dv.setUint32(0, 0x04034b50, true);
      dv.setUint16(4, 20, true);
      dv.setUint16(6, 0x0800, true);
      dv.setUint16(8, 0, true);
      dv.setUint16(10, 0, true); dv.setUint16(12, 0, true);
      dv.setUint32(14, crc, true);
      dv.setUint32(18, f.data.length, true);
      dv.setUint32(22, f.data.length, true);
      dv.setUint16(26, nameBytes.length, true);
      dv.setUint16(28, 0, true);
      lh.set(nameBytes, 30);
      parts.push(lh, f.data);
      var ch = new Uint8Array(46 + nameBytes.length);
      var cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, 0, true); cv.setUint16(14, 0, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, f.data.length, true);
      cv.setUint32(24, f.data.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true); cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true); cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      ch.set(nameBytes, 46);
      central.push(ch);
      offset += lh.length + f.data.length;
    });
    var cdSize = central.reduce(function (a, b) { return a + b.length; }, 0);
    var end = new Uint8Array(22);
    var ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, cdSize, true);
    ev.setUint32(16, offset, true);
    return new Blob(parts.concat(central, [end]), { type: 'application/zip' });
  }

  function bundleBase(project, unit, plan) {
    var bits = ['Offer', docName(project.name)];
    var fl = unit.floor || unit.zone || '';
    if (fl) bits.push(docName(fl));
    if (unit.area) bits.push(String(Math.round(Number(unit.area) || 0)) + ' m2');
    if (plan && plan.n) bits.push(Math.round(plan.n / 4) + ' years');
    return bits.join(' - ');
  }

  async function downloadBundle() {
    if (!state.selected) return;
    var p = state.selected.project, u = state.selected.unit;
    var btn = $('btnBundle');
    if (btn) { btn.disabled = true; btn.textContent = 'بيجهّز الرسالة…'; }
    syncCardFields();
    cardHint('بنجهّز الكارت والأوفر… ثانية أو اتنين.');
    try {
      var plans = planList();
      var plan = null;
      for (var i = 0; i < plans.length; i++) { if (plans[i] && plans[i].n === 60) { plan = plans[i]; break; } }
      if (!plan) plan = plans.length ? plans[0] : null;

      var cardCanvas = await new Promise(function (res) { renderCard(p, u, plan, res); });
      if (!cardCanvas) { cardHint('مش قادر أرسم الكارت — جرّب تاني.'); return; }
      var cardBlob = await new Promise(function (res) { cardCanvas.toBlob(res, 'image/png'); });
      var pdfBytes = null;
      try { pdfBytes = await buildPdf(); } catch (e) { pdfBytes = null; }
      if (!pdfBytes) { cardHint('مش قادر أطلع الأوفر — جرّب تاني.'); return; }

      var enc = new TextEncoder();
      var base = bundleBase(p, u, plan);
      var files = [
        { name: base + ' - card.png', data: new Uint8Array(await cardBlob.arrayBuffer()) },
        { name: base + ' - caption.txt', data: enc.encode(cardPage.caption || '') },
        { name: fileName(), data: new Uint8Array(pdfBytes) }
      ];
      var zip = zipStore(files);
      var url = URL.createObjectURL(zip);
      var a = document.createElement('a');
      a.href = url; a.download = base + '.zip'; a.rel = 'noopener';
      document.body.appendChild(a);
      try { a.click(); } catch (e) {}
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 120000);
      cardHint('الملف نزل: ' + a.download + ' — فيه الكارت والكابشن والأوفر.');
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'نزّل الكارت + الكابشن + الأوفر'; }
    }
  }

  /* ---------- رقم واتساب: تنظيف وتحقّق ---------- */
  var WA_KEY = 'taj-misr-wa-number-v1';

  /* بياخد اللي المستخدم كتبه ويرجّع أرقام دولية بس، أو '' لو مش صالح */
  function waNormalise(raw) {
    var s = String(raw == null ? '' : raw).replace(/[\s\-().\u00A0\u2013\u2014]/g, '');
    if (s.charAt(0) === '+') s = s.slice(1);
    if (s.slice(0, 2) === '00') s = s.slice(2);
    if (!/^\d+$/.test(s)) return '';
    if (s.length === 11 && s.charAt(0) === '0') s = '20' + s.slice(1);       /* 01xxxxxxxxx */
    else if (s.length === 10 && s.charAt(0) === '1') s = '20' + s;           /* 1xxxxxxxxx */
    if (s.length < 10 || s.length > 13) return '';
    return s;
  }

  function waHint(msg, bad) {
    var h = $('waHint');
    if (!h) return;
    h.className = 'hint' + (bad ? ' plan-no' : '');
    h.textContent = msg || 'الرقم بيتحفظ عندك، مش هتكتبه كل مرة. واتساب بيفتح برسالة فيها تفاصيل الأوفر.';
  }

  /* الدور في الكابشن: أرقام زي الكروت، والأرضي بلفظه */
  var FLOOR_WORD = { ground: 'Ground Floor', first: 'Floor 1', second: 'Floor 2', third: 'Floor 3',
                     fourth: 'Floor 4', fifth: 'Floor 5', sixth: 'Floor 6', seventh: 'Floor 7' };
  function floorLabel(f) {
    var k = String(f || '').trim().toLowerCase();
    return FLOOR_WORD[k] || ('Floor ' + f);
  }

  function capFirst(s) {
    s = String(s || '');
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  }

  /* نفس كابشن الكروت الإنجليزي اللي بيتبعت للعميل */
  function waCaption() {
    var p = state.selected.project, u = state.selected.unit;
    var plans = planList();
    var pl = plans[0] || null;
    var L = [];
    L.push('🏡 ' + p.name + (p.location ? ' · ' + p.location : ''));
    var sig = [];
    if (u.type) sig.push(capFirst(u.type));
    if (u.area) sig.push(fmt(u.area) + ' m²');
    if (u.floor) sig.push(floorLabel(u.floor));
    if (u.view) sig.push(u.view);
    L.push(sig.join(' · '));
    if (pl) {
      L.push('');
      L.push('Price: ' + fmt(pl.price) + ' EGP');
      L.push('');
      if (pl.planKey === 'cash') {
        L.push('Cash Payment' + (pl.cashDiscount ? ' · ' + trimPct(pl.cashDiscount) + '% cash discount' : ''));
      } else {
        L.push(pl.name + ':');
        if (pl.downPct) L.push('Down Payment ' + trimPct(pl.downPct) + '% = ' + fmt(pl.down));
        if (pl.secondPct) L.push('After 3 months ' + trimPct(pl.secondPct) + '% = ' + fmt(pl.second));
        if (pl.per) L.push('Quarterly Instalment = ' + fmt(pl.per));
        if (pl.monthly) L.push('Monthly Instalment = ' + fmt(pl.monthly));
      }
    }
    L.push('');
    L.push('Garage & Club included');
    if (p.incentive) L.push('Incentive ' + trimPct(p.incentive) + '% on spot');
    L.push('');
    L.push('Abdelrahman Elmansy');
    L.push('01224222718');
    return L.join('\n');
  }

  function sendWhatsApp() {
    if (!state.selected) { waHint('اختار وحدة الأول.', true); return; }
    var inp = $('waNumber');
    var digits = waNormalise(inp ? inp.value : '');
    if (!digits) {
      waHint('الرقم مش مظبوط. اكتبه 01xxxxxxxxx أو 201xxxxxxxxx — من غير مسافات ولا رموز.', true);
      if (inp) inp.focus();
      return;
    }
    try { window.localStorage.setItem(WA_KEY, digits); } catch (e) {}
    if (inp) inp.value = digits;
    var url = 'https://wa.me/' + digits + '?text=' + encodeURIComponent(waCaption());
    var w = window.open(url, '_blank', 'noopener');
    if (!w) { waHint('المتصفح منع فتح تاب جديد. اسمح بالنوافذ المنبثقة وجرب تاني.', true); return; }
    waHint('فاتح واتساب على ' + digits + '. لو المتصفح سأل، اختار واتساب.');
  }

  /* مشاركة الملف نفسه: شيت المشاركة بتاعة الموبايل، وواتساب بياخد الـPDF */
  async function shareOffer() {
    if (!state.selected) return;
    var btn = $('btnShare');
    var old = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = 'بيجهّز الملف…'; }
    waHint('');
    var bytes = null;
    try { bytes = await buildPdf(); } catch (e) { bytes = null; }
    if (btn) { btn.disabled = false; btn.textContent = old; }
    if (!bytes) {
      waHint('مش عارف أجهّز الملف للوحدة دي — شوف الخطط المختارة.', true);
      if (state.selected) offerPlans(state.selected.project, state.selected.unit);
      return;
    }
    var blob = new Blob([bytes], { type: 'application/pdf' });
    var file = null;
    try { file = new File([blob], fileName(), { type: 'application/pdf' }); } catch (e) { file = null; }
    var canShare = !!(file && navigator.canShare && navigator.share);
    if (canShare) { try { canShare = navigator.canShare({ files: [file] }); } catch (e) { canShare = false; } }
    if (canShare) {
      try {
        await navigator.share({ files: [file], title: fileName(), text: waCaption() });
        waHint('الملف اتبعت من شيت المشاركة.');
        return;
      } catch (e) {
        /* المستخدم قفل الشيت أو حصل خطأ: بننزّل الملف بدل ما يفضل بإيده الفاضية */
        deliverBytes(bytes);
        waHint('المشاركة اتقفلت — الملف اتنزّل على جهازك بدلها.');
        return;
      }
    }
    deliverBytes(bytes);
    waHint('المشاركة مش متاحة على المتصفح ده — الملف اتنزّل على جهازك.');
  }

  function showOpenFallback(url, name, autoOpen) {
    var hint = $('pdfHint');
    if (!hint) return;
    hint.className = 'hint plan-ok';
    hint.innerHTML = 'الملف جاهز. لو التحميل ما بدأش، ' +
      '<button type="button" class="link" id="pdfOpen">افتح الملف في تاب جديد</button> ' +
      'وسجّله من هناك.';
    var b = document.getElementById('pdfOpen');
    if (b) b.addEventListener('click', function () {
      var w = window.open(url, '_blank');
      if (!w) hint.innerHTML = 'المتصفح منع فتح التاب. جرّب من زرار «معاينة».';
    });
    if (autoOpen) {
      var w = window.open(url, '_blank');
      if (w) hint.innerHTML = 'الملف اتفتح في تاب جديد — احفظه أو شاركه من هناك.';
    }
  }

  async function preview() {
    /* التاب بيتفتح جوه نفس ضغطة الزرار، وبعدين بيتحط فيه الملف */
    var win = window.open('', '_blank');
    if (win) {
      try { win.document.write('<p style="font:16px system-ui;padding:24px">بيجهّز المعاينة…</p>'); } catch (e) {}
    }
    var bytes = null;
    try { bytes = await buildPdf(); } catch (e) { bytes = null; }
    if (!bytes) {
      if (win) win.close();
      if (state.selected) offerPlans(state.selected.project, state.selected.unit);
      return;
    }
    var blob = new Blob([bytes], { type: 'application/pdf' });
    var url = URL.createObjectURL(blob);
    if (win) { try { win.location.href = url; } catch (e) { window.open(url, '_blank'); } }
    else window.open(url, '_blank');
    setTimeout(function () { URL.revokeObjectURL(url); }, 120000);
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
    if ($('sortFilter')) $('sortFilter').addEventListener('change', function (e) { state.sort = e.target.value; renderList(); });
    if ($('btnKoshir')) $('btnKoshir').addEventListener('click', function () { setPremium(!state.premium); });

    $('btnClear').addEventListener('click', function () {
      state.areaMin = state.areaMax = null; state.floor = state.view = state.type = '';
      state.status = 'Available';
      $('areaMin').value = ''; $('areaMax').value = '';
      $('statusFilter').value = 'Available';
      refreshFilterOptions(); renderList();
    });

    ['cDown', 'cSecond', 'cYears', 'cFreq', 'cBase'].forEach(function (id) {
      if (!$(id)) return;
      $(id).addEventListener('input', function () { renderPreview(); });
      $(id).addEventListener('change', function () { renderPreview(); });
    });

    $('contractDate').addEventListener('change', function (e) {
      var v = e.target.value;
      state.contractDate = v ? new Date(v + 'T00:00:00') : new Date();
      renderPreview();
    });

    $('optCode').addEventListener('change', function (e) { state.showCode = e.target.checked; });
    if ($('btnCard')) $('btnCard').addEventListener('click', function () { syncCardFields(); downloadCard(); });
    if ($('btnBundle')) $('btnBundle').addEventListener('click', function () { downloadBundle(); });
    if ($('cardPageCaption')) {
      $('cardPageCaption').addEventListener('input', function (e) {
        cardPage.caption = e.target.value;
        cardPage.dirty = true;
      });
    }
    var oSched = $('optSched');
    if (oSched) oSched.addEventListener('change', function (e) { state.showSchedules = e.target.checked; });

    if ($('optTheme')) {
      Array.prototype.forEach.call($('optTheme').querySelectorAll('.seg-btn'), function (b) {
        b.addEventListener('click', function () { setTheme(b.getAttribute('data-theme')); });
      });
    }
    setTheme(state.theme);

    if ($('shellTheme')) {
      Array.prototype.forEach.call($('shellTheme').querySelectorAll('.seg-btn'), function (b) {
        b.addEventListener('click', function () { setShell(b.getAttribute('data-shell')); });
      });
    }

    if ($('placeWrap')) $('placeWrap').addEventListener('click', function (ev) { placeAt(ev); });
    if ($('btnPlaceClear')) $('btnPlaceClear').addEventListener('click', function () {
      var sel = state.selected;
      if (!sel) return;
      setPos(sel.project, sel.unit, null);
      renderPlaceCard(); renderUnit();
    });
    if ($('btnPlaceAdd')) $('btnPlaceAdd').addEventListener('click', function () { $('placeFile').click(); });
    if ($('placeFile')) $('placeFile').addEventListener('change', async function (ev) {
      var f = ev.target.files && ev.target.files[0];
      if (!f || !state.selected) return;
      var img = await readImageFile(f);
      if (!img) return;
      setProjectPlan(state.selected.project, img);
      ev.target.value = '';
      renderPlaceCard();
    });
    if ($('btnPlaceExport')) $('btnPlaceExport').addEventListener('click', function () { exportPositions(); });

    if ($('btnUnitPlanAdd')) $('btnUnitPlanAdd').addEventListener('click', function () { $('unitPlanFile').click(); });
    if ($('unitPlanFile')) $('unitPlanFile').addEventListener('change', async function (ev) {
      var f = ev.target.files && ev.target.files[0];
      if (!f || !state.selected) return;
      if (f.type && f.type.indexOf('image/') !== 0) {
        if ($('unitPlanHint')) {
          $('unitPlanHint').textContent = 'ارفع صورة للخطة (PNG أو JPG). لو الخطة PDF، حوّل الصفحة لصورة الأول.';
          $('unitPlanHint').className = 'hint plan-no';
        }
        ev.target.value = '';
        return;
      }
      var img = await readImageFile(f);
      if (!img) return;
      setUnitPlan(state.selected.project, state.selected.unit, img);
      ev.target.value = '';
      renderPlaceCard();
    });
    if ($('btnUnitPlanClear')) $('btnUnitPlanClear').addEventListener('click', function () {
      if (!state.selected) return;
      setUnitPlan(state.selected.project, state.selected.unit, null);
      renderPlaceCard();
    });

    /* ---------- إرسال الأوفر: واتساب + مشاركة الملف ---------- */
    try {
      var lastWa = window.localStorage.getItem(WA_KEY);
      if (lastWa && $('waNumber')) $('waNumber').value = lastWa;
    } catch (e) {}
    if ($('btnWa')) $('btnWa').addEventListener('click', function () { sendWhatsApp(); });
    if ($('waNumber')) {
      $('waNumber').addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') { ev.preventDefault(); sendWhatsApp(); }
      });
      $('waNumber').addEventListener('input', function () { waHint(''); });
    }
    if ($('btnShare')) $('btnShare').addEventListener('click', function () { shareOffer(); });

    $('btnPdf').addEventListener('click', function () { download(); });
    if ($('btnMultiBuild')) $('btnMultiBuild').addEventListener('click', function () { multiBuild(); });
    if ($('btnMultiClear')) $('btnMultiClear').addEventListener('click', function () { multiClear(); });
    if ($('btnMultiAdd')) $('btnMultiAdd').addEventListener('click', function () { multiAddCodes(); });
    if ($('multiCodes')) $('multiCodes').addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') { ev.preventDefault(); multiAddCodes(); }
    });
    renderMultiBar();
    if ($('btnSheetClose')) $('btnSheetClose').addEventListener('click', function () {
      $('offerBody').hidden = true;
      $('emptyState').hidden = false;
      document.body.classList.remove('sheet-open');
      renderList();
    });
    $('btnPreview').addEventListener('click', function () { preview(); });
  }


  /* ---------- شكل الواجهة: غامق (افتراضي) أو فاتح ---------- */
  var SHELL_KEY = 'taj-misr-offer-shell-v2';
  var LOGO_WHITE = null;

  function shellNow() {
    var v = document.documentElement.getAttribute('data-skin');
    return (v === 'light' || !v) ? 'light' : v;
  }

  function whitenLogo() {
    if (LOGO_WHITE) return LOGO_WHITE;
    var src = $('brandLogo');
    if (!src || !LOGO || !src.naturalWidth) return null;
    var w = 520, h = Math.round(w * src.naturalHeight / src.naturalWidth);
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    var g = c.getContext('2d');
    g.drawImage(src, 0, 0, w, h);
    var d = g.getImageData(0, 0, w, h), px = d.data;
    for (var i = 0; i < px.length; i += 4) {
      var lum = px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114;
      px[i] = 255; px[i + 1] = 255; px[i + 2] = 255;
      px[i + 3] = Math.max(0, Math.min(255, Math.round((255 - lum) * 1.7)));
    }
    g.putImageData(d, 0, 0);
    LOGO_WHITE = c.toDataURL('image/png');
    return LOGO_WHITE;
  }

  function paintLogo() {
    var img = $('brandLogo');
    if (!img || !LOGO) return;
    if (shellNow() === 'light') { img.src = LOGO; return; }
    var white = whitenLogo();
    img.src = white || LOGO;
  }

  function setShell(v) {
    var val = (v === 'light') ? 'light' : 'a';
    if (val === 'light') document.documentElement.removeAttribute('data-skin');
    else document.documentElement.setAttribute('data-skin', val);
    try { window.localStorage.setItem(SHELL_KEY, val); } catch (e) {}
    if ($('shellTheme')) {
      Array.prototype.forEach.call($('shellTheme').querySelectorAll('.seg-btn'), function (b) {
        b.classList.toggle('active', b.getAttribute('data-shell') === val);
      });
    }
    paintLogo();
    return val;
  }

  function shellFromStore() {
    try {
      var v = window.localStorage.getItem(SHELL_KEY);
      if (v === 'light' || v === 'a') return v;
    } catch (e) {}
    return shellNow();
  }

  /* ---------- إقلاع ---------- */
  function init() {
    if (!INV || !INV.projects || !INV.projects.length) {
      document.body.insertAdjacentHTML('afterbegin',
        '<div style="padding:20px;background:#fff3cd;color:#663c00">ملف البيانات data/inventory.js مش موجود أو فاضي.</div>');
      return;
    }
    setShell(shellFromStore());
    if (LOGO && $('brandLogo')) {
      $('brandLogo').src = LOGO;
      $('brandLogo').addEventListener('load', paintLogo, { once: true });
      paintLogo();
    }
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

  /* للاختبار: يخلي الأوفر فيه الخطط دي بس */
  function includeOnly(ids) {
    Object.keys(state.planStates).forEach(function (k) {
      state.planStates[k].on = ids.indexOf(k) >= 0;
    });
    renderPlanCards(); renderPreview();
  }

  window.OFFER_APP = {
    state: state,
    waNormalise: function (v) { return waNormalise(v); },
    waCaption: function () { return waCaption(); },
    sendWhatsApp: function () { sendWhatsApp(); },
    selectByCode: function (code) {
      var want = String(code || '').trim().toLowerCase();
      var found = null;
      allUnits().forEach(function (r) {
        if (String(r.unit.code || '').trim().toLowerCase() === want) found = r;
      });
      if (!found) {
        allUnits().forEach(function (r) { if (!found && norm(r.unit.code) === norm(code)) found = r; });
      }
      if (!found) return null;
      state.projectId = found.project.id;
      refreshFilterOptions(); renderList(); selectUnit(found.project, found.unit);
      return found.unit;
    },
    exportBundle: async function (codes) {
      var list = (codes || []).map(findSelection).filter(Boolean);
      if (list.length < 2) return { ok: false, why: 'need at least two units' };
      var bytes = await buildBundlePdf(list);
      if (!bytes) return { ok: false, why: 'one of the units has no plan price' };
      if (!state.selected) { state.projectId = list[0].project.id; selectUnit(list[0].project, list[0].unit); }
      deliverBytes(bytes);
      return { ok: true, bytes: bytes.length, units: list.length };
    },
    setPlan: function (id) { includeOnly([id]); },
    setPlans: function (ids) { includeOnly(ids); },
    editPlan: function (id, field, value) { editPlan(id, field, value); return state.planStates[id]; },
    setCustom: function (cfg) {
      cfg = cfg || {};
      var key = cfg.base || 'y10';
      includeOnly([key]);
      var st = state.planStates[key];
      if (!st) return;
      if (cfg.down != null) st.downPct = +cfg.down;
      if (cfg.second != null) st.secondPct = +cfg.second;
      if (cfg.freq) st.freq = cfg.freq;
      if (cfg.years != null) {
        st.years = +cfg.years;
        st.n = st.years * (st.freq === 'monthly' ? 12 : 4);
      }
      st.touched = {};
      var price = st.price || 0;
      st.down = r2(price * st.downPct / 100);
      st.second = r2(price * st.secondPct / 100);
      var rest = Math.max(0, r2(price - st.down - st.second));
      st.per = st.n ? r2(rest / st.n) : 0;
      st.monthly = r2(st.per / 3);
      renderPlanCards(); renderPreview();
    },
    multi: {
      add: function (codes) { multiAddCodes(codes); return state.multi.map(function (x) { return x.unit.code; }); },
      toggle: function (code) { var f = findSelection(code); if (f) multiToggle(f.project, f.unit, null); return state.multi.map(function (x) { return x.unit.code; }); },
      clear: function () { multiClear(); },
      list: function () { return state.multi.map(function (x) { return x.unit.code; }); },
      build: function () { return multiBuild(); }
    },
    buildPdf: buildPdf,
    setTheme: setTheme,
    setShell: setShell,
    shellNow: shellNow,
    fileName: fileName,
    placePlanFor: placePlanFor,
    getPos: getPos,
    setPos: setPos,
    setProjectPlan: setProjectPlan,
    projectPlan: projectPlan,
    setUnitPlan: setUnitPlan,
    unitPlan: unitPlan
  };
})();
