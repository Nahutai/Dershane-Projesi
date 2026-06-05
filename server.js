// =====================================================
// Dershane Acilis Projesi — Express + PostgreSQL API v2.0
// =====================================================
require('dotenv').config();
const express = require('express');
const cors    = require('cors');
const { Pool } = require('pg');
const path    = require('path');
const Calc    = require('./public/calc.js');

let ExcelJS = null;
try { ExcelJS = require('exceljs'); } catch (e) { /* npm install exceljs */ }

const app  = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const pool = new Pool({
  host:     process.env.DB_HOST     || 'localhost',
  port:     parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME     || 'dershane_proje',
  user:     process.env.DB_USER     || 'postgres',
  password: process.env.DB_PASSWORD || '',
});

pool.connect()
  .then(() => console.log('PostgreSQL bağlantısı başarılı'))
  .catch(err => { console.error('PostgreSQL hata:', err.message); process.exit(1); });

function rowToTask(r) {
  return {
    id: r.id, name: r.name, phase: r.phase,
    start: r.start_date.toISOString().slice(0,10),
    end:   r.end_date.toISOString().slice(0,10),
    duration: r.duration, pred: r.pred, resource: r.resource,
    cost: r.cost, actual_cost: r.actual_cost,
    status: r.status, progress: r.progress,
  };
}

async function getSettings() {
  const { rows } = await pool.query('SELECT key, value FROM settings');
  const s = {}; rows.forEach(r => { s[r.key] = r.value; });
  return s;
}

// ===== GOREVLER =====
app.get('/api/tasks', async (req, res) => {
  try { const { rows } = await pool.query('SELECT * FROM tasks ORDER BY id'); res.json(rows.map(rowToTask)); }
  catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/tasks', async (req, res) => {
  const { name, phase, start, end, duration, pred, resource, cost, actual_cost, status, progress } = req.body;
  if (!name || !phase || !start || !end || !resource) return res.status(400).json({ error: 'Zorunlu alanlar eksik' });
  try {
    const { rows } = await pool.query(
      `INSERT INTO tasks (name, phase, start_date, end_date, duration, pred, resource, cost, actual_cost, status, progress)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [name, phase, start, end, duration||1, pred||'-', resource, cost||0, actual_cost||0, status||'Beklemede', progress||0]);
    res.status(201).json(rowToTask(rows[0]));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.put('/api/tasks/:id', async (req, res) => {
  const id = parseInt(req.params.id);
  const { name, phase, start, end, duration, pred, resource, cost, actual_cost, status, progress } = req.body;
  try {
    const { rows } = await pool.query(
      `UPDATE tasks SET name=$1, phase=$2, start_date=$3, end_date=$4, duration=$5, pred=$6,
       resource=$7, cost=$8, actual_cost=$9, status=$10, progress=$11 WHERE id=$12 RETURNING *`,
      [name, phase, start, end, duration, pred, resource, cost, actual_cost||0, status, progress, id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Görev bulunamadı' });
    res.json(rowToTask(rows[0]));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.patch('/api/tasks/:id/status', async (req, res) => {
  const id = parseInt(req.params.id);
  let { status, progress } = req.body;
  if (status === 'Tamamlandı') progress = 100;
  if (status === 'Beklemede')  progress = 0;
  try {
    const { rows } = await pool.query(`UPDATE tasks SET status=$1, progress=$2 WHERE id=$3 RETURNING *`,
      [status, progress, id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Görev bulunamadı' });
    res.json(rowToTask(rows[0]));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.delete('/api/tasks/:id', async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const { rowCount } = await pool.query('DELETE FROM tasks WHERE id=$1', [id]);
    if (rowCount === 0) return res.status(404).json({ error: 'Görev bulunamadı' });
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ===== KAYNAKLAR =====
app.get('/api/resources', async (req, res) => {
  try { const { rows } = await pool.query('SELECT * FROM resources ORDER BY id'); res.json(rows); }
  catch (err) { res.status(500).json({ error: err.message }); }
});
app.post('/api/resources', async (req, res) => {
  const { name, role, rate } = req.body;
  if (!name || !role) return res.status(400).json({ error: 'Ad ve rol zorunludur' });
  try {
    const { rows } = await pool.query(`INSERT INTO resources (name, role, rate) VALUES ($1,$2,$3) RETURNING *`,
      [name, role, rate||0]);
    res.status(201).json(rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});
app.put('/api/resources/:id', async (req, res) => {
  const id = parseInt(req.params.id);
  const { name, role, rate } = req.body;
  try {
    const { rows } = await pool.query(`UPDATE resources SET name=$1, role=$2, rate=$3 WHERE id=$4 RETURNING *`,
      [name, role, rate||0, id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Kaynak bulunamadı' });
    res.json(rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});
app.delete('/api/resources/:id', async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const { rowCount } = await pool.query('DELETE FROM resources WHERE id=$1', [id]);
    if (rowCount === 0) return res.status(404).json({ error: 'Kaynak bulunamadı' });
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ===== RISKLER =====
app.get('/api/risks', async (req, res) => {
  try { const { rows } = await pool.query('SELECT * FROM risks ORDER BY id'); res.json(rows); }
  catch (err) { res.status(500).json({ error: err.message }); }
});
app.post('/api/risks', async (req, res) => {
  const { name, probability, impact, level, action } = req.body;
  if (!name || !level) return res.status(400).json({ error: 'Ad ve seviye zorunludur' });
  try {
    const { rows } = await pool.query(
      `INSERT INTO risks (name, probability, impact, level, action) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [name, probability||'Orta', impact||'Orta', level, action||'']);
    res.status(201).json(rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});
app.put('/api/risks/:id', async (req, res) => {
  const id = parseInt(req.params.id);
  const { name, probability, impact, level, action } = req.body;
  try {
    const { rows } = await pool.query(
      `UPDATE risks SET name=$1, probability=$2, impact=$3, level=$4, action=$5 WHERE id=$6 RETURNING *`,
      [name, probability, impact, level, action, id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Risk bulunamadı' });
    res.json(rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});
app.delete('/api/risks/:id', async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const { rowCount } = await pool.query('DELETE FROM risks WHERE id=$1', [id]);
    if (rowCount === 0) return res.status(404).json({ error: 'Risk bulunamadı' });
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ===== SETTINGS =====
app.get('/api/settings', async (req, res) => {
  try { res.json(await getSettings()); } catch (err) { res.status(500).json({ error: err.message }); }
});
app.put('/api/settings', async (req, res) => {
  const entries = Object.entries(req.body || {});
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const [key, value] of entries) {
      await client.query(
        `INSERT INTO settings (key, value) VALUES ($1,$2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
        [key, String(value)]);
    }
    await client.query('COMMIT');
    res.json(await getSettings());
  } catch (err) { await client.query('ROLLBACK'); res.status(500).json({ error: err.message }); }
  finally { client.release(); }
});

// ===== COMPLIANCE =====
app.get('/api/compliance', async (req, res) => {
  try { const { rows } = await pool.query('SELECT * FROM compliance ORDER BY id'); res.json(rows); }
  catch (err) { res.status(500).json({ error: err.message }); }
});
app.post('/api/compliance', async (req, res) => {
  const { title, category, authority, required, status, note } = req.body;
  if (!title) return res.status(400).json({ error: 'Başlık zorunludur' });
  try {
    const { rows } = await pool.query(
      `INSERT INTO compliance (title, category, authority, required, status, note) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [title, category||'Genel', authority||'-', required!==false, status||'Eksik', note||'']);
    res.status(201).json(rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});
app.put('/api/compliance/:id', async (req, res) => {
  const id = parseInt(req.params.id);
  const { title, category, authority, required, status, note } = req.body;
  try {
    const { rows } = await pool.query(
      `UPDATE compliance SET title=$1, category=$2, authority=$3, required=$4, status=$5, note=$6 WHERE id=$7 RETURNING *`,
      [title, category, authority, required, status, note, id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Kayıt bulunamadı' });
    res.json(rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});
app.delete('/api/compliance/:id', async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const { rowCount } = await pool.query('DELETE FROM compliance WHERE id=$1', [id]);
    if (rowCount === 0) return res.status(404).json({ error: 'Kayıt bulunamadı' });
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ===== RESET =====
app.post('/api/reset', async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM tasks');
    const seed = require('./public/seed_tasks.json');
    for (const t of seed) {
      await client.query(
        `INSERT INTO tasks (id,name,phase,start_date,end_date,duration,pred,resource,cost,actual_cost,status,progress)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
        [t.id,t.name,t.phase,t.start,t.end,t.duration,t.pred,t.resource,t.cost,t.actual_cost,t.status,t.progress]);
    }
    await client.query(`SELECT setval('tasks_id_seq', (SELECT MAX(id) FROM tasks))`);
    await client.query('COMMIT');
    res.json({ success: true });
  } catch (err) { await client.query('ROLLBACK'); res.status(500).json({ error: err.message }); }
  finally { client.release(); }
});

// ===== EXPORT JSON =====
app.get('/api/export', async (req, res) => {
  try {
    const [tasksRes, resRes, riskRes, compRes] = await Promise.all([
      pool.query('SELECT * FROM tasks ORDER BY id'),
      pool.query('SELECT * FROM resources ORDER BY id'),
      pool.query('SELECT * FROM risks ORDER BY id'),
      pool.query('SELECT * FROM compliance ORDER BY id')]);
    const settings = await getSettings();
    const tasks = tasksRes.rows.map(rowToTask);
    const evm = Calc.computeEVM(tasks, settings.status_date, settings.bac);
    const capex = tasks.reduce((s,t)=>s+(t.cost||0),0);
    const be = Calc.computeBreakEven({
      tuition:+settings.tuition_per_student, students:+settings.target_students,
      capacity:+settings.capacity, monthlyOpex:+settings.monthly_opex,
      months:+settings.operating_months, capex});
    res.json({
      projectName: 'Dershane Acilis Projesi',
      exportDate: new Date().toISOString(),
      methodology: 'PMI Waterfall',
      settings, criticalPath: Calc.computeCriticalPath(tasks),
      evm, breakEven: be, tasks,
      resources: resRes.rows, risks: riskRes.rows, compliance: compRes.rows });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ===== EXPORT EXCEL =====
app.get('/api/export/excel', async (req, res) => {
  if (!ExcelJS) return res.status(501).json({ error: 'npm install exceljs gerekli' });
  try {
    const [tasksRes, resRes, riskRes, compRes] = await Promise.all([
      pool.query('SELECT * FROM tasks ORDER BY id'),
      pool.query('SELECT * FROM resources ORDER BY id'),
      pool.query('SELECT * FROM risks ORDER BY id'),
      pool.query('SELECT * FROM compliance ORDER BY id')]);
    const settings = await getSettings();
    const tasks = tasksRes.rows.map(rowToTask);
    const evm = Calc.computeEVM(tasks, settings.status_date, settings.bac);
    const capex = tasks.reduce((s,t)=>s+(t.cost||0),0);
    const be = Calc.computeBreakEven({
      tuition:+settings.tuition_per_student, students:+settings.target_students,
      capacity:+settings.capacity, monthlyOpex:+settings.monthly_opex,
      months:+settings.operating_months, capex});
    const critical = Calc.computeCriticalPath(tasks);

    const wb = new ExcelJS.Workbook();
    wb.creator = 'Dershane Acilis Projesi'; wb.created = new Date();
    const navy = 'FF0D1B3E';
    const styleHead = (r) => r.eachCell(c => {
      c.font = { bold:true, color:{argb:'FFFFFFFF'} };
      c.fill = { type:'pattern', pattern:'solid', fgColor:{argb:navy} };
    });

    const wsT = wb.addWorksheet('Görevler');
    wsT.columns = [
      {header:'ID',key:'id',width:6},{header:'Görev',key:'name',width:42},
      {header:'Faz',key:'phase',width:20},{header:'Baslangic',key:'start',width:12},
      {header:'Bitis',key:'end',width:12},{header:'Sure',key:'duration',width:8},
      {header:'Oncul',key:'pred',width:10},{header:'Sorumlu',key:'resource',width:16},
      {header:'Planlanan',key:'cost',width:14},{header:'Gerceklesen',key:'actual_cost',width:14},
      {header:'Durum',key:'status',width:14},{header:'Ilerleme %',key:'progress',width:11},
      {header:'Kritik',key:'critical',width:8}];
    tasks.forEach(t => wsT.addRow({...t, critical: critical.includes(t.id)?'EVET':''}));
    styleHead(wsT.getRow(1));

    const wsR = wb.addWorksheet('Kaynaklar');
    wsR.columns = [{header:'Ad',key:'name',width:18},{header:'Rol',key:'role',width:30},
      {header:'Gunluk Ucret',key:'rate',width:14},{header:'Atanan',key:'count',width:10},
      {header:'Toplam',key:'total',width:14}];
    resRes.rows.forEach(r => {
      const a = tasks.filter(t=>t.resource===r.name);
      wsR.addRow({name:r.name, role:r.role, rate:r.rate, count:a.length,
                  total:a.reduce((s,t)=>s+(t.cost||0),0)});
    });
    styleHead(wsR.getRow(1));

    const wsK = wb.addWorksheet('Riskler');
    wsK.columns = [{header:'No',key:'no',width:5},{header:'Risk',key:'name',width:45},
      {header:'Olasilik',key:'probability',width:10},{header:'Etki',key:'impact',width:10},
      {header:'Seviye',key:'level',width:8},{header:'Eylem',key:'action',width:70}];
    riskRes.rows.forEach((r,i) => wsK.addRow({no:i+1, ...r}));
    styleHead(wsK.getRow(1));

    const wsC = wb.addWorksheet('MEB Uyumluluk');
    wsC.columns = [{header:'Baslik',key:'title',width:42},{header:'Kategori',key:'category',width:14},
      {header:'Kurum',key:'authority',width:22},{header:'Zorunlu',key:'required',width:9},
      {header:'Durum',key:'status',width:13},{header:'Not',key:'note',width:50}];
    compRes.rows.forEach(c => wsC.addRow({...c, required: c.required?'Evet':'Hayir'}));
    styleHead(wsC.getRow(1));

    const wsF = wb.addWorksheet('Finansal Ozet');
    wsF.columns = [{header:'Gosterge',key:'k',width:38},{header:'Deger',key:'v',width:22}];
    const f0 = n => Math.round(n).toLocaleString('tr-TR');
    const rows = [
      ['Durum Tarihi', settings.status_date],
      ['BAC (Onayli Butce)', f0(evm.bac)],
      ['Planlanan Toplam Maliyet', f0(evm.plannedTotal)],
      ['Kazanilan Deger (EV)', f0(evm.ev)],
      ['Gerceklesen Maliyet (AC)', f0(evm.ac)],
      ['Planlanan Deger (PV)', f0(evm.pv)],
      ['Maliyet Sapmasi (CV)', f0(evm.cv)],
      ['Zaman Sapmasi (SV)', f0(evm.sv)],
      ['CPI', evm.cpi?evm.cpi.toFixed(2):'-'],
      ['SPI', evm.spi?evm.spi.toFixed(2):'-'],
      ['EAC', evm.eac?f0(evm.eac):'-'],
      ['', ''],
      ['Yillik Ucret/Ogrenci', f0(be.tuition)],
      ['Hedef Ogrenci', be.students],
      ['Kapasite', be.capacity],
      ['Yillik Gelir', f0(be.annualRevenue)],
      ['CAPEX', f0(be.capex)],
      ['Yillik Isletme Gideri', f0(be.operatingCost)],
      ['Toplam Maliyet', f0(be.totalCost)],
      ['Yillik Kar/Zarar', f0(be.profit)],
      ['Basabas Ogrenci', be.breakEvenStudents],
      ['Basabas Kapasiteye Uygun', be.breakEvenFeasible?'Evet':'Hayir']];
    rows.forEach(r => wsF.addRow({k:r[0], v:r[1]}));
    styleHead(wsF.getRow(1));

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="dershane_proje_raporu.xlsx"');
    await wb.xlsx.write(res);
    res.end();
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// API 404 (SPA fallback'tan once)

// =====================================================
// v3.0 EKLENTİSİ: AKTİVİTE GÜNLÜĞÜ (Audit Log) yardımcısı
// =====================================================
async function logActivity(actor, action, entityType, entityId, details) {
  try {
    await pool.query(
      `INSERT INTO activity_log (actor, action, entity_type, entity_id, details)
       VALUES ($1,$2,$3,$4,$5::jsonb)`,
      [actor || 'sistem', action, entityType, entityId == null ? null : String(entityId), JSON.stringify(details || {})]);
  } catch (e) { /* sessizce yut */ }
}

// =====================================================
// ÖĞRENCİLER (CRUD)
// =====================================================
function rowToStudent(r) {
  return {
    id: r.id, full_name: r.full_name, parent_name: r.parent_name,
    phone: r.phone, email: r.email, grade: r.grade, class_name: r.class_name,
    enrolled_at: r.enrolled_at ? r.enrolled_at.toISOString().slice(0,10) : null,
    annual_fee: Number(r.annual_fee), discount_pct: Number(r.discount_pct),
    status: r.status, note: r.note
  };
}

app.get('/api/students', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM students ORDER BY id');
    res.json(rows.map(rowToStudent));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/students', async (req, res) => {
  const b = req.body;
  if (!b.full_name) return res.status(400).json({ error: 'Ad soyad zorunlu' });
  try {
    const { rows } = await pool.query(
      `INSERT INTO students (full_name, parent_name, phone, email, grade, class_name, enrolled_at, annual_fee, discount_pct, status, note)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [b.full_name, b.parent_name||'', b.phone||'', b.email||'', b.grade||'', b.class_name||'',
       b.enrolled_at||new Date().toISOString().slice(0,10),
       b.annual_fee||0, b.discount_pct||0, b.status||'Aktif', b.note||'']);
    await logActivity('admin', 'create', 'student', rows[0].id, { name: b.full_name });
    res.status(201).json(rowToStudent(rows[0]));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/students/:id', async (req, res) => {
  const id = parseInt(req.params.id);
  const b = req.body;
  try {
    const { rows } = await pool.query(
      `UPDATE students SET full_name=$1, parent_name=$2, phone=$3, email=$4, grade=$5,
       class_name=$6, enrolled_at=$7, annual_fee=$8, discount_pct=$9, status=$10, note=$11
       WHERE id=$12 RETURNING *`,
      [b.full_name, b.parent_name||'', b.phone||'', b.email||'', b.grade||'', b.class_name||'',
       b.enrolled_at||null, b.annual_fee||0, b.discount_pct||0, b.status, b.note||'', id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Öğrenci bulunamadı' });
    await logActivity('admin', 'update', 'student', id, { name: b.full_name });
    res.json(rowToStudent(rows[0]));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/students/:id', async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const { rowCount } = await pool.query('DELETE FROM students WHERE id=$1', [id]);
    if (rowCount === 0) return res.status(404).json({ error: 'Öğrenci bulunamadı' });
    await logActivity('admin', 'delete', 'student', id, {});
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// =====================================================
// TAKSİTLER (CRUD + hızlı ödeme işaretleme)
// =====================================================
function rowToInstallment(r) {
  return {
    id: r.id, student_id: r.student_id,
    due_date: r.due_date ? r.due_date.toISOString().slice(0,10) : null,
    amount: Number(r.amount), paid: r.paid,
    paid_date: r.paid_date ? r.paid_date.toISOString().slice(0,10) : null,
    paid_amount: r.paid_amount ? Number(r.paid_amount) : null,
    method: r.method, note: r.note
  };
}

app.get('/api/installments', async (req, res) => {
  try {
    const q = req.query.student_id
      ? ['SELECT * FROM installments WHERE student_id = $1 ORDER BY due_date', [parseInt(req.query.student_id)]]
      : ['SELECT * FROM installments ORDER BY due_date, student_id', []];
    const { rows } = await pool.query(q[0], q[1]);
    res.json(rows.map(rowToInstallment));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/installments', async (req, res) => {
  const b = req.body;
  if (!b.student_id || !b.due_date || b.amount == null) return res.status(400).json({ error: 'student_id, due_date ve amount zorunlu' });
  try {
    const { rows } = await pool.query(
      `INSERT INTO installments (student_id, due_date, amount, paid, paid_date, paid_amount, method, note)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [b.student_id, b.due_date, b.amount, b.paid||false, b.paid_date||null, b.paid_amount||null, b.method||'', b.note||'']);
    await logActivity('admin', 'create', 'installment', rows[0].id, { student_id: b.student_id, amount: b.amount });
    res.status(201).json(rowToInstallment(rows[0]));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/installments/:id', async (req, res) => {
  const id = parseInt(req.params.id);
  const b = req.body;
  try {
    const { rows } = await pool.query(
      `UPDATE installments SET due_date=$1, amount=$2, paid=$3, paid_date=$4, paid_amount=$5, method=$6, note=$7
       WHERE id=$8 RETURNING *`,
      [b.due_date, b.amount, b.paid||false, b.paid_date||null, b.paid_amount||null, b.method||'', b.note||'', id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Taksit bulunamadı' });
    await logActivity('admin', 'update', 'installment', id, {});
    res.json(rowToInstallment(rows[0]));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// PATCH /api/installments/:id/pay - hızlı ödendi işaretleme
app.patch('/api/installments/:id/pay', async (req, res) => {
  const id = parseInt(req.params.id);
  const { paid, paid_date, paid_amount, method } = req.body;
  try {
    const { rows } = await pool.query(
      `UPDATE installments SET paid=$1, paid_date=$2, paid_amount=$3, method=$4 WHERE id=$5 RETURNING *`,
      [!!paid, paid ? (paid_date || new Date().toISOString().slice(0,10)) : null,
       paid ? paid_amount : null, paid ? (method || 'Nakit') : '', id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Taksit bulunamadı' });
    await logActivity('admin', paid ? 'payment' : 'cancel-payment', 'installment', id, { paid, paid_amount });
    res.json(rowToInstallment(rows[0]));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/installments/:id', async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const { rowCount } = await pool.query('DELETE FROM installments WHERE id=$1', [id]);
    if (rowCount === 0) return res.status(404).json({ error: 'Taksit bulunamadı' });
    await logActivity('admin', 'delete', 'installment', id, {});
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// =====================================================
// AKTİVİTE GÜNLÜĞÜ
// =====================================================
app.get('/api/activity', async (req, res) => {
  const limit = Math.min(parseInt(req.query.limit || '200'), 500);
  try {
    const { rows } = await pool.query('SELECT * FROM activity_log ORDER BY ts DESC LIMIT $1', [limit]);
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.use('/api', (req, res) => res.status(404).json({ error: 'API ucu bulunamadı' }));

// SPA fallback
app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

app.listen(PORT, () => console.log(`Sunucu: http://localhost:${PORT}`));
