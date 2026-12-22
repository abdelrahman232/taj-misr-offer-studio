/* ------------------------------------------------------------------
   pdf.js — مولد PDF مكتوب من الصفر (A4، من غير أي مكتبة خارجية)
   صفحة 1: صورة المشروع + بيانات الوحدة + السعر والخطة + الخدمات + الشروط + QR
   بعدها: جدول السداد، ثم الماستر بلان (لو معروف مكان المبنى)، ثم خطة الوحدة.
   ------------------------------------------------------------------ */

var OfferPDF = (function () {

  var W = 595.28, H = 841.89;          // A4 بالنقاط
  var M = 46;                          // الهامش
  var RIGHT = W - M;

  var C = {
    ink:     [0.086, 0.082, 0.059],
    soft:    [0.29, 0.275, 0.22],
    gray:    [0.45, 0.43, 0.37],
    gold:    [0.663, 0.522, 0.247],
    softgold:[0.796, 0.694, 0.502],
    rule:    [0.878, 0.847, 0.784],
    band:    [0.973, 0.961, 0.933],
    dark:    [0.129, 0.122, 0.098],
    white:   [1, 1, 1]
  };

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

  Doc.prototype.newPage = function () { this.cur = { ops: [] }; this.pages.push(this.cur); return this; };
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

  Doc.prototype.image = function (name, x, y, w, h) {
    this._op('q ' + num(w) + ' 0 0 ' + num(h) + ' ' + num(x) + ' ' + num(H - y - h) + ' cm /' + name + ' Do Q');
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

  function footer(d, pageNo, totalPages) {
    d.line(M, 786, RIGHT, 786, { color: C.rule, width: 0.6 });
    d.text('Abdelrahman Elmansy', M, 799, { font: 'F2', size: 8.5, color: C.ink });
    d.text('01224222718', M + 108, 799, { font: 'F1', size: 8.5, color: C.soft });
    d.text('Page ' + pageNo + (totalPages ? ' of ' + totalPages : ''), RIGHT, 799,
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
    d.rect(M, y, RIGHT - M, h, { fill: [0.984, 0.976, 0.957] });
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

  /* doc = {project, unit, plan, planName, planNote, date, dataDate, showCode,
            hero, logo, plans[], masterPlan, qr} */
  function build(doc, measure) {
    var d = new Doc(measure);
    var plan = doc.plan, unit = doc.unit, project = doc.project;
    var planName = doc.planName || 'Payment plan';
    var offerDate = doc.date || new Date();
    var showCode = doc.showCode !== false;

    /* ---- images ---- */
    var heroH = 0;
    if (doc.hero && doc.hero.bytes) {
      d.addImage('Hero', doc.hero.bytes, doc.hero.w, doc.hero.h);
      heroH = 172;
    }
    var logo = doc.logo;
    var logoH = 30, logoW = 0;
    if (logo && logo.bytes) { d.addImage('Logo', logo.bytes, logo.w, logo.h); logoW = logoH * (logo.w / logo.h); }

    var planPages = (doc.plans || []).filter(function (p) { return p && p.bytes; });
    planPages.forEach(function (p, i) { d.addImage('Plan' + i, p.bytes, p.w, p.h); });

    var master = doc.masterPlan && doc.masterPlan.bytes ? doc.masterPlan : null;
    if (master) {
      d.addImage('Master', master.bytes, master.w, master.h);
      if (master.zoom && master.zoom.bytes) d.addImage('Zoom', master.zoom.bytes, master.zoom.w, master.zoom.h);
    }

    var qr = doc.qr && doc.qr.bytes ? doc.qr : null;
    if (qr) d.addImage('Qr', qr.bytes, qr.w, qr.h);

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

    /* ---- masthead ---- */
    var yLogo = yTop + 20;
    if (logoW) d.image('Logo', M, yLogo, logoW, logoH);
    else d.text('TAJ MISR', M, yLogo + 22, { font: 'F3', size: 15, color: C.gold });

    d.text('UNIT OFFER', RIGHT, yLogo + 13, { font: 'F3', size: 16, color: C.gold, align: 'right' });
    d.text(showCode ? 'Unit ' + unit.code : project.name, RIGHT, yLogo + 27,
           { font: 'F2', size: 9.5, color: C.ink, align: 'right' });
    d.text(fmtDate(offerDate), RIGHT, yLogo + 39, { font: 'F1', size: 8.5, color: C.gray, align: 'right' });

    var yRule = yLogo + logoH + 12;
    d.line(M, yRule, RIGHT, yRule, { color: C.rule, width: 0.8 });

    /* ---- unit facts ---- */
    var ySec = yRule + 22;
    d.text('PROJECT & UNIT', M, ySec, { font: 'F2', size: 8.5, color: C.gold });

    var typeLabel = titleCase(unit.type || '');
    if (unit.design) typeLabel = (typeLabel ? typeLabel + ' · ' : '') + unit.design;
    if (unit.coShare) typeLabel = (typeLabel ? typeLabel + ' · ' : '') + unit.coShare + '% co-share';

    var facts = [
      ['Project', project.name],
      ['Location', project.location || '—'],
      ['Unit type', typeLabel || '—'],
      ['Area', unit.area ? fmtMoney(unit.area) + ' m²' : '—'],
      ['Floor', unit.floor || unit.zone || '—'],
      ['View', unit.view || '—'],
      ['Unit code', showCode ? unit.code : '—'],
      ['Status', unit.status || '—']
    ];

    var colX = [M, 306], y0 = ySec + 18, rowH = 31;
    for (var i = 0; i < facts.length; i++) {
      var col = i % 2, row = Math.floor(i / 2);
      var x = colX[col], y = y0 + row * rowH;
      d.text(facts[i][0].toUpperCase(), x, y, { font: 'F1', size: 7, color: C.gray });
      d.text(String(facts[i][1]), x, y + 12, { font: 'F2', size: 11, color: C.ink });
      d.line(x, y + rowH - 8, x + 243, y + rowH - 8, { color: C.rule, width: 0.5 });
    }

    /* ---- price + plan ---- */
    var yPrice = y0 + 4 * rowH + 12;
    d.line(M, yPrice - 14, RIGHT, yPrice - 14, { color: C.rule, width: 0.8 });
    d.text('PRICE & PAYMENT PLAN', M, yPrice, { font: 'F2', size: 8.5, color: C.gold });

    var yP = yPrice + 20;
    d.text('TOTAL UNIT PRICE', M, yP, { font: 'F1', size: 7, color: C.gray });
    d.text('EGP', M, yP + 26, { font: 'F1', size: 10.5, color: C.gray });
    var egpW = d.width('EGP', 'F1', 10.5);
    d.text(fmtMoney(plan.price), M + egpW + 6, yP + 27, { font: 'F3', size: 24, color: C.gold });

    var boxX = 330, boxW = RIGHT - boxX, boxY = yP - 2, boxH = 46;
    d.rect(boxX, boxY, boxW, boxH, { stroke: C.softgold, lineWidth: 0.8, fill: C.band });
    d.text('PAYMENT PLAN', boxX + 11, boxY + 12, { font: 'F1', size: 6.8, color: C.gray });
    d.text(planName, boxX + 11, boxY + 26, { font: 'F2', size: 11, color: C.ink });
    if (doc.planNote) d.text(doc.planNote, boxX + 11, boxY + 38, { font: 'F1', size: 7.2, color: C.gray });

    /* ---- key figures ---- */
    var freqWord = plan.freq === 'monthly' ? 'Monthly' : 'Quarterly';
    var secondCell = plan.secondPct
      ? ['After 3 months (' + trimNum(plan.secondPct) + '%)', fmtMoney(plan.second)]
      : ['Plan length', plan.years ? plan.years + (plan.years === 1 ? ' year' : ' years') : '—'];
    var left = [
      ['Down payment' + (plan.downPct ? ' (' + trimNum(plan.downPct) + '%)' : ''), fmtMoney(plan.down)],
      secondCell,
      [plan.n ? freqWord + ' installment × ' + plan.n : 'Installments', plan.per ? fmtMoney(plan.per) : '—']
    ];
    var right = [
      ['Monthly equivalent', plan.freq === 'monthly' ? fmtMoney(plan.per) : fmtMoney(plan.monthly)],
      ['Remaining balance', fmtMoney(plan.rest)],
      ['Total contract value', fmtMoney(plan.price)]
    ];
    var yFig = yP + 54;
    for (var r = 0; r < 3; r++) {
      var yy = yFig + r * 23;
      d.text(left[r][0], M, yy, { font: 'F1', size: 8.8, color: C.soft });
      d.text(left[r][1], M + 243, yy, { font: 'F2', size: 9.5, color: C.ink, align: 'right' });
      d.line(M, yy + 7, M + 243, yy + 7, { color: C.rule, width: 0.5 });
      d.text(right[r][0], 306, yy, { font: 'F1', size: 8.8, color: C.soft });
      d.text(right[r][1], RIGHT, yy, { font: 'F2', size: 9.5, color: C.ink, align: 'right' });
      d.line(306, yy + 7, RIGHT, yy + 7, { color: C.rule, width: 0.5 });
    }

    /* ---- خدمات ---- */
    var ySrv = yFig + 3 * 23 + 14;
    servicesStrip(d, ySrv);

    /* ---- terms ---- */
    var yTerms = ySrv + 44 + 18;
    d.text('TERMS & NOTES', M, yTerms, { font: 'F2', size: 8.5, color: C.gold });

    var terms = [];
    terms.push('Garage and club house are included in the unit price.');
    if (project.incentive) terms.push('Incentive ' + trimNum(project.incentive) + '% on spot payment.');
    if (unit.coShare) terms.push('This offer is for a ' + unit.coShare + '% co-share of the unit; the price shown is the share price.');
    terms.push('Prices per the developer\'s availability sheet, ' + (doc.dataDate || fmtDate(offerDate)) +
               ', and are subject to change until the reservation is confirmed.');
    terms.push('The payment schedule is indicative; final dates and amounts follow the reservation form and the developer\'s contract.');

    var ty = yTerms + 15;
    for (var t = 0; t < terms.length; t++) {
      var lines = d.wrap(terms[t], 'F1', 8.2, 470);
      d.text('•', M, ty, { font: 'F1', size: 8.2, color: C.gold });
      for (var li = 0; li < lines.length; li++) d.text(lines[li], M + 10, ty + li * 10.8, { font: 'F1', size: 8.2, color: C.soft });
      ty += lines.length * 10.8 + 2.6;
    }

    /* ---- prepared by + QR ---- */
    var ySign = 716;
    d.line(M, ySign, RIGHT, ySign, { color: C.rule, width: 0.8 });
    d.text('PREPARED BY', M, ySign + 12, { font: 'F1', size: 7, color: C.gray });
    d.text('Abdelrahman Elmansy', M, ySign + 26, { font: 'F2', size: 12, color: C.ink });
    d.text('01224222718', M, ySign + 39, { font: 'F1', size: 9.5, color: C.soft });

    if (qr) {
      var qs = 40;
      d.image('Qr', RIGHT - qs, ySign + 4, qs, qs);
      d.text('Scan to talk on WhatsApp', RIGHT, ySign + 53, { font: 'F1', size: 6.6, color: C.gray, align: 'right' });
    } else {
      d.text('TAJ MISR', RIGHT, ySign + 26, { font: 'F3', size: 12.5, color: C.gold, align: 'right' });
      d.text('Developments', RIGHT, ySign + 39, { font: 'F1', size: 7.5, color: C.gray, align: 'right' });
    }

    /* ---- schedule pages ---- */
    var rows = plan.rows;
    var perCol = 34, colCount = 2;
    var schedulePages = Math.ceil(rows.length / (perCol * colCount));
    var masterPages = master ? 1 : 0;
    var totalPages = 1 + schedulePages + masterPages + planPages.length;

    footer(d, 1, totalPages);

    for (var start = 0, pg = 0; start < rows.length; start += perCol * colCount, pg++) {
      d.newPage();
      var pageNo = 2 + pg;

      if (logoW) d.image('Logo', M, 30, logoW * 0.9, logoH * 0.9);
      d.text('PAYMENT SCHEDULE', RIGHT, 44, { font: 'F3', size: 14, color: C.gold, align: 'right' });
      d.text(project.name + ' · ' + (unit.area ? fmtMoney(unit.area) + ' m²' : '') + ' · ' + planName,
             RIGHT, 58, { font: 'F1', size: 8.5, color: C.gray, align: 'right' });
      if (showCode) d.text('Unit ' + unit.code, RIGHT, 70, { font: 'F1', size: 8, color: C.soft, align: 'right' });
      d.line(M, 84, RIGHT, 84, { color: C.rule, width: 0.8 });

      var colW = 243, gap = RIGHT - (M + colW * 2), colXs = [M, M + colW + gap];

      for (var c2 = 0; c2 < colCount; c2++) {
        var slice = rows.slice(start + c2 * perCol, start + (c2 + 1) * perCol);
        if (!slice.length) continue;
        var cx = colXs[c2], yh = 102;
        d.text('#', cx, yh, { font: 'F1', size: 7, color: C.gray });
        d.text('DUE DATE', cx + 32, yh, { font: 'F1', size: 7, color: C.gray });
        d.text('AMOUNT (EGP)', cx + colW, yh, { font: 'F1', size: 7, color: C.gray, align: 'right' });
        d.line(cx, yh + 5, cx + colW, yh + 5, { color: C.softgold, width: 0.7 });

        var ry = yh + 19;
        for (var q = 0; q < slice.length; q++) {
          var row = slice[q];
          var label = row.kind === 'down' ? 'DP' : row.kind === 'second' ? '2nd' : String(row.no);
          if (q % 2 === 0) d.rect(cx, ry - 8, colW, 15.5, { fill: [0.988, 0.984, 0.972] });
          d.text(label, cx, ry, { font: 'F1', size: 7.8, color: C.gray });
          d.text(fmtDate(row.date), cx + 32, ry, { font: 'F1', size: 8.3, color: C.ink });
          d.text(fmtMoney(row.amount), cx + colW, ry, { font: 'F2', size: 8.3, color: C.ink, align: 'right' });
          ry += 15.5;
        }
      }

      if (start + perCol * colCount >= rows.length) {
        var tyTot = 102 + 19 + perCol * 15.5 + 10;
        if (tyTot < 760) {
          d.line(M, tyTot - 4, RIGHT, tyTot - 4, { color: C.rule, width: 0.8 });
          d.text('Total contract value', M, tyTot + 12, { font: 'F2', size: 9, color: C.ink });
          d.text('EGP ' + fmtMoney(plan.price), RIGHT, tyTot + 12, { font: 'F2', size: 10, color: C.gold, align: 'right' });
          d.text('Down payment and the after-3-months payment are included in the schedule above.',
                 M, tyTot + 26, { font: 'F1', size: 7.8, color: C.gray });

          var firstRow = rows[0], lastRow = rows[rows.length - 1];
          var summary = rows.length + ' payments in total, from ' + fmtDate(firstRow.date) +
                        ' to ' + fmtDate(lastRow.date) + '.';
          d.text(summary, M, tyTot + 44, { font: 'F1', size: 8, color: C.soft });
        }
      }

      footer(d, pageNo, totalPages);
    }

    /* ---- الماستر بلان: الموقع العام + تكبير حول مبنى الوحدة ---- */
    if (master) {
      d.newPage();
      var pageNoM = 1 + schedulePages + 1;

      if (logoW) d.image('Logo', M, 30, logoW * 0.9, logoH * 0.9);
      d.text('LOCATION ON MASTER PLAN', RIGHT, 44, { font: 'F3', size: 14, color: C.gold, align: 'right' });
      d.text(project.name + ' · ' + (master.label || ''), RIGHT, 58, { font: 'F1', size: 8.5, color: C.gray, align: 'right' });
      if (showCode) d.text('Unit ' + unit.code, RIGHT, 70, { font: 'F1', size: 8, color: C.soft, align: 'right' });
      d.line(M, 84, RIGHT, 84, { color: C.rule, width: 0.8 });

      var zoom = master.zoom && master.zoom.bytes ? master.zoom : null;

      var lw = zoom ? 168 : (RIGHT - M);
      var lh = lw * master.h / master.w;
      var lx = M, ly = 100;
      d.image('Master', lx, ly, lw, lh);
      d.rect(lx, ly, lw, lh, { stroke: C.rule, lineWidth: 0.5 });

      if (zoom) {
        if (master.box) {
          d.rect(lx + master.box.x * lw, ly + master.box.y * lh,
                 master.box.w * lw, master.box.h * lh, { stroke: C.gold, lineWidth: 1.1 });
        }

        var tx2 = lx + lw + 20, tw2 = RIGHT - tx2;
        d.text(master.label || ('Building ' + master.building), tx2, ly + 14, { font: 'F3', size: 15, color: C.ink });
        d.text(project.name + (project.location ? ' · ' + project.location : ''), tx2, ly + 30,
               { font: 'F1', size: 8.5, color: C.gray });
        var notes = [
          'The gold ring below marks the building this unit sits in.',
          'Marker placed from the building number in the unit code, checked against the building numbers on the plan.',
          'Master plan supplied by the developer and shown unaltered.'
        ];
        var ny = ly + 50;
        notes.forEach(function (n) {
          var ls = d.wrap(n, 'F1', 7.6, tw2);
          ls.forEach(function (l, i) { d.text(l, tx2, ny + i * 10, { font: 'F1', size: 7.6, color: C.soft }); });
          ny += ls.length * 10 + 5;
        });

        var zw = RIGHT - M, zy = ly + lh + 20;
        var zh = zw * zoom.h / zoom.w;
        d.image('Zoom', M, zy, zw, zh);
        d.rect(M, zy, zw, zh, { stroke: C.rule, lineWidth: 0.5 });

        var mx = M + zoom.mx * zw, my = zy + zoom.my * zh;
        d.circle(mx, my, 13, { stroke: C.white, lineWidth: 4.2 });
        d.circle(mx, my, 13, { stroke: C.gold, lineWidth: 2.2 });
        d.circle(mx, my, 4, { fill: C.gold });

        var tag = master.label || 'Building';
        var tw3 = d.width(tag, 'F2', 8) + 13;
        var tx3 = (mx + 19 + tw3 < M + zw) ? mx + 19 : mx - 19 - tw3;
        d.rect(tx3, my - 8, tw3, 16, { fill: C.dark });
        d.text(tag, tx3 + 6.5, my + 3, { font: 'F2', size: 8, color: C.white });

        d.text('Enlarged around ' + (master.label || 'the building') + ' · master plan shown as supplied by the developer.',
               M, zy + zh + 14, { font: 'F1', size: 7.6, color: C.gray });
      } else {
        d.text('Building ' + (master.building || '') + ' on the developer\'s master plan.',
               M, ly + lh + 16, { font: 'F1', size: 7.6, color: C.gray });
      }

      footer(d, pageNoM, totalPages);
    }

    /* ---- صفحات خطة الوحدة (رسم المطوّر كما هو) ---- */
    planPages.forEach(function (p, i) {
      d.newPage();
      var pageNo = 1 + schedulePages + masterPages + i + 1;

      if (logoW) d.image('Logo', M, 30, logoW * 0.9, logoH * 0.9);
      d.text('UNIT PLAN', RIGHT, 44, { font: 'F3', size: 14, color: C.gold, align: 'right' });
      d.text(project.name + ' · ' + (unit.area ? fmtMoney(unit.area) + ' m²' : '') + (showCode ? ' · Unit ' + unit.code : ''),
             RIGHT, 58, { font: 'F1', size: 8.5, color: C.gray, align: 'right' });
      d.text(p.title || '', RIGHT, 70, { font: 'F1', size: 8, color: C.soft, align: 'right' });
      d.line(M, 84, RIGHT, 84, { color: C.rule, width: 0.8 });

      var availW2 = RIGHT - M, availH2 = 632, top2 = 100;
      var scale2 = Math.min(availW2 / p.w, availH2 / p.h);
      var dw2 = p.w * scale2, dh2 = p.h * scale2;
      var dx2 = M + (availW2 - dw2) / 2, dy2 = top2 + (availH2 - dh2) / 2;
      d.image('Plan' + i, dx2, dy2, dw2, dh2);

      d.text(p.caption || '', M, top2 + availH2 + 14, { font: 'F1', size: 8, color: C.gray });

      footer(d, pageNo, totalPages);
    });

    return d.toBytes();
  }

  return { build: build, fmtMoney: fmtMoney, fmtDate: fmtDate, Doc: Doc, W: W, H: H };
})();
