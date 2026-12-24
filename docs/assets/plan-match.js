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

    function byType(t, mirrorFlag) {
      var out = [];
      for (var i = 0; i < floors.length; i++) {
        var cands = set.plans.filter(function (p) {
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

    var hasOwn = set.plans.some(function (p) { return p.t === bt; });
    if (hasOwn) {
      var own = byType(bt, false);
      if (own.length) return own;
    }
    if (set.coveredBuildingTypes && set.coveredBuildingTypes.indexOf(base) < 0) return [];
    return byType(base, isMirror);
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
