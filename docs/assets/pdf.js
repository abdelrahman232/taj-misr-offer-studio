/* ------------------------------------------------------------------
   pdf.js — مولد PDF مكتوب من الصفر (A4، من غير أي مكتبة خارجية)
   صفحة 1: صورة المشروع + بيانات الوحدة + السعر والخطة + الخدمات + الشروط + QR
   بعدها: جدول السداد، ثم الماستر بلان (لو معروف مكان المبنى)، ثم خطة الوحدة.
   ------------------------------------------------------------------ */

var OfferPDF = (function () {

  var W = 595.28, H = 841.89;          // A4 بالنقاط
  var M = 46;                          // الهامش
  var RIGHT = W - M;

  /* ---------------- الثيمات: أبيض (الافتراضي) وأسود وذهبي ----------------
     الثيم بيتغيّر مرة واحدة قبل ما الصفحات تترسم، فكل الألوان تحت بتتقرأ من C. */
  var THEMES = {
    light: {
      page:       null,
      ink:        [0.086, 0.082, 0.059],
      soft:       [0.29, 0.275, 0.22],
      gray:       [0.45, 0.43, 0.37],
      gold:       [0.663, 0.522, 0.247],
      softgold:   [0.796, 0.694, 0.502],
      rule:       [0.878, 0.847, 0.784],
      band:       [0.973, 0.961, 0.933],
      dark:       [0.129, 0.122, 0.098],
      white:      [1, 1, 1],
      rowAlt:     [0.988, 0.984, 0.972],
      stripFill:  [0.984, 0.976, 0.957],
      tagFill:    [0.129, 0.122, 0.098],
      tagText:    [1, 1, 1],
      halo:       [1, 1, 1],
      panel:      null,
      panelStroke:[0.878, 0.847, 0.784]
    },
    dark: {
      page:       [0.055, 0.051, 0.043],
      ink:        [0.976, 0.965, 0.937],
      soft:       [0.804, 0.784, 0.729],
      gray:       [0.639, 0.620, 0.565],
      gold:       [0.878, 0.769, 0.514],
      softgold:   [0.663, 0.522, 0.247],
      rule:       [0.235, 0.220, 0.184],
      band:       [0.098, 0.090, 0.075],
      dark:       [0.976, 0.965, 0.937],
      white:      [1, 1, 1],
      rowAlt:     [0.098, 0.090, 0.075],
      stripFill:  [0.098, 0.090, 0.075],
      tagFill:    [0.937, 0.906, 0.824],
      tagText:    [0.086, 0.082, 0.059],
      halo:       [1, 1, 1],
      panel:      [1, 1, 1],
      panelStroke:[0.663, 0.522, 0.247]
    }
  };
  var C = THEMES.light, DARK = false;
  function setTheme(name) {
    DARK = (name === 'dark');
    C = DARK ? THEMES.dark : THEMES.light;
    return DARK ? 'dark' : 'light';
  }

  var SPECIAL = { '·':0xB7, '²':0xB2, '•':0x95, '–':0x96, '—':0x97, '’':0x92, '“':0x93, '”':0x94, '€':0x80, '×':0xD7, '÷':0xF7 };

  function enc(str) {
    var out = '';
    for (var i = 0; i < str.length; i++) {
      var ch = str[i], code = ch.charCodeAt(0);
      if (SPECIAL[ch] != null) code = SPECIAL[ch];
      if (code < 32) continue;
      if (code < 127) {
        if (ch === '(' || ch === ')' || ch === '\\') out += '\\' + ch; else out += ch;
      } else if (code <= 255) {
        out += '\\' + code.toString(8).padStart(3, '0');
      } else out += '?';
    }
    return out;
  }

  function num(n) { return (Math.round(n * 1000) / 1000).toString(); }

  /* ---------------- document core ---------------- */
  function Doc(measure) {
    this.measure = measure || function (t, f, s) { return t.length * s * 0.5; };
    this.pages = [];
    this.images = [];
    this.cur = null;
    this.newPage();
  }

  Doc.prototype.addImage = function (name, bytes, w, h) {
    this.images.push({ name: name, bytes: bytes, w: w, h: h });
    return name;
  };

  Doc.prototype.newPage = function () {
    this.cur = { ops: [] }; this.pages.push(this.cur);
    if (C.page) this.rect(0, 0, W, H, { fill: C.page });
    return this;
  };
  Doc.prototype._op = function (s) { this.cur.ops.push(s); };
  Doc.prototype.width = function (t, f, s) { return this.measure(String(t), f || 'F1', s || 10); };

  Doc.prototype.text = function (text, x, y, o) {
    o = o || {};
    var font = o.font || 'F1', size = o.size || 10, color = o.color || C.ink;
    var s = String(text == null ? '' : text);
    var w = this.width(s, font, size), px = x;
    if (o.align === 'right') px = x - w;
    else if (o.align === 'center') px = x - w / 2;
    this._op(num(color[0]) + ' ' + num(color[1]) + ' ' + num(color[2]) + ' rg');
    this._op('BT /' + font + ' ' + num(size) + ' Tf 1 0 0 1 ' + num(px) + ' ' + num(H - y) + ' Tm (' + enc(s) + ') Tj ET');
    return w;
  };

  Doc.prototype.rect = function (x, y, w, h, o) {
    o = o || {};
    if (o.fill) {
      var f = o.fill;
      this._op(num(f[0]) + ' ' + num(f[1]) + ' ' + num(f[2]) + ' rg');
      this._op(num(x) + ' ' + num(H - y - h) + ' ' + num(w) + ' ' + num(h) + ' re f');
    }
    if (o.stroke) {
      var s = o.stroke;
      this._op(num(s[0]) + ' ' + num(s[1]) + ' ' + num(s[2]) + ' RG');
      this._op(num(o.lineWidth || 0.7) + ' w');
      this._op(num(x) + ' ' + num(H - y - h) + ' ' + num(w) + ' ' + num(h) + ' re S');
    }
  };

  Doc.prototype.line = function (x1, y1, x2, y2, o) {
    o = o || {};
    var c = o.color || C.rule;
    this._op(num(c[0]) + ' ' + num(c[1]) + ' ' + num(c[2]) + ' RG');
    this._op(num(o.width || 0.7) + ' w');
    this._op(num(x1) + ' ' + num(H - y1) + ' m ' + num(x2) + ' ' + num(H - y2) + ' l S');
  };

  /* مسار: [['M',x,y],['L',x,y],['C',x1,y1,x2,y2,x,y]] بإحداثيات من فوق */
  Doc.prototype.path = function (cmds, o) {
    o = o || {};
    var s = '';
    for (var i = 0; i < cmds.length; i++) {
      var c = cmds[i];
      if (c[0] === 'M') s += num(c[1]) + ' ' + num(H - c[2]) + ' m ';
      else if (c[0] === 'L') s += num(c[1]) + ' ' + num(H - c[2]) + ' l ';
      else if (c[0] === 'C') s += num(c[1]) + ' ' + num(H - c[2]) + ' ' + num(c[3]) + ' ' + num(H - c[4]) + ' ' + num(c[5]) + ' ' + num(H - c[6]) + ' c ';
    }
    if (o.fill) {
      var f = o.fill;
      this._op(num(f[0]) + ' ' + num(f[1]) + ' ' + num(f[2]) + ' rg');
      s += ' f';
    }
    if (o.stroke) {
      var st = o.stroke;
      this._op(num(st[0]) + ' ' + num(st[1]) + ' ' + num(st[2]) + ' RG');
      this._op(num(o.lineWidth || 0.8) + ' w');
      this._op('1 j 1 J');
      s += ' S';
    }
    this._op(s);
  };

  Doc.prototype.circle = function (cx, cy, r, o) {
    var k = 0.5523 * r;
    this.path([
      ['M', cx + r, cy],
      ['C', cx + r, cy + k, cx + k, cy + r, cx, cy + r],
      ['C', cx - k, cy + r, cx - r, cy + k, cx - r, cy],
      ['C', cx - r, cy - k, cx - k, cy - r, cx, cy - r],
      ['C', cx + k, cy - r, cx + r, cy - k, cx + r, cy]
    ], o);
  };

  Doc.prototype.panel = function (x, y, w, h, pad) {
    if (!C.panel) return;
    pad = (pad == null) ? 9 : pad;
    this.rect(x - pad, y - pad, w + pad * 2, h + pad * 2, { fill: C.panel });
    this.rect(x - pad, y - pad, w + pad * 2, h + pad * 2, { stroke: C.panelStroke, lineWidth: 0.6 });
  };

  Doc.prototype.image = function (name, x, y, w, h, flipX) {
    var m = flipX
      ? ('-' + num(w) + ' 0 0 ' + num(h) + ' ' + num(x + w) + ' ' + num(H - y - h))
      : (num(w) + ' 0 0 ' + num(h) + ' ' + num(x) + ' ' + num(H - y - h));
    this._op('q ' + m + ' cm /' + name + ' Do Q');
  };

  /* صورة مقصوصة: بترسم الجزء (sx,sy,sw,sh) من الصورة — بإحداثيات نسبية من فوق شمال —
     جوه المستطيل (dx,dy,dw,dh)، والباقي بيتقص بالـ clip */
  Doc.prototype.imageCrop = function (name, sx, sy, sw, sh, dx, dy, dw, dh) {
    var fw = dw / sw, fh = dh / sh;
    var X = dx - sx * fw;
    var Ytop = dy - sy * fh;
    this._op('q ' + num(dx) + ' ' + num(H - dy - dh) + ' ' + num(dw) + ' ' + num(dh) + ' re W n');
    this._op(num(fw) + ' 0 0 ' + num(fh) + ' ' + num(X) + ' ' + num(H - Ytop - fh) + ' cm /' + name + ' Do Q');
  };

  Doc.prototype.wrap = function (text, font, size, maxW) {
    var words = String(text).split(/\s+/), lines = [], line = '';
    for (var i = 0; i < words.length; i++) {
      var t = line ? line + ' ' + words[i] : words[i];
      if (this.width(t, font, size) > maxW && line) { lines.push(line); line = words[i]; }
      else line = t;
    }
    if (line) lines.push(line);
    return lines;
  };

  /* ---------------- serialization ---------------- */
  Doc.prototype.toBytes = function () {
    var chunks = [], len = 0;
    function asciiBytes(s) {
      var a = new Uint8Array(s.length);
      for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) & 0xff;
      return a;
    }
    function push(x) {
      var b = (typeof x === 'string') ? asciiBytes(x) : x;
      chunks.push(b); len += b.length;
    }

    var objs = [];
    var nPages = this.pages.length;
    var nImgs = this.images.length;
    var firstImgObj = 7;
    var firstPageObj = 7 + nImgs;
    var pageNums = [], contentNums = [];
    for (var i = 0; i < nPages; i++) {
      pageNums.push(firstPageObj + i * 2);
      contentNums.push(firstPageObj + i * 2 + 1);
    }

    objs.push({ n: 1, body: '<< /Type /Catalog /Pages 2 0 R >>' });
    objs.push({ n: 2, body: '<< /Type /Pages /Kids [' + pageNums.map(function (n) { return n + ' 0 R'; }).join(' ') + '] /Count ' + nPages + ' >>' });
    objs.push({ n: 3, body: '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>' });
    objs.push({ n: 4, body: '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>' });
    objs.push({ n: 5, body: '<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold /Encoding /WinAnsiEncoding >>' });
    objs.push({ n: 6, body: '<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman /Encoding /WinAnsiEncoding >>' });

    var xobj = '';
    for (var im = 0; im < nImgs; im++) {
      var img = this.images[im], n = firstImgObj + im;
      objs.push({
        n: n, binary: true,
        head: '<< /Type /XObject /Subtype /Image /Width ' + img.w + ' /Height ' + img.h +
              ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + img.bytes.length + ' >>\nstream\n',
        tail: '\nendstream', data: img.bytes
      });
      xobj += ' /' + img.name + ' ' + n + ' 0 R';
    }
    var xobjRef = nImgs ? ' /XObject <<' + xobj + ' >>' : '';

    for (var p = 0; p < nPages; p++) {
      var content = this.pages[p].ops.join('\n');
      objs.push({
        n: pageNums[p],
        body: '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + num(W) + ' ' + num(H) + '] ' +
              '/Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R /F4 6 0 R >>' + xobjRef + ' >> ' +
              '/Contents ' + contentNums[p] + ' 0 R >>'
      });
      objs.push({
        n: contentNums[p],
        head: '<< /Length ' + content.length + ' >>\nstream\n',
        body: content, tail: '\nendstream'
      });
    }

    objs.sort(function (a, b) { return a.n - b.n; });

    push('%PDF-1.4\n');
    var offsets = {};
    for (var k = 0; k < objs.length; k++) {
      var o = objs[k];
      offsets[o.n] = len;
      push(o.n + ' 0 obj\n');
      if (o.binary) { push(o.head); push(o.data); push(o.tail + '\n'); }
      else if (o.head) { push(o.head); push(o.body); push(o.tail + '\n'); }
      else push(o.body + '\n');
      push('endobj\n');
    }

    var xrefStart = len, maxN = objs[objs.length - 1].n;
    var xref = 'xref\n0 ' + (maxN + 1) + '\n0000000000 65535 f \n';
    for (var n2 = 1; n2 <= maxN; n2++) {
      var off = offsets[n2];
      xref += (off == null ? '0000000000 65535 f ' : String(off).padStart(10, '0') + ' 00000 n ') + '\n';
    }
    push(xref);
    push('trailer\n<< /Size ' + (maxN + 1) + ' /Root 1 0 R >>\nstartxref\n' + xrefStart + '\n%%EOF\n');

    var out = new Uint8Array(len), at = 0;
    for (var c = 0; c < chunks.length; c++) { out.set(chunks[c], at); at += chunks[c].length; }
    return out;
  };

  /* ================= offer document ================= */

  var MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  function fmtDate(d) { return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear(); }

  function fmtMoney(n) {
    if (n == null || isNaN(n)) return '—';
    var fixed = Math.round(n * 100) / 100;
    var s = (Math.abs(fixed - Math.round(fixed)) < 1e-9) ? String(Math.round(fixed)) : fixed.toFixed(2);
    var parts = s.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return parts.join('.');
  }

  function trimNum(n) { return String(Math.round(n * 100) / 100); }

  function titleCase(s) {
    return String(s || '').replace(/\S+/g, function (t) {
      return t.charAt(0).toUpperCase() + t.slice(1).toLowerCase();
    });
  }

  var P_BASE = 0, P_TOTAL = 0;   /* صفحة الباندل: ترقيم متصل بدل ما كل وحدة تبدأ من 1 */
  function footer(d, pageNo, totalPages) {
    /* من غير اسم ولا رقم تليفون — الخط ورقم الصفحة بس */
    d.line(M, 786, RIGHT, 786, { color: DARK ? C.softgold : C.rule, width: DARK ? 0.5 : 0.6 });
    var n = pageNo + P_BASE;
    var t = P_TOTAL || totalPages;
    d.text('Page ' + n + (t ? ' of ' + t : ''), RIGHT, 799,
           { font: 'F1', size: 8, color: C.gray, align: 'right' });
  }

  /* أيقونات الخدمات — خطوط بسيطة بلون الذهبي */
  function iconWaves(d, cx, cy) {
    var o = { stroke: C.gold, lineWidth: 0.9 };
    for (var row = 0; row < 2; row++) {
      var y = cy - 2 + row * 4.5;
      d.path([['M', cx - 7, y], ['C', cx - 4, y - 2.4, cx - 2, y - 2.4, cx, y],
              ['C', cx + 2, y + 2.4, cx + 4, y + 2.4, cx + 7, y]], o);
    }
  }
  function iconHouse(d, cx, cy) {
    var o = { stroke: C.gold, lineWidth: 0.9 };
    d.path([['M', cx - 7, cy - 1], ['L', cx, cy - 7], ['L', cx + 7, cy - 1]], o);
    d.path([['M', cx - 5, cy - 1], ['L', cx - 5, cy + 6], ['L', cx + 5, cy + 6], ['L', cx + 5, cy - 1]], o);
    d.path([['M', cx - 1.6, cy + 6], ['L', cx - 1.6, cy + 1.6], ['L', cx + 1.6, cy + 1.6], ['L', cx + 1.6, cy + 6]], o);
  }
  function iconCourt(d, cx, cy) {
    var o = { stroke: C.gold, lineWidth: 0.9 };
    d.rect(cx - 8, cy - 5.5, 16, 11, o);
    d.line(cx, cy - 5.5, cx, cy + 5.5, { color: C.gold, width: 0.7 });
    d.line(cx - 8, cy, cx + 8, cy, { color: C.gold, width: 0.7 });
  }
  function iconParking(d, cx, cy) {
    d.circle(cx, cy, 7.2, { stroke: C.gold, lineWidth: 0.9 });
    d.text('P', cx, cy + 3.1, { font: 'F2', size: 8.5, color: C.gold, align: 'center' });
  }

  function servicesStrip(d, y) {
    var h = 44;
    d.rect(M, y, RIGHT - M, h, { fill: C.stripFill });
    d.line(M, y, RIGHT, y, { color: C.rule, width: 0.6 });
    d.line(M, y + h, RIGHT, y + h, { color: C.rule, width: 0.6 });

    var items = [
      ['Swimming Pools', iconWaves],
      ['Club House', iconHouse],
      ['Tennis Court', iconCourt],
      ['Parking', iconParking]
    ];
    var colW = (RIGHT - M) / items.length;
    items.forEach(function (it, i) {
      var cx = M + colW * i + colW / 2;
      it[1](d, cx, y + 17);
      d.text(it[0], cx, y + 36, { font: 'F2', size: 8, color: C.soft, align: 'center' });
      if (i > 0) d.line(M + colW * i, y + 8, M + colW * i, y + h - 8, { color: C.rule, width: 0.5 });
    });
  }

  /* doc = {project, unit, plans[], date, dataDate, showCode,
            hero, logo, masterPlan, planPages[], qr}
     صفحة 1: الوحدة + جدول الخطط (سعر/مقدم/بعد 3 شهور/ربع سنوي/شهري) + سطور قليلة.
     بعدها: الماستر بلان، ثم جدول السداد لكل خطة، ثم خطة الوحدة. */
  /* build() = one unit. buildBundle() draws several units into the same document.
     drawUnit() is the whole page sequence for one unit; it never creates the Doc. */
  function build(doc, measure) {
    P_BASE = 0; P_TOTAL = 0;
    /* الثيم لازم يتظبط قبل إنشاء أول صفحة، وإلا الغلاف بياخد خلفية الرندر اللي قبله */
    setTheme(doc.theme);
    var d = new Doc(measure);
    drawUnit(d, doc, doc);
    return d.toBytes();
  }

  function drawUnit(d, doc, outer, opts) {
    setTheme(outer.theme);
    var unit = doc.unit, project = doc.project;
    var plans = (doc.plans || []).filter(function (p) { return p && p.price; });
    var offerDate = doc.date || new Date();
    var showCode = doc.showCode !== false;
    var dataDate = doc.dataDate || fmtDate(offerDate);

    /* صفحة 1 بتضيّق نفسها على قد عدد الخطط، عشان الأربع خطط تدخل من غير زحمة */
    var nP = plans.length;
    var rowH = (nP >= 4) ? 27 : (nP === 3 ? 29 : 31);
    var rH   = (nP >= 4) ? 50 : (nP === 3 ? 54 : 56);

    /* ---- images ---- */
    var heroH = 0;
    if (doc.hero && doc.hero.bytes) {
      d.addImage('Hero', doc.hero.bytes, doc.hero.w, doc.hero.h);
      /* الثيم الغامق بياخد صورة أطول، فالليجن الداخلي بيقلّ لو الخطط كتير */
      heroH = DARK ? 320 : (nP >= 4 ? 148 : 172);
    }
    var logo = doc.logo;
    var logoH = 30, logoW = 0;
    if (logo && logo.bytes) { d.addImage('Logo', logo.bytes, logo.w, logo.h); logoW = logoH * (logo.w / logo.h); }
    function logoAt(x, y, w, h) {
      if (C.panel && !(logo && logo.chip === false)) d.rect(x - 7, y - 5, w + 14, h + 10, { fill: C.panel });
      d.image('Logo', x, y, w, h);
    }

    var planPages = (doc.planPages || []).filter(function (p) { return p && p.bytes; });
    planPages.forEach(function (p, i) { d.addImage('Plan' + i, p.bytes, p.w, p.h); });

    var master = doc.masterPlan && doc.masterPlan.bytes ? doc.masterPlan : null;
    if (master && master.plain) {
      d.addImage('Map', master.bytes, master.w, master.h);
      if (master.extra && master.extra.bytes) d.addImage('MapCtx', master.extra.bytes, master.extra.w, master.extra.h);
    } else if (master) {
      d.addImage('Master', master.bytes, master.w, master.h);
      if (master.zoom && master.zoom.bytes) d.addImage('Zoom', master.zoom.bytes, master.zoom.w, master.zoom.h);
    }

    if (doc.closing && doc.closing.bytes) {
      d.addImage('Closing', doc.closing.bytes, doc.closing.w, doc.closing.h);
    }


    var typeLabel = titleCase(unit.type || '');
    if (unit.design) typeLabel = (typeLabel ? typeLabel + ' · ' : '') + unit.design;
    if (unit.coShare) typeLabel = (typeLabel ? typeLabel + ' · ' : '') + unit.coShare + '% co-share';

    /* اللابل المطبوع: من غير أي لاحقة سهم زي ( 50% ) */
    function offerCode(u) {
      return String((u && u.code) || '').replace(/\s*\(\s*\d+\s*%\s*\)\s*$/, '').trim();
    }

    if (!(opts && opts.skipCover)) {
    /* ================= صفحة 1 ================= */
    if (DARK) {
      /* صفحة 1 على لغة الريفيرنس: اسم المشروع فوق شمال، المطوّر فوق يمين،
         عنوان الوحدة بحرف كبير، سطر بيانات، الأرقام، والصورة تحت. */

      /* ---- فوق: المشروع والمطوّر ---- */
      d.text(project.name, M, 46, { font: 'F3', size: 20, color: C.ink });
      d.text('Taj Misr', RIGHT, 36, { font: 'F2', size: 7.4, color: C.ink, align: 'right' });
      d.text('Developments', RIGHT, 45, { font: 'F1', size: 7, color: C.gray, align: 'right' });
      if (project.location) d.text(project.location.toUpperCase(), M, 60, { font: 'F1', size: 7.2, color: C.gold });

      /* ---- عنوان الوحدة: مش بيكرر اللي في سطر المشروع فوق ---- */
      var head1 = [];
      var pname = String(project.name || '').toLowerCase();
      if (unit.cs) head1.push('Co-Share');
      else if (unit.type && pname.indexOf(String(unit.type).toLowerCase()) < 0) head1.push(titleCase(unit.type));
      if (unit.design) head1.push(unit.design);
      var head2 = [];
      if (unit.area) head2.push(fmtMoney(unit.area) + ' m²');
      var floorTxt = (unit.floor || unit.zone) ? String(unit.floor || unit.zone)
                   : (project.id === 'taj-tower-1' ? 'Ground' : '—');
      if (floorTxt !== '—') head2.push('Floor ' + floorTxt);

      var titleSize = 25;
      var t1 = head1.join('  ·  ');
      while (titleSize > 15 && d.width(t1, 'F3', titleSize) > RIGHT - M) titleSize -= 1;
      var ty1 = 104;
      if (t1) { d.text(t1, M, ty1, { font: 'F3', size: titleSize, color: C.white }); ty1 += 24; }
      if (head2.length) d.text(head2.join('  ·  '), M, ty1, { font: 'F3', size: titleSize, color: C.white });

      d.line(M, ty1 + 14, M + 44, ty1 + 14, { color: C.gold, width: 1.2 });

      /* ---- سطر البيانات: 5 خانات زي الريفيرنس ---- */
      var fy = ty1 + 36;
      var fx = showCode ? [M, M + 104, M + 196, M + 268] : [M, M + 120, M + 232];
      var flabels = [], fvals = [];
      if (showCode) { flabels.push('UNIT'); fvals.push(offerCode(unit)); }
      flabels.push('FLOOR', 'GROSS AREA', 'VIEW');
      fvals.push((unit.floor || unit.zone) ? String(unit.floor || unit.zone) : (project.id === 'taj-tower-1' ? 'Ground' : '—'),
                 unit.area ? fmtMoney(unit.area) + ' m²' : '—',
                 unit.view || '—');
      for (var fi = 0; fi < flabels.length; fi++) {
        d.text(flabels[fi], fx[fi], fy, { font: 'F1', size: 6.2, color: C.gray });
        var vs = 9.2;
        while (vs > 6.6 && d.width(String(fvals[fi]), 'F2', vs) > (fi === 4 ? RIGHT - fx[4] : 96)) vs -= 0.2;
        d.text(String(fvals[fi]), fx[fi], fy + 13, { font: 'F2', size: vs, color: C.ink });
      }

      /* ---- الأرقام: أربع خطط، من غير كلام تحت الأسماء ---- */
      d.text('PLANS & PRICES', M, fy + 38, { font: 'F1', size: 7, color: C.gold });
      var kx = [M, M + 176, M + 292, M + 380, M + 458, RIGHT];
      var ky = fy + 54, krh = 50;
      d.text('PLAN', kx[0], ky, { font: 'F1', size: 6, color: C.gray });
      d.text('PRICE (EGP)', kx[1], ky, { font: 'F1', size: 6, color: C.gray, align: 'right' });
      d.text('DOWN PAYMENT', kx[2], ky, { font: 'F1', size: 6, color: C.gray, align: 'right' });
      d.text('AFTER 3 MONTHS', kx[3], ky, { font: 'F1', size: 6, color: C.gray, align: 'right' });
      d.text('QUARTERLY', kx[4], ky, { font: 'F1', size: 6, color: C.gray, align: 'right' });
      d.text('MONTHLY', kx[5], ky, { font: 'F1', size: 6, color: C.gray, align: 'right' });
      d.line(M, ky + 7, RIGHT, ky + 7, { color: C.softgold, width: 0.6 });

      var kry = ky + 12;
      plans.forEach(function (plan) {
        var tyy = kry + 22;
        d.text(plan.name, kx[0], tyy, { font: 'F2', size: 10.5, color: C.ink });
        d.text(fmtMoney(plan.price), kx[1], tyy, { font: 'F2', size: 10.5, color: C.gold, align: 'right' });
        var cells2 = [
          [kx[2], plan.down ? fmtMoney(plan.down) : '—'],
          [kx[3], plan.second ? fmtMoney(plan.second) : '—'],
          [kx[4], plan.per ? fmtMoney(plan.per) : '—'],
          [kx[5], plan.monthly ? fmtMoney(plan.monthly) : '—']
        ];
        cells2.forEach(function (c) {
          d.text(c[1], c[0], tyy, { font: 'F1', size: 8.4, color: c[1] === '—' ? C.rule : C.ink, align: 'right' });
        });
        d.line(M, kry + krh - 6, RIGHT, kry + krh - 6, { color: C.rule, width: 0.4 });
        kry += krh;
      });

      /* ---- سطر واحد صغير: الجراج والحافز وأساس السعر ---- */
      var oneNote = 'Garage & club included' +
        (project.incentive ? ' · Incentive ' + trimNum(project.incentive) + '% on spot payment' : '') +
        ' · ' + (doc.anyManual ? 'figures as agreed, base list per the sheet of ' : 'prices per the availability sheet of ') + dataDate;
      d.text(oneNote, M, kry + 12, { font: 'F1', size: 7, color: C.soft });

      /* ---- خط إقفال الصفحة، من غير QR ومن غير اسم أو رقم ---- */
      var yS = kry + 18;
      d.line(M, yS, RIGHT, yS, { color: C.softgold, width: 0.5 });

      /* ---- الصورة تحت، بعرض الصفحة ---- */
      if (heroH) {
        d.image('Hero', 0, H - heroH, W, heroH);          /* الصورة لآخر الصفحة، من غير شريط فاضي تحتها */
        d.line(0, H - heroH, W, H - heroH, { color: C.softgold, width: 0.5 });
      }
    } else {

    /* ---- hero band ---- */
    var yTop = 0;
    if (heroH) {
      d.image('Hero', 0, 0, W, heroH);
      d.rect(0, heroH, W, 3, { fill: C.gold });
      yTop = heroH + 3;
    } else {
      d.rect(0, 0, W, 6, { fill: C.gold });
      yTop = 6;
    }

    /* ---- العنوان: في الغامق على الصورة نفسها، وفي الأبيض شريط مستقل تحت الصورة ---- */
    var ySec;
    if (DARK && heroH) {
      d.line(M, heroH - 30, M + 42, heroH - 30, { color: C.gold, width: 1.1 });
      d.text('UNIT OFFER  ·  ' + fmtDate(offerDate).toUpperCase(), M, heroH - 42,
             { font: 'F1', size: 7.4, color: C.gold });
      d.text(project.name, M, heroH - 60, { font: 'F3', size: 20, color: C.white });
      d.text((showCode ? 'Unit ' + unit.code : '') + (unit.area ? '  ·  ' + fmtMoney(unit.area) + ' m²' : ''),
             RIGHT, heroH - 42, { font: 'F1', size: 8.6, color: C.ink, align: 'right' });
      d.line(M, heroH + 29, RIGHT, heroH + 29, { color: C.softgold, width: 0.5 });
      ySec = heroH + 29 + 24;
    } else {
      var yLogo = yTop + 20;
      if (logoW) logoAt(M, yLogo, logoW, logoH);
      else d.text('TAJ MISR', M, yLogo + 22, { font: 'F3', size: 15, color: C.gold });

      d.text('UNIT OFFER', RIGHT, yLogo + 13, { font: 'F3', size: 16, color: C.gold, align: 'right' });
      d.text(showCode ? 'Unit ' + unit.code : project.name, RIGHT, yLogo + 27,
             { font: 'F2', size: 9.5, color: C.ink, align: 'right' });
      d.text(fmtDate(offerDate), RIGHT, yLogo + 39, { font: 'F1', size: 8.5, color: C.gray, align: 'right' });

      var yRule = yLogo + logoH + 12;
      d.line(M, yRule, RIGHT, yRule, { color: C.rule, width: 0.8 });
      ySec = yRule + 22;
    }

    /* ---- unit facts ---- */
    d.text('PROJECT & UNIT', M, ySec, { font: 'F2', size: 8.5, color: C.gold });

    var facts = [
      ['Project', project.name],
      ['Location', project.location || '—'],
      ['Unit type', typeLabel || '—'],
      ['Area', unit.area ? fmtMoney(unit.area) + ' m²' : '—'],
      ['Floor', (unit.floor || unit.zone) ? String(unit.floor || unit.zone) : (project.id === 'taj-tower-1' ? 'Ground' : '—')],
      ['View', unit.view || '—'],
      ['Unit code', showCode ? unit.code : '—'],
      ['Status', unit.status || '—']
    ];

    var colX = [M, 306], y0 = ySec + 18;
    for (var i = 0; i < facts.length; i++) {
      var col = i % 2, row = Math.floor(i / 2);
      var x = colX[col], y = y0 + row * rowH;
      d.text(facts[i][0].toUpperCase(), x, y, { font: 'F1', size: 7, color: C.gray });
      d.text(String(facts[i][1]), x, y + 12, { font: 'F2', size: 11, color: C.ink });
      d.line(x, y + rowH - 8, x + 243, y + rowH - 8, { color: C.rule, width: 0.5 });
    }

    /* ---- plans table ---- */
    var yPT = y0 + 4 * rowH + 14;
    d.text('PLANS & PRICES', M, yPT, { font: 'F2', size: 8.5, color: C.gold });

    var cPlan = M, cPrice = M + 214, cDown = M + 310, cSecond = M + 398,
        cQ = M + 454, cM = RIGHT;
    var hY = yPT + 20;
    /* في الغامق: الأرقام على لوحة واحدة هادية، من غير صناديق لكل صف */
    if (DARK) d.rect(M - 12, hY - 15, RIGHT - M + 24, 27 + plans.length * rH, { fill: C.band });
    d.text('PLAN', cPlan, hY, { font: 'F1', size: 6.4, color: C.gray });
    d.text('PRICE (EGP)', cPrice, hY, { font: 'F1', size: 6.4, color: C.gray, align: 'right' });
    d.text('DOWN PAYMENT', cDown, hY, { font: 'F1', size: 6.4, color: C.gray, align: 'right' });
    d.text('AFTER 3 MONTHS', cSecond, hY, { font: 'F1', size: 6.4, color: C.gray, align: 'right' });
    d.text('QUARTERLY', cQ, hY, { font: 'F1', size: 6.4, color: C.gray, align: 'right' });
    d.text('MONTHLY', cM, hY, { font: 'F1', size: 6.4, color: C.gray, align: 'right' });
    d.line(M, hY + 6, RIGHT, hY + 6, { color: C.softgold, width: 0.7 });

    var ry = hY + 10;
    plans.forEach(function (plan, pi) {
      if (!DARK && pi % 2 === 1) d.rect(M - 4, ry, RIGHT - M + 8, rH, { fill: C.rowAlt });
      var ty = ry + 16;
      d.text(plan.name, cPlan, ty, { font: 'F2', size: 10.5, color: C.ink });
      d.text(fmtMoney(plan.price), cPrice, ty, { font: 'F2', size: 10.5, color: C.gold, align: 'right' });

      var sub = plan.sub || '';
      var subLines = sub ? d.wrap(sub, 'F1', 6.7, 150).slice(0, 2) : [];
      subLines.forEach(function (l, li) {
        d.text(l, cPlan, ty + 11 + li * 8.4, { font: 'F1', size: 6.8, color: C.gray });
      });

      var cells = [
        [cDown, plan.down ? fmtMoney(plan.down) : '—'],
        [cSecond, plan.second ? fmtMoney(plan.second) : '—'],
        [cQ, plan.per ? fmtMoney(plan.per) : '—'],
        [cM, plan.monthly ? fmtMoney(plan.monthly) : '—']
      ];
      cells.forEach(function (c) {
        d.text(c[1], c[0], ty, { font: 'F1', size: 8.2, color: c[1] === '—' ? C.rule : C.ink, align: 'right' });
      });
      d.line(M, ry + rH - 2, RIGHT, ry + rH - 2, { color: C.rule, width: 0.5 });
      ry += rH;
    });

    /* ---- short notes ---- */
    var notes = [];
    plans.forEach(function (plan) {
      if (plan.cashDiscount) {
        notes.push('Cash price includes a ' + trimNum(plan.cashDiscount) + '% cash discount on the ' +
                   (plan.cashBase || '15-year') + ' price.');
      }
    });
    if (unit.coShare) notes.push('This offer is for a ' + unit.coShare + '% co-share of the unit; the price shown is the share price.');
    notes.push('Garage & club included' + (project.incentive ? ' · Incentive ' + trimNum(project.incentive) + '% on spot payment' : '') + '.');
    notes.push(doc.anyManual
      ? 'Figures as agreed · base list per the developer\'s availability sheet, ' + dataDate + ' · subject to change until the reservation is confirmed.'
      : 'Prices per the developer\'s availability sheet, ' + dataDate + ' · subject to change until the reservation is confirmed.');

    var ny = ry + 14;
    notes.forEach(function (n) {
      d.wrap(n, 'F1', 7.8, RIGHT - M).forEach(function (l, li) {
        d.text(l, M, ny + li * 10, { font: 'F1', size: 7.8, color: C.soft });
      });
      ny += Math.max(1, d.wrap(n, 'F1', 7.8, RIGHT - M).length) * 10 + 2;
    });

    /* ---- services: سطر واحد هادي ---- */
    var ySrv = ny + 10;
    d.text('Swimming pools · Club house · Tennis court · Parking', RIGHT, ySrv,
           { font: 'F1', size: 7.4, color: C.gray, align: 'right' });

    /* ---- خط إقفال الصفحة والبراند، من غير QR ومن غير اسم أو رقم ---- */
    var ySign = 716;
    d.line(M, ySign, RIGHT, ySign, { color: DARK ? C.softgold : C.rule, width: DARK ? 0.5 : 0.8 });
    d.text('TAJ MISR', RIGHT, ySign + 26, { font: 'F3', size: 12.5, color: C.gold, align: 'right' });
    d.text('Developments', RIGHT, ySign + 39, { font: 'F1', size: 7.5, color: C.gray, align: 'right' });

    } }

    /* ---- ترتيب الصفحات زي الأوفر المرجعي: 1 صورة المشروع، 2 تعريف، 3 الماستر بلان،
       4 رسم الوحدة، 5 الخطط، 6 صورة الإقفال — وجداول السداد الكاملة بعدهم لو اتطلبت ---- */
    var schedPlans = doc.schedules ? plans.filter(function (p) {
      return p.rows && p.rows.length > 1;
    }) : [];
    var schedPages = schedPlans.length;
    /* صفحات الرسم: الماستر بلان (المبنى متعلّم عليه) وبعده بلاطة/رسمة الوحدة.
       خريطة الموقع العامة (plain) بتطلع لوحدها بس لما مفيش بلاطة، زي البرج. */
    var showMaster = !!(master && (master.plain ? !planPages.length : true));
    var masterPages = showMaster ? 1 : 0;
    var showIntro = !!doc.intro;
    var introPages = showIntro ? 1 : 0;
    var plansPages = plans.length ? 1 : 0;
    var closingPages = (doc.closing && doc.closing.bytes) ? 1 : 0;
    var platePages = introPages + masterPages + planPages.length + plansPages;
    var totalPages = 1 + platePages + schedPages + closingPages;

    if (!DARK) footer(d, 1, totalPages);   /* في الغامق اسمه ورقمه فوق الصورة، مش محتاجين فوتر */

    /* ================= صفحة 2: تعريف بالمشروع والوحدة ================= */
    if (showIntro) {
      d.newPage();
      d.rect(0, 0, W, 6, { fill: C.gold });
      if (logoW) logoAt(M, 34, logoW * 0.85, logoH * 0.85);
      d.text('THE PROJECT', M, 78, { font: 'F1', size: 7.4, color: C.gold });
      d.text(project.name, M, 106, { font: 'F3', size: 23, color: C.ink });
      if (project.location) d.text(project.location, M, 124, { font: 'F1', size: 8.8, color: C.gray });
      d.line(M, 140, RIGHT, 140, { color: C.rule, width: 0.6 });

      var iy = 166;
      (doc.intro.paragraphs || []).forEach(function (para) {
        d.wrap(para, 'F1', 9.4, RIGHT - M).forEach(function (l) {
          d.text(l, M, iy, { font: 'F1', size: 9.4, color: C.soft });
          iy += 13.6;
        });
        iy += 8;
      });

      var irows = doc.intro.rows || [];
      if (irows.length) {
        var cy2 = iy + 8, ch = irows.length * 20 + 14;
        d.rect(M, cy2, RIGHT - M, ch, { fill: C.band, stroke: C.panelStroke, lineWidth: 0.6 });
        d.rect(M, cy2, 2.6, ch, { fill: C.gold });
        var ry = cy2 + 17;
        irows.forEach(function (r) {
          d.text(r[0], M + 16, ry, { font: 'F1', size: 8.8, color: C.gray });
          var vSize = 9.4;
          while (vSize > 7.4 && d.width(r[1], 'F2', vSize) > (RIGHT - M - 120)) vSize -= 0.2;
          d.text(r[1], RIGHT - 16, ry, { font: 'F2', size: vSize, color: C.ink, align: 'right' });
          ry += 20;
        });
      }

      footer(d, 2, totalPages);
    }

    /* ---- الماستر بلان: الموقع العام + تكبير حول مبنى الوحدة ---- */
    if (showMaster && master.plain) {
      d.newPage();
      if (logoW) logoAt(M, 30, logoW * 0.9, logoH * 0.9);
      d.text('LOCATION MAP', RIGHT, 44, { font: 'F3', size: 14, color: C.gold, align: 'right' });
      d.text(project.name + (project.location ? ' · ' + project.location : ''), RIGHT, 58,
             { font: 'F1', size: 8.5, color: C.gray, align: 'right' });
      if (showCode) d.text('Unit ' + unit.code, RIGHT, 70, { font: 'F1', size: 8, color: C.soft, align: 'right' });
      d.line(M, 84, RIGHT, 84, { color: C.rule, width: 0.8 });

      var mapW = RIGHT - M;
      var mapH = mapW * master.h / master.w;
      var mapY = 100;
      d.panel(M, mapY, mapW, mapH);
      d.image('Map', M, mapY, mapW, mapH);
      d.rect(M, mapY, mapW, mapH, { stroke: C.rule, lineWidth: 0.5 });
      if (master.caption) d.text(master.caption, M, mapY + mapH + (DARK ? 24 : 14), { font: 'F1', size: 7.8, color: C.gray });

      if (master.extra && master.extra.bytes) {
        var exY = mapY + mapH + 30;
        var exH = mapW * master.extra.h / master.extra.w;
        if (exY + exH > 770) { exH = 770 - exY; }
        d.panel(M, exY, mapW, exH);
        d.image('MapCtx', M, exY, mapW, exH);
        d.rect(M, exY, mapW, exH, { stroke: C.rule, lineWidth: 0.5 });
        if (master.extra.caption) d.text(master.extra.caption, M, exY + exH + (DARK ? 24 : 14), { font: 'F1', size: 7.8, color: C.gray });
      }

      footer(d, 2, totalPages);
    } else if (showMaster) {
      d.newPage();
      var pageNoM = 2;

      if (logoW) logoAt(M, 30, logoW * 0.9, logoH * 0.9);
      d.text('LOCATION ON MASTER PLAN', RIGHT, 44, { font: 'F3', size: 14, color: C.gold, align: 'right' });
      d.text(project.name + ' · ' + (master.label || ''), RIGHT, 58, { font: 'F1', size: 8.5, color: C.gray, align: 'right' });
      if (showCode) d.text('Unit ' + unit.code, RIGHT, 70, { font: 'F1', size: 8, color: C.soft, align: 'right' });
      d.line(M, 84, RIGHT, 84, { color: C.rule, width: 0.8 });

      /* شريط بالوحدة والمبنى زي الريفيرنس */
      var barTxt2 = (showCode ? 'Unit ' + unit.code + '  ·  ' : '') + project.name;
      var barW2 = d.width(barTxt2, 'F2', 8) + 18;
      d.rect(M, 92, barW2, 18, { fill: C.tagFill });
      d.text(barTxt2, M + 9, 104.5, { font: 'F2', size: 8, color: C.tagText });

      var zoom = master.zoom && master.zoom.bytes ? master.zoom : null;

      var lw = zoom ? 168 : (RIGHT - M);
      var lh = lw * master.h / master.w;
      var lx = M, ly = 122;

      /* من غير تكبير: الخطة تاخد عرض الصفحة كلها تقريباً، وتقعد على طول تحت الشريط،
         والكابشن يلزق فيها — مفيش فراغ فوق ولا تحت غير هامش الصفحة */
      if (!zoom) {
        var mpW = W - 24, mpH = 646 - ly - 34;
        lw = mpW; lh = lw * master.h / master.w;
        if (lh > mpH) { lh = mpH; lw = lh * master.w / master.h; }
        lx = M + ((RIGHT - M) - lw) / 2;
        ly = 118;
      }
      d.panel(lx, ly, lw, lh);
      d.image('Master', lx, ly, lw, lh);
      d.rect(lx, ly, lw, lh, { stroke: C.rule, lineWidth: 0.5 });

      if (zoom) {
        if (typeof master.mx === 'number') {
          var smx = lx + master.mx * lw, smy = ly + master.my * lh;
          d.circle(smx, smy, 6, { stroke: C.halo, lineWidth: 3 });
          d.circle(smx, smy, 6, { stroke: C.gold, lineWidth: 1.6 });
        }
        if (master.box) {
          d.rect(lx + master.box.x * lw, ly + master.box.y * lh,
                 master.box.w * lw, master.box.h * lh, { stroke: C.gold, lineWidth: 1.1 });
        }

        var tx2 = lx + lw + 20, tw2 = RIGHT - tx2;
        d.text(master.label || ('Building ' + master.building), tx2, ly + 14, { font: 'F3', size: 15, color: C.ink });
        d.text(project.name + (project.location ? ' · ' + project.location : ''), tx2, ly + 30,
               { font: 'F1', size: 8.5, color: C.gray });
        var mnotes = [
          'The gold ring marks where this unit sits: building ' + (master.building || '') +
            ', unit position ' + (master.pos || '') + ' on the developer\'s units layout.',
          'Building and position read off the plan itself, then matched to the unit code and to the unit plan on the next page.',
          'Master plan supplied by the developer and shown unaltered.'
        ];
        var ny2 = ly + 50;
        mnotes.forEach(function (n) {
          var ls = d.wrap(n, 'F1', 7.6, tw2);
          ls.forEach(function (l, i) { d.text(l, tx2, ny2 + i * 10, { font: 'F1', size: 7.6, color: C.soft }); });
          ny2 += ls.length * 10 + 5;
        });

        var zw = RIGHT - M, zy = ly + lh + 20;
        var zh = zw * zoom.h / zoom.w;
        var maxH = 760 - zy;
        if (zh > maxH) { zh = maxH; zw = zh * zoom.w / zoom.h; }
        var zxL = M + ((RIGHT - M) - zw) / 2;
        d.panel(zxL, zy, zw, zh);
        d.image('Zoom', zxL, zy, zw, zh);
        d.rect(zxL, zy, zw, zh, { stroke: C.rule, lineWidth: 0.5 });

        var mx = zxL + zoom.mx * zw, my = zy + zoom.my * zh;
        var rr2 = Math.max(12, Math.min(34, zw * 0.032));
        d.circle(mx, my, rr2, { stroke: C.halo, lineWidth: 4.2 });
        d.circle(mx, my, rr2, { stroke: C.gold, lineWidth: 2.2 });
        d.circle(mx, my, 2.2, { fill: C.gold });

        var tag = master.code || master.label || 'Building';
        var tw3 = d.width(tag, 'F2', 8) + 13;
        var tx3 = (mx + rr2 + 8 + tw3 < zxL + zw) ? mx + rr2 + 8 : mx - rr2 - 8 - tw3;
        d.rect(tx3, my - 8, tw3, 16, { fill: C.tagFill });
        d.text(tag, tx3 + 6.5, my + 3, { font: 'F2', size: 8, color: C.tagText });

        d.text('Enlarged around ' + (master.label || 'the building') + ' · master plan shown as supplied by the developer.',
               M, Math.min(zy + zh + 16, 782), { font: 'F1', size: 7.6, color: C.gray });
      } else if (master.noRing) {
        /* المبنى معروف بالرقم بس مكانه على الخطة مش متأكد منه: بنسمّيه ومش بنحط دايرة */
        d.text('Building ' + (master.building || '') + ' · this unit\'s building on the developer\'s master plan.',
               M, ly + lh + 26, { font: 'F1', size: 7.6, color: C.soft });
        d.wrap('The building is named here but not ringed: its position on this plan has not been confirmed, and a ring in the wrong place is worse than no ring.', 'F1', 7.6, RIGHT - M)
          .forEach(function (l, i) {
            d.text(l, M, ly + lh + 38 + i * 10, { font: 'F1', size: 7.6, color: C.gray });
          });
      } else {
        /* علامة المبنى على الخطة الكاملة: دايرة ذهبي + تاج بالرقم */
        if (typeof master.mx === 'number' && typeof master.my === 'number') {
          var pmx = lx + master.mx * lw, pmy = ly + master.my * lh;
          var prr = Math.max(13, Math.min(26, lw * 0.016));
          d.circle(pmx, pmy, prr, { stroke: C.halo, lineWidth: 4.4 });
          d.circle(pmx, pmy, prr, { stroke: C.gold, lineWidth: 2.4 });
          var ptag = master.building ? ('BUILDING ' + master.building) : (master.label || 'BUILDING');
          var ptw = d.width(ptag, 'F2', 8) + 14;
          var ptx = (pmx + prr + 10 + ptw < lx + lw) ? pmx + prr + 10 : pmx - prr - 10 - ptw;
          var pty = Math.max(ly + 8, pmy - prr - 22);
          d.line(ptx + ptw / 2, pty + 17, pmx, pmy - prr, { color: C.gold, width: 1 });
          d.rect(ptx, pty, ptw, 17, { fill: C.tagFill });
          d.text(ptag, ptx + 7, pty + 11.5, { font: 'F2', size: 8, color: C.tagText });
          d.text('Building ' + (master.building || '') + ' · ringed on the developer\'s master plan. The plan and its printed building numbers are the developer\'s own.',
                 M, ly + lh + 24, { font: 'F1', size: 7.6, color: C.soft });
        } else {
          d.text('Building ' + (master.building || '') + ' on the developer\'s master plan.',
                 M, ly + lh + 26, { font: 'F1', size: 7.6, color: C.gray });
        }
      }

      footer(d, pageNoM + introPages, totalPages);
    }


    /* ---- صفحات خطة الوحدة / بلاطة الدور (رسم المطوّر كما هو) ---- */
    planPages.forEach(function (p, i) {
      d.newPage();
      var pageNo = 1 + introPages + masterPages + i + 1;

      if (logoW) logoAt(M, 30, logoW * 0.9, logoH * 0.9);
      d.text(p.heading || 'UNIT PLAN', RIGHT, 44, { font: 'F3', size: 14, color: C.gold, align: 'right' });
      d.text(p.subtitle || (project.name + ' · ' + (unit.area ? fmtMoney(unit.area) + ' m²' : '') + (showCode ? ' · Unit ' + unit.code : '')),
             RIGHT, 58, { font: 'F1', size: 8.5, color: C.gray, align: 'right' });
      d.text(p.title || '', RIGHT, 70, { font: 'F1', size: 8, color: C.soft, align: 'right' });
      d.line(M, 84, RIGHT, 84, { color: C.rule, width: 0.8 });

      /* شريط بعرض الصفحة: الوحدة والمشروع شمال، والمساحة والدور يمين */
      var barTxt = (showCode ? 'Unit ' + unit.code + '  ·  ' : '') + project.name;
      var barRight = (unit.area ? fmtMoney(unit.area) + ' m²' : '') +
                     ((unit.floor || unit.zone) ? '  ·  Floor ' + (unit.floor || unit.zone)
                       : (project.id === 'taj-tower-1' ? '  ·  Floor Ground' : ''));
      d.rect(M, 92, RIGHT - M, 20, { fill: DARK ? C.band : [0.973, 0.961, 0.933] });
      d.rect(M, 92, RIGHT - M, 20, { stroke: C.softgold, lineWidth: 0.5 });
      d.text(barTxt, M + 10, 105.5, { font: 'F2', size: 8.4, color: C.gold });
      if (barRight) d.text(barRight, RIGHT - 10, 105.5, { font: 'F1', size: 8.4, color: C.soft, align: 'right' });

      var caps = Array.isArray(p.caption) ? p.caption : (p.caption ? [p.caption] : []);
      var capLines = [];
      caps.forEach(function (line) {
        d.wrap(line, 'F1', 8, RIGHT - M).forEach(function (l) { capLines.push(l); });
        capLines.push(null);
      });
      var capH = capLines.length * 10;
      var factsH = 62;
      /* الرسم بياخد عرض الصفحة كلها تقريباً، والبلوك كله (رسم + كابشن + بيانات) بيقعد
         على طول تحت الشريط — مفيش فراغ فوق الرسم ولا تحته */
      var lh3 = 236 * p.h / p.w;
      var locH = p.pos ? (lh3 + 96) : 0;
      var availW2 = W - 24, availH2 = 786 - 124 - (capH ? 16 + capH : 0) - factsH - locH, top2 = 124;
      var dw2, dh2, dx2 = (W - availW2) / 2, dy2 = top2;
      if (p.pos) {
        /* صفحة مقصوصة: الرسم بيملا المساحة كلها (مش شريط رفيع وفاضل أسود) */
        dw2 = availW2; dh2 = availH2;
      } else {
        var scale2 = Math.min(availW2 / p.w, availH2 / p.h);
        dw2 = p.w * scale2; dh2 = p.h * scale2;
        dx2 = (W - dw2) / 2;
      }

      d.panel(dx2, dy2, dw2, dh2);
      if (p.pos) {
        /* القص حوالين رقم الدكان المطبوع، بنسبة تخلّي منطقة القص بنفس نسبة الصندوق */
        var sw = 0.11;
        var sh = sw * (p.w / p.h) / (dw2 / dh2);
        if (sh > 1) { sh = 1; sw = sh * (dw2 / dh2) * (p.h / p.w); }
        var sx = Math.min(Math.max(p.pos[0] - sw / 2, 0), 1 - sw);
        var sy = Math.min(Math.max(p.pos[1] - sh / 2, 0), 1 - sh);
        d.imageCrop('Plan' + i, sx, sy, sw, sh, dx2, dy2, dw2, dh2);
        d.rect(dx2, dy2, dw2, dh2, { stroke: C.rule, lineWidth: 0.5 });
        p._crop = { sx: sx, sy: sy, sw: sw, sh: sh };
        p._markCrop = { x: (p.pos[0] - sx) / sw, y: (p.pos[1] - sy) / sh, r: Math.max(9, Math.min(64, 120 * dw2 / (sw * p.w))) };
      } else {
        d.image('Plan' + i, dx2, dy2, dw2, dh2, !!p.mirror);
      }

      /* علامة الوحدة: دايرة ذهبي + تاج بكود الوحدة، فوق رسم المطوّر من غير أي تعديل عليه */
      var markList = (p.marks && p.marks.length) ? p.marks : (p.mark ? [p.mark] : []);
      if (p._markCrop) markList = [{ x: p._markCrop.x, y: p._markCrop.y, code: showCode ? unit.code : '', r: p._markCrop.r }];
      markList.forEach(function (mkOne) {
        var mkx = dx2 + mkOne.x * dw2, mky = dy2 + mkOne.y * dh2;
        var rr = mkOne.r || 8.5, fs = rr > 16 ? 9 : 8, th = rr > 16 ? 17 : 16;
        d.circle(mkx, mky, rr, { stroke: C.halo, lineWidth: 3.8 });
        d.circle(mkx, mky, rr, { stroke: C.gold, lineWidth: 1.7 });
        d.circle(mkx, mky, 1.3, { fill: C.gold });
        var mlbl = mkOne.code || '';
        if (mlbl) {
          var mtw = d.width(mlbl, 'F2', fs) + 12;
          var above = (mky - (rr + th + 12) > dy2 + 2);
          var mty = above ? mky - (rr + th + 12) : mky + rr + 4;
          var mtx = mkx + rr + 2;
          if (mtx + mtw > RIGHT) mtx = mkx - rr - 2 - mtw;
          if (mtx < M) mtx = M;
          d.line(mkx + rr * 0.7, mky - (above ? rr * 0.7 : -rr * 0.7), mtx + 4, mty + (above ? th : 0), { color: C.gold, width: 0.7 });
          d.rect(mtx, mty, mtw, th, { fill: C.tagFill });
          d.text(mlbl, mtx + 6, mty + th - 5, { font: 'F2', size: fs, color: C.tagText });
        }
      });

      var capY = dy2 + dh2 + (DARK ? 18 : 12);
      capLines.forEach(function (l) {
        if (l === null) { capY += 4; return; }
        d.text(l, M, capY, { font: 'F1', size: 8, color: C.gray });
        capY += 10;
      });

      /* بيانات الوحدة تحت الرسم، زي بلوك الحقائق في صفحة الماستر بلان بالريفيرنس */
      var pfy = capY + 18;
      d.line(M, pfy, RIGHT, pfy, { color: DARK ? C.softgold : C.rule, width: 0.5 });
      var pfl = [], pfv = [];
      if (showCode) { pfl.push('UNIT'); pfv.push(offerCode(unit)); }
      pfl.push('FLOOR', 'GROSS AREA', 'VIEW');
      pfv.push((unit.floor || unit.zone) ? String(unit.floor || unit.zone) : (project.id === 'taj-tower-1' ? 'Ground' : '—'),
               unit.area ? fmtMoney(unit.area) + ' m²' : '—',
               unit.view || '—');
      var pfx = showCode ? [M, M + 104, M + 196, M + 268] : [M, M + 120, M + 232];
      for (var pfi = 0; pfi < pfl.length; pfi++) {
        d.text(pfl[pfi], pfx[pfi], pfy + 16, { font: 'F1', size: 6.2, color: C.gray });
        d.text(String(pfv[pfi]), pfx[pfi], pfy + 29, { font: 'F2', size: 9, color: C.ink });
      }

      /* اللوكيتور: الورقة الكاملة صغيرة في الركن، ومستطيل بيوضّح مكان القص */
      if (p._crop) {
        var lw3 = 236;
        var lx3 = RIGHT - lw3, ly3 = Math.min(pfy + 74, 786 - lh3 - 18);
        d.text('WHERE THIS UNIT SITS ON THE SHEET', lx3, ly3 - 12, { font: 'F1', size: 6.2, color: C.gray });
        d.panel(lx3, ly3, lw3, lh3);
        d.image('Plan' + i, lx3, ly3, lw3, lh3);
        d.rect(lx3 + p._crop.sx * lw3, ly3 + p._crop.sy * lh3,
               p._crop.sw * lw3, p._crop.sh * lh3, { stroke: C.gold, lineWidth: 1.2 });
      }

      footer(d, pageNo, totalPages);
    });

    /* ================= صفحة 5: الخطط (15 سنة و10 سنين) ================= */
    if (plansPages) {
      d.newPage();
      var pNoPl = 1 + platePages;
      if (logoW) logoAt(M, 30, logoW * 0.9, logoH * 0.9);
      d.text('PAYMENT PLANS', RIGHT, 44, { font: 'F3', size: 14, color: C.gold, align: 'right' });
      d.text(project.name + ' · ' + (unit.area ? fmtMoney(unit.area) + ' m²' : '') +
             ((unit.floor || unit.zone) ? ' · ' + (unit.floor || unit.zone) : ''),
             RIGHT, 58, { font: 'F1', size: 8.5, color: C.gray, align: 'right' });
      d.line(M, 74, RIGHT, 74, { color: DARK ? C.softgold : C.rule, width: 0.6 });

      /* الأعمدة للخطط اللي بتتقسم فعلاً (مقدم + أقساط). الكاش مش تقسيمة، فمكانه في سطر "also available".
         والخطة الموقوفة بتاخد مكانها بعنوانها وبكلمة withheld بدل ما نصف الصفحة يفضل فاضي. */
      var splitPlans = plans.filter(function (p) { return p.n && p.per; });
      var flatPlans = plans.filter(function (p) { return !(p.n && p.per); });
      var blockedPlans = doc.blockedPlans || [];
      var slots = splitPlans.slice(0, 2).map(function (p) { return { plan: p }; });
      for (var bs = 0; bs < blockedPlans.length && slots.length < 2; bs++) slots.push({ blocked: blockedPlans[bs] });
      var rest = flatPlans.concat(splitPlans.slice(2));
      var colW3 = (RIGHT - M - 24) / 2;
      slots.forEach(function (slot, pi3) {
        var cx3 = M + pi3 * (colW3 + 24);
        d.rect(cx3, 100, colW3, 1, { fill: C.softgold });

        if (slot.blocked) {
          d.text(slot.blocked.name, cx3, 124, { font: 'F3', size: 15, color: C.gray });
          d.text('Withheld', cx3, 150, { font: 'F3', size: 17, color: C.soft });
          d.wrap(slot.blocked.why, 'F1', 8.4, colW3).forEach(function (l, li) {
            d.text(l, cx3, 176 + li * 11.5, { font: 'F1', size: 8.4, color: C.gray });
          });
          d.line(cx3, 168, cx3 + colW3, 168, { color: C.rule, width: 0.4 });
          return;
        }

        var plan = slot.plan;
        d.text(plan.name, cx3, 124, { font: 'F3', size: 15, color: C.gold });
        d.text('EGP ' + fmtMoney(plan.price), cx3, 150, { font: 'F3', size: 17, color: C.ink });

        var rows3 = [];
        if (plan.down) rows3.push(['Down payment', fmtMoney(plan.down)]);
        if (plan.second) rows3.push(['Payment after 3 months', fmtMoney(plan.second)]);
        if (plan.n && plan.per) rows3.push(['Balance over ' + plan.n + ' quarters', fmtMoney(plan.rest)]);
        if (plan.per) rows3.push(['Quarterly instalment', fmtMoney(plan.per)]);
        if (plan.monthly) rows3.push(['Monthly equivalent', fmtMoney(plan.monthly)]);
        if (!plan.n) rows3.push(['Payment', 'one amount on contract']);
        var ry3 = 178;
        rows3.forEach(function (r) {
          d.text(r[0], cx3, ry3, { font: 'F1', size: 9, color: C.soft });
          var sz = 9.6;
          while (sz > 7.6 && d.width(r[1], 'F2', sz) > colW3 - 120) sz -= 0.2;
          d.text(r[1], cx3 + colW3, ry3, { font: 'F2', size: sz, color: C.ink, align: 'right' });
          d.line(cx3, ry3 + 6, cx3 + colW3, ry3 + 6, { color: C.rule, width: 0.4 });
          ry3 += 26;
        });
        if (plan.n) {
          d.wrap('First instalment three months after the contract date; the monthly figure is the quarterly instalment divided by three.',
                 'F1', 7.2, colW3).forEach(function (l, li) {
            d.text(l, cx3, ry3 + 4 + li * 9.6, { font: 'F1', size: 7.2, color: C.gray });
          });
        }
      });

      if (rest.length) {
        var altY = 470;
        d.line(M, altY - 14, RIGHT, altY - 14, { color: C.rule, width: 0.5 });
        d.text('Also available on this unit', M, altY, { font: 'F1', size: 8.4, color: C.gold });
        var altTxt = rest.map(function (pl) { return pl.name + ' EGP ' + fmtMoney(pl.price); }).join('   ·   ');
        d.wrap(altTxt, 'F2', 10.5, RIGHT - M).forEach(function (l, i) {
          d.text(l, M, altY + 22 + i * 15, { font: 'F2', size: 10.5, color: C.ink });
        });
      }

      var notesY = 560;
      d.line(M, notesY - 16, RIGHT, notesY - 16, { color: C.rule, width: 0.5 });
      var notes = [
        'Prices are per the availability sheet of ' + dataDate + ' and are subject to the developer\'s confirmation at the time of reservation.',
        'Garage and club membership are included' + (project.incentive ? ', and a ' + trimNum(project.incentive) + '% incentive applies on spot payment.' : '.'),
        'The first instalment falls three months after the contract date; the monthly figure is the quarterly instalment divided by three.'
      ];
      var nny = notesY;
      notes.forEach(function (n) {
        d.wrap(n, 'F1', 7.8, RIGHT - M).forEach(function (l) {
          d.text(l, M, nny, { font: 'F1', size: 7.8, color: C.gray });
          nny += 11;
        });
        nny += 3;
      });

      footer(d, pNoPl, totalPages);
    }

    /* ================= صفحة 6: صورة الإقفال ================= */
    if (closingPages && !(opts && opts.skipClosing)) {
      d.newPage();
      var cl = doc.closing;
      var chh = W * (cl.h / cl.w);
      if (chh > 470) { chh = 470; }
      var cww = chh * (cl.w / cl.h);
      if (cww > W) { cww = W; chh = cww * cl.h / cl.w; }
      d.image('Closing', 0, 0, W, chh);
      d.rect(0, chh, W, 3, { fill: C.gold });
      d.text('TAJ MISR DEVELOPMENTS', M, chh + 46, { font: 'F1', size: 7.6, color: C.gold });
      d.text(String(project.name).toUpperCase(), M, chh + 86, { font: 'F3', size: 26, color: C.ink });
      var sub2 = [];
      if (project.location) sub2.push(project.location);
      if (unit.area) sub2.push(fmtMoney(unit.area) + ' m²');
      if (unit.floor || unit.zone) sub2.push(String(unit.floor || unit.zone));
      if (sub2.length) d.text(sub2.join('  ·  '), M, chh + 106, { font: 'F1', size: 9.6, color: C.soft });
      d.line(M, chh + 124, M + 44, chh + 124, { color: C.gold, width: 1.2 });
      d.text('Taj Misr Developments' + (project.location ? ' · ' + project.location : ''), M, chh + 148, { font: 'F1', size: 8.4, color: C.gray });
      footer(d, totalPages, totalPages);
    }

    /* ============ صفحات السداد الكاملة (اختياري): كل خطة في صفحة ============ */
    schedPlans.forEach(function (plan, si) {
      var pageNoS = 1 + platePages + si + 1;
      var perColS = Math.min(34, Math.ceil(plan.rows.length / 2)), colCountS = 2;

      d.newPage();
      if (logoW) logoAt(M, 30, logoW * 0.9, logoH * 0.9);
      d.text('PAYMENT SCHEDULE', RIGHT, 44, { font: 'F3', size: 14, color: C.gold, align: 'right' });
      d.text(project.name + ' · ' + (unit.area ? fmtMoney(unit.area) + ' m²' : '') +
             (showCode ? ' · Unit ' + unit.code : '') + ' · ' + plan.name,
             RIGHT, 58, { font: 'F1', size: 8.5, color: C.gray, align: 'right' });
      d.line(M, 74, RIGHT, 74, { color: DARK ? C.softgold : C.rule, width: 0.6 });

      /* سطر واحد بالأرقام الأساسية تحت العنوان */
      d.text('Total contract value', M, 94, { font: 'F1', size: 7.4, color: C.gray });
      d.text('EGP ' + fmtMoney(plan.price), M + 96, 94, { font: 'F2', size: 9, color: C.gold });
      d.text((plan.n ? plan.n + ' quarterly instalments' : '') +
             (plan.per ? ' of ' + fmtMoney(plan.per) : '') +
             (plan.monthly ? '  ·  monthly equivalent ' + fmtMoney(plan.monthly) : ''),
             RIGHT, 94, { font: 'F1', size: 7.4, color: C.soft, align: 'right' });
      d.line(M, 102, RIGHT, 102, { color: C.rule, width: 0.5 });

      var colW = 243, gap = RIGHT - (M + colW * 2), colXs = [M, M + colW + gap];
      var rows = plan.rows;

      for (var c2 = 0; c2 < colCountS; c2++) {
        var slice = rows.slice(c2 * perColS, (c2 + 1) * perColS);
        if (!slice.length) continue;
        var cx = colXs[c2], yh = 120;
        d.text('#', cx, yh, { font: 'F1', size: 7, color: C.gray });
        d.text('DUE DATE', cx + 32, yh, { font: 'F1', size: 7, color: C.gray });
        d.text('AMOUNT (EGP)', cx + colW, yh, { font: 'F1', size: 7, color: C.gray, align: 'right' });
        d.line(cx, yh + 5, cx + colW, yh + 5, { color: C.softgold, width: 0.6 });

        var rry = yh + 21;
        for (var q = 0; q < slice.length; q++) {
          var row = slice[q];
          var label = row.kind === 'down' ? 'DP' : row.kind === 'second' ? '2nd' : String(row.no);
          if (!DARK && q % 2 === 0) d.rect(cx, rry - 8, colW, 15.5, { fill: C.rowAlt });
          d.text(label, cx, rry, { font: 'F1', size: 7.8, color: C.gray });
          d.text(fmtDate(row.date), cx + 32, rry, { font: 'F1', size: 8.3, color: C.ink });
          d.text(fmtMoney(row.amount), cx + colW, rry, { font: 'F2', size: 8.3, color: C.ink, align: 'right' });
          rry += 15.5;
        }
      }

      /* لو الجدول أطول من عمودين، نكمّل في صفحة تانية بنفس الخطة */
      var tyTot = 120 + 21 + perColS * 15.5 + 12;
      if (tyTot < 760) {
        d.line(M, tyTot, RIGHT, tyTot, { color: DARK ? C.softgold : C.rule, width: 0.6 });
        d.text('Down payment and the after-3-months payment are included in the schedule above.',
               M, tyTot + 14, { font: 'F1', size: 7.6, color: C.gray });
        var firstRow = rows[0], lastRow = rows[rows.length - 1];
        d.text(rows.length + ' payments in total, from ' + fmtDate(firstRow.date) + ' to ' + fmtDate(lastRow.date) + '.',
               M, tyTot + 26, { font: 'F1', size: 7.6, color: C.soft });
      }

      footer(d, pageNoS, totalPages);
    });
  }

  /* ================= bundle: more than one unit in one offer ================= */
  function drawBundleCover(d, bundle, units) {
    var p0 = units[0].project;
    var names = [], cities = [];
    units.forEach(function (u) {
      if (names.indexOf(u.project.name) < 0) names.push(u.project.name);
      if (u.project.location && cities.indexOf(u.project.location) < 0) cities.push(u.project.location);
    });
    d.text(names.join('  ·  '), M, 46, { font: 'F3', size: 20, color: C.ink });
    d.text('Taj Misr', RIGHT, 36, { font: 'F2', size: 7.4, color: C.ink, align: 'right' });
    d.text('Developments', RIGHT, 45, { font: 'F1', size: 7, color: C.gray, align: 'right' });
    if (cities.length) d.text(cities.join('  ·  ').toUpperCase(), M, 60, { font: 'F1', size: 7.2, color: C.gold });
    d.text(units.length + ' UNITS IN ONE OFFER', M, 96, { font: 'F1', size: 8.2, color: C.gold });
    d.line(M, 108, RIGHT, 108, { color: DARK ? C.softgold : C.rule, width: 0.6 });

    /* كل وحدة بسطرها: الدور والمساحة والفيو، وبعدها أرقامها */
    var y = 138;
    var colA = M + 210, colB = M + 320;
    d.text('UNIT', M, y, { font: 'F1', size: 7.2, color: C.gray });
    d.text('15-YEAR', colA, y, { font: 'F1', size: 7.2, color: C.gray });
    d.text('MONTHLY', colB, y, { font: 'F1', size: 7.2, color: C.gray });
    d.text('10-YEAR', colB + 92, y, { font: 'F1', size: 7.2, color: C.gray });
    d.text('MONTHLY', colB + 184, y, { font: 'F1', size: 7.2, color: C.gray });
    y += 10;
    d.line(M, y, RIGHT, y, { color: DARK ? C.softgold : C.rule, width: 0.5 });
    y += 22;

    var sum15 = 0, sum10 = 0, sumM15 = 0, sumM10 = 0;
    units.forEach(function (u, i) {
      var un = u.unit;
      var p15 = null, p10 = null;
      (u.plans || []).forEach(function (pl) {
        if (!pl || !pl.price) return;
        if (pl.n === 60) p15 = pl; else if (pl.n === 40) p10 = pl;
      });
      var label = 'Floor ' + (un.floor || un.zone || '—') + '  ·  ' + fmtMoney(un.area) + ' m²' +
                  (un.view ? '  ·  ' + un.view : '');
      d.text(label, M, y, { font: 'F2', size: 10, color: C.ink });
      if (p15) { d.text(fmtMoney(p15.price), colA, y, { font: 'F2', size: 10, color: C.gold });
                 if (p15.monthly) d.text(fmtMoney(p15.monthly), colB, y, { font: 'F1', size: 9, color: C.soft }); }
      if (p10) { d.text(fmtMoney(p10.price), colB + 92, y, { font: 'F2', size: 10, color: C.ink });
                 if (p10.monthly) d.text(fmtMoney(p10.monthly), colB + 184, y, { font: 'F1', size: 9, color: C.soft }); }
      if (p15) { sum15 += p15.price; sumM15 += (p15.monthly || 0); }
      if (p10) { sum10 += p10.price; sumM10 += (p10.monthly || 0); }
      y += 26;
    });

    y += 4;
    d.line(M, y, RIGHT, y, { color: DARK ? C.softgold : C.rule, width: 0.8 });
    y += 24;
    d.text('COMBINED TOTAL', M, y, { font: 'F2', size: 10.5, color: C.ink });
    if (sum15) { d.text(fmtMoney(sum15), colA, y, { font: 'F2', size: 11.5, color: C.gold });
                 if (sumM15) d.text(fmtMoney(sumM15), colB, y, { font: 'F1', size: 9.5, color: C.soft }); }
    if (sum10) { d.text(fmtMoney(sum10), colB + 92, y, { font: 'F2', size: 11.5, color: C.gold });
                 if (sumM10) d.text(fmtMoney(sumM10), colB + 184, y, { font: 'F1', size: 9.5, color: C.soft }); }
    y += 26;
    d.text('Both plans, both units, one total each.', M, y, { font: 'F1', size: 7.6, color: C.gray });

    if (bundle.hero && bundle.hero.bytes) {
      var hh = 300;
      d.image('BHero', 0, H - hh, W, hh);
    }
    footer(d, 1, 0);
  }

  function buildBundle(bundle, measure) {
    P_BASE = 0; P_TOTAL = 0;
    setTheme(bundle.theme);
    var d = new Doc(measure);
    var units = (bundle.units || []).filter(function (u) { return u && u.unit; });
    if (!units.length) return null;
    /* الترتيب على مرتين: مرة نعدّ الصفحات، ومرة نرسم ورقم الصفحة النهائي معروف،
       فيطلع كل فوتر واحد زي التاني: Page N of <إجمالي الباندل> */
    function drawAll(target) {
      if (bundle.hero && bundle.hero.bytes) target.addImage('BHero', bundle.hero.bytes, bundle.hero.w, bundle.hero.h);
      drawBundleCover(target, bundle, units);
      units.forEach(function (u, i) {
        /* الوحدة بتبدأ عدّها من ٢ (صفحة الغلاف مش بتترسم)، فالإزاحة = عدد الصفحات - ١ */
        P_BASE = target.pages.length - 1;
        drawUnit(target, u, bundle, { skipCover: true, skipClosing: i < units.length - 1 });
      });
    }
    drawAll(d);
    var total = d.pages.length;
    P_BASE = 0; P_TOTAL = total;
    setTheme(bundle.theme);
    var d2 = new Doc(measure);
    drawAll(d2);
    P_BASE = 0; P_TOTAL = 0;
    return d2.toBytes();
  }

  return { build: build, buildBundle: buildBundle, setTheme: setTheme, fmtMoney: fmtMoney, fmtDate: fmtDate, Doc: Doc, W: W, H: H };
})();
