// ------------------------------------------------------------------ cancel flow with fewer hand-offs (ตกลง 26/12)
// 1 the sales / branch admin fills everything once (reason, phone, deposit: refund + amount + customer account / forfeit /
//   move to another booking) → the booking is "รอยกเลิก" at once: out of the waiting queue, its locked car released,
//   counted as a cancel from the request day. The request form prints at once for the customer and sales to sign;
//   a photo of the signed paper is attached to the booking.
// 2 the branch manager sees the attached paper, then approves in the web (deposit / amount can be changed there).
//   Moved to another booking: done at the manager. Refund / forfeit: on to the executive.
// 3 the executive signs the paper (refund and forfeit) and approves in the web, several at once from รอฉันอนุมัติ.
// The CR phone check can be ticked any time (not blocking). Rejected / withdrawn: the booking is active again with its
// old queue date; the car released at the request is not locked back.
// Only function declarations here: the first render runs before this part of the file.
function cxIsWait(r) { return !!(r && r.status !== 'cancelled' && r.change && r.change.type === 'cancel' && r.change.status === 'pending'); }
// the day a cancel counts from: the request day (26/12), else the cancel day
function cxDayOf(r) { const c = (r && r.cancel) || {}, ch = r && r.change && r.change.type === 'cancel' ? r.change : null; return ((c.req && c.req.at) || (cxIsWait(r) && ch && ch.at) || c.at || (r && r.cancelled_at) || '').slice(0, 10); }
// the deposit choice + customer account, in the sales' cancel form
function cxReqFields(c, a) {
  const rv = c.refund || 'refund', acct = c.acct || {};
  return `<div class="sm:col-span-2 p-2 rounded-lg" style="background:var(--surface-2)"><div class="text-sm font-semibold mb-1">เงินมัดจำ</div>
    <div class="grid sm:grid-cols-2 gap-3"><div class="field"><label for="cn-rf">เรื่องเงินมัดจำ</label><select id="cn-rf" data-modal="cancel.refund">${Object.entries(REFUND).map(([k, t]) => `<option value="${k}" ${rv === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      ${rv === 'refund' ? `<div class="field"><label for="cn-am" class="req">ยอดคืน (บาท)</label><input id="cn-am" type="number" min="0" step="100" inputmode="decimal" data-modal="cancel.amount" value="${esc(c.amount ?? a.deposit ?? '')}"></div>` : '<div></div>'}
      ${rv === 'transfer' ? `<div class="sm:col-span-2">${trFields('cancel', c, a, derive())}</div>` : ''}
      ${rv === 'refund' ? `<div class="field"><label for="cn-bk" class="req">ธนาคาร (บัญชีลูกค้า)</label><select id="cn-bk" data-modal="cancel.acct.bank">${opt(THAI_BANKS, acct.bank, 'เลือกธนาคาร')}</select></div>
        ${acct.bank === 'อื่น ๆ' ? `<div class="field"><label for="cn-bk2" class="req">ชื่อธนาคาร</label><input id="cn-bk2" data-modal="cancel.acct.bank_other" value="${esc(acct.bank_other || '')}"></div>` : ''}
        <div class="field"><label for="cn-ano" class="req">เลขที่บัญชี</label><input id="cn-ano" class="code" inputmode="numeric" autocomplete="off" data-modal="cancel.acct.account_no" value="${esc(acct.account_no || '')}"></div>
        <div class="field"><label for="cn-anm" class="req">ชื่อบัญชี (ต้องเป็นชื่อผู้จอง)</label><input id="cn-anm" autocomplete="off" data-modal="cancel.acct.account_name" value="${esc(acct.account_name || '')}"></div>` : ''}</div>
    <p class="text-xs mt-1" style="color:var(--warn)">ส่งแล้วใบจองเป็น "รอยกเลิก" ทันที ออกจากคิวรอรถ และปล่อยรถที่ล็อกไว้ จากนั้นพิมพ์ใบขอยกเลิกให้ลูกค้าเซ็น แล้วแนบรูป</p></div>`;
}
function cxReqCheck(c, a) {
  const rv = c.refund || 'refund';
  if (rv === 'refund') {
    if (!(num(c.amount ?? a.deposit) > 0)) return ['ใส่ยอดคืน', '#cn-am'];
    const ac = c.acct || {}, digits = String(ac.account_no || '').replace(/\D/g, '');
    if (!ac.bank || (ac.bank === 'อื่น ๆ' && !String(ac.bank_other || '').trim())) return ['เลือกธนาคารบัญชีลูกค้า', '#cn-bk'];
    if (digits.length < 10 || digits.length > 15) return ['เลขที่บัญชีต้องเป็นตัวเลข 10–15 หลัก', '#cn-ano'];
    if (!String(ac.account_name || '').trim()) return ['ใส่ชื่อบัญชี', '#cn-anm'];
    if (!nameOk(ac.account_name, a.cust)) return [`ชื่อบัญชีต้องตรงกับชื่อผู้จอง (${a.cust})`, '#cn-anm'];
  }
  if (rv === 'transfer') { const t = trCheck(c, a); if (t) return [t, null]; }
  return null;
}
function cxReqRecord(c, a) {
  const rv = c.refund || 'refund', ac = c.acct || {};
  return { refund: rv, amount: rv === 'refund' ? num(c.amount ?? a.deposit) : rv === 'transfer' ? (trRecord(c, a) || {}).amount || null : null, to: rv === 'transfer' ? (c.to || null) : null,
    tr_in: rv === 'transfer' ? { ...c } : null,
    acct: rv === 'refund' ? { bank: ac.bank, bank_other: ac.bank === 'อื่น ๆ' ? String(ac.bank_other || '').trim() : null, account_no: String(ac.account_no || '').trim(), account_name: String(ac.account_name || '').trim() } : null,
    signed: [], out: true };
}
// on the pending request: what was chosen, the paper, the attached photo, the CR tick
function cxReqBox(m, a, ch) {
  const D = derive(), to = ch.to ? D.at.find(x => x.id === ch.to) : null, ac = ch.acct || {}, imgs = ch.signed || [];
  const can = perms().write && (canEditBooking(a) || canDecideBooking(a) || S.role.role === 'exec');
  const dep = ch.refund === 'refund' ? `คืนเงินมัดจำ ${money(ch.amount)} บาท${ac.account_no ? ` · ${esc(ac.bank === 'อื่น ๆ' ? ac.bank_other : ac.bank)} ${esc(ac.account_no)} ${esc(ac.account_name)}` : ''}`
    : ch.refund === 'transfer' ? `โอนมัดจำไปใบจอง ${to ? esc(`${to.cust} (${to.model})`) : '(ค้างไว้ รอใบจองใหม่)'}` : ch.refund === 'forfeit' ? 'ไม่คืน (ริบมัดจำ)' : 'ยังไม่ได้เลือก (ผู้จัดการเลือกตอนอนุมัติ)';
  return `<div class="mt-2 text-sm">เงินมัดจำ: <b>${dep}</b></div>
    <div class="mt-2"><div class="text-xs text-muted mb-1">รูปใบขอยกเลิกที่เซ็นแล้ว ${imgs.length ? `${imgs.length} รูป` : '<span style="color:var(--bad)">ยังไม่แนบ</span>'}</div>
      <div class="flex flex-wrap gap-2">${imgs.map((id, i) => `<a href="${imgSrc(id)}" target="_blank" rel="noopener"><img class="thumb" src="${imgSrc(id)}" alt="ใบขอยกเลิก รูปที่ ${i + 1}"></a>`).join('')}</div></div>
    ${can ? `<div class="flex flex-wrap gap-2 mt-2 items-center"><button class="btn btn-ghost btn-sm" data-act="cxreq-print" data-id="${esc(a.id)}">พิมพ์ใบขอยกเลิก (PDF / รูป)</button>
      <label class="btn btn-ghost btn-sm relative">${S.files.cxdoc.length ? `เลือกแล้ว ${S.files.cxdoc.length} รูป` : imgs.length ? 'เพิ่มรูปใบที่เซ็น' : 'แนบรูปใบที่เซ็นแล้ว'}<input type="file" accept="image/*" multiple data-file="cxdoc" class="absolute w-px h-px opacity-0"></label>
      ${S.files.cxdoc.length ? `<button class="btn btn-dark btn-sm" data-act="cxreq-attach" data-id="${esc(a.id)}">บันทึกรูป</button>` : ''}</div>` : ''}
    ${cxCrLine(a, ch.cr, 'req')}`;
}
// the CR phone check: any time, not blocking (26/12)
function cxCrLine(a, cr, where) {
  if (cr) return `<div class="text-xs mt-1" style="color:var(--good)">✓ CR โทรยืนยันกับลูกค้าแล้ว · ${who(cr)} ${fmtDT(cr.at)}${cr.note ? ' · ' + esc(cr.note) : ''}</div>`;
  const can = perms().write && (S.role.role === 'exec' || canDecideBooking(a) || adminOwns(a));
  return can ? `<div class="mt-1"><button class="btn btn-ghost btn-sm" data-act="cx-cr" data-id="${esc(a.id)}" data-w="${where}">CR โทรยืนยันกับลูกค้าแล้ว</button></div>` : '<div class="text-xs mt-1 text-muted">CR ยังไม่ได้โทรยืนยัน (ไม่ต้องรอ)</div>';
}
// the request form, printed before the manager approves: the same paper as after approval
async function cxReqEnsureNo(a) {
  const ch = a.change || {}; if (ch.doc_no) return ch.doc_no;
  const ym = (ch.at || new Date().toISOString()).slice(2, 7).replace('-', ''), pre = `CX-${a.br}-${ym}-`;
  let max = 0; for (const r of S.bookings.values()) { for (const no of [r.cancel && r.cancel.doc_no, r.change && r.change.doc_no]) if (no && no.startsWith(pre)) max = Math.max(max, Number(no.slice(pre.length)) || 0); }
  const no = pre + String(max + 1).padStart(3, '0');
  const r = await saveBk(a.id, 'ออกเลขที่เอกสารยกเลิก', no, x => { if (!x.change || x.change.type !== 'cancel' || x.change.doc_no) return false; x.change.doc_no = no; }, x => cxIsWait(x));
  return (r && r.change && r.change.doc_no) || no;
}
async function printCxReq(a) {
  const no = await cxReqEnsureNo(a), fresh = atById(a.id) || a, ch = fresh.change || {};
  const rec = { ...fresh.rec, cancel: { reason: ch.reason, req_note: ch.note || null, req: { by: ch.by, role: ch.role, at: ch.at }, note: null, phone: ch.phone || fresh.rec.phone || null,
    refund: ch.refund || 'refund', amount: ch.amount, to: ch.to || null, req_date: ch.req_date || null, fin_tried: ch.fin_tried || [], docs: ch.docs || {}, doc_no: no, pending: true },
    refund: ch.acct ? { ...ch.acct, by: ch.by, role: ch.role, at: ch.at } : null };
  await printCancelDoc({ ...fresh, rec, cancelled: true }, true);
}
// executive: approve several signed papers at once (รอฉันอนุมัติ → อนุมัติยกเลิก)
function cxBatchBar(items) {
  if (S.role.role !== 'exec' || !perms().write) return '';
  const docs = items.filter(x => x.kind === 'cxdoc'); if (docs.length < 2) return '';
  const sel = S.filters.cxSel || {}, n = docs.filter(x => sel[x.a.id]).length;
  return `<div class="flex flex-wrap gap-2 items-center p-3 border-b border-line"><span class="text-sm">เอกสารยกเลิกรอผู้บริหาร ${docs.length} ใบ</span>
    <button class="btn btn-ghost btn-sm" data-act="cx-sel-all">${n === docs.length ? 'ไม่เลือกทั้งหมด' : 'เลือกทั้งหมด'}</button>
    <button class="btn btn-red btn-sm" data-act="cx-exec-sel" ${n ? '' : 'disabled'}>อนุมัติที่เลือก (${n}) · เอกสารเซ็นครบแล้ว</button></div>`;
}
function cxSelBox(a) { if (S.role.role !== 'exec') return ''; const on = !!(S.filters.cxSel || {})[a.id]; return `<label class="flex items-center gap-2 px-3 md:px-4 pt-2 text-sm"><input type="checkbox" class="w-5 h-5" data-act="cx-sel" data-id="${esc(a.id)}" ${on ? 'checked' : ''}> เลือก</label>`; }
Object.assign(ACTIONS, {
  async 'cxreq-print'(el) { const a = atById(el.dataset.id); if (a && a.cxWait) await printCxReq(a); },
  async 'cxreq-attach'(el) {
    const a = atById(el.dataset.id); if (!a || !a.cxWait || !S.files.cxdoc.length) return;
    const ids = []; for (const x of S.files.cxdoc) { const id = await storeImage(x.blob); if (id) ids.push(id); }
    if (!ids.length) { toast('อัปโหลดรูปไม่สำเร็จ', 'bad'); return; }
    const r = await saveBk(a.id, 'แนบรูปใบขอยกเลิกที่เซ็นแล้ว', `${ids.length} รูป`, x => { if (!cxIsWait(x)) return false; x.change.signed = [...(x.change.signed || []), ...ids]; }, x => cxIsWait(x));
    if (r) { S.files.cxdoc = []; toast('แนบรูปแล้ว ผู้จัดการอนุมัติได้'); render(); }
  },
  async 'cx-cr'(el) {
    const a = atById(el.dataset.id); if (!a) return;
    const note = '';
    const cr = { ...actor(), note: String(note).trim() || null };
    const r = await saveBk(a.id, 'CR โทรยืนยันการยกเลิก', cr.note || '', x => { if (cxIsWait(x)) x.change.cr = cr; else if (x.status === 'cancelled' && x.cancel) x.cancel.cr = cr; else return false; });
    if (r) { toast('บันทึกแล้ว'); render(); }
  },
  'cx-sel'(el) { S.filters.cxSel = { ...(S.filters.cxSel || {}), [el.dataset.id]: !(S.filters.cxSel || {})[el.dataset.id] }; render(); },
  'cx-sel-all'() {
    const docs = inboxItems(derive()).filter(x => x.kind === 'cxdoc'), sel = S.filters.cxSel || {}, all = docs.every(x => sel[x.a.id]);
    S.filters.cxSel = all ? {} : Object.fromEntries(docs.map(x => [x.a.id, true])); render();
  },
  async 'cx-exec-sel'() {
    if (S.role.role !== 'exec') return;
    const docs = inboxItems(derive()).filter(x => x.kind === 'cxdoc' && (S.filters.cxSel || {})[x.a.id]); if (!docs.length) return;
    if (!confirm(`อนุมัติเอกสารยกเลิก ${docs.length} ใบ (เอกสารเซ็นครบแล้ว)?`)) return;
    let n = 0;
    for (const { a } of docs) {
      const refund = cxRefund(a);
      const r = await saveBk(a.id, refund ? 'ผู้บริหารอนุมัติจ่ายคืนเงินจอง' : 'ผู้บริหารอนุมัติเอกสารยกเลิก', (a.rec.cancel || {}).doc_no || '', x => { if (!x.cancel || x.cancel.exec_ok) return false; x.cancel.exec_ok = { ...actor(), note: 'อนุมัติหลายใบพร้อมกัน' }; });
      if (r) { n++; if (window.__WEB && window.__WEB.tgText) window.__WEB.tgText({ text: `${refund ? '💰 ผู้บริหารอนุมัติจ่ายคืนเงินจองแล้ว' : '✅ ผู้บริหารอนุมัติเอกสารยกเลิกแล้ว'}\n${a.cust} · ${a.model} · เซลล์ ${a.sales}`, br: a.br, sales: a.sales }); }
    }
    S.filters.cxSel = {}; toast(`อนุมัติแล้ว ${n} ใบ แจ้งเซลล์แล้ว`, 'good'); render();
  }
});
