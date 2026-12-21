// ------------------------------------------------------------------ IDS bookings with no AT form: fix them here (ตกลง 19/10)
// One doc ids/bkfix keeps, per IDS booking number, what was changed in the web. It is applied on top of every
// Booking IDS upload, so the next upload does not undo it:
//   set     customer / sales / branch / model / grade / colour typed here (the IDS value is kept in idsOrig)
//   skip    "no AT form needed" with a reason (Make รถ Advanced, demo car, dealer, duplicate, other): off the to-do list
//   cancel  cancelled in the web at once (counts as cancelled, off the queue)
// "คืนค่าตาม IDS" removes the entry. Matching with an AT form already entered uses the existing pair box.
// Only function declarations here: the first render runs before this part of the file.
function idsFixDoc() { return S.ids.get('bkfix') || null; }
function idsFixMap() { const d = idsFixDoc(); return (d && d.fix) || {}; }
function idsFixSkipReasons() { return ['ลูกค้า Make รถ Advanced', 'รถ Demo', 'โอนลูกค้าให้สาขาอื่น', 'ใบจองซ้ำ', 'อื่น ๆ']; }
// what each reason does (12/11): Advanced = no customer, no queue · Demo = can take a company (demo) car · โอนลูกค้า = the customer goes to
// another branch (like โอนลูกค้า on a booking: the new branch keys a new IDS booking, this one leaves the queue) · ใบจองซ้ำ = the same customer
// twice: pick the booking it repeats, this one leaves the queue
function idsFixDupCands(b, D) {
  const k = searchKey(b.cust || '');
  const rows = D.bookings.filter(x => x.key !== b.key && x.state !== 'cancel' && (x.no || x.app));
  return rows.map(x => ({ x, s: (k && searchKey(x.cust || '') === k ? 4 : 0) + (x.spec === b.spec ? 2 : 0) + (x.br === b.br ? 1 : 0) })).filter(o => o.s >= 4 || o.x.spec === b.spec)
    .sort((p, q) => q.s - p.s).slice(0, 30).map(o => o.x);
}
function idsFixFields() { return [['cust', 'ชื่อลูกค้า'], ['sales', 'เซลล์'], ['br', 'สาขา'], ['model', 'รุ่น'], ['grade', 'เกรด'], ['color', 'สี']]; }
// an IDS booking row with the web changes on top (called from deriveNow)
function idsFixApply(b) {
  const fx = idsFixMap()[String(b.no)];
  if (!fx) return b;
  const out = { ...b, idsOrig: { cust: b.cust, sales: b.sales, br: b.br, model: b.model, grade: b.grade, color: b.color }, fix: fx };
  Object.entries(fx.set || {}).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') out[k] = v; });
  if (fx.skip) out.skip = fx.skip;
  if (fx.cancel) { out.webCancel = fx.cancel; out.match = 'cancel'; }
  return out;
}
function idsFixCan(b) {
  if (!perms().write || !b) return false;
  return canAllocBr(b.br) || (b.idsOrig && canAllocBr(b.idsOrig.br)) || isMine(b.owner || b.sales);
}
// 15/12: the seller of an IDS booking / invoice is changed by the branch manager or the executive only
function idsFixCanSales(b) { return !!b && perms().write && (canApproveBr(b.br) || (b.idsOrig && canApproveBr(b.idsOrig.br))); }
function idsFixCanClose(b) { return !!b && perms().write && (canAllocBr(b.br) || (b.idsOrig && canAllocBr(b.idsOrig.br))); }
// a chip for the IDS cell of the booking list
function idsFixChip(b) {
  const mg = !b ? '' : [b.xferWait ? `โอนไป ${b.xferWait} · รอใบจองใหม่ใน IDS (ยังต่อคิว)` : '', b.xferFrom ? `รวมกับใบเดิม ${b.xferFrom.no} (${b.xferFrom.br}) · ใช้ลำดับคิวเดิม` : '', Array.isArray(b.dupOf) && b.dupOf.length ? `รวมใบจองซ้ำ ${b.dupOf.join(', ')}` : ''].filter(Boolean).map(t => `<div class="text-xs text-muted">${esc(t)}</div>`).join('');
  return mg + idsFixChip0(b);
}
function idsFixChip0(b) {
  if (!b || !b.fix) return '';
  const f = b.fix, bits = [];
  if (f.cancel) bits.push(chip('ยกเลิกในเว็บ', 'muted'));
  else if (f.skip) bits.push(chip(`ไม่ต้องมีฟอร์ม: ${f.skip.reason}${f.skip.to ? ' → ' + f.skip.to : ''}${f.skip.dup ? ' กับ ' + (f.skip.dup.no || f.skip.dup.cust || '') : ''}`, 'muted'));
  if (f.set && Object.keys(f.set).length) bits.push(chip('แก้ข้อมูลในเว็บ', 'neutral'));
  const note = (f.cancel && f.cancel.note) || (f.skip && f.skip.note) || '';
  return `<div class="flex flex-wrap gap-1 mt-1">${bits.join('')}</div>${note ? `<div class="text-xs text-muted">${esc(note)}</div>` : ''}`;
}
function idsFixOpen(no) {
  const D = derive(), b = D.idsB.find(x => String(x.no) === String(no)); if (!b) return;
  const o = b.idsOrig || b;
  S.modal = { kind: 'idsfix', no: String(b.no), mode: b.webCancel ? 'cancel' : b.skip ? 'skip' : 'edit',
    e: { cust: b.cust || '', sales: b.sales || '', br: b.br || '', model: b.model || '', grade: b.grade || '', color: b.color || '' },
    reason: (b.skip && b.skip.reason) || '', to: (b.skip && b.skip.to) || '', dup: (b.skip && b.skip.dup && b.skip.dup.key) || '', note: (b.webCancel && b.webCancel.note) || (b.skip && b.skip.note) || '', orig: { ...o } };
  render();
}
function idsFixModal(m, D) {
  const b = D.idsB.find(x => String(x.no) === m.no);
  if (!b) return `<p>ไม่พบใบจอง IDS ${esc(m.no)} แล้ว</p><div class="flex justify-end mt-3"><button class="btn btn-ghost" data-act="close">ปิด</button></div>`;
  const can = idsFixCan(b), canClose = idsFixCanClose(b), e = m.e, o = m.orig, dis = can ? '' : 'disabled';
  const models = Object.keys(CATALOG), grades = e.model ? Object.keys(CATALOG[e.model] || {}) : [], colors = e.model && e.grade ? (CATALOG[e.model] || {})[e.grade] || [] : [];
  const keep = (list, v) => [...new Set([v, ...list].filter(Boolean))];
  const ctl = k => k === 'sales' ? `<select id="ixf-${k}" data-modal="e.${k}" ${can && idsFixCanSales(b) ? '' : 'disabled'}>${opt(keep(salesNames(true), e.sales), e.sales, '–')}</select>`
    : k === 'br' ? `<select id="ixf-${k}" data-modal="e.${k}" ${canClose ? '' : 'disabled'}>${opt(BRS, e.br)}</select>`
    : k === 'model' ? `<select id="ixf-${k}" data-modal="e.${k}" ${dis}>${opt(keep(models, e.model), e.model, '–')}</select>`
    : k === 'grade' ? `<select id="ixf-${k}" data-modal="e.${k}" ${dis}>${opt(keep(grades, e.grade), e.grade, '–')}</select>`
    : k === 'color' ? `<select id="ixf-${k}" data-modal="e.${k}" ${dis}>${opt(keep(colors, e.color), e.color, '–')}</select>`
    : `<input id="ixf-${k}" data-modal="e.${k}" value="${esc(e[k] || '')}" ${dis}>`;
  const fld = ([k, t]) => `<div class="field"><label for="ixf-${k}">${t}${String(e[k] || '') !== String(o[k] || '') ? ' <span style="color:var(--warn)">●</span>' : ''}</label>${ctl(k)}
    <div class="text-xs text-muted">ใน IDS: ${esc(o[k] || '–')}</div></div>`;
  const tab = (k, t) => `<button class="btn btn-sm ${m.mode === k ? 'btn-dark' : 'btn-ghost'}" data-act="idsfix-mode" data-k="${k}">${t}</button>`;
  const log = ((b.fix && b.fix.log) || []).slice(-5).reverse();
  let body;
  const vsb = b.vinSugg && !(b.fix && b.fix.set && b.fix.set.model) && idsFixCan(b)
    ? `<div class="mb-3 p-3 rounded border border-line text-sm" style="background:var(--warn-bg, transparent)">IDS ไม่มีรุ่น/สีของใบจองนี้ แต่ ${b.vin ? 'VIN' : 'ไฟล์ Stock/DL ที่มีเลขใบจองนี้ VIN'} <span class="code">${esc(b.vin || b.vinSugg.vin || '')}</span> เป็น <b>${esc(b.vinSugg.model)} ${esc(b.vinSugg.grade)} ${esc(b.vinSugg.color || '')}</b> ตามไฟล์ Stock/DL
      <button class="btn btn-dark btn-sm ml-2" data-act="idsfix-vinfill" data-id="${esc(b.no)}">ยืนยัน เติมรุ่น/เกรด/สี</button></div>` : '';
  if (m.mode === 'edit') body = vsb + `<div class="grid sm:grid-cols-3 gap-3">${idsFixFields().map(fld).join('')}</div>
    <p class="text-xs text-muted mt-2">● = ต่างจาก IDS · ข้อมูลที่แก้ตรงนี้ใช้ในเว็บเท่านั้น (ไม่ได้แก้ในระบบ IDS) และอัพโหลด IDS รอบหน้าจะไม่ทับ · ถ้าแก้ชื่อลูกค้าให้ตรงกับฟอร์มที่ลงไว้ ระบบจะจับคู่ให้เอง</p>
    <div class="flex flex-wrap justify-end gap-2 mt-3"><button class="btn btn-dark" data-act="idsfix-save" ${can ? '' : 'disabled'}>บันทึกการแก้ไข</button></div>`;
  else if (m.mode === 'skip') body = `<div class="grid sm:grid-cols-2 gap-3"><div class="field"><label for="ixf-r" class="req">เหตุผล</label><select id="ixf-r" data-modal="reason" ${canClose ? '' : 'disabled'}>${opt(idsFixSkipReasons(), m.reason, 'เลือกเหตุผล')}</select></div>
      ${m.reason === 'โอนลูกค้าให้สาขาอื่น' ? `<div class="field"><label for="ixf-to" class="req">สาขาปลายทาง (ออกใบกำกับ)</label><select id="ixf-to" data-modal="to" ${canClose ? '' : 'disabled'}>${opt(BRS.filter(x => x !== b.br), m.to, 'เลือกสาขา')}</select></div>` : ''}
      ${m.reason === 'ใบจองซ้ำ' ? `<div class="field sm:col-span-2"><label for="ixf-dup" class="req">ซ้ำกับใบจอง</label><select id="ixf-dup" data-modal="dup" ${canClose ? '' : 'disabled'}><option value="">เลือกใบจองที่ซ้ำ</option>${idsFixDupCands(b, D).map(x => `<option value="${esc(x.app ? x.app.key : x.key)}" ${m.dup === (x.app ? x.app.key : x.key) ? 'selected' : ''}>${esc(x.no || 'ฟอร์มเว็บ')} · ${esc(x.cust || '')} · ${esc(x.br || '')} · ${esc(specLabelText(x.spec))} · ${esc(x.owner || x.sales || '')} · จอง ${fmtD(x.date)}</option>`).join('')}</select></div>` : ''}
      <div class="field"><label for="ixf-n" ${m.reason === 'อื่น ๆ' ? 'class="req"' : ''}>หมายเหตุ</label><input id="ixf-n" data-modal="note" value="${esc(m.note || '')}" ${canClose ? '' : 'disabled'}></div></div>
    <p class="text-xs text-muted mt-2">${/advance/i.test(m.reason || '') ? 'ลูกค้า Make รถ Advanced = ไม่มีลูกค้าจริง: ใบนี้ไม่ต่อคิว ไม่ขึ้นในรายการ "มีใน IDS แต่ไม่มีฟอร์ม AT" และไม่เตือนเซลล์อีก' : m.reason === 'โอนลูกค้าให้สาขาอื่น' ? 'เหมือนโอนลูกค้าในหน้าใบจอง: ใบนี้ยังต่อคิวตามเดิม พอสาขาปลายทางคีย์ใบจองใหม่ใน IDS (ชื่อลูกค้า + รุ่นเดียวกัน) ระบบรวมเป็นใบเดียว ใบใหม่ได้ลำดับคิวของใบนี้ · ใบนี้ยกเลิกใน IDS ได้เลย' : m.reason === 'ใบจองซ้ำ' ? 'ลูกค้าคนเดียวกันจองซ้ำ: รวมเป็นใบเดียวกับใบที่เลือก (ไม่ขึ้น 2 แถว) · ใช้ลำดับคิวของใบที่จองก่อน' : m.reason === 'รถ Demo' ? 'ใบจองนี้ใช้รถบริษัท (Demo) ได้: ล็อกรถ Demo ให้ใบนี้ในหน้ารถหรือช่องล็อกหน้าใบจอง' : 'ใบนี้ยังอยู่ในคิวตาม IDS แต่ไม่ขึ้นในรายการ "มีใน IDS แต่ไม่มีฟอร์ม AT" และไม่เตือนเซลล์อีก'}</p>
    <div class="flex flex-wrap justify-end gap-2 mt-3"><button class="btn btn-dark" data-act="idsfix-skip" ${canClose ? '' : 'disabled'}>บันทึก ไม่ต้องมีฟอร์ม</button></div>`;
  else body = `<div class="field"><label for="ixf-c" class="req">เหตุผลที่ยกเลิก</label><input id="ixf-c" data-modal="note" value="${esc(m.note || '')}" placeholder="เช่น ลูกค้าไม่ซื้อแล้ว" ${canClose ? '' : 'disabled'}></div>
    <p class="text-xs text-muted mt-2">ยกเลิกในเว็บทันที: ออกจากคิวและยอดจอง · อย่าลืมยกเลิกในระบบ IDS ด้วย</p>
    <div class="flex flex-wrap justify-end gap-2 mt-3"><button class="btn btn-red" data-act="idsfix-cancel" ${canClose ? '' : 'disabled'}>ยกเลิกใบจองนี้</button></div>`;
  return `<div class="flex items-start justify-between gap-3 mb-2"><div><h2 class="font-head text-xl font-semibold">แก้ไขใบจอง IDS</h2>
      <div class="text-xs text-muted"><span class="code">${esc(b.no)}</span> · จอง ${fmtD(b.date)} · ${esc(o.cust || '')} · ${esc(o.br || '')}</div></div><button class="btn btn-ghost btn-sm" data-act="close">ปิด</button></div>
    ${can ? '' : '<p class="text-sm mb-2" style="color:var(--bad)">ดูได้อย่างเดียว: แก้ได้เฉพาะเซลล์เจ้าของ แอดมินสาขา และผู้จัดการ</p>'}
    <div class="flex flex-wrap gap-2 mb-3">${tab('edit', 'แก้ข้อมูล')}${tab('skip', 'ไม่ต้องมีฟอร์ม')}${tab('cancel', 'ยกเลิก')}
      ${D.idsOnly.includes(b) ? `<button class="btn btn-ghost btn-sm" data-act="idspair-open" data-id="${esc(b.key)}">จับคู่กับฟอร์มที่มี</button>` : ''}</div>
    ${!canClose && m.mode !== 'edit' ? '<p class="text-sm mb-2" style="color:var(--bad)">เฉพาะแอดมินสาขาและผู้จัดการ</p>' : ''}
    ${body}
    ${b.fix ? `<div class="mt-4 pt-3 border-t border-line flex flex-wrap items-center justify-between gap-2"><div class="text-xs text-muted">${log.map(x => `${fmtDT(x.at)} ${esc(x.role || '')} · ${esc(x.act)}${x.note ? ' · ' + esc(x.note) : ''}`).join('<br>')}</div>
      ${canClose || can ? `<button class="btn btn-ghost btn-sm" data-act="idsfix-reset">คืนค่าตาม IDS (ลบที่แก้ในเว็บทั้งหมด)</button>` : ''}</div>` : ''}`;
}
// write one booking's entry (null removes it)
async function idsFixWrite(no, fn, act, note) {
  let doc = idsFixDoc() ? await claimFresh('ids', 'bkfix', () => true) : { src: 'bkfix', fix: {} };
  if (!doc) return false;
  doc.fix = doc.fix || {};
  const cur = doc.fix[no] ? JSON.parse(JSON.stringify(doc.fix[no])) : { set: {}, log: [] };
  const next = fn(cur);
  if (next === null) delete doc.fix[no];
  else { next.log = [...(next.log || []), { act, note: note || '', ...actor() }].slice(-20); doc.fix[no] = next; }
  doc.src = 'bkfix'; Object.assign(doc, actor());
  return write('ids', 'bkfix', doc);
}
Object.assign(ACTIONS, {
  'idsfix-open'(el) { idsFixOpen(el.dataset.id); },
  'idsfix-mode'(el) { if (S.modal) { S.modal.mode = el.dataset.k; render(); } },
  async 'idsfix-save'() {
    const m = S.modal, D = derive(), b = D.idsB.find(x => String(x.no) === m.no); if (!b || !idsFixCan(b)) return;
    const o = m.orig, set = {}, ch = [];
    idsFixFields().forEach(([k, t]) => { const v = String(m.e[k] || '').trim(); if (k === 'br' && !idsFixCanClose(b)) return; if (k === 'sales' && !idsFixCanSales(b)) { if (b.fix && b.fix.set && b.fix.set.sales) set.sales = b.fix.set.sales; return; } if (v && v !== String(o[k] || '')) { set[k] = v; ch.push(`${t} ${o[k] || '–'} → ${v}`); } });
    if (set.model || set.grade || set.color) { set.model = set.model || m.e.model; set.grade = set.grade || m.e.grade; set.color = set.color || m.e.color; }
    if (!(await idsFixWrite(m.no, x => ({ ...x, set }), 'แก้ข้อมูล', ch.join(' · ') || 'ใช้ข้อมูลตาม IDS'))) return;
    S.modal = null; toast(ch.length ? `บันทึกแล้ว: ${ch.join(' · ')}` : 'บันทึกแล้ว (ข้อมูลตาม IDS)'); render();
  },
  async 'idsfix-vinfill'(el) {
    const b = derive().idsB.find(x => String(x.no) === String(el.dataset.id)); if (!b || !b.vinSugg || !idsFixCan(b)) return;
    const v = b.vinSugg, txt = `${v.model} ${v.grade} ${v.color || ''}`.trim();
    if (!confirm(`เติม ${txt} ให้ใบจอง IDS ${b.no} (${b.cust || ''}) จาก ${b.vin ? "VIN " + b.vin : "เลขใบจอง"}?`)) return;
    const set = { model: v.model, grade: v.grade }; if (v.color) set.color = v.color;
    if (!(await idsFixWrite(String(b.no), x => ({ ...x, set: { ...(x.set || {}), ...set } }), 'เติมรุ่นจาก VIN', `${txt} (${b.vin || b.vinSugg.vin || "ตามเลขใบจอง"})`))) return;
    S.modal = null; toast(`เติมแล้ว: ${txt}`); render();
  },
  async 'idsfix-skip'() {
    const m = S.modal, b = derive().idsB.find(x => String(x.no) === m.no); if (!b || !idsFixCanClose(b)) return;
    const note = (m.note || '').trim();
    if (!m.reason) { toast('เลือกเหตุผลก่อน', 'bad'); return; }
    if (m.reason === 'อื่น ๆ' && !note) { toast('ใส่หมายเหตุก่อน', 'bad'); $('#ixf-n')?.focus(); return; }
    const D = derive(), to = m.reason === 'โอนลูกค้าให้สาขาอื่น' ? m.to : null, dx = m.reason === 'ใบจองซ้ำ' ? D.bookings.find(x => (x.app ? x.app.key : x.key) === m.dup) : null;
    if (m.reason === 'โอนลูกค้าให้สาขาอื่น' && (!BRS.includes(to) || to === b.br)) { toast('เลือกสาขาปลายทาง', 'bad'); return; }
    if (m.reason === 'ใบจองซ้ำ' && !dx) { toast('เลือกใบจองที่ซ้ำ', 'bad'); return; }
    const extra = { ...(to ? { to, from: b.br } : {}), ...(dx ? { dup: { key: dx.app ? dx.app.key : dx.key, no: dx.no || null, cust: dx.cust || null } } : {}) };
    if (!(await idsFixWrite(m.no, x => ({ ...x, skip: { reason: m.reason, note, ...extra, ...actor() }, cancel: null }), 'ไม่ต้องมีฟอร์ม AT', `${m.reason}${to ? ' → ' + to : ''}${dx ? ' กับ ' + (dx.no || dx.cust) : ''}${note ? ' · ' + note : ''}`))) return;
    S.modal = null; toast(`บันทึกแล้ว: ${b.cust || b.no} ไม่ต้องมีฟอร์ม (${m.reason})`); render();
  },
  async 'idsfix-cancel'() {
    const m = S.modal, b = derive().idsB.find(x => String(x.no) === m.no); if (!b || !idsFixCanClose(b)) return;
    const note = (m.note || '').trim();
    if (!note) { toast('ใส่เหตุผลก่อน', 'bad'); $('#ixf-c')?.focus(); return; }
    if (!confirm(`ยกเลิกใบจอง IDS ${b.no} (${b.cust || ''}) ในเว็บทันที?`)) return;
    if (!(await idsFixWrite(m.no, x => ({ ...x, cancel: { note, ...actor() }, skip: null }), 'ยกเลิกในเว็บ', note))) return;
    S.modal = null; toast(`ยกเลิกแล้ว: ${b.cust || b.no} · อย่าลืมยกเลิกในระบบ IDS ด้วย`); render();
  },
  async 'idsfix-reset'() {
    const m = S.modal; if (!m || !confirm('ลบทุกอย่างที่แก้ในเว็บของใบนี้ แล้วกลับไปใช้ข้อมูลตาม IDS?')) return;
    if (!(await idsFixWrite(m.no, () => null))) return;
    S.modal = null; toast('คืนค่าตาม IDS แล้ว'); render();
  }
});

// bulk: every IDS booking with an empty model whose VIN tells it (confirm in a list first)
function idsVinFillList(D) { return D.idsB.filter(b => b.vinSugg && b.match !== 'cancel' && !b.skip && idsFixCan(b)); }
// no model / grade and nothing in Stock / DL tells it: the booking must be fixed by hand
function idsNoSpecList(D) { return D.idsB.filter(b => (!b.model || !b.grade) && !b.vinSugg && b.match !== 'cancel' && !b.skip && !b.webCancel && idsFixCan(b)); }
function idsVinFillBar(D) {
  const n = idsVinFillList(D).length, miss = idsNoSpecList(D); if (!n && !miss.length) return '';
  return `${n ? `<div class="mb-3 p-3 rounded border border-line text-sm flex flex-wrap items-center gap-3"><span>ใบจอง IDS ${n} ใบไม่มีรุ่น/เกรด/สี แต่รู้จากไฟล์ Stock/DL</span><button class="btn btn-dark btn-sm" data-act="vinfill-open">ดูรายการ และเติมทุกใบ</button></div>` : ''}
    ${miss.length ? `<div class="mb-3 p-3 rounded border border-line text-sm" style="background:var(--warn-soft)"><b style="color:var(--warn)">ใบจอง IDS ${miss.length} ใบไม่มีรุ่น/เกรด/สี และหาจาก Stock/DL ไม่เจอ</b> ต้องเลือกเอง
      <details class="mt-1"><summary class="cursor-pointer">ดูรายการ</summary>${miss.slice(0, 60).map(b => `<div class="flex flex-wrap gap-x-3 items-center py-0.5"><span class="code">${esc(b.no)}</span><span>${esc(b.cust || '')}</span><span class="text-muted">${esc(b.br || '')}</span><button class="btn btn-ghost btn-sm" data-act="idsfix-open" data-id="${esc(b.no)}">แก้ไข</button></div>`).join('')}${miss.length > 60 ? `<div>และอีก ${miss.length - 60}</div>` : ''}</details></div>` : ''}`;
}
function idsVinFillModal(m, D) {
  const L = idsVinFillList(D), pick = m.pick || {};
  const rows = L.map(b => `<label class="flex flex-wrap gap-x-3 py-1.5 border-t border-line items-center"><input type="checkbox" data-vinfill="${esc(b.no)}" ${pick[b.no] === false ? '' : 'checked'}><span class="code">${esc(b.no)}</span><span>${esc(b.cust || '')}</span><span class="text-muted">${esc(b.br || '')}</span><span class="code text-xs">${esc(b.vin || b.vinSugg.vin || 'ตามเลขใบจอง')}</span><b>${esc(b.vinSugg.model)} ${esc(b.vinSugg.grade)} ${esc(b.vinSugg.color || '')}</b></label>`).join('');
  const k = L.filter(b => pick[b.no] !== false).length;
  return `<div class="flex items-start justify-between gap-3 mb-2"><h2 class="font-head text-xl font-semibold">เติมรุ่น/เกรด/สี จาก VIN</h2><button class="btn btn-ghost btn-sm" data-act="close">ปิด</button></div>
    <p class="text-xs text-muted mb-2">ติ๊กเฉพาะใบที่ถูกต้อง กด "ยืนยัน" แล้วจึงเติมจริง · ใช้ในเว็บเท่านั้น ไม่ได้แก้ใน IDS · คืนค่าได้ที่หน้าแก้ไขใบจองแต่ละใบ</p>
    ${rows || '<p class="text-sm">ไม่มีรายการแล้ว</p>'}
    <div class="flex justify-end gap-2 mt-3"><button class="btn btn-dark" data-act="vinfill-go" ${k ? '' : 'disabled'}>ยืนยัน เติม ${k} ใบ</button></div>`;
}
document.addEventListener('change', e => {
  const t = e.target; if (!t || !t.dataset || t.dataset.vinfill === undefined || !S.modal || S.modal.kind !== 'vinfill') return;
  S.modal.pick = { ...(S.modal.pick || {}), [t.dataset.vinfill]: t.checked }; render();
});
Object.assign(ACTIONS, {
  'vinfill-open'() { S.modal = { kind: 'vinfill', pick: {} }; render(); },
  async 'vinfill-go'() {
    const D = derive(), m = S.modal; if (!m || m.kind !== 'vinfill') return;
    const L = idsVinFillList(D).filter(b => (m.pick || {})[b.no] !== false); if (!L.length) return;
    if (!confirm(`เติมรุ่น/เกรด/สี ให้ใบจอง IDS ${L.length} ใบ จาก VIN?`)) return;
    let doc = idsFixDoc() ? await claimFresh('ids', 'bkfix', () => true) : { src: 'bkfix', fix: {} };
    if (!doc) return;
    doc.fix = doc.fix || {};
    for (const b of L) {
      const v = b.vinSugg, cur = doc.fix[b.no] || { set: {}, log: [] }, set = { model: v.model, grade: v.grade }; if (v.color) set.color = v.color;
      doc.fix[b.no] = { ...cur, set: { ...(cur.set || {}), ...set }, log: [...(cur.log || []), { act: 'เติมรุ่นจาก VIN', note: `${v.model} ${v.grade} ${v.color || ''} (${b.vin || b.vinSugg.vin || "ตามเลขใบจอง"})`, ...actor() }].slice(-20) };
    }
    doc.src = 'bkfix'; Object.assign(doc, actor());
    if (!(await write('ids', 'bkfix', doc))) return;
    S.modal = null; toast(`เติมแล้ว ${L.length} ใบ`); render();
  }
});
