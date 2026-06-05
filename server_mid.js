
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

