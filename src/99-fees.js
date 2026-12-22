// ---------- หลังบ้าน: ค่าจดทะเบียน, เบี้ยประกัน, รายการ FOC (ขอ 31/10): edited here, saved to ref/fees and ref/foc
// The executive edits, the managers look. What is saved here wins over the files shipped with the site (foc.json / fees.json).
// Only function declarations and the ACTIONS / listeners at the end: the first render runs before this file.
const FEE_GRP = { city: 'City / City e:HEV', cityTurbo: 'City Turbo', cityHb: 'City Hatchback', wrv: 'WR-V', brv: 'BR-V', hrv: 'HR-V e:HEV', civic15: 'Civic 1.5', civic: 'Civic e:HEV (EL+ / RS)', civicEL: 'Civic e:HEV EL', accord15: 'Accord 1.5', accord: 'Accord e:HEV', crv15: 'CR-V 1.5', crv: 'CR-V e:HEV', step: 'STEP WGN e:HEV', en2: 'e:N2', avancier: 'AVANCIER' };
function feState() { return S.fe = S.fe || { tab: 'reg', q: '', code: '', add: {}, show: 60 }; }
function feFees() { const f = feState(); if (!f.fees) f.fees = JSON.parse(JSON.stringify(refStatic('fees') || { reg: {}, ins: {} })); f.fees.reg = f.fees.reg || {}; f.fees.ins = f.fees.ins || {}; return f.fees; }
function feFoc() { const f = feState(); if (!f.foc) { const d = refStatic('foc') || { cols: ['model', 'cat', 'part', 'vendor', 'name', 'cost', 'sale', 'note', 'pieces', 'src'], rows: [] }; f.foc = JSON.parse(JSON.stringify(d)); } return f.foc; }
function feUc() { const f = feState(); if (!f.uc) { const d = S.ref.get('ucare') || refStatic('ucare') || { rows: [] }; f.uc = JSON.parse(JSON.stringify(d)); } f.uc.rows = f.uc.rows || []; return f.uc; }
function feUcTable(can) {
  const d = feUc(), inp = (i, c, w) => `<input type="number" min="0" class="${w}" data-fe-uc="${i}.${c}" value="${esc(d.rows[i][c] ?? '')}" ${can ? '' : 'disabled'} style="background:transparent;border:1px solid var(--line);border-radius:6px;padding:4px 6px">`;
  return `<p class="text-xs text-muted mb-2">Honda Ultimate Care (โปรแกรมแท้ Honda) ขยายรับประกันอีก 2 ปี หรือ 40,000 กม. · ราคาขายรวม VAT ใช้เป็นมูลค่าในใบสั่งแต่งรถเหมือน FOC · ติ๊ก "ใช้งาน" เฉพาะระดับที่ขายอยู่ (ตอนนี้ระดับอัลติเมท 1) · ถ้า Honda แถม ให้ติ๊ก "Honda แถม" ในใบสั่งแต่งรถ ไม่ต้องใส่มูลค่า</p>
  <div class="bg-surface border border-line rounded-lg scroll-x"><table class="tbl text-sm"><thead><tr><th>รหัส</th><th>รุ่น</th><th>ระดับ / เงื่อนไขอายุรถ</th><th class="text-right">ก่อน VAT</th><th class="text-right">ราคาขายรวม VAT</th><th>ใช้งาน</th></tr></thead><tbody>
    ${d.rows.map((r, i) => `<tr><td class="code text-xs">${esc(r.code)}</td><td>${esc(r.model)} <span class="text-xs text-muted">${esc(r.engine)}${r.note ? ' · ' + esc(r.note) : ''}</span></td><td class="text-xs">${esc(r.level)}<br>${esc(r.cond)}</td><td class="text-right">${inp(i, 'before', 'w-24 text-right')}</td><td class="text-right">${inp(i, 'price', 'w-24 text-right')}</td><td class="text-center"><input type="checkbox" data-fe-uc="${i}.active" ${r.active !== false ? 'checked' : ''} ${can ? '' : 'disabled'} aria-label="ใช้งาน"></td></tr>`).join('') || '<tr><td colspan="6" class="text-muted">ยังไม่มีข้อมูล กด ดึงจากชีต</td></tr>'}</tbody></table></div>`;
}
const feN = v => { const n = Number(String(v ?? '').replace(/,/g, '')); return Number.isFinite(n) ? n : 0; };
function feRegTable(can) {
  const f = feFees(), keys = Object.keys(FEE_GRP).filter(k => f.reg[k]).concat(Object.keys(f.reg).filter(k => !FEE_GRP[k]));
  const inp = (path, v) => `<input type="number" min="0" step="100" class="w-28 text-right" data-fe="${path}" value="${esc(v ?? '')}" ${can ? '' : 'disabled'}>`;
  return `<div class="bg-surface border border-line rounded-lg scroll-x"><table class="tbl"><thead><tr><th>รุ่น</th><th class="text-right">บุคคลธรรมดา (บาท)</th><th class="text-right">นิติบุคคล (บาท)</th></tr></thead><tbody>
    ${keys.map(k => `<tr><td>${esc(FEE_GRP[k] || k)} <span class="text-xs text-muted">${esc(k)}</span></td><td class="text-right">${inp(`reg.${k}.0`, f.reg[k][0])}</td><td class="text-right">${inp(`reg.${k}.1`, f.reg[k][1])}</td></tr>`).join('')}</tbody></table></div>
    <p class="text-xs text-muted mt-2">ใช้เป็นทุน FOC ในใบสั่งแต่งรถเมื่อเลือกค่าจดทะเบียน "AT แถม" (ไม่ใช่ของลูกค้า) เซลล์แก้ตัวเลขในใบได้</p>`;
}
function feInsTable(can) {
  const f = feFees(), keys = Object.keys(FEE_GRP).filter(k => f.ins[k]).concat(Object.keys(f.ins).filter(k => !FEE_GRP[k]));
  const inp = (path, v) => `<input type="number" min="0" step="0.01" class="w-24 text-right" data-fe="${path}" value="${esc(v ?? '')}" ${can ? '' : 'disabled'}>`;
  const cell = (k, plan, n) => Array.from({ length: n }, (_, i) => inp(`ins.${k}.${plan}.${i}`, (f.ins[k][plan] || [])[i])).join(' ');
  return `<div class="field mb-2" style="max-width:240px"><label for="fe-m">เบี้ยของเดือนแคมเปญ</label><input id="fe-m" data-fe-meta="month" value="${esc(f.month || '')}" placeholder="เช่น 2026-10" ${can ? '' : 'disabled'}></div>
  <div class="bg-surface border border-line rounded-lg scroll-x"><table class="tbl text-sm"><thead><tr><th>รุ่น</th><th>ทำ 1 ปี · เบี้ยปี 1</th><th>ทำ 2 ปี · เบี้ยปี 1 / ปี 2</th><th>ทำ 3 ปี · เบี้ยปี 1 / ปี 2 / ปี 3</th></tr></thead><tbody>
    ${keys.map(k => `<tr><td>${esc(FEE_GRP[k] || k)} <span class="text-xs text-muted">${esc(k)}</span></td><td>${cell(k, '1', 1)}</td><td class="nowrap">${cell(k, '2', 2)}</td><td class="nowrap">${cell(k, '3', 3)}</td></tr>`).join('')}</tbody></table></div>
    <p class="text-xs text-muted mt-2">เบี้ยรวม VAT และอากรแล้ว · ใช้เป็นทุน FOC เมื่อเลือกประกันปีนั้นเป็น "AT แถม" · Honda แถมและลูกค้าซื้อไม่นับ FOC · เบี้ยแต่ละปีขึ้นกับจำนวนปีที่ทำประกัน (แผน 1/2/3 ปี)</p>`;
}
function feFocTable(can) {
  const d = feFoc(), f = feState(), ci = Object.fromEntries(d.cols.map((c, i) => [c, i])), q = f.q.trim().toLowerCase();
  const codes = [...new Set(d.rows.map(r => r[ci.model]))].sort();
  const all = d.rows.map((r, i) => ({ r, i })).filter(({ r }) => (!f.code || r[ci.model] === f.code) && (!q || String(r[ci.name]).toLowerCase().includes(q) || String(r[ci.part] || '').toLowerCase().includes(q) || String(r[ci.src] || '').toLowerCase().includes(q) || String(r[ci.cat] || '').toLowerCase().includes(q)));
  const list = all.slice(0, f.show);
  const inp = (i, c, w, type) => `<input ${type === 'n' ? 'type="number" min="0"' : ''} class="${w}" data-fe-foc="${i}.${c}" value="${esc(d.rows[i][ci[c]] ?? '')}" ${can ? '' : 'disabled'} style="background:transparent;border-bottom:1px solid var(--line)">`;
  const A = f.add || {};
  const add = can ? `<section class="bg-surface border border-line rounded-lg p-3 mb-3"><h3 class="font-medium text-sm mb-2">เพิ่มรายการ FOC</h3><div class="grid sm:grid-cols-4 gap-2">
      <div class="field"><label for="fa-m">รหัสรุ่น</label><input id="fa-m" list="fa-ms" data-fe-add="model" value="${esc(A.model || '')}" placeholder="เช่น CT, OT (ทุกรุ่น)"><datalist id="fa-ms">${codes.map(c => `<option value="${esc(c)}">`).join('')}</datalist></div>
      <div class="field"><label for="fa-c">หมวด</label><input id="fa-c" data-fe-add="cat" value="${esc(A.cat || '')}" placeholder="เช่น ฟิล์ม, ทั่วไป"></div>
      <div class="field sm:col-span-2"><label for="fa-n">ชื่อรายการ</label><input id="fa-n" data-fe-add="name" value="${esc(A.name || '')}"></div>
      <div class="field"><label for="fa-p">หมายเลขอะไหล่</label><input id="fa-p" data-fe-add="part" value="${esc(A.part || '')}" placeholder="ของเทียบ: ATG-…"></div>
      <div class="field"><label for="fa-v">ผู้ขาย</label><input id="fa-v" data-fe-add="vendor" value="${esc(A.vendor || '')}"></div>
      <div class="field"><label for="fa-k">ทุน FOC</label><input id="fa-k" type="number" min="0" data-fe-add="cost" value="${esc(A.cost || '')}"></div>
      <div class="field"><label for="fa-s">ราคาขาย</label><input id="fa-s" type="number" min="0" data-fe-add="sale" value="${esc(A.sale || '')}"></div></div>
    <button class="btn btn-dark btn-sm mt-2" data-act="fe-foc-add">เพิ่มรายการ</button></section>` : '';
  return `${add}<div class="flex flex-wrap gap-2 items-end mb-2"><div class="field"><label for="fe-q">ค้นหา (ชื่อ, หมายเลขอะไหล่, หมวด)</label><input id="fe-q" type="search" data-fe-q="q" value="${esc(f.q)}" placeholder="กด Enter เพื่อค้นหา"></div>
    <div class="field"><label for="fe-c">รหัสรุ่น</label><select id="fe-c" data-fe-q="code"><option value="">ทุกรุ่น</option>${codes.map(c => `<option ${f.code === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
    <span class="text-sm text-muted pb-2">พบ ${all.length} จาก ${d.rows.length} รายการ</span></div>
  <div class="bg-surface border border-line rounded-lg scroll-x"><table class="tbl text-sm"><thead><tr><th>รุ่น</th><th>หมวด</th><th>ชื่อรายการ</th><th>หมายเลขอะไหล่</th><th class="text-right">ทุน FOC</th><th class="text-right">ราคาขาย</th><th></th></tr></thead><tbody>
    ${list.map(({ r, i }) => `<tr><td class="text-xs">${esc(r[ci.model])}</td><td class="text-xs">${esc(r[ci.cat] || '')}</td><td style="min-width:240px">${inp(i, 'name', 'w-full')}${r[ci.pieces] ? '<div class="text-xs text-muted">ชุด: มีรายการชิ้นส่วนข้างใน</div>' : ''}</td><td>${inp(i, 'part', 'w-36 code text-xs')}</td><td class="text-right">${inp(i, 'cost', 'w-24 text-right', 'n')}</td><td class="text-right">${inp(i, 'sale', 'w-24 text-right', 'n')}</td>
      <td>${can ? `<button class="btn btn-ghost btn-sm" data-act="fe-foc-del" data-i="${i}" aria-label="ลบรายการ">×</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="7" class="text-muted">ไม่พบรายการ</td></tr>'}</tbody></table></div>
  ${all.length > list.length ? `<button class="btn btn-ghost btn-sm mt-2" data-act="fe-more">แสดงเพิ่ม (${all.length - list.length} รายการที่เหลือ)</button>` : ''}
  <p class="text-xs text-muted mt-2">ชุด DVP / แพ็คเกจ S ที่มีชิ้นส่วนข้างใน แก้ราคาชุดได้ แต่ชิ้นส่วนข้างในแก้ที่นี่ไม่ได้ · ของเทียบให้ใส่หมายเลขอะไหล่ขึ้นต้นด้วย ATG-</p>`;
}
function adminFees() {
  const f = feState(), can = adminWrite(), tb = (id, t) => `<button type="button" class="tab" aria-selected="${f.tab === id}" data-act="fe-tab" data-t="${id}">${t}</button>`;
  const body = f.tab === 'uc' ? feUcTable(can) : f.tab === 'ins' ? feInsTable(can) : f.tab === 'foc' ? feFocTable(can) : feRegTable(can);
  const d = S.ref.get(f.tab === 'foc' ? 'foc' : f.tab === 'uc' ? 'ucare' : 'fees') || {}, src = d.at ? `แก้ล่าสุดในเว็บ ${fmtD(d.at)}` : 'ยังใช้ข้อมูลที่แนบมากับเว็บ (ดึงจากชีต)';
  return `<div class="flex flex-wrap items-center gap-2 mb-3"><div class="tabs" role="tablist">${tb('reg', 'ค่าจดทะเบียน')}${tb('ins', 'เบี้ยประกัน')}${tb('foc', 'รายการ FOC')}${tb('uc', 'Ultimate Care')}</div>
    <span class="text-xs text-muted">${esc(src)}</span><span class="flex-1"></span>${f.tab === 'uc' ? '' : '<button class="btn btn-ghost btn-sm" data-act="fe-export">ดาวน์โหลด Excel</button>'}${can ? `<button class="btn btn-ghost btn-sm" data-act="fe-pull" ${f.busy ? 'disabled' : ''}>${f.busy ? 'กำลังดึง…' : 'ดึงจากชีต'}</button>` : ''}${can && f.tab !== 'uc' ? `<label class="btn btn-ghost btn-sm relative">อัปโหลด Excel ที่แก้แล้ว<input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" data-fefile="1" class="absolute inset-0 opacity-0 cursor-pointer" aria-label="อัปโหลดไฟล์ Excel"></label>` : ''}${can ? `<button class="btn btn-red btn-sm" data-act="fe-save">บันทึก${f.tab === 'foc' ? 'รายการ FOC' : f.tab === 'uc' ? 'Ultimate Care' : f.tab === 'ins' ? 'เบี้ยประกัน' : 'ค่าจดทะเบียน'}</button>` : ''}</div>${f.note ? `<p class="text-sm mb-2 p-2 rounded-lg" style="background:var(--surface-2)">${esc(f.note)}</p>` : ''}${body}`;
}
const FE_SHEET = { reg: 'ค่าจดทะเบียน', ins: 'เบี้ยประกัน', foc: 'รายการ FOC' };
const FE_FOCCOLS = [['model', 'รหัสรุ่น'], ['cat', 'หมวด'], ['name', 'ชื่อรายการ'], ['part', 'หมายเลขอะไหล่'], ['vendor', 'ผู้ขาย'], ['cost', 'ทุน FOC'], ['sale', 'ราคาขาย'], ['note', 'หมายเหตุ'], ['pieces', 'ชิ้นส่วนในชุด (อย่าแก้ ถ้าไม่จำเป็น)'], ['src', 'ที่มา']];
async function feExport() {
  let X; try { X = await loadXLSX(); } catch (e) { toast('โหลดตัวสร้างไฟล์ Excel ไม่สำเร็จ', 'bad'); return; }
  const f = feState(), wb = X.utils.book_new(); let aoa;
  if (f.tab === 'reg') { const r = feFees().reg; aoa = [['รหัสรุ่น', 'รุ่น', 'บุคคลธรรมดา (บาท)', 'นิติบุคคล (บาท)'], ...Object.keys(r).map(k => [k, FEE_GRP[k] || k, feN(r[k][0]), feN(r[k][1])])]; }
  else if (f.tab === 'ins') { const r = feFees().ins; aoa = [['รหัสรุ่น', 'รุ่น', 'ทำประกัน (ปี)', 'เบี้ยปีที่ 1', 'เบี้ยปีที่ 2', 'เบี้ยปีที่ 3'], ...Object.keys(r).flatMap(k => ['1', '2', '3'].filter(p => r[k][p]).map(p => [k, FEE_GRP[k] || k, Number(p), ...[0, 1, 2].map(i => r[k][p][i] === undefined ? '' : feN(r[k][p][i]))]))]; }
  else { const d = feFoc(), ci = Object.fromEntries(d.cols.map((c, i) => [c, i])); aoa = [FE_FOCCOLS.map(c => c[1]), ...d.rows.map(r => FE_FOCCOLS.map(([c]) => r[ci[c]] ?? ''))]; }
  const how = [['วิธีใช้'], ['1. แก้ตัวเลขหรือข้อความในไฟล์นี้ (ใน Excel หรืออัปโหลดเข้า Google Sheets แล้วดาวน์โหลดกลับเป็น .xlsx)'], ['2. อย่าเปลี่ยนชื่อหัวคอลัมน์ ห้ามลบคอลัมน์'], ['3. อัปโหลดกลับที่ หลังบ้าน → ค่าจดทะเบียน/ประกัน/FOC → อัปโหลด Excel ที่แก้แล้ว'], ['4. ระบบแสดงผลที่เปลี่ยนให้ตรวจ แล้วกด "บันทึก" อีกครั้งถึงจะใช้จริง'], f.tab === 'foc' ? ['แถวที่ลบออกจากไฟล์ จะถูกลบจากรายการ FOC เมื่อกดบันทึก'] : ['']];
  const ws = X.utils.aoa_to_sheet(aoa); ws['!cols'] = aoa[0].map((_, i) => ({ wch: f.tab === 'foc' && i === 2 ? 50 : 18 }));
  X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(how), 'วิธีใช้'); X.utils.book_append_sheet(wb, ws, FE_SHEET[f.tab]);
  const buf = X.write(wb, { type: 'array', bookType: 'xlsx' });
  await docSave(docName('AT Honda ' + FE_SHEET[f.tab], todayISO()) + '.xlsx', new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
}
async function feImport(file) {
  let X; try { X = await loadXLSX(); } catch (e) { toast('โหลดตัวอ่านไฟล์ Excel ไม่สำเร็จ', 'bad'); return; }
  let wb; try { wb = X.read(await file.arrayBuffer(), { type: 'array' }); } catch (e) { toast('อ่านไฟล์ไม่ได้ ใช้ไฟล์ .xlsx ที่ดาวน์โหลดจากหน้านี้', 'bad'); return; }
  const f = feState(), name = wb.SheetNames.find(n => n === FE_SHEET[f.tab]) || wb.SheetNames.filter(n => n !== 'วิธีใช้')[0];
  const rows = name ? X.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '', raw: true }) : [];
  if (rows.length < 2) { toast('ไม่พบข้อมูลในไฟล์', 'bad'); return; }
  const h = rows[0].map(x => String(x).trim()), col = t => h.findIndex(x => x.startsWith(t)), body = rows.slice(1).filter(r => r.some(x => String(x).trim() !== ''));
  const need = f.tab === 'reg' ? ['รหัสรุ่น', 'บุคคลธรรมดา', 'นิติบุคคล'] : f.tab === 'ins' ? ['รหัสรุ่น', 'ทำประกัน', 'เบี้ยปีที่ 1'] : ['รหัสรุ่น', 'ชื่อรายการ', 'ทุน FOC', 'ราคาขาย'];
  const miss = need.filter(t => col(t) < 0); if (miss.length) { toast('หัวคอลัมน์ไม่ครบ: ' + miss.join(', ') + ' (ใช้ไฟล์ที่ดาวน์โหลดจากหน้านี้)', 'bad'); return; }
  if (f.tab === 'reg') {
    const cur = feFees().reg, reg = {}; let n = 0;
    body.forEach(r => { const k = String(r[col('รหัสรุ่น')]).trim(); if (!k) return; reg[k] = [feN(r[col('บุคคลธรรมดา')]), feN(r[col('นิติบุคคล')])]; if (JSON.stringify(cur[k] || []) !== JSON.stringify(reg[k])) n++; });
    feFees().reg = reg; f.note = `โหลดจากไฟล์แล้ว: ${Object.keys(reg).length} รุ่น เปลี่ยน ${n} รุ่น · ยังไม่บันทึก ตรวจแล้วกด "บันทึกค่าจดทะเบียน"`;
  } else if (f.tab === 'ins') {
    const cur = feFees().ins, ins = {}; let n = 0;
    body.forEach(r => { const k = String(r[col('รหัสรุ่น')]).trim(), p = String(Math.round(feN(r[col('ทำประกัน')]))); if (!k || !['1', '2', '3'].includes(p)) return; ins[k] = ins[k] || {}; ins[k][p] = [0, 1, 2].slice(0, Number(p)).map(i => feN(r[col('เบี้ยปีที่ ' + (i + 1))])); if (JSON.stringify((cur[k] || {})[p] || []) !== JSON.stringify(ins[k][p])) n++; });
    feFees().ins = ins; f.note = `โหลดจากไฟล์แล้ว: ${Object.keys(ins).length} รุ่น เปลี่ยน ${n} แผน · ยังไม่บันทึก ตรวจแล้วกด "บันทึกเบี้ยประกัน"`;
  } else {
    const d = feFoc(), old = (refStatic('foc') || d).rows.map(r => JSON.stringify(r.map(x => typeof x === 'number' ? x : String(x ?? '')))), ix = Object.fromEntries(FE_FOCCOLS.map(([c, t]) => [c, col(t.slice(0, 6))]));
    const out = body.map(r => d.cols.map(c => { const j = ix[c]; if (j === undefined || j < 0) return ''; const v = r[j]; return c === 'cost' || c === 'sale' ? feN(v) : String(v ?? '').trim(); })).filter(r => r[d.cols.indexOf('name')]);
    const nw = out.map(r => JSON.stringify(r.map(x => typeof x === 'number' ? x : String(x ?? '')))), oset = new Set(old), nset = new Set(nw);
    d.rows = out; f.note = `โหลดจากไฟล์แล้ว: ${out.length} รายการ (เดิม ${old.length}) · แถวใหม่หรือที่แก้ ${nw.filter(x => !oset.has(x)).length} · แถวเดิมที่หายไปหรือถูกแก้ ${old.filter(x => !nset.has(x)).length} · ยังไม่บันทึก ตรวจแล้วกด "บันทึกรายการ FOC"`;
  }
  render();
}
// ---------- ดึงจาก Google Sheet (ชีต AT Honda · ฐานข้อมูลของแถม และเงื่อนไขค่าคอม): loads the open tab into the working copy; nothing is saved until "บันทึก"
const FE_SRC_TAB = { reg: 'ค่าจดทะเบียน', ins: 'ประกันภัย' };
function feModelCode(text) { const t = String(text || '').toUpperCase(); return /AVANCIER/.test(t) ? 'AV' : /HATCH|HATCB|\bHB\b/.test(t) ? 'CH' : /CITY/.test(t) ? 'CT' : /CIVIC/.test(t) ? 'CV' : /ACCORD/.test(t) ? 'AC' : /CR-?V/.test(t) ? 'CR' : /HR-?V/.test(t) ? 'HR' : /BR-?V/.test(t) ? 'BR' : /E\s*:?\s*N\s*2/.test(t) ? 'EN' : /STEP/.test(t) ? 'SW' : /JAZZ/.test(t) ? 'JZ' : 'OT'; }
const feOn = v => !/^(n|no|false|0|ไม่|ปิด|off)$/i.test(String(v ?? '').trim());
async function feSheetRows(tab, last, max) {
  // 1) ask column A alone (open-ended, so it never runs past the grid) to learn how many rows hold data; 2) read only those rows in pages of 150
  const out = [], size = 60, q = `'${tab}'`;
  const pa = await cdbCall('get_values', { spreadsheetId: cdbSheetId(), range: `${q}!A:A` });
  if (!pa) throw new Error('shape');
  const n = Math.min(Array.isArray(pa.values) ? pa.values.length : 0, max || 6000);
  for (let r = 1; r <= n; r += size) {
    const p = await cdbCall('get_values', { spreadsheetId: cdbSheetId(), range: `${q}!A${r}:${last}${Math.min(r + size - 1, n)}` });
    if (!p) throw new Error('shape');
    const v = Array.isArray(p.values) ? p.values : [];
    for (let k = 0; k < Math.min(r + size - 1, n) - r + 1; k++) out.push(v[k] || []);
  }
  while (out.length && !out[out.length - 1].some(x => String(x ?? '').trim())) out.pop();
  return out;
}
const feBody = (vals, head) => { const i = vals.findIndex(r => String(r[0] ?? '').trim() === head); return i < 0 ? null : vals.slice(i + 1); };
const FE_SET_CAT = 'ชุดอะไหล่แท้';
function feFocFromSheet(g, a, d) {
  const S_ = v => String(v ?? '').trim(), out = [], skipped = { n: 0 };
  const put = (on, row) => { if (on) out.push(row); else skipped.n++; };
  (g || []).filter(r => r.some(x => S_(x))).forEach(r => {
    const [code, model, cat, part, name, , grades, before, withVat, note, active, check] = r.map(S_), price = feN(withVat) || Math.round(feN(before) * 1.07);
    put(feOn(active), [feModelCode(model), cat, part, 'Honda แท้', name, price, price, [grades ? `เกรด ${grades}` : '', note, check && /^y/i.test(check) ? 'ตรวจราคาก่อนใช้' : ''].filter(Boolean).join(' · '), '', `แท้ ${code}`]);
  });
  (a || []).filter(r => r.some(x => S_(x))).forEach(r => {
    const [part, , catName, modelCode, , name, , vendor, sale, foc, focCamp, active, note] = r.map(S_);
    put(feOn(active), [modelCode || 'OT', catName, part, vendor, name, feN(focCamp) || feN(foc), feN(sale), note, '', `ATG ${part}`]);
  });
  let pack = null;
  // 22/12: the DVP piece prices in the sheet are before VAT; shown +7% (the price of each piece with VAT)
  const flush = () => { if (!pack) return; const names = pack.pieces.map(p => p.name);
    // column J "ชื่อชุด" (14/12): a named set of genuine parts (e.g. ดิฟฟิวเซอร์หลัง RS) shows that name on the quotation; the work order lists each piece
    const named = !!pack.title;
    put(pack.active, [feModelCode(pack.model), named ? FE_SET_CAT : 'DVP Package', pack.part, 'Honda แท้', named ? pack.title : `ชุด ${pack.code} (${pack.model}): ${names.join(' + ')}`, pack.cost, pack.sale, (named ? (pack.note ? pack.note + ' · ' : '') + 'ชุด: ' : 'ราคาเดียวทั้งชุด · ราคาแยกชิ้นรวม VAT · ') + pack.pieces.map(p => `${p.name} ${Number(named ? p.price : Math.round(feN(p.price) * 1.07)).toLocaleString('en-US')}`).join(' / '), pack.pieces.map(p => `${p.name}~${p.part}`).join('|'), `${named ? 'ชุด' : 'DVP'} ${pack.code}`]); pack = null; };
  (d || []).filter(r => r.some(x => S_(x))).forEach(r => {
    const [code, partSet, model, focSet, saleSet, partPiece, namePiece, salePiece, active, title] = r.map(S_);
    if (!pack || pack.code !== code) { flush(); const [t0, ...tn] = String(title || '').split('|').map(S_); pack = { code, part: partSet, model, cost: feN(focSet), sale: feN(saleSet), active: feOn(active || 'Y'), title: t0, note: tn.join(' · '), pieces: [] }; }
    if (namePiece) pack.pieces.push({ name: namePiece, part: partPiece, price: feN(salePiece) });
  });
  flush();
  return { rows: out, skipped: skipped.n };
}
// the runtime's tool_error carries the sheet's own message in e.result, not always in e.message
function feErrText(e) {
  let t = [e && e.code, e && e.message].filter((x, i, a) => x && a.indexOf(x) === i).join(' ');
  try { const r = e && e.result; if (r) { const c = Array.isArray(r.content) ? r.content.map(x => x && x.text).filter(Boolean).join(' ') : ''; t += ' ' + (c || JSON.stringify(r)); } } catch (x) { /* keep */ }
  return t.replace(/\s+/g, ' ').trim().slice(0, 220);
}
async function fePull() {
  const f = feState(); if (!adminWrite() || f.busy) return; f.busy = 1; f.note = 'กำลังดึงจาก Google Sheet…'; render();
  try {
    if (f.tab === 'reg') {
      const v = await feSheetRows(FE_SRC_TAB.reg, 'G', 60), b = feBody(v, 'รายการ / รุ่น'); if (!b) throw new Error('head');
      const cur = feFees().reg, reg = {}; let n = 0;
      for (const r of b) { if (!r.some(x => String(x ?? '').trim())) { if (Object.keys(reg).length) break; continue; } const k = String(r[1] ?? '').trim(); if (!k || reg[k] || !feOn(r[5])) continue; reg[k] = [feN(r[2]), feN(r[3])]; if (JSON.stringify(cur[k] || []) !== JSON.stringify(reg[k])) n++; }
      if (!Object.keys(reg).length) throw new Error('empty');
      feFees().reg = reg; f.note = `ดึงจากชีตแล้ว: ${Object.keys(reg).length} รุ่น เปลี่ยน ${n} รุ่น · ยังไม่บันทึก ตรวจแล้วกด "บันทึกค่าจดทะเบียน"`;
    } else if (f.tab === 'uc') {
      const v = await feSheetRows('Ultimate Care', 'J', 200), b = feBody(v, 'รหัส'); if (!b) throw new Error('head');
      const rows = b.filter(r => String(r[0] ?? '').trim()).map(r => { const c = r.map(x => String(x ?? '').trim()); return { code: c[0], grp: c[1], model: c[2], engine: c[3], level: c[4], cond: c[5], before: feN(c[6]), price: feN(c[7]) || Math.round(feN(c[6]) * 1.07), active: feOn(c[8]), note: c[9] || '' }; });
      if (!rows.length) throw new Error('empty');
      const old = new Map(feUc().rows.map(r => [r.code, JSON.stringify([r.price, r.active !== false])])); let n = 0; rows.forEach(r => { if (old.get(r.code) !== JSON.stringify([r.price, r.active])) n++; });
      feUc().rows = rows; f.note = `ดึงจากชีตแล้ว: Ultimate Care ${rows.length} แถว (ใช้งาน ${rows.filter(r => r.active).length}) เปลี่ยน ${n} แถว · ยังไม่บันทึก ตรวจแล้วกด "บันทึก Ultimate Care"`;
    } else if (f.tab === 'ins') {
      const v = await feSheetRows(FE_SRC_TAB.ins, 'K', 400), b = feBody(v, 'เดือนแคมเปญ'); if (!b) throw new Error('head');
      const rows = b.filter(r => r.some(x => String(x ?? '').trim()) && /^\d{4}-\d{2}$/.test(String(r[0]).trim()) && feOn(r[9])), mon = rows.map(r => String(r[0]).trim()).sort().pop();
      const cur = feFees().ins, ins = {}; let n = 0;
      rows.filter(r => String(r[0]).trim() === mon).forEach(r => { const k = String(r[2] ?? '').trim(), p = String(Math.max(1, Math.min(3, Math.round(feN(r[4])) || 1))); if (!k) return; ins[k] = ins[k] || {}; ins[k][p] = [r[5], r[6], r[7]].slice(0, Number(p)).map(feN); if (JSON.stringify((cur[k] || {})[p] || []) !== JSON.stringify(ins[k][p])) n++; });
      if (!mon || !Object.keys(ins).length) throw new Error('empty');
      const fe = feFees(); fe.ins = ins; fe.month = mon; f.note = `ดึงจากชีตแล้ว: เบี้ยเดือนแคมเปญ ${mon} · ${Object.keys(ins).length} รุ่น เปลี่ยน ${n} แผน · ยังไม่บันทึก ตรวจแล้วกด "บันทึกเบี้ยประกัน"`;
    } else {
      const g = await feSheetRows('อุปกรณ์แท้', 'M', 3000), a = await feSheetRows('อุปกรณ์เทียบเคียง', 'N', 4000), d = await feSheetRows('DVP Package', 'J', 1500);
      const x = feFocFromSheet(feBody(g, 'รหัส'), feBody(a, 'หมายเลขอะไหล่'), feBody(d, 'รหัส'));
      if (!x.rows.length) throw new Error('empty');
      const dd = feFoc(), old = new Set((refStatic('foc') || dd).rows.map(r => JSON.stringify(r.map(y => typeof y === 'number' ? y : String(y ?? ''))))), same = x.rows.filter(r => old.has(JSON.stringify(r.map(y => typeof y === 'number' ? y : String(y ?? ''))))).length;
      dd.rows = x.rows; f.show = 60;
      f.note = `ดึงจากชีตแล้ว: ${x.rows.length} รายการ (เดิม ${old.size}) · แถวใหม่หรือที่แก้ ${x.rows.length - same}${x.skipped ? ` · ข้ามรายการที่ชีตตั้งไม่ใช้งาน ${x.skipped} รายการ` : ''} · ยังไม่บันทึก ตรวจแล้วกด "บันทึกรายการ FOC"`;
    }
  } catch (e) { f.note = e && e.code === 'nomcp' ? 'มุมมองนี้ยังไม่ได้เชื่อม Google Sheets ใช้ดาวน์โหลด/อัปโหลด Excel แทน' : 'ดึงจากชีตไม่ได้ (ชีตเปลี่ยนรูปแบบ หรือยังไม่ได้อนุญาต Google Sheets) ข้อมูลเดิมยังอยู่ครบ' + (feErrText(e) ? ' · สาเหตุ: ' + feErrText(e) : ''); }
  f.busy = 0; render();
}
Object.assign(ACTIONS, {
  async 'fe-export'() { await feExport(); },
  async 'fe-pull'() { await fePull(); },
  'fe-tab'(el) { feState().tab = el.dataset.t; feState().note = ''; render(); },
  'fe-more'() { feState().show += 100; render(); },
  'fe-foc-del'(el) { if (!adminWrite()) return; const d = feFoc(), i = Number(el.dataset.i); if (d.rows[i]) { d.rows.splice(i, 1); render(); } },
  'fe-foc-add'() {
    if (!adminWrite()) return; const d = feFoc(), A = feState().add || {}, ci = Object.fromEntries(d.cols.map((c, i) => [c, i]));
    if (!String(A.name || '').trim() || !String(A.model || '').trim()) { toast('ใส่รหัสรุ่นและชื่อรายการ', 'bad'); return; }
    const r = d.cols.map(() => ''); r[ci.model] = String(A.model).trim().toUpperCase(); r[ci.cat] = A.cat || 'เพิ่มเอง'; r[ci.name] = String(A.name).trim(); r[ci.part] = String(A.part || '').trim(); r[ci.vendor] = A.vendor || ''; r[ci.cost] = feN(A.cost); r[ci.sale] = feN(A.sale); r[ci.src] = 'เพิ่มในเว็บ';
    d.rows.unshift(r); feState().add = {}; feState().q = ''; toast('เพิ่มแล้ว (อยู่บนสุด) กด บันทึกรายการ FOC เพื่อเก็บ'); render();
  },
  async 'fe-save'() {
    if (!adminWrite()) return; const f = feState();
    if (f.tab === 'uc') {
      const d = feUc(), rows = d.rows.map(r => ({ ...r, before: feN(r.before), price: feN(r.price), active: r.active !== false })), prev = S.ref.get('ucare') || {}, a = actor(), doc = { ...prev, src: d.src || prev.src || '', rows, at: a.at, log: [...(prev.log || []).slice(-50), { ...a, n: rows.length }] };
      if (await write('ref', 'ucare', doc)) { S.ref.set('ucare', doc); f.uc = null; f.note = ''; toast(`บันทึก Ultimate Care ${rows.length} แถวแล้ว`); render(); }
      return;
    }
    if (f.tab === 'foc') {
      const d = feFoc(), ci = Object.fromEntries(d.cols.map((c, i) => [c, i])); d.rows.forEach(r => { r[ci.cost] = feN(r[ci.cost]); r[ci.sale] = feN(r[ci.sale]); });
      const prev = S.ref.get('foc') || {}, doc = { ...d, at: new Date().toISOString(), log: [...(prev.log || []).slice(-50), { ...actor(), n: d.rows.length }] };
      if (await write('ref', 'foc', doc)) { S.ref.set('foc', doc); f.foc = null; f.note = ''; toast(`บันทึกรายการ FOC ${d.rows.length} รายการแล้ว`); render(); }
      return;
    }
    const x = feFees(), fix = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? v.map(feN) : Object.fromEntries(Object.entries(v).map(([p, a]) => [p, a.map(feN)]))]));
    const prev = S.ref.get('fees') || {}, doc = { ...x, reg: fix(x.reg), ins: fix(x.ins), at: new Date().toISOString(), log: [...(prev.log || []).slice(-50), { ...actor() }] };
    if (await write('ref', 'fees', doc)) { S.ref.set('fees', doc); f.fees = null; f.note = ''; toast(f.tab === 'ins' ? 'บันทึกเบี้ยประกันแล้ว' : 'บันทึกค่าจดทะเบียนแล้ว'); render(); }
  }
});
// typed values go into the working copy without redrawing (the cursor stays); the search and the filter redraw when they change
document.addEventListener('input', ev => {
  const t = ev.target; if (!t || !t.dataset || !S.fe) return;
  if (t.dataset.fe) { const p = t.dataset.fe.split('.'), f = feFees(); let o = f[p[0]]; for (let i = 1; i < p.length - 1; i++) { if (o[p[i]] === undefined) o[p[i]] = []; o = o[p[i]]; } o[p[p.length - 1]] = t.value; }
  else if (t.dataset.feMeta) feFees()[t.dataset.feMeta] = t.value;
  else if (t.dataset.feUc) { const [i, c] = t.dataset.feUc.split('.'), r = feUc().rows[Number(i)]; if (r && (c === 'before' || c === 'price')) r[c] = t.value; }
  else if (t.dataset.feFoc) { const [i, c] = t.dataset.feFoc.split('.'), d = feFoc(), k = d.cols.indexOf(c); if (d.rows[Number(i)] && k >= 0) d.rows[Number(i)][k] = t.value; }
  else if (t.dataset.feAdd) { S.fe.add = S.fe.add || {}; S.fe.add[t.dataset.feAdd] = t.value; }
});
document.addEventListener('change', ev => { const t = ev.target; if (t && t.dataset && t.dataset.feUc && S.fe) { const [i, c] = t.dataset.feUc.split('.'), r = feUc().rows[Number(i)]; if (r && c === 'active') r.active = t.checked; return; } if (t && t.dataset && t.dataset.fefile) { const f = t.files && t.files[0]; t.value = ''; if (f && adminWrite()) feImport(f); return; } if (t && t.dataset && t.dataset.feQ && S.fe) { S.fe[t.dataset.feQ] = t.value; S.fe.show = 60; render(); } });
