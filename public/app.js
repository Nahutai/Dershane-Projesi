// ============================================================
// Dershane Açılış Projesi — Frontend v3.0
// ============================================================
'use strict';

let tasks = [], resources = [], risks = [], compliance = [], settings = {};
let students = [], installments = [], activity = [];
let criticalPath = [];
const API = '/api';
const BASE_PHASES = ['Planlama','Yasal İzinler','Mekan Hazırlığı','Teknoloji & Altyapı','Personel','Müfredat & Materyal','Pazarlama','Açılış'];

function tl(n) { return Math.round(Number(n)||0).toLocaleString('tr-TR') + ' ₺'; }
function num(n) { return Math.round(Number(n)||0).toLocaleString('tr-TR'); }
function statusDate() { return settings.status_date || new Date().toISOString().slice(0,10); }
function today() { return new Date().toISOString().slice(0,10); }
function isOverdue(t) { return t.status !== 'Tamamlandı' && t.end < statusDate() && t.progress < 100; }
function allPhases() { return Array.from(new Set(BASE_PHASES.concat(tasks.map(t=>t.phase)))); }
function badgeClass(s) { return s==='Tamamlandı'?'b-done':s==='Devam Ediyor'?'b-progress':s==='Beklemede'?'b-wait':'b-critical'; }
function esc(s) { return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
function recomputeDerived() { criticalPath = Calc.computeCriticalPath(tasks); }

function showToast(msg, type) {
  const el = document.createElement('div');
  el.className = 'toast ' + (type==='err'?'err':type==='info'?'info':'ok');
  el.textContent = msg;
  document.getElementById('toasts').appendChild(el);
  setTimeout(() => { el.style.opacity='0'; setTimeout(()=>el.remove(),300); }, 2800);
}
function setDbStatus(cls, txt) { const el=document.getElementById('dbStatus'); el.className=cls; el.textContent=txt; }
function closeM(id) { document.getElementById(id).style.display='none'; }

async function apiFetch(url, opts={}) {
  const res = await fetch(API + url, { headers: { 'Content-Type':'application/json', ...(opts.headers||{}) }, ...opts });
  if (!res.ok) { const e = await res.json().catch(()=>({error:res.statusText})); throw new Error(e.error||'API hatası'); }
  return res.headers.get('content-type')?.includes('application/json') ? res.json() : res;
}

async function loadAll() {
  setDbStatus('loading','⏳ Bağlanıyor...');
  document.getElementById('loadingOverlay').style.display='flex';
  try {
    [tasks, resources, risks, compliance, settings, students, installments] = await Promise.all([
      apiFetch('/tasks'), apiFetch('/resources'), apiFetch('/risks'),
      apiFetch('/compliance'), apiFetch('/settings'),
      apiFetch('/students'), apiFetch('/installments')
    ]);
    setDbStatus('ok','🟢 PostgreSQL');
    recomputeDerived(); populateSelects(); renderAll();
  } catch (e) {
    setDbStatus('err','🔴 Bağlantı Hatası');
    showToast('Sunucuya bağlanılamadı: ' + e.message, 'err');
  } finally { document.getElementById('loadingOverlay').style.display='none'; }
}

function populateSelects() {
  const ro = resources.map(r=>`<option>${esc(r.name)}</option>`).join('') || '<option>—</option>';
  document.getElementById('mResource').innerHTML = ro;
  const po = allPhases().map(p=>`<option>${esc(p)}</option>`).join('');
  document.getElementById('mPhase').innerHTML = po;
  document.getElementById('filterPhase').innerHTML = '<option value="">Tüm Fazlar</option>' + po;
  const so = students.map(s=>`<option value="${s.id}">${esc(s.full_name)}</option>`).join('');
  document.getElementById('instStudent').innerHTML = so || '<option>—</option>';
  document.getElementById('instFilterStudent').innerHTML = '<option value="">Tüm Öğrenciler</option>' + so;
  const grades = Array.from(new Set(students.map(s=>s.grade).filter(Boolean)));
  document.getElementById('stuFilterGrade').innerHTML = '<option value="">Tüm Sınıflar</option>' + grades.map(g=>`<option>${esc(g)}</option>`).join('');
}

function showTab(id, btn) {
  document.querySelectorAll('.panel').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('.tabs button').forEach(b=>b.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  btn.classList.add('active');
  if (id === 'activity') loadActivity();
}

async function resetData() {
  if (!confirm('Tüm görev değişikliklerini silip varsayılana dönmek istiyor musun?')) return;
  try { await apiFetch('/reset', {method:'POST'}); showToast('✅ Veriler sıfırlandı'); await loadAll(); }
  catch (e) { showToast(e.message, 'err'); }
}
async function exportJSON() {
  try {
    const d = await apiFetch('/export');
    const a = Object.assign(document.createElement('a'),
      { href: URL.createObjectURL(new Blob([JSON.stringify(d,null,2)],{type:'application/json'})),
        download: 'dershane_proje.json' });
    a.click(); showToast('📤 JSON indirildi');
  } catch (e) { showToast(e.message, 'err'); }
}
function exportExcel() { showToast('📊 Excel hazırlanıyor','info'); window.location.href = API + '/export/excel'; }

// ── GÖREVLER ──
function renderTasks() {
  const q = document.getElementById('searchInput').value.toLowerCase();
  const fs = document.getElementById('filterStatus').value;
  const fp = document.getElementById('filterPhase').value;
  const tb = document.getElementById('taskTableBody'); tb.innerHTML='';
  tasks.filter(t => (!q || t.name.toLowerCase().includes(q) || String(t.id).includes(q)) && (!fs || t.status===fs) && (!fp || t.phase===fp))
    .forEach(t => {
      const isC = criticalPath.includes(t.id);
      const over = isOverdue(t);
      tb.innerHTML += `<tr ${isC?'style="background:#fff8f8;"':''}>
        <td style="font-weight:800;color:#1a3a7c;">#${t.id}</td>
        <td><b>${esc(t.name)}</b>${isC?' <span class="badge b-critical">KRİTİK</span>':''}${over?' <span class="badge b-over">GECİKMİŞ</span>':''}</td>
        <td><span class="badge" style="background:#e0e8f8;color:#1a3a7c;">${esc(t.phase)}</span></td>
        <td>${t.start}</td><td>${t.end}</td>
        <td style="text-align:center;"><b>${t.duration}</b>g</td>
        <td>${t.pred}</td><td>${esc(t.resource)}</td>
        <td style="font-weight:700;">${num(t.cost)} ₺</td>
        <td style="color:#607090;">${num(t.actual_cost)} ₺</td>
        <td><span class="badge ${badgeClass(t.status)}">${t.status}</span></td>
        <td style="min-width:110px;"><div class="progress-bar" style="height:16px;"><div style="width:${t.progress}%;border-radius:6px;"></div><span style="font-size:10px;">${t.progress}%</span></div></td>
        <td style="white-space:nowrap;">
          <button onclick="openTaskModal(${t.id})" class="btn-secondary btn-xs">Düzenle</button>
          <button onclick="openStatusModal(${t.id})" class="btn-gold btn-xs">Durum</button>
          <button onclick="deleteTask(${t.id})" class="btn-danger btn-xs">Sil</button>
        </td></tr>`;
    });
}

let _taskEditId = null;
function openTaskModal(id) {
  populateSelects();
  if (id) {
    const t = tasks.find(x=>x.id===id); _taskEditId=id;
    document.getElementById('modalTitle').textContent = 'Görev Düzenle — #' + id;
    document.getElementById('mName').value=t.name;
    document.getElementById('mPhase').value=t.phase;
    document.getElementById('mStart').value=t.start; document.getElementById('mEnd').value=t.end;
    document.getElementById('mCost').value=t.cost; document.getElementById('mActual').value=t.actual_cost;
    document.getElementById('mResource').value=t.resource; document.getElementById('mPred').value=t.pred;
    document.getElementById('mStatus').value=t.status; document.getElementById('mProgress').value=t.progress;
    document.getElementById('mProgressVal').textContent = t.progress + '%';
  } else {
    _taskEditId=null;
    document.getElementById('modalTitle').textContent = 'Yeni Görev';
    ['mName','mPred'].forEach(k=>document.getElementById(k).value='');
    document.getElementById('mCost').value=5000; document.getElementById('mActual').value=0;
    document.getElementById('mProgress').value=0; document.getElementById('mProgressVal').textContent='0%';
    document.getElementById('mStatus').value='Beklemede';
    document.getElementById('mStart').value=today(); document.getElementById('mEnd').value=today();
  }
  document.getElementById('taskModal').style.display='flex';
}
async function saveTask() {
  const name = document.getElementById('mName').value.trim();
  if (!name) { alert('Görev adı zorunlu'); return; }
  const start = document.getElementById('mStart').value, end = document.getElementById('mEnd').value;
  if (end < start) { alert('Bitiş başlangıçtan önce olamaz'); return; }
  const dur = Math.max(1, Math.ceil((new Date(end)-new Date(start))/86400000)+1);
  const body = { name, phase:document.getElementById('mPhase').value,
    start, end, duration:dur,
    pred:document.getElementById('mPred').value||'-',
    resource:document.getElementById('mResource').value,
    cost:+document.getElementById('mCost').value||0,
    actual_cost:+document.getElementById('mActual').value||0,
    status:document.getElementById('mStatus').value,
    progress:+document.getElementById('mProgress').value||0 };
  try {
    if (_taskEditId) {
      const u = await apiFetch('/tasks/'+_taskEditId, {method:'PUT', body:JSON.stringify(body)});
      const i = tasks.findIndex(t=>t.id===_taskEditId); if(i>-1)tasks[i]=u;
      showToast('✅ Güncellendi');
    } else { tasks.push(await apiFetch('/tasks', {method:'POST', body:JSON.stringify(body)})); showToast('✅ Eklendi'); }
    recomputeDerived(); populateSelects(); closeM('taskModal'); renderAll();
  } catch (e) { showToast(e.message, 'err'); }
}

let _statusId = null;
function openStatusModal(id) {
  _statusId = id; const t = tasks.find(x=>x.id===id);
  document.getElementById('statusModalTaskName').textContent = `#${t.id} — ${t.name}`;
  document.getElementById('smStatus').value=t.status;
  document.getElementById('smProgress').value=t.progress;
  document.getElementById('smProgressVal').textContent=t.progress+'%';
  document.getElementById('statusModal').style.display='flex';
}
async function confirmStatus() {
  const body = { status:document.getElementById('smStatus').value,
    progress:+document.getElementById('smProgress').value||0 };
  try {
    const u = await apiFetch('/tasks/'+_statusId+'/status', {method:'PATCH', body:JSON.stringify(body)});
    const i = tasks.findIndex(t=>t.id===_statusId); if(i>-1)tasks[i]=u;
    showToast('✅ Durum güncellendi');
    closeM('statusModal'); renderAll();
  } catch (e) { showToast(e.message, 'err'); }
}
async function deleteTask(id) {
  if (!confirm('Silmek istediğinden emin misin?')) return;
  try { await apiFetch('/tasks/'+id, {method:'DELETE'}); tasks=tasks.filter(t=>t.id!==id);
    recomputeDerived(); populateSelects(); showToast('🗑 Silindi'); renderAll();
  } catch (e) { showToast(e.message, 'err'); }
}

// ── GANTT (SVG) ──
function renderGantt() {
  const cont = document.getElementById('ganttContainer');
  if (!tasks.length) { cont.innerHTML="<p style='padding:20px;color:#607090;'>Görev yok.</p>"; return; }
  const nameW=270, rowH=32, barH=18, monthH=22, dayH=32, axisH=monthH+dayH, px=13;
  const AY_KIS = ['Oca','Şub','Mar','Nis','May','Haz','Tem','Ağu','Eyl','Eki','Kas','Ara'];
  const AY_TAM = ['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
  const allD = tasks.flatMap(t=>[new Date(t.start), new Date(t.end)]);
  const minD = new Date(Math.min(...allD)); minD.setDate(minD.getDate()-2);
  const maxD = new Date(Math.max(...allD)); maxD.setDate(maxD.getDate()+3);
  const totD = Math.round((maxD-minD)/86400000)+1;
  const chartW = totD*px, W = nameW+chartW, H = axisH + tasks.length*rowH + 12;
  const dayX = d => nameW + Math.round((new Date(d)-minD)/86400000)*px;
  const rowY = i => axisH + i*rowH;
  const idx = {}; tasks.forEach((t,i)=>idx[t.id]=i);

  let s = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg" font-family="Plus Jakarta Sans,sans-serif">`;
  s += `<defs><marker id="arr" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto" markerUnits="userSpaceOnUse"><path d="M0,0 L6,3 L0,6 Z" fill="#94a3b8"/></marker></defs>`;
  s += `<rect width="${W}" height="${H}" fill="#fff"/>`;
  s += `<rect width="${nameW}" height="${H}" fill="#f7f9fd"/>`;
  s += `<rect width="${W}" height="${monthH}" fill="#0d1b3e"/>`;
  s += `<rect y="${monthH}" width="${W}" height="${dayH}" fill="#1a3a7c"/>`;
  s += `<text x="14" y="${monthH/2+4}" fill="#d4af37" font-size="11" font-weight="800">Ay</text>`;
  s += `<text x="14" y="${monthH+dayH/2+4}" fill="#b8d0f0" font-size="11" font-weight="700">Gün (Görev solda)</text>`;

  let cur = new Date(minD); cur.setDate(1);
  while (cur <= maxD) {
    const ms = new Date(Math.max(cur, minD));
    const next = new Date(cur); next.setMonth(next.getMonth()+1);
    const me = new Date(Math.min(next-1, maxD));
    const x1 = dayX(ms.toISOString().slice(0,10)), x2 = dayX(me.toISOString().slice(0,10))+px;
    const w = Math.max(x2-x1, 1);
    s += `<line x1="${x1}" y1="0" x2="${x1}" y2="${H}" stroke="#e0e8f4" stroke-width="1"/>`;
    s += `<text x="${x1+w/2}" y="${monthH/2+4}" fill="#fff" font-size="11" font-weight="700" text-anchor="middle">${w>70?(AY_TAM[cur.getMonth()]+' '+cur.getFullYear()):(w>30?AY_KIS[cur.getMonth()]:'')}</text>`;
    cur = next;
  }
  for (let d=0; d<=totD; d+=5) {
    const x = nameW + d*px;
    const dt = new Date(minD); dt.setDate(dt.getDate()+d);
    if (d%7===0) s += `<line x1="${x}" y1="${axisH}" x2="${x}" y2="${H}" stroke="#eef2f8" stroke-width="1"/>`;
    s += `<text x="${x+3}" y="${monthH+dayH/2+4}" fill="#9bb4d8" font-size="10" font-weight="600">${dt.getDate()} ${AY_KIS[dt.getMonth()]}</text>`;
  }
  const sd = statusDate();
  if (sd >= minD.toISOString().slice(0,10) && sd <= maxD.toISOString().slice(0,10)) {
    const tx = dayX(sd);
    s += `<line x1="${tx}" y1="${axisH}" x2="${tx}" y2="${H}" stroke="#dc2626" stroke-width="2" stroke-dasharray="5,4"/>`;
    s += `<text x="${tx+4}" y="${axisH+12}" fill="#dc2626" font-size="10" font-weight="700">Durum: ${sd}</text>`;
  }
  tasks.forEach(t => {
    Calc.parsePred(t.pred, new Set(tasks.map(x=>x.id))).forEach(pid => {
      if (idx[pid] === undefined) return;
      const p = tasks[idx[pid]];
      const sx = dayX(p.end)+px, sy = rowY(idx[pid])+rowH/2;
      const tx = dayX(t.start), ty = rowY(idx[t.id])+rowH/2;
      const mx = Math.max(sx+8, tx-10);
      s += `<path d="M ${sx} ${sy} L ${mx} ${sy} L ${mx} ${ty} L ${tx-3} ${ty}" fill="none" stroke="#94a3b8" stroke-width="1.3" marker-end="url(#arr)" opacity=".85"/>`;
    });
  });
  tasks.forEach((t,i) => {
    const y = rowY(i);
    if (i%2===0) s += `<rect x="${nameW}" y="${y}" width="${chartW}" height="${rowH}" fill="#fbfcfe"/>`;
    const isC = criticalPath.includes(t.id);
    const nm = t.name.length>34 ? t.name.slice(0,33)+'…' : t.name;
    s += `<text x="14" y="${y+rowH/2+4}" fill="#1a2236" font-size="11.5" font-weight="600"><tspan fill="#d4af37" font-weight="800">#${t.id}</tspan> ${esc(nm)}</text>`;
    const bx = dayX(t.start), bw = Math.max(dayX(t.end)+px-bx, 5);
    const by = y + (rowH-barH)/2;
    const done = t.status==='Tamamlandı';
    const over = isOverdue(t);
    const fill = done?'#16a34a':(over?'#f59e0b':'#1a3a7c');
    const stroke = isC?'#b91c1c':'none', sw = isC?2:0;
    s += `<rect x="${bx}" y="${by}" width="${bw}" height="${barH}" rx="5" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"><title>${esc(t.name)}\n${t.start} → ${t.end}\n${t.progress}% | ${t.status}\nSorumlu: ${t.resource}</title></rect>`;
    if (t.progress>0 && !done) s += `<rect x="${bx}" y="${by}" width="${bw*t.progress/100}" height="${barH}" rx="5" fill="rgba(255,255,255,.35)"/>`;
    if (bw>130) s += `<text x="${bx+6}" y="${by+barH/2+3.5}" fill="#fff" font-size="10" font-weight="700">${esc(t.resource)} · ${t.progress}%</text>`;
    else if (bw>60) { const sr = t.resource.length>8?t.resource.slice(0,7)+'…':t.resource;
      s += `<text x="${bx+6}" y="${by+barH/2+3.5}" fill="#fff" font-size="10" font-weight="700">${esc(sr)} ${t.progress}%</text>`; }
    else if (bw>28) s += `<text x="${bx+6}" y="${by+barH/2+3.5}" fill="#fff" font-size="10" font-weight="700">${t.progress}%</text>`;
  });
  s += '</svg>';
  cont.innerHTML = s;
}

function renderWBS() {
  const phases = allPhases().filter(p=>tasks.some(t=>t.phase===p));
  let h = `<div class="wbs-root">📚 1.0 Dershane Açılış Projesi</div>`;
  phases.forEach((p,i) => {
    const pt = tasks.filter(t=>t.phase===p);
    const c = pt.reduce((s,t)=>s+t.cost,0);
    const d = pt.filter(t=>t.status==='Tamamlandı').length;
    h += `<div class="wbs-node-l1"><span><b>1.${i+1} ${esc(p)} Fazı</b> <span class="badge b-${d===pt.length?'done':'progress'}" style="margin-left:8px;">${d}/${pt.length} tamam</span></span><span style="color:#1a3a7c;font-weight:800;">${num(c)} ₺</span></div>`;
    pt.forEach((t,j) => {
      h += `<div class="wbs-node-l2"><span style="font-weight:600;">1.${i+1}.${j+1} ${esc(t.name)}</span><small style="color:#607090;font-weight:600;white-space:nowrap;margin-left:12px;">${esc(t.resource)} · ${t.duration}g · ${num(t.cost)} ₺ <span class="badge ${badgeClass(t.status)}">${t.status}</span></small></div>`;
    });
  });
  document.getElementById('wbsContainer').innerHTML = h;
}

// ── KAYNAKLAR ──
function renderResources() {
  const tb = document.getElementById('resourceTableBody'); tb.innerHTML='';
  resources.forEach(r => {
    const a = tasks.filter(t=>t.resource===r.name);
    const tc = a.reduce((s,t)=>s+t.cost,0);
    const d = a.filter(t=>t.status==='Tamamlandı').length;
    tb.innerHTML += `<tr><td><b>${esc(r.name)}</b></td>
      <td><span class="badge" style="background:#e0e8f8;color:#1a3a7c;">${esc(r.role)}</span></td>
      <td style="font-weight:600;">${num(r.rate)} ₺</td>
      <td><b style="color:#1a3a7c;">${a.length}</b> görev <span style="color:#15803d;font-size:11px;">(${d} tamam)</span></td>
      <td style="font-weight:700;">${num(tc)} ₺</td>
      <td><button onclick="openResModal(${r.id})" class="btn-secondary btn-xs">Düzenle</button><button onclick="deleteResource(${r.id})" class="btn-danger btn-xs">Sil</button></td></tr>`;
  });
}
let _resEditId = null;
function openResModal(id) {
  if (id) { const r = resources.find(x=>x.id===id); _resEditId=id;
    document.getElementById('resModalTitle').textContent='Kaynak Düzenle';
    document.getElementById('rName').value=r.name;
    document.getElementById('rRole').value=r.role;
    document.getElementById('rRate').value=r.rate;
  } else { _resEditId=null;
    document.getElementById('resModalTitle').textContent='Yeni Kaynak';
    document.getElementById('rName').value=''; document.getElementById('rRole').value='';
    document.getElementById('rRate').value=2000; }
  document.getElementById('resModal').style.display='flex';
}
async function saveResource() {
  const body = { name:document.getElementById('rName').value.trim(),
    role:document.getElementById('rRole').value.trim(),
    rate:+document.getElementById('rRate').value||0 };
  if (!body.name || !body.role) { alert('Ad ve rol zorunlu'); return; }
  try {
    if (_resEditId) { const u = await apiFetch('/resources/'+_resEditId, {method:'PUT', body:JSON.stringify(body)});
      const i = resources.findIndex(r=>r.id===_resEditId); if(i>-1)resources[i]=u; showToast('✅ Güncellendi'); }
    else { resources.push(await apiFetch('/resources', {method:'POST', body:JSON.stringify(body)})); showToast('✅ Eklendi'); }
    closeM('resModal'); populateSelects(); renderAll();
  } catch (e) { showToast(e.message, 'err'); }
}
async function deleteResource(id) {
  if (!confirm('Silmek istediğinden emin misin?')) return;
  try { await apiFetch('/resources/'+id, {method:'DELETE'}); resources=resources.filter(r=>r.id!==id);
    showToast('🗑 Silindi'); populateSelects(); renderAll();
  } catch (e) { showToast(e.message, 'err'); }
}

// ── RİSKLER ──
function renderRisks() {
  const c = document.getElementById('riskList'); c.innerHTML='';
  risks.forEach((r,i) => {
    c.innerHTML += `<div class="risk-card risk-${r.level}">
      <div class="card-actions">
        <button onclick="openRiskModal(${r.id})" class="btn-secondary btn-xs">Düzenle</button>
        <button onclick="deleteRisk(${r.id})" class="btn-danger btn-xs">Sil</button></div>
      <h4>R-${i+1}: ${esc(r.name)}</h4>
      <p class="risk-meta"><b>Olasılık:</b> ${esc(r.probability)} | <b>Etki:</b> ${esc(r.impact)}</p>
      <p class="risk-action"><b>🛡 Eylem:</b> ${esc(r.action)}</p></div>`;
  });
}
let _riskEditId = null;
function openRiskModal(id) {
  if (id) { const r=risks.find(x=>x.id===id); _riskEditId=id;
    document.getElementById('riskModalTitle').textContent='Risk Düzenle';
    document.getElementById('kName').value=r.name;
    document.getElementById('kProb').value=r.probability;
    document.getElementById('kImpact').value=r.impact;
    document.getElementById('kLevel').value=r.level;
    document.getElementById('kAction').value=r.action;
  } else { _riskEditId=null;
    document.getElementById('riskModalTitle').textContent='Yeni Risk';
    document.getElementById('kName').value=''; document.getElementById('kProb').value='Orta';
    document.getElementById('kImpact').value='Orta'; document.getElementById('kLevel').value='med';
    document.getElementById('kAction').value=''; }
  document.getElementById('riskModal').style.display='flex';
}
async function saveRisk() {
  const body = { name:document.getElementById('kName').value.trim(),
    probability:document.getElementById('kProb').value,
    impact:document.getElementById('kImpact').value,
    level:document.getElementById('kLevel').value,
    action:document.getElementById('kAction').value.trim() };
  if (!body.name) { alert('Risk adı zorunlu'); return; }
  try {
    if (_riskEditId) { const u = await apiFetch('/risks/'+_riskEditId, {method:'PUT', body:JSON.stringify(body)});
      const i = risks.findIndex(r=>r.id===_riskEditId); if(i>-1)risks[i]=u; showToast('✅ Güncellendi'); }
    else { risks.push(await apiFetch('/risks', {method:'POST', body:JSON.stringify(body)})); showToast('✅ Eklendi'); }
    closeM('riskModal'); renderRisks();
  } catch (e) { showToast(e.message, 'err'); }
}
async function deleteRisk(id) {
  if (!confirm('Silmek istediğinden emin misin?')) return;
  try { await apiFetch('/risks/'+id, {method:'DELETE'}); risks=risks.filter(r=>r.id!==id);
    showToast('🗑 Silindi'); renderRisks();
  } catch (e) { showToast(e.message, 'err'); }
}

// ── MALİYET / EVM ──
function renderCosts() {
  const evm = Calc.computeEVM(tasks, statusDate(), settings.bac);
  const set = (id,v) => document.getElementById(id).textContent = v;
  set('evmBac', tl(evm.bac));
  set('estCost', tl(evm.plannedTotal));
  set('earnedValue', tl(evm.ev));
  set('acVal', tl(evm.ac));
  set('pvVal', tl(evm.pv));
  const cv = document.getElementById('cvVal'); cv.textContent=tl(evm.cv); cv.className=evm.cv>=0?'pos':'neg';
  const sv = document.getElementById('svVal'); sv.textContent=tl(evm.sv); sv.className=evm.sv>=0?'pos':'neg';
  const cpi = document.getElementById('cpiVal'); cpi.textContent=evm.cpi?evm.cpi.toFixed(2):'—'; cpi.className=(evm.cpi>=1)?'pos':'neg';
  const spi = document.getElementById('spiVal'); spi.textContent=evm.spi?evm.spi.toFixed(2):'—'; spi.className=(evm.spi>=1)?'pos':'neg';
  set('eacVal', evm.eac?tl(evm.eac):'—');
  document.getElementById('dashEstCost').textContent = tl(evm.plannedTotal);
  const phases = allPhases().filter(p=>tasks.some(t=>t.phase===p));
  const total = evm.plannedTotal;
  const tb = document.getElementById('phaseCostTable'); tb.innerHTML='';
  phases.forEach(p => {
    const pt = tasks.filter(t=>t.phase===p);
    const cost = pt.reduce((s,t)=>s+t.cost,0), act = pt.reduce((s,t)=>s+t.actual_cost,0);
    const pct = total>0?((cost/total)*100).toFixed(1):0;
    tb.innerHTML += `<tr><td><b>${esc(p)}</b></td><td style="color:#1a3a7c;font-weight:700;">${num(cost)} ₺</td>
      <td style="color:#607090;">${num(act)} ₺</td>
      <td><div class="progress-bar" style="height:14px;"><div style="width:${pct}%;background:linear-gradient(90deg,#1a3a7c,#2563eb);"></div><span style="font-size:9px;">${pct}%</span></div></td>
      <td>${pt.length} görev</td></tr>`;
  });
}

// ── FİNANSAL ──
function renderFinanceInputs() {
  document.getElementById('fTuition').value = settings.tuition_per_student || 0;
  document.getElementById('fStudents').value = settings.target_students || 0;
  document.getElementById('fCapacity').value = settings.capacity || 0;
  document.getElementById('fOpex').value = settings.monthly_opex || 0;
  document.getElementById('fMonths').value = settings.operating_months || 12;
  document.getElementById('fBac').value = settings.bac || 0;
  document.getElementById('fStatusDate').value = settings.status_date || '';
  previewFinance();
}
function readFinance() {
  const capex = tasks.reduce((s,t)=>s+(t.cost||0),0);
  return { tuition:+document.getElementById('fTuition').value||0,
    students:+document.getElementById('fStudents').value||0,
    capacity:+document.getElementById('fCapacity').value||0,
    monthlyOpex:+document.getElementById('fOpex').value||0,
    months:+document.getElementById('fMonths').value||0, capex };
}
function previewFinance() {
  const be = Calc.computeBreakEven(readFinance());
  document.getElementById('finRevenue').textContent = tl(be.annualRevenue);
  document.getElementById('finCost').textContent = tl(be.totalCost);
  const p = document.getElementById('finProfit');
  p.textContent = tl(be.profit); p.className = be.profit>=0?'pos':'neg';
  document.getElementById('finBE').textContent = be.breakEvenStudents ? be.breakEvenStudents + ' öğr.' : '—';
  const maxV = Math.max(be.annualRevenue, be.totalCost, 1);
  const bar = (label,val,color) => `<div class="bar-chart-row"><span class="label">${label}</span><div class="bar"><div style="width:${(val/maxV)*100}%;background:${color};"></div></div><span class="val">${num(val)} ₺</span></div>`;
  document.getElementById('finBars').innerHTML =
    bar('Yıllık Gelir', be.annualRevenue, '#22c55e') +
    bar('Toplam Maliyet', be.totalCost, '#f59e0b') +
    bar('CAPEX', be.capex, '#94a3b8');
  const v = document.getElementById('finVerdict');
  if (be.profit >= 0) { v.textContent = `✅ Hedef ile kâr ediyor. Başabaş: ${be.breakEvenStudents} öğrenci.`;
    v.style.background='#f0fdf4'; v.style.color='#15803d';
  } else { v.textContent = `⚠️ Zarar var. Başabaş için ${be.breakEvenStudents} öğrenci gerekli.`;
    v.style.background='#fef2f2'; v.style.color='#b91c1c'; }
}
async function saveFinance() {
  const body = { tuition_per_student:+document.getElementById('fTuition').value||0,
    target_students:+document.getElementById('fStudents').value||0,
    capacity:+document.getElementById('fCapacity').value||0,
    monthly_opex:+document.getElementById('fOpex').value||0,
    operating_months:+document.getElementById('fMonths').value||0,
    bac:+document.getElementById('fBac').value||0,
    status_date:document.getElementById('fStatusDate').value };
  try { settings = await apiFetch('/settings', {method:'PUT', body:JSON.stringify(body)});
    showToast('💾 Kaydedildi'); renderAll();
  } catch (e) { showToast(e.message, 'err'); }
}

// ── ÖĞRENCİLER ──
function renderStudents() {
  const q = document.getElementById('stuSearch').value.toLowerCase();
  const fg = document.getElementById('stuFilterGrade').value;
  const fs = document.getElementById('stuFilterStatus').value;
  const tb = document.getElementById('stuTableBody'); tb.innerHTML='';
  const list = students.filter(s => (!q || s.full_name.toLowerCase().includes(q) || (s.parent_name||'').toLowerCase().includes(q)) && (!fg || s.grade===fg) && (!fs || s.status===fs));
  list.forEach(s => {
    const net = s.annual_fee * (1 - s.discount_pct/100);
    const my = installments.filter(i=>i.student_id===s.id);
    const paidCount = my.filter(i=>i.paid).length;
    const overdue = my.filter(i=>!i.paid && i.due_date < today()).length;
    tb.innerHTML += `<tr><td><b>${esc(s.full_name)}</b></td>
      <td>${esc(s.parent_name||'')}</td>
      <td>${esc(s.phone||'')}</td>
      <td><span class="badge" style="background:#e0e8f8;color:#1a3a7c;">${esc(s.grade||'-')}</span></td>
      <td>${esc(s.class_name||'-')}</td>
      <td>${num(s.annual_fee)} ₺</td>
      <td>${s.discount_pct>0?'%'+s.discount_pct:'—'}</td>
      <td style="font-weight:700;">${num(net)} ₺</td>
      <td><span class="badge ${s.status==='Aktif'?'b-done':s.status==='Pasif'?'b-wait':s.status==='Mezun'?'b-progress':'b-overdue'}">${esc(s.status)}</span></td>
      <td>${paidCount}/${my.length}${overdue?' <span class="badge b-overdue">⚠️ '+overdue+'</span>':''}</td>
      <td style="white-space:nowrap;">
        <button onclick="openStuModal(${s.id})" class="btn-secondary btn-xs">Düzenle</button>
        <button onclick="deleteStudent(${s.id})" class="btn-danger btn-xs">Sil</button></td></tr>`;
  });
  document.getElementById('stuTotal').textContent = students.length;
  document.getElementById('stuActive').textContent = students.filter(s=>s.status==='Aktif').length;
  const totalRev = students.reduce((sum,s)=>sum + s.annual_fee*(1-s.discount_pct/100), 0);
  document.getElementById('stuRevenue').textContent = tl(totalRev);
  document.getElementById('stuAvgFee').textContent = students.length ? tl(totalRev/students.length) : '— ₺';
}
let _stuEditId = null;
function openStuModal(id) {
  if (id) { const s=students.find(x=>x.id===id); _stuEditId=id;
    document.getElementById('stuModalTitle').textContent='Öğrenci Düzenle';
    document.getElementById('stuName').value=s.full_name; document.getElementById('stuParent').value=s.parent_name;
    document.getElementById('stuPhone').value=s.phone; document.getElementById('stuEmail').value=s.email;
    document.getElementById('stuGrade').value=s.grade; document.getElementById('stuClass').value=s.class_name;
    document.getElementById('stuEnrolled').value=s.enrolled_at; document.getElementById('stuStatus').value=s.status;
    document.getElementById('stuFee').value=s.annual_fee; document.getElementById('stuDiscount').value=s.discount_pct;
    document.getElementById('stuNote').value=s.note;
  } else { _stuEditId=null;
    document.getElementById('stuModalTitle').textContent='Yeni Öğrenci';
    ['stuName','stuParent','stuPhone','stuEmail','stuGrade','stuClass','stuNote'].forEach(k=>document.getElementById(k).value='');
    document.getElementById('stuEnrolled').value=today();
    document.getElementById('stuStatus').value='Aktif';
    document.getElementById('stuFee').value=settings.default_annual_fee||36000;
    document.getElementById('stuDiscount').value=0; }
  document.getElementById('stuModal').style.display='flex';
}
async function saveStudent() {
  const body = {
    full_name: document.getElementById('stuName').value.trim(),
    parent_name: document.getElementById('stuParent').value.trim(),
    phone: document.getElementById('stuPhone').value.trim(),
    email: document.getElementById('stuEmail').value.trim(),
    grade: document.getElementById('stuGrade').value.trim(),
    class_name: document.getElementById('stuClass').value.trim(),
    enrolled_at: document.getElementById('stuEnrolled').value,
    status: document.getElementById('stuStatus').value,
    annual_fee: +document.getElementById('stuFee').value||0,
    discount_pct: +document.getElementById('stuDiscount').value||0,
    note: document.getElementById('stuNote').value.trim() };
  if (!body.full_name) { alert('Ad soyad zorunlu'); return; }
  try {
    if (_stuEditId) { const u = await apiFetch('/students/'+_stuEditId, {method:'PUT', body:JSON.stringify(body)});
      const i = students.findIndex(s=>s.id===_stuEditId); if(i>-1)students[i]=u; showToast('✅ Güncellendi'); }
    else { students.push(await apiFetch('/students', {method:'POST', body:JSON.stringify(body)})); showToast('✅ Eklendi'); }
    closeM('stuModal'); populateSelects(); renderStudents(); updateDashboard();
  } catch (e) { showToast(e.message, 'err'); }
}
async function deleteStudent(id) {
  if (!confirm('Bu öğrenciyi ve TÜM taksitlerini silmek istediğinden emin misin?')) return;
  try { await apiFetch('/students/'+id, {method:'DELETE'});
    students = students.filter(s=>s.id!==id);
    installments = installments.filter(i=>i.student_id!==id);
    showToast('🗑 Silindi'); populateSelects(); renderStudents(); renderInstallments(); updateDashboard();
  } catch (e) { showToast(e.message, 'err'); }
}

// ── TAKSİTLER ──
function renderInstallments() {
  const fs = document.getElementById('instFilterStudent').value;
  const ff = document.getElementById('instFilter').value;
  const tb = document.getElementById('instTableBody'); tb.innerHTML='';
  const td = today();
  const list = installments.filter(i => {
    if (fs && i.student_id !== +fs) return false;
    if (ff === 'overdue') return !i.paid && i.due_date < td;
    if (ff === 'unpaid') return !i.paid;
    if (ff === 'paid') return i.paid;
    return true;
  });
  list.forEach(i => {
    const stu = students.find(s=>s.id===i.student_id);
    const overdue = !i.paid && i.due_date < td;
    tb.innerHTML += `<tr ${overdue?'style="background:#fef2f2;"':''}>
      <td><b>${stu?esc(stu.full_name):'#'+i.student_id}</b></td>
      <td style="white-space:nowrap;">${i.due_date}${overdue?' <span class="badge b-overdue">GECİKMİŞ</span>':''}</td>
      <td style="font-weight:700;">${num(i.amount)} ₺</td>
      <td>${i.paid?'<span class="badge b-done">Ödendi</span>':overdue?'<span class="badge b-overdue">Bekliyor</span>':'<span class="badge b-wait">Bekliyor</span>'}</td>
      <td>${i.paid_date||'—'}</td>
      <td>${i.paid_amount?num(i.paid_amount)+' ₺':'—'}</td>
      <td>${esc(i.method||'')}</td>
      <td style="white-space:nowrap;">
        ${i.paid ? `<button onclick="quickPay(${i.id}, false)" class="btn-secondary btn-xs">Geri Al</button>`
                 : `<button onclick="quickPay(${i.id}, true, ${i.amount})" class="btn-success btn-xs">✓ Ödendi</button>`}
        <button onclick="openInstModal(${i.id})" class="btn-secondary btn-xs">Düzenle</button>
        <button onclick="deleteInstallment(${i.id})" class="btn-danger btn-xs">Sil</button></td></tr>`;
  });
  document.getElementById('instTotal').textContent = installments.length;
  document.getElementById('instPaidCount').textContent = installments.filter(i=>i.paid).length;
  document.getElementById('instOverdue').textContent = installments.filter(i=>!i.paid && i.due_date<td).length;
  const collected = installments.filter(i=>i.paid).reduce((s,i)=>s+(i.paid_amount||i.amount), 0);
  const pending = installments.filter(i=>!i.paid).reduce((s,i)=>s+i.amount, 0);
  const totalAmt = collected + pending;
  document.getElementById('instCollected').textContent = tl(collected);
  document.getElementById('instPending').textContent = tl(pending);
  document.getElementById('instRate').textContent = totalAmt>0 ? Math.round(collected/totalAmt*100) + '%' : '—%';
}
async function quickPay(id, paid, amount) {
  try {
    const body = paid ? { paid:true, paid_date:today(), paid_amount:amount, method:'Nakit' } : { paid:false };
    const u = await apiFetch('/installments/'+id+'/pay', {method:'PATCH', body:JSON.stringify(body)});
    const i = installments.findIndex(x=>x.id===id); if(i>-1)installments[i]=u;
    showToast(paid?'✅ Ödendi':'↩️ Ödeme geri alındı');
    renderInstallments(); updateDashboard(); renderStudents();
  } catch (e) { showToast(e.message, 'err'); }
}
let _instEditId = null;
function openInstModal(id) {
  populateSelects();
  if (id) { const i=installments.find(x=>x.id===id); _instEditId=id;
    document.getElementById('instModalTitle').textContent='Taksit Düzenle';
    document.getElementById('instStudent').value=i.student_id;
    document.getElementById('instDue').value=i.due_date;
    document.getElementById('instAmount').value=i.amount;
    document.getElementById('instPaid').value=String(i.paid);
    document.getElementById('instPaidDate').value=i.paid_date||'';
    document.getElementById('instPaidAmount').value=i.paid_amount||'';
    document.getElementById('instMethod').value=i.method||'';
    document.getElementById('instNote').value=i.note||'';
  } else { _instEditId=null;
    document.getElementById('instModalTitle').textContent='Yeni Taksit';
    document.getElementById('instDue').value=today();
    document.getElementById('instAmount').value=4000;
    document.getElementById('instPaid').value='false';
    document.getElementById('instPaidDate').value=''; document.getElementById('instPaidAmount').value='';
    document.getElementById('instMethod').value=''; document.getElementById('instNote').value=''; }
  document.getElementById('instModal').style.display='flex';
}
async function saveInstallment() {
  const body = {
    student_id: +document.getElementById('instStudent').value,
    due_date: document.getElementById('instDue').value,
    amount: +document.getElementById('instAmount').value||0,
    paid: document.getElementById('instPaid').value==='true',
    paid_date: document.getElementById('instPaidDate').value || null,
    paid_amount: +document.getElementById('instPaidAmount').value || null,
    method: document.getElementById('instMethod').value.trim(),
    note: document.getElementById('instNote').value.trim() };
  if (!body.student_id || !body.due_date) { alert('Öğrenci ve vade tarihi zorunlu'); return; }
  try {
    if (_instEditId) { const u = await apiFetch('/installments/'+_instEditId, {method:'PUT', body:JSON.stringify(body)});
      const i = installments.findIndex(x=>x.id===_instEditId); if(i>-1)installments[i]=u; showToast('✅ Güncellendi'); }
    else { installments.push(await apiFetch('/installments', {method:'POST', body:JSON.stringify(body)})); showToast('✅ Eklendi'); }
    closeM('instModal'); renderInstallments(); updateDashboard(); renderStudents();
  } catch (e) { showToast(e.message, 'err'); }
}
async function deleteInstallment(id) {
  if (!confirm('Silmek istediğinden emin misin?')) return;
  try { await apiFetch('/installments/'+id, {method:'DELETE'}); installments=installments.filter(i=>i.id!==id);
    showToast('🗑 Silindi'); renderInstallments(); updateDashboard(); renderStudents();
  } catch (e) { showToast(e.message, 'err'); }
}

// ── UYUMLULUK ──
function compBadge(s) { return s==='Tamam'?'b-done':s==='Hazırlanıyor'?'b-progress':'b-critical'; }
function renderCompliance() {
  const tb = document.getElementById('compTableBody'); tb.innerHTML='';
  compliance.forEach(c => {
    tb.innerHTML += `<tr><td><b>${esc(c.title)}</b></td>
      <td><span class="badge" style="background:#e0e8f8;color:#1a3a7c;">${esc(c.category)}</span></td>
      <td>${esc(c.authority)}</td>
      <td>${c.required?'✔ Evet':'— Hayır'}</td>
      <td><select onchange="quickCompStatus(${c.id}, this.value)" style="padding:4px 8px;border-radius:6px;border:1.5px solid #d0daf0;font-size:12px;">
        <option ${c.status==='Eksik'?'selected':''}>Eksik</option>
        <option ${c.status==='Hazırlanıyor'?'selected':''}>Hazırlanıyor</option>
        <option ${c.status==='Tamam'?'selected':''}>Tamam</option></select>
        <span class="badge ${compBadge(c.status)}" style="margin-left:6px;">${c.status}</span></td>
      <td style="color:#607090;font-size:12px;max-width:260px;">${esc(c.note||'—')}</td>
      <td style="white-space:nowrap;">
        <button onclick="openCompModal(${c.id})" class="btn-secondary btn-xs">Düzenle</button>
        <button onclick="deleteCompliance(${c.id})" class="btn-danger btn-xs">Sil</button></td></tr>`;
  });
  const total = compliance.length;
  const done = compliance.filter(c=>c.status==='Tamam').length;
  const prog = compliance.filter(c=>c.status==='Hazırlanıyor').length;
  const miss = compliance.filter(c=>c.status==='Eksik').length;
  document.getElementById('compTotal').textContent=total;
  document.getElementById('compDone').textContent=done;
  document.getElementById('compProg').textContent=prog;
  document.getElementById('compMissing').textContent=miss;
  const pct = total?Math.round(done/total*100):0;
  document.getElementById('compProgressBar').style.width = pct+'%';
  document.getElementById('compProgressText').textContent = pct+'%';
}
async function quickCompStatus(id, status) {
  const c = compliance.find(x=>x.id===id);
  try { const u = await apiFetch('/compliance/'+id, {method:'PUT', body:JSON.stringify({...c, status})});
    const i = compliance.findIndex(x=>x.id===id); if(i>-1)compliance[i]=u;
    showToast('✅ Güncellendi'); renderCompliance();
  } catch (e) { showToast(e.message, 'err'); }
}
let _compEditId = null;
function openCompModal(id) {
  if (id) { const c=compliance.find(x=>x.id===id); _compEditId=id;
    document.getElementById('compModalTitle').textContent='Evrak Düzenle';
    document.getElementById('cTitle').value=c.title; document.getElementById('cCategory').value=c.category;
    document.getElementById('cAuthority').value=c.authority; document.getElementById('cStatus').value=c.status;
    document.getElementById('cRequired').value=String(c.required); document.getElementById('cNote').value=c.note;
  } else { _compEditId=null;
    document.getElementById('compModalTitle').textContent='Yeni Evrak';
    ['cTitle','cAuthority','cNote'].forEach(k=>document.getElementById(k).value='');
    document.getElementById('cCategory').value='Genel'; document.getElementById('cStatus').value='Eksik';
    document.getElementById('cRequired').value='true'; }
  document.getElementById('compModal').style.display='flex';
}
async function saveCompliance() {
  const body = { title:document.getElementById('cTitle').value.trim(),
    category:document.getElementById('cCategory').value.trim()||'Genel',
    authority:document.getElementById('cAuthority').value.trim()||'-',
    status:document.getElementById('cStatus').value,
    required:document.getElementById('cRequired').value==='true',
    note:document.getElementById('cNote').value.trim() };
  if (!body.title) { alert('Başlık zorunlu'); return; }
  try {
    if (_compEditId) { const u = await apiFetch('/compliance/'+_compEditId, {method:'PUT', body:JSON.stringify(body)});
      const i = compliance.findIndex(c=>c.id===_compEditId); if(i>-1)compliance[i]=u; showToast('✅ Güncellendi'); }
    else { compliance.push(await apiFetch('/compliance', {method:'POST', body:JSON.stringify(body)})); showToast('✅ Eklendi'); }
    closeM('compModal'); renderCompliance();
  } catch (e) { showToast(e.message, 'err'); }
}
async function deleteCompliance(id) {
  if (!confirm('Silmek istediğinden emin misin?')) return;
  try { await apiFetch('/compliance/'+id, {method:'DELETE'}); compliance=compliance.filter(c=>c.id!==id);
    showToast('🗑 Silindi'); renderCompliance();
  } catch (e) { showToast(e.message, 'err'); }
}

// ── AKTİVİTE ──
async function loadActivity() {
  try { activity = await apiFetch('/activity?limit=300'); renderActivity(); }
  catch (e) { showToast(e.message, 'err'); }
}
function renderActivity() {
  const f = document.getElementById('actFilter').value;
  const tb = document.getElementById('actTableBody'); tb.innerHTML='';
  const CLR = { create:'#15803d', update:'#a16207', delete:'#b91c1c', status:'#4338ca', payment:'#1d4ed8' };
  activity.filter(a=>!f||a.action===f).forEach(a => {
    const dt = new Date(a.ts);
    const c = CLR[a.action]||'#64748b';
    tb.innerHTML += `<tr><td style="font-size:11.5px;color:#64748b;white-space:nowrap;">${dt.toLocaleString('tr-TR')}</td>
      <td><b>${esc(a.actor)}</b></td>
      <td><span class="badge" style="background:${c};color:#fff;">${a.action.toUpperCase()}</span></td>
      <td>${esc(a.entity_type)}</td><td>${a.entity_id||'—'}</td>
      <td style="font-size:11.5px;color:#475569;font-family:monospace;">${esc(JSON.stringify(a.details))}</td></tr>`;
  });
}

// ── INFO MODAL ──
const EVM_INFO = {
  pv:{t:'Planlanan Değer (PV)',b:'Durum tarihine kadar takvime göre kazanılması beklenen bütçe.'},
  ev:{t:'Kazanılan Değer (EV)',b:'Σ (Maliyet × İlerleme%). PV ile karşılaştırılır.'},
  ac:{t:'Gerçekleşen Maliyet (AC)',b:'Fiilen harcanan toplam.'},
  bac:{t:'Toplam Bütçe (BAC)',b:'Tüm görevlerin planlanan maliyetlerinin toplamı.'}
};
const STATUS_INFO = {
  'Tamamlandı':'Görev %100 bitirilmiş.',
  'Devam Ediyor':'Görev başlamış ancak bitmemiş.',
  'Beklemede':'Görev henüz başlamamış.'
};
function openInfoModal(type, key) {
  let title='Detay', body='';
  if (type==='status') {
    const list = tasks.filter(t=>t.status===key);
    title = `Görev Durumu — "${key}"`;
    body = `<p>${STATUS_INFO[key]||''}</p><p style="margin-top:10px;"><b>${list.length}</b> görev.</p>
      <ul class="info-list">${list.map(t=>`<li><span><b>#${t.id}</b> ${esc(t.name)}</span><span style="color:#607090;font-size:11px;">${esc(t.phase)} · ${esc(t.resource)}</span></li>`).join('') || '<li>Görev yok</li>'}</ul>`;
  } else if (type==='phase') {
    const pt = tasks.filter(t=>t.phase===key);
    const d = pt.filter(t=>t.status==='Tamamlandı').length;
    const ip = pt.filter(t=>t.status==='Devam Ediyor').length;
    const w = pt.filter(t=>t.status==='Beklemede').length;
    const c = pt.reduce((s,t)=>s+t.cost,0), a = pt.reduce((s,t)=>s+t.actual_cost,0);
    const avg = pt.length?Math.round(pt.reduce((s,t)=>s+t.progress,0)/pt.length):0;
    title = `Faz — "${key}"`;
    body = `<table class="info-table"><tr><td>İlerleme</td><td><b>${avg}%</b></td></tr>
      <tr><td>Tamamlanan/Toplam</td><td><b>${d}</b>/${pt.length}</td></tr>
      <tr><td>Devam/Bekleyen</td><td>${ip}/${w}</td></tr>
      <tr><td>Planlanan/Gerçekleşen</td><td>${tl(c)} / ${tl(a)}</td></tr></table>
      <ul class="info-list">${pt.map(t=>`<li><span><b>#${t.id}</b> ${esc(t.name)}</span><span class="badge ${badgeClass(t.status)}">${t.status} ${t.progress}%</span></li>`).join('')}</ul>`;
  } else if (type==='evm') {
    const i = EVM_INFO[key]||{t:'EVM',b:'—'}; title=i.t; body=`<p>${i.b}</p>`;
  }
  document.getElementById('infoModalTitle').innerHTML = title;
  document.getElementById('infoModalBody').innerHTML = body;
  document.getElementById('infoModal').style.display='flex';
}

// ── CHART.JS ──
let statusChart=null, evmChart=null;
function renderStatusChart() {
  const ctx = document.getElementById('chartStatus');
  if (typeof Chart === 'undefined') return;
  const st = {'Tamamlandı':0,'Devam Ediyor':0,'Beklemede':0};
  tasks.forEach(t => { if (st[t.status]!==undefined) st[t.status]++; });
  if (statusChart) statusChart.destroy();
  statusChart = new Chart(ctx, { type:'doughnut',
    data:{ labels:Object.keys(st), datasets:[{ data:Object.values(st),
      backgroundColor:['#22c55e','#f59e0b','#93c5fd'], borderWidth:2, borderColor:'#fff' }] },
    options:{ responsive:true, maintainAspectRatio:false, plugins:{ legend:{position:'bottom'} } } });
}
function renderEvmChart() {
  const ctx = document.getElementById('chartEvm');
  if (typeof Chart === 'undefined') return;
  const evm = Calc.computeEVM(tasks, statusDate(), settings.bac);
  if (evmChart) evmChart.destroy();
  evmChart = new Chart(ctx, { type:'bar',
    data:{ labels:['PV','EV','AC','BAC'],
      datasets:[{ data:[evm.pv, evm.ev, evm.ac, evm.plannedTotal],
        backgroundColor:['#94a3b8','#22c55e','#f59e0b','#1a3a7c'], borderRadius:6 }] },
    options:{ responsive:true, maintainAspectRatio:false,
      plugins:{ legend:{display:false}, tooltip:{callbacks:{label:c=>num(c.parsed.y)+' ₺'}} },
      scales:{ y:{ ticks:{callback:v=>(v/1000).toFixed(0)+'k'} } } } });
}

// ── DASHBOARD ──
function updateDashboard() {
  const total = tasks.length;
  const done = tasks.filter(t=>t.status==='Tamamlandı').length;
  document.getElementById('totalTasks').textContent = done + ' / ' + total;
  document.getElementById('activeTeam').textContent = resources.length + ' Kaynak';
  document.getElementById('bacBadge').textContent = 'Bütçe: ' + tl(settings.bac);
  document.getElementById('bacCard').textContent = tl(settings.bac);
  document.getElementById('dashCritical').innerHTML = criticalPath.length + ' <small>görev</small>';
  document.getElementById('dashOverdue').innerHTML = tasks.filter(isOverdue).length + ' <small>görev</small>';
  document.getElementById('dashStudents').innerHTML = students.length + ' <small>(' + students.filter(s=>s.status==='Aktif').length + ' aktif)</small>';

  const td = today();
  const collected = installments.filter(i=>i.paid).reduce((s,i)=>s+(i.paid_amount||i.amount),0);
  const pending = installments.filter(i=>!i.paid).reduce((s,i)=>s+i.amount,0);
  const totalAmt = collected + pending;
  const rate = totalAmt>0 ? Math.round(collected/totalAmt*100) : 0;
  document.getElementById('dashCollection').textContent = rate + '%';
  document.getElementById('dashCollectionDetail').textContent = tl(collected) + ' / ' + tl(totalAmt);

  if (total === 0) return;
  const allD = tasks.flatMap(t=>[new Date(t.start), new Date(t.end)]);
  const days = Math.round((Math.max(...allD)-Math.min(...allD))/86400000)+1;
  document.getElementById('durationDays').textContent = days + ' Gün';
  const overall = Math.round(tasks.reduce((s,t)=>s+t.progress,0)/total);
  document.getElementById('overallProgress').style.width = overall + '%';
  document.getElementById('overallProgressText').textContent = overall + '%';

  const evm = Calc.computeEVM(tasks, statusDate(), settings.bac);
  const dc = document.getElementById('dashCpi'); dc.textContent=evm.cpi?evm.cpi.toFixed(2):'—'; dc.className=(evm.cpi>=1)?'pos':'neg';
  const ds = document.getElementById('dashSpi'); ds.textContent=evm.spi?evm.spi.toFixed(2):'—'; ds.className=(evm.spi>=1)?'pos':'neg';

  const st = {'Tamamlandı':0,'Devam Ediyor':0,'Beklemede':0};
  tasks.forEach(t=>{ if(st[t.status]!==undefined) st[t.status]++; });
  const sC = {'Tamamlandı':'#22c55e','Devam Ediyor':'#f59e0b','Beklemede':'#93c5fd'};
  document.getElementById('statusChart').innerHTML = Object.entries(st).map(([k,v])=>
    `<div class="bar-chart-row clickable" onclick="openInfoModal('status','${k}')"><span class="label">${k}</span><div class="bar"><div style="width:${(v/total)*100}%;background:${sC[k]};"></div></div><span class="val">${v} görev</span></div>`).join('');

  const phases = allPhases().filter(p=>tasks.some(t=>t.phase===p));
  document.getElementById('phaseChart').innerHTML = phases.map(p => {
    const pt = tasks.filter(t=>t.phase===p);
    const avg = pt.reduce((s,t)=>s+t.progress,0)/pt.length;
    const d = pt.filter(t=>t.status==='Tamamlandı').length;
    const ip = pt.filter(t=>t.status==='Devam Ediyor').length;
    let st_, col, b;
    if (d===pt.length) { st_='Tamam'; col='linear-gradient(90deg,#16a34a,#22c55e)'; b='ps-done'; }
    else if (ip>0||d>0) { st_='Devam Ediyor'; col='linear-gradient(90deg,#d97706,#f59e0b)'; b='ps-progress'; }
    else { st_='Bekliyor'; col='linear-gradient(90deg,#475569,#94a3b8)'; b='ps-wait'; }
    return `<div class="bar-chart-row clickable" onclick="openInfoModal('phase','${p.replace(/'/g,"\\'")}')"><span class="label" style="font-size:11.5px;">${esc(p)}<span class="phase-status ${b}">${st_}</span></span><div class="bar"><div style="width:${avg}%;background:${col};"></div></div><span class="val">${Math.round(avg)}%</span></div>`;
  }).join('');

  renderStatusChart(); renderEvmChart();
}

// ── KARANLIK MOD ──
function isDark() { return document.body.classList.contains('dark'); }
function applyTheme() {
  const btn = document.getElementById('themeBtn');
  if (btn) btn.textContent = isDark() ? '☀️ Açık' : '🌙 Karanlık';
  if (typeof Chart !== 'undefined') {
    Chart.defaults.color = isDark() ? '#e2e8f0' : '#1e293b';
    Chart.defaults.borderColor = isDark() ? '#334155' : '#e2e8f0';
  }
}
function toggleTheme() {
  const goDark = !isDark();
  document.body.classList.toggle('dark', goDark);
  localStorage.setItem('dershane_theme', goDark?'dark':'light');
  applyTheme();
  if (statusChart) renderStatusChart();
  if (evmChart) renderEvmChart();
  renderGantt();
  showToast(goDark?'🌙 Karanlık mod':'☀️ Açık mod','info');
}
document.addEventListener('DOMContentLoaded', applyTheme);
if (document.readyState !== 'loading') applyTheme();

function renderAll() {
  renderTasks(); renderGantt(); renderWBS(); renderResources();
  renderCosts(); renderFinanceInputs();
  renderStudents(); renderInstallments();
  renderRisks(); renderCompliance(); updateDashboard();
}

['taskModal','statusModal','resModal','riskModal','compModal','stuModal','instModal','infoModal'].forEach(id => {
  const el = document.getElementById(id);
  if (el) el.addEventListener('click', e => { if (e.target===el) el.style.display='none'; });
});

loadAll();
