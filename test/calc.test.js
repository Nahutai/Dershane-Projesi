// =====================================================
// calc.js birim testleri  —  çalıştır: npm test
// (Veritabanı gerektirmez; saf hesap fonksiyonlarını test eder.)
// =====================================================
const { test } = require('node:test');
const assert = require('node:assert');
const Calc = require('../public/calc.js');

// ── KRİTİK YOL ──
test('computeCriticalPath en uzun yolu bulur', () => {
  const tasks = [
    { id: 1, duration: 3, pred: '-'   },
    { id: 2, duration: 2, pred: '1'   },
    { id: 3, duration: 5, pred: '1'   },
    { id: 4, duration: 2, pred: '2,3' },
  ];
  const cp = Calc.computeCriticalPath(tasks);
  // 1->3->4 (10 gün) kritik; 2 ise slack'li (yol 1->2->4 = 7 gün)
  assert.ok(cp.includes(1), '1 kritik olmalı');
  assert.ok(cp.includes(3), '3 kritik olmalı');
  assert.ok(cp.includes(4), '4 kritik olmalı');
  assert.ok(!cp.includes(2), '2 kritik OLMAMALI');
});

test('computeCriticalPath döngüde sonsuz döngüye girmez', () => {
  const tasks = [
    { id: 1, duration: 2, pred: '2' },
    { id: 2, duration: 2, pred: '1' },
  ];
  assert.doesNotThrow(() => Calc.computeCriticalPath(tasks));
});

test('computeCriticalPath boş dizide boş döner', () => {
  assert.deepStrictEqual(Calc.computeCriticalPath([]), []);
});

// ── EVM ──
test('computeEVM doğru EV/AC/PV/CPI/SPI hesaplar', () => {
  const tasks = [
    { cost: 1000, actual_cost: 800, progress: 50, start: '2026-01-01', end: '2026-01-11' },
  ];
  const e = Calc.computeEVM(tasks, '2026-01-06', 1200);
  assert.strictEqual(e.plannedTotal, 1000);
  assert.strictEqual(e.ev, 500);
  assert.strictEqual(e.ac, 800);
  assert.strictEqual(e.pv, 500);          // %50 takvim → 500
  assert.strictEqual(e.cv, -300);         // EV - AC
  assert.strictEqual(e.sv, 0);            // EV - PV
  assert.strictEqual(e.cpi.toFixed(3), '0.625');
  assert.strictEqual(e.spi, 1);
  assert.strictEqual(e.bac, 1200);
});

test('computeEVM gelecekteki görev için PV=0 verir', () => {
  const tasks = [{ cost: 500, actual_cost: 0, progress: 0, start: '2026-06-01', end: '2026-06-10' }];
  const e = Calc.computeEVM(tasks, '2026-05-01', 500);
  assert.strictEqual(e.pv, 0);
  assert.strictEqual(e.ev, 0);
});

// ── BAŞABAŞ ──
test('computeBreakEven gelir, kâr ve başabaş öğrenciyi hesaplar', () => {
  const r = Calc.computeBreakEven({
    tuition: 60000, students: 100, capacity: 200,
    monthlyOpex: 100000, months: 12, capex: 1000000,
  });
  assert.strictEqual(r.annualRevenue, 6000000);
  assert.strictEqual(r.operatingCost, 1200000);
  assert.strictEqual(r.totalCost, 2200000);
  assert.strictEqual(r.profit, 3800000);
  assert.strictEqual(r.breakEvenStudents, 37);   // ceil(2.2M / 60k)
  assert.strictEqual(r.breakEvenFeasible, true);
  assert.strictEqual(r.capacityUtil, 50);
});

test('computeBreakEven zarar senaryosunu tespit eder', () => {
  const r = Calc.computeBreakEven({
    tuition: 10000, students: 10, capacity: 50,
    monthlyOpex: 50000, months: 12, capex: 500000,
  });
  assert.ok(r.profit < 0, 'zarar bekleniyor');
  assert.ok(r.breakEvenStudents > r.capacity, 'başabaş kapasiteyi aşmalı');
  assert.strictEqual(r.breakEvenFeasible, false);
});
