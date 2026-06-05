// =====================================================
// Dershane Açılış Projesi — Paylaşılan Hesaplama Modülü
// Hem tarayıcıda (window.Calc) hem Node'da (require) çalışır.
// İçerik:
//   - computeCriticalPath : CPM (kritik yol) hesabı
//   - computeEVM          : Kazanılan Değer Analizi (EV/AC/PV/CPI/SPI)
//   - computeBreakEven    : Gelir & başabaş analizi
// =====================================================
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Calc = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ── Yardımcı: predecessor stringini ID dizisine çevir ──
  function parsePred(pred, validIds) {
    if (!pred || pred === '-') return [];
    return String(pred)
      .split(',')
      .map(function (s) { return parseInt(s.trim(), 10); })
      .filter(function (n) { return !isNaN(n) && validIds.has(n); });
  }

  // ── Yardımcı: gün cinsinden tarih farkı ──
  function dayDiff(a, b) {
    return Math.round((new Date(a) - new Date(b)) / 86400000);
  }

  // =====================================================
  // KRİTİK YOL (Critical Path Method)
  // Süre + bağımlılık (pred) bilgisinden slack=0 olan görevleri bulur.
  // tasks: [{ id, duration, pred }]
  // → kritik görev id'lerinin dizisi
  // =====================================================
  function computeCriticalPath(tasks) {
    if (!tasks || tasks.length === 0) return [];

    var byId = {};
    var ids = new Set();
    tasks.forEach(function (t) { byId[t.id] = t; ids.add(t.id); });

    var preds = {};       // id → öncül id'ler
    var succs = {};       // id → ardıl id'ler
    tasks.forEach(function (t) {
      preds[t.id] = parsePred(t.pred, ids);
      if (!succs[t.id]) succs[t.id] = [];
    });
    tasks.forEach(function (t) {
      preds[t.id].forEach(function (p) {
        if (!succs[p]) succs[p] = [];
        succs[p].push(t.id);
      });
    });

    var dur = function (id) {
      var d = byId[id] ? Number(byId[id].duration) : 0;
      return isNaN(d) || d < 0 ? 0 : d;
    };

    // Forward pass: earliest finish (EF), cycle korumalı memoization
    var EF = {}, ES = {};
    function calcEF(id, stack) {
      if (EF[id] !== undefined) return EF[id];
      if (stack.has(id)) return 0;          // döngü koruması
      stack.add(id);
      var maxPred = 0;
      preds[id].forEach(function (p) {
        var ef = calcEF(p, stack);
        if (ef > maxPred) maxPred = ef;
      });
      stack.delete(id);
      ES[id] = maxPred;
      EF[id] = maxPred + dur(id);
      return EF[id];
    }
    tasks.forEach(function (t) { calcEF(t.id, new Set()); });

    var projectEnd = 0;
    tasks.forEach(function (t) { if (EF[t.id] > projectEnd) projectEnd = EF[t.id]; });

    // Backward pass: latest finish (LF)
    var LF = {}, LS = {};
    function calcLF(id, stack) {
      if (LF[id] !== undefined) return LF[id];
      if (stack.has(id)) return projectEnd;  // döngü koruması
      stack.add(id);
      var s = succs[id] || [];
      var minSucc;
      if (s.length === 0) {
        minSucc = projectEnd;
      } else {
        minSucc = Infinity;
        s.forEach(function (sc) {
          var ls = calcLF(sc, stack) - dur(sc);
          if (ls < minSucc) minSucc = ls;
        });
      }
      stack.delete(id);
      LF[id] = minSucc;
      LS[id] = minSucc - dur(id);
      return LF[id];
    }
    tasks.forEach(function (t) { calcLF(t.id, new Set()); });

    var critical = [];
    tasks.forEach(function (t) {
      var slack = (LS[t.id] || 0) - (ES[t.id] || 0);
      if (Math.abs(slack) < 1e-9) critical.push(t.id);
    });
    return critical;
  }

  // =====================================================
  // KAZANILAN DEĞER ANALİZİ (Earned Value Management)
  // tasks: [{ cost, actual_cost, progress, start, end, status }]
  // today: 'YYYY-MM-DD' (referans tarih)
  // bac:   onaylı toplam bütçe
  // =====================================================
  function computeEVM(tasks, today, bac) {
    today = today || new Date().toISOString().slice(0, 10);
    var BAC = Number(bac) || 0;

    var plannedTotal = 0, ev = 0, ac = 0, pv = 0;

    (tasks || []).forEach(function (t) {
      var cost = Number(t.cost) || 0;
      var actual = Number(t.actual_cost) || 0;
      var progress = Number(t.progress) || 0;

      plannedTotal += cost;
      ev += cost * (progress / 100);
      ac += actual;

      // Planlanan Değer (PV): bugüne kadar takvime göre kazanılması beklenen değer
      var plannedPct;
      var total = dayDiff(t.end, t.start);
      if (today >= t.end) plannedPct = 1;
      else if (today <= t.start || total <= 0) plannedPct = (today >= t.end ? 1 : 0);
      else plannedPct = dayDiff(today, t.start) / total;
      if (plannedPct < 0) plannedPct = 0;
      if (plannedPct > 1) plannedPct = 1;
      pv += cost * plannedPct;
    });

    var cv = ev - ac;                          // Maliyet sapması
    var sv = ev - pv;                          // Zaman sapması
    var cpi = ac > 0 ? ev / ac : null;         // Maliyet performans endeksi
    var spi = pv > 0 ? ev / pv : null;         // Zaman performans endeksi
    var eac = (cpi && cpi > 0) ? BAC / cpi : null; // Tahmini tamamlanma maliyeti

    return {
      bac: BAC,
      plannedTotal: plannedTotal,
      ev: ev,
      ac: ac,
      pv: pv,
      cv: cv,
      sv: sv,
      cpi: cpi,
      spi: spi,
      eac: eac,
      budgetVariance: BAC - plannedTotal,
      completionPct: plannedTotal > 0 ? (ev / plannedTotal) * 100 : 0
    };
  }

  // =====================================================
  // GELİR & BAŞABAŞ ANALİZİ
  // params: { tuition, students, capacity, monthlyOpex, months, capex }
  // =====================================================
  function computeBreakEven(params) {
    var p = params || {};
    var tuition = Number(p.tuition) || 0;
    var students = Number(p.students) || 0;
    var capacity = Number(p.capacity) || 0;
    var monthlyOpex = Number(p.monthlyOpex) || 0;
    var months = Number(p.months) || 0;
    var capex = Number(p.capex) || 0;

    var annualRevenue = students * tuition;
    var operatingCost = monthlyOpex * months;
    var totalCost = capex + operatingCost;
    var profit = annualRevenue - totalCost;
    var breakEvenStudents = tuition > 0 ? Math.ceil(totalCost / tuition) : null;
    var capacityUtil = capacity > 0 ? (students / capacity) * 100 : null;
    var capacityRevenue = capacity * tuition;

    return {
      tuition: tuition,
      students: students,
      capacity: capacity,
      annualRevenue: annualRevenue,
      operatingCost: operatingCost,
      capex: capex,
      totalCost: totalCost,
      profit: profit,
      margin: annualRevenue > 0 ? (profit / annualRevenue) * 100 : null,
      breakEvenStudents: breakEvenStudents,
      breakEvenFeasible: breakEvenStudents !== null ? breakEvenStudents <= capacity : null,
      capacityUtil: capacityUtil,
      capacityRevenue: capacityRevenue
    };
  }

  return {
    parsePred: parsePred,
    computeCriticalPath: computeCriticalPath,
    computeEVM: computeEVM,
    computeBreakEven: computeBreakEven
  };
});
