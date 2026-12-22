/* ------------------------------------------------------------------
   plans.js — أنظمة التقسيط وحسابها
   كل حسبة الأوفر بتتولد من هنا. عدّل النسب في PRESETS لو اتغيرت.
   ------------------------------------------------------------------ */

var PLANS = (function () {

  // الأنظمة الجاهزة. priceKey = العمود اللي بنقرا منه السعر في الشيت.
  var PRESETS = [
    { id:'y15', label:'15 سنة', long:'15-Year Plan', years:15, down:5,  second:5, freq:'quarterly', priceKey:'y15' },
    { id:'y10', label:'10 سنين', long:'10-Year Plan', years:10, down:5,  second:5, freq:'quarterly', priceKey:'y10' },
    { id:'y8',  label:'8 سنين',  long:'8-Year Plan',  years:8,  down:5,  second:5, freq:'quarterly', priceKey:'y8'  },
    { id:'y4',  label:'4 سنين',  long:'4-Year Plan',  years:4,  down:5,  second:5, freq:'quarterly', priceKey:'y4'  },
    { id:'y7',  label:'7 سنين',  long:'7-Year Plan',  years:7,  down:20, second:0, freq:'quarterly', priceKey:'y7'  },
    { id:'cash',label:'كاش',     long:'Cash Payment', years:0,  down:100,second:0, freq:'none',      priceKey:'cash'}
  ];

  var PRICE_LABEL = { y15:'سعر 15 سنة', y10:'سعر 10 سنين', y8:'سعر 8 سنين', y4:'سعر 4 سنين', y7:'سعر 7 سنين', cash:'سعر كاش' };
  var PRICE_LABEL_EN = { y15:'15-year price', y10:'10-year price', y8:'8-year price', y4:'4-year price', y7:'7-year price', cash:'cash price' };

  /* خطط ممنوعة على مشاريع معينة.
     De Joya 3: عمود "10% 10 Years Semi" — شروط الخطة "Semi" لسه مش متأكدين منها،
     فالمشروع ده 15 سنة بس لحد ما تتأكد. ممنوع تتولد منه خطة 10 سنين بأي طريق. */
  var PLAN_BLOCKS = { 'dejoya-3': { y10: 'Semi terms not confirmed', y8: 'Semi terms not confirmed', y4: 'Semi terms not confirmed' } };

  function planAllowed(projectId, key){
    var b = PLAN_BLOCKS[projectId];
    return !(b && b[key]);
  }

  function round2(n){ return Math.round((n + Number.EPSILON) * 100) / 100; }

  function addMonths(date, months){
    var d = new Date(date.getTime());
    var day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + months);
    var last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, last));
    return d;
  }

  /* الخطوة بين قسطين بالأشهر */
  function stepMonths(freq){ return freq === 'monthly' ? 1 : 3; }

  /* أول قسط بيستحق بعد كام شهر من التعاقد (ربع سنوي: 3 شهور، زي ما العميل أكد) */
  function defaultFirstDue(freq){ return freq === 'monthly' ? 4 : 3; }

  /* نسب الكاش: المشاريع العادية 40% من سعر 15 سنة (= خصم 60% كاش)،
     و De Joya Villas بتتحسب على سعر 10 سنين: 70% (= خصم 30%).
     لو الشيت فيه عمود كاش للوحدة، بنستخدمه هو الأول. */
  var CASH_RULE = {
    standard: { base:'y15', ratio:0.40 },
    'dejoya-villas': { base:'y10', ratio:0.70 }
  };

  function cashQuote(projectId, unit){
    if (!unit || !unit.prices) return null;
    var rule = CASH_RULE[projectId] || CASH_RULE.standard;
    var basePrice = unit.prices[rule.base];
    if (unit.prices.cash){
      var disc = basePrice ? round2(100 - (unit.prices.cash / basePrice) * 100) : null;
      return { price: unit.prices.cash, baseKey: rule.base, discount: disc, fromSheet: true };
    }
    if (!basePrice) return null;                 // مفيش سعر أساس نحسب منه — منخترعش رقم
    return { price: round2(basePrice * rule.ratio), baseKey: rule.base,
             discount: round2(100 - rule.ratio * 100), fromSheet: false };
  }

  /* يبني جدول السداد كامل */
  function build(price, cfg, contractDate, firstDueMonths){
    price = Number(price) || 0;
    var downPct   = Number(cfg.down) || 0;
    var secondPct = Number(cfg.second) || 0;
    var freq      = cfg.freq || 'quarterly';
    var years     = Number(cfg.years) || 0;
    var step      = stepMonths(freq);
    var n         = years > 0 ? years * (freq === 'monthly' ? 12 : 4) : 0;

    /* مبالغ معدّلة بيد المستخدم بتغلب النسبة */
    var down   = cfg.downAmount != null ? round2(Number(cfg.downAmount) || 0) : round2(price * downPct / 100);
    var second = cfg.secondAmount != null ? round2(Number(cfg.secondAmount) || 0) : round2(price * secondPct / 100);
    if (price > 0){
      if (cfg.downAmount != null) downPct = round2(down / price * 100);
      if (cfg.secondAmount != null) secondPct = round2(second / price * 100);
    }
    var rest   = round2(price - down - second);
    if (rest < 0) rest = 0;

    var per = 0, last = 0;
    if (n > 0){
      per  = cfg.per != null ? round2(Number(cfg.per) || 0) : round2(rest / n);
      last = round2(rest - per * (n - 1));
    }

    var rows = [];
    var cum = 0;
    if (downPct > 0){
      cum = round2(cum + down);
      rows.push({ kind:'down', label:'Down payment', labelAr:'المقدم', pct:downPct,
                  date:new Date(contractDate.getTime()), amount:down, cumulative:cum });
    }
    if (secondPct > 0){
      cum = round2(cum + second);
      rows.push({ kind:'second', label:'Payment after 3 months', labelAr:'دفعة بعد 3 شهور', pct:secondPct,
                  date:addMonths(contractDate, 3), amount:second, cumulative:cum });
    }
    var first = firstDueMonths == null ? defaultFirstDue(freq) : Number(firstDueMonths);
    for (var i = 1; i <= n; i++){
      var amount = (i === n) ? last : per;
      cum = round2(cum + amount);
      rows.push({
        kind:'inst', no:i, n:n, step:step,
        label:(freq === 'monthly' ? 'Monthly installment' : 'Quarterly installment') + ' ' + i + '/' + n,
        labelAr:(freq === 'monthly' ? 'قسط شهري' : 'قسط ربع سنوي') + ' ' + i + '/' + n,
        date:addMonths(contractDate, first + (i - 1) * step),
        amount:amount, cumulative:cum
      });
    }

    return {
      price:price, downPct:downPct, secondPct:secondPct, freq:freq, years:years, n:n, step:step,
      explicitPer: cfg.per != null,
      down:down, second:second, rest:rest, per:per, last:last,
      monthly: freq === 'monthly' ? per : round2(per / 3),
      firstDue: first,
      rows:rows,
      total: cum,
      planLabel: planLabel(cfg)
    };
  }

  function planLabel(cfg){
    var bits = [];
    if (cfg.down) bits.push(cfg.down + '% down');
    if (cfg.second) bits.push(cfg.second + '% after 3 months');
    if (cfg.years) bits.push(cfg.years + (cfg.years === 1 ? ' year' : ' years'));
    bits.push(cfg.freq === 'monthly' ? 'monthly' : 'quarterly');
    return bits.join(' · ');
  }

  /* وصف عربي مختصر للخطة */
  function planLabelAr(cfg){
    if (cfg.freq === 'none') return 'دفعة واحدة كاش';
    var parts = [];
    if (cfg.down) parts.push('مقدم ' + cfg.down + '%');
    if (cfg.second) parts.push('وبعد 3 شهور ' + cfg.second + '%');
    parts.push('على ' + cfg.years + ' سنة ' + (cfg.freq === 'monthly' ? 'شهري' : 'ربع سنوي'));
    return parts.join(' ');
  }

  /* تنسيق الأرقام: 5,543,750 و 277,187.50 */
  function fmt(n){
    if (n == null || isNaN(n)) return '—';
    var neg = n < 0; n = Math.abs(n);
    var fixed = Math.round(n * 100) / 100;
    var s = (Math.abs(fixed - Math.round(fixed)) < 1e-9) ? String(Math.round(fixed)) : fixed.toFixed(2);
    var parts = s.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + parts.join('.');
  }

  function fmtDate(d){
    var months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
    return d.getDate() + ' ' + months[d.getMonth()] + ' ' + d.getFullYear();
  }
  function fmtDateShort(d){
    var months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    return String(d.getDate()).padStart(2,'0') + ' ' + months[d.getMonth()] + ' ' + d.getFullYear();
  }

  return {
    PRESETS: PRESETS,
    PRICE_LABEL: PRICE_LABEL,
    PRICE_LABEL_EN: PRICE_LABEL_EN,
    round2: round2, addMonths: addMonths, stepMonths: stepMonths, defaultFirstDue: defaultFirstDue,
    build: build, cashQuote: cashQuote, CASH_RULE: CASH_RULE,
    fmt: fmt, fmtDate: fmtDate, fmtDateShort: fmtDateShort,
    planAllowed: planAllowed, PLAN_BLOCKS: PLAN_BLOCKS,
    planLabel: planLabel, planLabelAr: planLabelAr
  };
})();
