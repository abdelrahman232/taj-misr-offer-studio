/* ------------------------------------------------------------------
   plan-match.js — بيربط الوحدة بخطة الوحدة (cut plan) من الجدول
   الجدول نفسه في data/cutplans.js وبيتقدر تزوّد عليه مشاريع تانية.
   القاعدة: الدور + المساحة الإجمالية (ولو الكود بيدينا رقم الوحدة بنتحقق منه كمان).
   لو المطابقة مش مؤكدة، بيرجع فاضي — ومفيش صفحة خطة في الـPDF.
   ------------------------------------------------------------------ */

var PlanMatch = (function () {

  function sets() { return (window.TAJ_CUTPLANS && window.TAJ_CUTPLANS.projects) || {}; }

  /* D4/33 B-12   أو   D4/29 B-D2-67 */
  function parseDJ4(code) {
    var m = /^D4\/(\d+)\s+([A-Z]+'?M?)-(.+)$/.exec(String(code || '').trim());
    if (!m) return null;
    var btype = m[2], rest = m[3];
    var dm = /^D(\d+)-(\d+)$/.exec(rest);
    var um = /^(\d+)$/.exec(rest);
    return {
      btype: btype,
      design: dm ? ('D' + dm[1]) : null,
      unitNo: dm ? dm[2] : (um ? um[1] : null)
    };
  }

  /* 1/A1-81  →  design A1, دور 8, وحدة 1 */
  function parseDJ3(code) {
    var m = /^(\d+)\/([A-Z]\d*)-(\d)(\d+)$/.exec(String(code || '').trim());
    if (!m) return null;
    return { building: m[1], design: m[2], floorDigit: +m[3], unitDigit: +m[4] };
  }

  function near(a, b) { return Math.abs(Number(a) - Number(b)) < 0.5; }

  /* De Joya 4: الدور + المساحة + نوع المبنى.
     الأولوية لرسمات النوع نفسه (زي BM)، ولو مفيش نرجع لرسم النوع الأصلي ونعلّمه كمرآة. */
  function matchDJ4(set, unit) {
    var info = parseDJ4(unit.code);
    if (!info) return [];
    var bt = info.btype;
    var base = bt.replace(/M$/, '');
    var isMirror = base !== bt;

    var floors;
    if (unit.floor === 'Sixth-Seventh') floors = ['Sixth', 'Seventh'];
    else floors = [unit.floor];

    function byType(t, mirrorFlag, singlesOnly) {
      var out = [];
      for (var i = 0; i < floors.length; i++) {
        var cands = set.plans.filter(function (p) {
          /* singlesOnly: رسمة وحدة واحدة بس. رسمة البلاطة (اللي عليها marks) بتتعرض
             كصفحة بلاطة كاملة، فمينفعش تبقى الاختيار الأول لو فيه رسمة وحدة. */
          if (singlesOnly && p.marks && p.marks.length) return false;
          return (p.t || 'B') === t && p.floor === floors[i] && near(p.area, unit.area);
        });
        if (cands.length === 1) {
          var hit = {};
          for (var k in cands[0]) if (Object.prototype.hasOwnProperty.call(cands[0], k)) hit[k] = cands[0][k];
          hit.mirror = mirrorFlag;
          out.push(hit);
        } else if (cands.length > 1) return [];
      }
      return out;
    }

    /* الترتيب: رسمة وحدة من النوع نفسه، وبعدها رسمة وحدة من النوع الأصلي (مرآة)،
       وبعدهم بس رسمة البلاطة. */
    var hasOwn = set.plans.some(function (p) { return p.t === bt; });
    if (hasOwn) {
      var ownSingle = byType(bt, false, true);
      if (ownSingle.length) return ownSingle;
    }
    if (!(set.coveredBuildingTypes && set.coveredBuildingTypes.indexOf(base) < 0)) {
      var baseSingle = byType(base, isMirror, true);
      if (baseSingle.length) return baseSingle;
    }
    if (hasOwn) {
      var own = byType(bt, false);
      if (own.length) {
        /* رسمة بلاطة كاملة: العلامات اللي عليها متحطة على مفتاح المساحات مش على الوحدة،
           فمنرسمش دايرة بتقول إن الوحدة هي دي — بنقول الحقيقة في التعليق. */
        return own.map(function (p) {
          var hit = {};
          for (var k in p) if (Object.prototype.hasOwnProperty.call(p, k)) hit[k] = p[k];
          hit.marks = null;
          hit.note = 'This floor is supplied by the developer as a whole-floor plate, so the plate is shown ' +
                     'without a ring. The area key on the sheet lists this unit at ' + unit.area + ' m².';
          return hit;
        });
      }
    }
    return [];
  }

  /* De Joya 3: الدور الثامن + رقم الوحدة + المساحة */
  /* مطابقة المبنى: رقم واحد، أو مدى زي "17-20" */
  function bmatch(pb, b) {
    if (!pb) return true;
    pb = String(pb); b = String(b);
    if (pb.indexOf('-') >= 0) {
      var a = pb.split('-');
      return (+b >= +a[0]) && (+b <= +a[1]);
    }
    return pb === b;
  }

  function matchDJ3(set, unit) {
    var info = parseDJ3(unit.code);
    if (!info || info.floorDigit !== 8) return [];
    var label = info.design + '/' + info.unitDigit;
    var cands = set.plans.filter(function (p) {
      return p.floor === 'Eighth' && near(p.area, unit.area) &&
             bmatch(p.building, info.building) &&
             (p.units || []).indexOf(label) >= 0;
    });
    return cands.length === 1 ? cands : [];
  }

  /* مطابقة بكود الوحدة نفسه — الشيت مكتوب عليه كود كل وحدة (زي بلازا) */
  function matchByCode(set, unit) {
    var code = String(unit.code || '').trim();
    if (!code) return [];
    var hits = set.plans.filter(function (p) {
      return (p.units || []).indexOf(code) >= 0;
    });
    return hits.length === 1 ? hits : [];      /* لو الكود في أكتر من شيت: مش مؤكد */
  }

  function forUnit(projectId, unit) {
    var set = sets()[projectId];
    if (!set || !set.plans || !set.plans.length || !unit) return [];
    if (set.matchOn && set.matchOn.indexOf('unitCode') >= 0) return matchByCode(set, unit);
    if (projectId === 'dejoya-4') return matchDJ4(set, unit);
    if (projectId === 'dejoya-3') return matchDJ3(set, unit);
    return [];
  }

  /* رقم الدور من نص الجدول ("12" / "12th" / "Ground") — بيرجع null لو مش رقم */
  function floorNo(value) {
    var m = /^(\d+)\s*(st|nd|rd|th)?$/i.exec(String(value == null ? '' : value).trim());
    return m ? +m[1] : null;
  }

  /* بلاطة الدور (floor plate): مشروع بيربط الدور ببلاطة معينة.
     مفيش علامة على الوحدة — الصفحة بتقول إنها بلاطة الدور بس. */
  function bandFor(projectId, unit) {
    var set = sets()[projectId];
    if (!set || !set.bands || !set.bands.length || !unit) return [];
    var f = floorNo(unit.floor);
    /* Taj Tower 2: الأرضي مكتوب بالاسم في الشيت */
    if (projectId.indexOf('taj-tower-2') === 0 && /^ground$/i.test(String(unit.floor || '').trim())) f = 0;
    /* Taj Tower 1: الأرضي متسجل فاضي في الشيت، و3A دور لوحده */
    if (projectId === 'taj-tower-1') {
      var raw = String(unit.floor == null ? '' : unit.floor).trim();
      if (raw === '') f = 0;
      else if (/^\d+A$/i.test(raw)) f = parseInt(raw, 10) + 0.5;
    }
    if (f == null) return [];
    var hits = set.bands.filter(function (b) {
      if (f < b.from || f > b.to) return false;
      if (b.exclude && b.exclude.indexOf(f) >= 0) return false;
      return true;
    });
    return hits.length === 1 ? hits : [];
  }

  function hasSet(projectId) {
    var set = sets()[projectId];
    return !!(set && ((set.plans && set.plans.length) || (set.bands && set.bands.length)));
  }

  return { forUnit: forUnit, bandFor: bandFor, hasSet: hasSet, floorNo: floorNo,
           parseDJ4: parseDJ4, parseDJ3: parseDJ3 };
})();

(function () {
  /* strip-mall-4 floor plates */
  var oldFor = PlanMatch.forUnit;
  PlanMatch.forUnit = function (projectId, unit) {
    if (projectId === 'strip-mall-4') {
      var s = (window.TAJ_CUTPLANS && window.TAJ_CUTPLANS.projects || {})['strip-mall-4'];
      if (!s || !s.plans || !unit) return [];
      var hit = s.plans.filter(function (p) { return p.floor === unit.floor; });
      if (hit.length !== 1) return [];
      var out = {}; for (var k in hit[0]) out[k] = hit[0][k];
      out.area = unit.area;
      if (!(out.pos && out.pos[unit.code])) { out.crop = false; out.pos = null; }
      return [out];
    }
    return oldFor(projectId, unit);
  };
})();

(function () {
  /* dejoya-4 EM: design + duplex half */
  var oldFor = PlanMatch.forUnit;
  PlanMatch.forUnit = function (projectId, unit) {
    if (projectId !== 'dejoya-4' || !unit || unit.code.indexOf(' EM-') < 0) return oldFor(projectId, unit);
    var s = (window.TAJ_CUTPLANS && window.TAJ_CUTPLANS.projects || {})['dejoya-4'];
    if (!s || !s.plans) return oldFor(projectId, unit);
    var m = /EM-(D\d|\d{2})/.exec(unit.code);
    if (!m) return [];
    var design = m[1];
    var cands = s.plans.filter(function (p) {
      return p.t === 'EM' && p.floor === unit.floor && p.design === design;
    });
    if (!cands.length) return [];
    cands.sort(function (a, b) {
      var rank = function (x) { return x.half === 'lower' ? 0 : x.half === 'upper' ? 1 : 2; };
      return rank(a) - rank(b);
    });
    var out = [];
    for (var i = 0; i < cands.length; i++) {
      var hit = {};
      for (var k in cands[i]) if (Object.prototype.hasOwnProperty.call(cands[i], k)) hit[k] = cands[i][k];
      hit.area = unit.area;
      hit.title = 'Type EM · design ' + design + (cands[i].half === 'lower' ? ' · duplex lower floor'
                 : cands[i].half === 'upper' ? ' · duplex upper floor' : '');
      hit.caption = ["Developer's drawing, shown as supplied - type EM, design " + design +
                     ', ' + (cands[i].half === 'lower' ? 'lower' : cands[i].half === 'upper' ? 'upper' : '') + ' floor sheet.',
                     "Matched on floor, the design printed on the sheet and the gross area; the sheet's own position label is shown in the page title."];
      out.push(hit);
    }
    return out;
  };
})();

(function () {
  /* dejoya-4 GM: floor + area + duplex half */
  var oldFor = PlanMatch.forUnit;
  PlanMatch.forUnit = function (projectId, unit) {
    if (projectId !== 'dejoya-4' || !unit || unit.code.indexOf(' GM-') < 0) return oldFor(projectId, unit);
    var s = (window.TAJ_CUTPLANS && window.TAJ_CUTPLANS.projects || {})['dejoya-4'];
    if (!s || !s.plans) return oldFor(projectId, unit);
    var cands = s.plans.filter(function (p) {
      return p.t === 'GM' && p.floor === unit.floor && Math.abs(Number(p.area) - Number(unit.area)) < 0.5;
    });
    if (!cands.length) return [];
    cands.sort(function (a, b) {
      var rank = function (x) { return x.half === 'lower' ? 0 : x.half === 'upper' ? 1 : 2; };
      return rank(a) - rank(b);
    });
    var out = [];
    for (var i = 0; i < cands.length; i++) {
      var hit = {};
      for (var k in cands[i]) if (Object.prototype.hasOwnProperty.call(cands[i], k)) hit[k] = cands[i][k];
      hit.area = unit.area;
      hit.title = 'Type GM' + (cands[i].half === 'lower' ? ' - duplex lower floor'
                : cands[i].half === 'upper' ? ' - duplex upper floor' : '');
      out.push(hit);
    }
    return out;
  };
})();

(function () {
  /* dejoya-4 G: floor + area */
  var oldFor = PlanMatch.forUnit;
  PlanMatch.forUnit = function (projectId, unit) {
    if (projectId !== 'dejoya-4' || !unit || unit.code.indexOf(' G-') < 0) return oldFor(projectId, unit);
    var s = (window.TAJ_CUTPLANS && window.TAJ_CUTPLANS.projects || {})['dejoya-4'];
    if (!s || !s.plans) return oldFor(projectId, unit);
    var cands = s.plans.filter(function (p) {
      return p.t === 'G' && p.floor === unit.floor && Math.abs(Number(p.area) - Number(unit.area)) < 0.5;
    });
    if (!cands.length) return [];
    var out = [];
    for (var i = 0; i < cands.length; i++) {
      var hit = {};
      for (var k in cands[i]) if (Object.prototype.hasOwnProperty.call(cands[i], k)) hit[k] = cands[i][k];
      hit.area = unit.area;
      hit.title = 'Type G' + (cands[i].half === 'lower' ? ' - duplex lower floor'
                : cands[i].half === 'upper' ? ' - duplex upper floor' : ' - duplex');
      out.push(hit);
    }
    return out;
  };
})();
