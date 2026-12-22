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
    var m = /^(\d+)\/([A-Z]\d+)-(\d)(\d)$/.exec(String(code || '').trim());
    if (!m) return null;
    return { design: m[2], floorDigit: +m[3], unitDigit: +m[4] };
  }

  function near(a, b) { return Math.abs(Number(a) - Number(b)) < 0.5; }

  /* De Joya 4: الدور + المساحة، مع التحقق من نوع المبنى (المرايا مش مغطاة) */
  function matchDJ4(set, unit) {
    var info = parseDJ4(unit.code);
    if (!info) return [];
    if (set.coveredBuildingTypes && set.coveredBuildingTypes.indexOf(info.btype) < 0) return [];

    var floors;
    if (unit.floor === 'Sixth-Seventh') floors = ['Sixth', 'Seventh'];   // دوبلكس: دورين
    else floors = [unit.floor];

    var out = [];
    for (var i = 0; i < floors.length; i++) {
      var cands = set.plans.filter(function (p) {
        return p.floor === floors[i] && near(p.area, unit.area);
      });
      if (cands.length === 1) out.push(cands[0]);
      else if (cands.length > 1) return [];        // مش مؤكد
    }
    return out;
  }

  /* De Joya 3: الدور الثامن + رقم الوحدة + المساحة */
  function matchDJ3(set, unit) {
    var info = parseDJ3(unit.code);
    if (!info || info.floorDigit !== 8) return [];
    var label = info.design + '/' + info.unitDigit;
    var cands = set.plans.filter(function (p) {
      return p.floor === 'Eighth' && near(p.area, unit.area) &&
             (p.units || []).indexOf(label) >= 0;
    });
    return cands.length === 1 ? cands : [];
  }

  function forUnit(projectId, unit) {
    var set = sets()[projectId];
    if (!set || !set.plans || !set.plans.length || !unit) return [];
    if (projectId === 'dejoya-4') return matchDJ4(set, unit);
    if (projectId === 'dejoya-3') return matchDJ3(set, unit);
    return [];
  }

  function hasSet(projectId) {
    var set = sets()[projectId];
    return !!(set && set.plans && set.plans.length);
  }

  return { forUnit: forUnit, hasSet: hasSet, parseDJ4: parseDJ4, parseDJ3: parseDJ3 };
})();
