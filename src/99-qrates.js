// ---------- หลังบ้าน: ดอกเบี้ยของหน้าใบเสนอราคา (ย้ายมาจากหลังบ้านใบเสนอราคา 30/11 · หลังบ้านเหลือที่เว็บ AT stock ที่เดียว)
// qcfg/rates: ตารางดอกเบี้ย [รหัสตาราง, ดาวน์ตั้งแต่ %, 48, 60, 72, 84, 90, 99 งวด]
// qcfg/bind: ผูกดอกเบี้ย [ประเภท, ธนาคาร, กลุ่มรุ่น/กลุ่มดอก, ทางเลือก, รหัสตาราง] → ทางเลือกแคมเปญของรุ่นไหนใช้ตารางไหน
// The same documents the quotation page reads: one set of data, edited here only. Only function declarations / ACTIONS / listeners here.
const QR_DEF = {
  rates: { title: 'ตารางดอกเบี้ย', head: 'รหัสตาราง', cols: ['รหัสตาราง', 'ดาวน์ตั้งแต่ (%)', '48 งวด', '60 งวด', '72 งวด', '84 งวด', '90 งวด', '99 งวด'], w: ['w-44', 'w-20', 'w-16', 'w-16', 'w-16', 'w-16', 'w-16', 'w-16'] },
  dsp: { title: 'DSP', head: 'รายการ', cols: ['รายการ', 'กลุ่ม', '48', '60', '84', 'หมายเหตุ'], w: ['w-48', 'w-36', 'w-16', 'w-16', 'w-16', 'w-48'] },
  bind: { title: 'ผูกดอกเบี้ย', head: 'ประเภท', cols: ['ประเภท', 'ธนาคาร (มาตรฐานเท่านั้น)', 'กลุ่มรุ่น / กลุ่มดอก', 'ทางเลือก', 'รหัสตาราง', 'เดือนแคมเปญ (ว่าง = ใช้ทุกเดือน)'], w: ['w-28', 'w-40', 'w-32', 'w-20', 'w-44', 'w-24'] }
};
function qrState() { return S.qr = S.qr || { k: 'rates', q: '', docs: {}, rows: {}, loading: false }; }
async function qrLoad(force) {
  const g = qrState(); if (g.loading || (!force && g.docs.rates && g.docs.bind && g.docs.dsp)) return;
  if (!DB) { g.err = 'ต้องเปิดจากเว็บ AT stock'; render(); return; }
  g.loading = true; g.err = '';
  try {
    for (const k of QR_KEYS) { const s = await DB.collection('qcfg').doc(k).get(); g.docs[k] = s.exists ? s.data() : { rows: [] }; g.rows[k] = (g.docs[k].rows || []).map(r => QR_DEF[k].cols.map((c, i) => String((r || [])[i] ?? ''))); }
  } catch (e) { g.err = 'โหลดตารางดอกเบี้ยไม่สำเร็จ: ' + ((e && e.message) || ''); }
  g.loading = false; render();
}
function adminQRates() {
  const g = qrState(), can = adminWrite(), k = g.k, def = QR_DEF[k];
  if (!g.docs.dsp && !g.loading && !g.err) setTimeout(() => qrLoad(), 0);
  const rows = g.rows[k] || [], d = g.docs[k] || {}, q = String(g.q || '').toLowerCase();
  const seg = QR_KEYS.map(id => [id, QR_DEF[id]]).map(([id, x]) => `<button class="btn btn-sm ${id === k ? 'btn-red' : 'btn-ghost'}" data-act="qr-k" data-k="${id}">${x.title} (${(g.rows[id] || []).length})</button>`).join('');
  const inp = (i, c) => `<input class="${def.w[c]}" data-qr="${i}.${c}" value="${esc(rows[i][c])}" ${can ? '' : 'disabled'} style="background:transparent;border:1px solid var(--line);border-radius:6px;padding:4px 6px">`;
  const list = rows.map((r, i) => ({ r, i })).filter(({ r }) => !q || r.join(' ').toLowerCase().includes(q));
  return `<div class="flex flex-wrap items-center gap-2 mb-2"><h2 class="font-medium">ดอกเบี้ยหน้าใบเสนอราคา</h2>${seg}
    <span class="text-xs text-muted">${d.at ? `แก้ล่าสุด ${fmtD(d.at)}` : ''}${d.src ? ` · ${esc(d.src)}` : ''}</span></div>
  <p class="text-xs text-muted mb-2">${k === 'dsp' ? 'Double Smile Plus: RV (Balloon) % ของราคา (กลุ่ม city / others / step / en2) · ดอกเบี้ย DSP (city:general / city:firstJobber / city:youreTheOne / general) · ดอกเบี้ยช่วงต่อขยาย (city / general ใส่ในช่อง 48) · ช่องว่าง = ไม่มีงวดนั้น' : k === 'rates' ? 'ดอกเบี้ยแคมเปญแยกตามรหัสตาราง · แถวละช่วงดาวน์ (ดาวน์ตั้งแต่ … %) · ช่องว่าง = ไม่มีงวดนั้น' : 'ประเภท "แคมเปญ": กลุ่มรุ่น + ทางเลือก → รหัสตาราง · ประเภท "มาตรฐาน": ธนาคาร + กลุ่มดอก → รหัสตาราง'} · หน้าใบเสนอราคาใช้ตารางนี้ทันทีหลังบันทึก</p>
  ${g.err ? `<p class="text-sm mb-2" style="color:var(--bad)">${esc(g.err)}</p>` : ''}${g.note ? `<p class="text-sm mb-2 p-2 rounded-lg" style="background:var(--surface-2)">${esc(g.note)}</p>` : ''}
  <div class="flex flex-wrap items-center gap-2 mb-2"><input data-qr-q placeholder="ค้นหา รหัสตาราง / กลุ่มรุ่น" value="${esc(g.q || '')}" class="w-64">
    ${can ? `<button class="btn btn-ghost btn-sm" data-act="qr-add">+ เพิ่มแถว</button><label class="btn btn-ghost btn-sm relative">นำเข้า Excel / CSV (แทนทั้งตาราง)<input type="file" accept=".xlsx,.xls,.csv" data-qr-file class="absolute inset-0 opacity-0 cursor-pointer"></label>` : ''}
    ${can ? '<button class="btn btn-dark btn-sm" data-act="qr-pull">ดึงจาก Google Sheet</button>' : ''}<button class="btn btn-ghost btn-sm" data-act="qr-csv">ส่งออก CSV</button>
    ${can ? `<button class="btn btn-red btn-sm" data-act="qr-save" ${g.dirty ? '' : 'disabled'}>บันทึก${g.dirty ? ' (มีที่ยังไม่บันทึก)' : ''}</button>` : ''}</div>
  ${g.loading ? '<p class="text-sm text-muted"><span class="spin"></span> กำลังโหลด…</p>' : `<div class="bg-surface border border-line rounded-lg scroll-x"><table class="tbl text-sm"><thead><tr>${def.cols.map(c => `<th>${esc(c)}</th>`).join('')}<th></th></tr></thead><tbody>
    ${list.slice(0, 400).map(({ i }) => `<tr>${def.cols.map((c, j) => `<td>${inp(i, j)}</td>`).join('')}<td>${can ? `<button class="btn btn-ghost btn-sm" data-act="qr-del" data-i="${i}" aria-label="ลบแถว">×</button>` : ''}</td></tr>`).join('') || `<tr><td colspan="${def.cols.length + 1}" class="text-muted">ไม่พบรายการ</td></tr>`}</tbody></table></div>
    ${list.length > 400 ? `<p class="text-xs text-muted mt-1">แสดง 400 จาก ${list.length} แถว · ค้นหาเพื่อดูแถวอื่น</p>` : ''}`}`;
}
// ดึงจาก Google Sheet ฐานข้อมูลแคมเปญ (ตกลง 30/11: ทีมกรอกในชีต · กดดึงในหลังบ้าน AT stock · ทั้งสองเว็บใช้ข้อมูลชุดเดียวนี้)
const QR_TAB = { rates: ['ดอกเบี้ย', 'H'], bind: ['ผูกดอกเบี้ย', 'F'], dsp: ['DSP', 'F'] };
const QR_KEYS = ['rates', 'bind', 'dsp'];
async function qrPullSheet() {
  const out = {};
  for (const k of QR_KEYS) {
    const p = await cdbCall('get_values', { spreadsheetId: cdbSheetId(), range: `'${QR_TAB[k][0]}'!A1:${QR_TAB[k][1]}` }), vals = p && Array.isArray(p.values) ? p.values : null;
    if (!vals) throw new Error('shape');
    out[k] = qrFromSheet(k, vals);
    if (!out[k].length) throw new Error('empty ' + k);
  }
  return out;
}
function qrDiffText(k, rows) {
  const g = qrState(), old = new Set((g.docs[k] && g.docs[k].rows || []).map(r => QR_DEF[k].cols.map((c, i) => String((r || [])[i] ?? '')).join('|'))), now = new Set(rows.map(r => r.join('|')));
  const add = [...now].filter(x => !old.has(x)).length, del = [...old].filter(x => !now.has(x)).length;
  return `${QR_DEF[k].title} ${rows.length} แถว${add || del ? ` (ใหม่/เปลี่ยน ${add} · หายไป ${del})` : ' (ไม่เปลี่ยน)'}`;
}
// the campaign page's "ดึงจาก Google Sheet" pulls these too and saves at once
async function qrPullSave() {
  await qrLoad(true); const g = qrState(), got = await qrPullSheet(), a = actor(), src = `ดึงจากชีต ${fmtD(a.at)}`, msg = [];
  for (const k of QR_KEYS) {
    msg.push(qrDiffText(k, got[k]));
    const doc = { ...(g.docs[k] || {}), rows: got[k], at: a.at, by: a.by, src };
    S.qcfg = S.qcfg || new Map();
    if (!(await write('qcfg', k, doc))) throw new Error('save');
    g.docs[k] = doc; g.rows[k] = got[k].map(r => r.slice());
  }
  g.dirty = false; return msg.join(' · ');
}
function qrFromSheet(k, vals) {
  const def = QR_DEF[k], s = v => String(v ?? '').trim();
  let start = vals.findIndex(r => s(r && r[0]) === def.head);
  const out = [];
  for (let i = start + 1; i < vals.length; i++) { const r = vals[i] || []; if (!r.some(x => s(x) !== '')) continue; out.push(def.cols.map((c, j) => s(r[j]))); }
  return out;
}
async function qrImport(file) {
  const g = qrState(), k = g.k;
  try {
    const X = await loadXLSX(), wb = X.read(await file.arrayBuffer(), { type: 'array' });
    const name = wb.SheetNames.find(n => n.trim() === QR_TAB[k][0]) || wb.SheetNames[0];
    const rows = qrFromSheet(k, X.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: false, defval: '' }));
    if (!rows.length) { toast('ไม่พบแถวข้อมูลในไฟล์ (ต้องมีหัวตาราง "' + QR_DEF[k].head + '")', 'bad'); return; }
    g.rows[k] = rows; g.dirty = true; g.src = `นำเข้าไฟล์ ${file.name}`; g.note = `อ่านจากไฟล์ ${rows.length} แถว (แทนตารางเดิม ${(g.docs[k].rows || []).length} แถว) · กดบันทึกเพื่อใช้จริง`; render();
  } catch (e) { toast('อ่านไฟล์ไม่สำเร็จ', 'bad'); }
}
Object.assign(ACTIONS, {
  async 'qr-pull'() {
    if (!adminWrite()) return; const g = qrState(); g.note = 'กำลังดึงจาก Google Sheet…'; render();
    try { const got = await qrPullSheet(); QR_KEYS.forEach(k => { g.rows[k] = got[k]; }); g.dirty = true; g.src = `ดึงจากชีต ${fmtD(new Date().toISOString())}`; g.note = 'ดึงจากชีตแล้ว: ' + QR_KEYS.map(k => qrDiffText(k, got[k])).join(' · ') + ' · ตรวจแล้วกดบันทึกเพื่อใช้จริง'; }
    catch (e) { g.note = 'ดึงจากชีตไม่ได้: ' + (e && e.code === 'nomcp' ? 'เว็บยังเชื่อม Google Sheet ไม่ได้' : ((e && (e.detail || e.message)) || '')) + ' · ตรวจว่าแชร์ชีตให้บัญชีระบบแล้ว และชื่อแท็บ "ดอกเบี้ย" / "ผูกดอกเบี้ย" / "DSP" ไม่ถูกเปลี่ยน'; }
    render();
  },
  'qr-k'(el) { const g = qrState(); g.k = el.dataset.k; g.note = ''; render(); },
  'qr-add'() { if (!adminWrite()) return; const g = qrState(); (g.rows[g.k] ||= []).push(QR_DEF[g.k].cols.map(() => '')); g.dirty = true; g.q = ''; g.note = 'เพิ่มแถวใหม่ท้ายตารางแล้ว'; render(); },
  'qr-del'(el) { if (!adminWrite()) return; const g = qrState(); g.rows[g.k].splice(Number(el.dataset.i), 1); g.dirty = true; g.note = 'ลบแล้ว · ยังไม่บันทึก'; render(); },
  async 'qr-csv'() { const g = qrState(), k = g.k, q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"'; const t = [QR_DEF[k].cols.map(q).join(','), ...(g.rows[k] || []).map(r => r.map(q).join(','))].join('\r\n'); await docSave(docName('AT Honda ' + QR_DEF[k].title, todayISO()) + '.csv', new Blob(['﻿' + t], { type: 'text/csv' })); },
  async 'qr-save'() {
    if (!adminWrite()) return; const g = qrState(), a = actor();
    let n = 0;
    for (const k of QR_KEYS) {
      const rows = (g.rows[k] || []).filter(r => r.some(x => String(x).trim())), prev = g.docs[k] || {};
      if (JSON.stringify(rows) === JSON.stringify((prev.rows || []).map(r => QR_DEF[k].cols.map((c, i) => String((r || [])[i] ?? ''))))) continue;
      const doc = { ...prev, rows, at: a.at, by: a.by, src: g.src && (k === g.k || /ชีต/.test(g.src)) ? g.src : 'แก้ในหลังบ้าน AT stock' };
      S.qcfg = S.qcfg || new Map(); // write() keeps a local copy per collection
      if (!(await write('qcfg', k, doc))) return;
      g.docs[k] = doc; g.rows[k] = rows.map(r => r.slice()); n++;
    }
    g.dirty = false; g.src = ''; g.note = ''; toast(n ? 'บันทึกตารางดอกเบี้ยแล้ว' : 'ไม่มีอะไรเปลี่ยน'); render();
  }
});
document.addEventListener('input', ev => {
  const t = ev.target; if (!t || !t.dataset) return;
  if ('qrQ' in t.dataset) { qrState().q = t.value; render(); const x = document.querySelector('[data-qr-q]'); if (x) { x.focus(); x.setSelectionRange(x.value.length, x.value.length); } return; }
  if (!t.dataset.qr || !S.qr) return;
  const [i, c] = t.dataset.qr.split('.').map(Number), r = (S.qr.rows[S.qr.k] || [])[i]; if (!r) return;
  r[c] = t.value; if (!S.qr.dirty) { S.qr.dirty = true; const b = document.querySelector('[data-act="qr-save"]'); if (b) { b.disabled = false; b.textContent = 'บันทึก (มีที่ยังไม่บันทึก)'; } }
});
document.addEventListener('change', ev => { const t = ev.target; if (t && t.dataset && t.dataset.qrFile !== undefined) { const f = t.files && t.files[0]; t.value = ''; if (f) qrImport(f); } });
