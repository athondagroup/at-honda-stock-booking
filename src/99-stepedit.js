// ---------- edit a flow step after it was saved (receipt, finance, down payment, delivery); old values go to the step's hist
// admin and above only (sales never); after the manager confirms the commission, only the branch manager / executive
// Only function declarations at the top level: the first render runs before this file.
const SE_STEPS = ['booked', 'fin', 'down', 'delivered'];
function stepEditOk(a, k) {
  const fl = a.flow;
  if (!fl || (fl.history && !fixOn(a)) || isSales() || !perms().write || a.cancelled || !stepAllowed(a, k)) return false;
  return !(typeof claimLocked === 'function' && claimLocked(a) && !canApproveBr(a.br));   // 14/12: was the old manager-confirm step (removed 30/11)
}
function seHistOf(a, k) {
  const f = a.rec.flow || {};
  return k === 'booked' ? (a.rec.receipt_hist || []) : ((f[k] && f[k].hist) || []);
}
function stepEditUI(a, m, k) {
  if (!SE_STEPS.includes(k) || !a.flow.done[k] || !stepEditOk(a, k)) return '';
  const hist = seHistOf(a, k), last = hist[hist.length - 1];
  const note = hist.length ? `<div class="text-xs text-muted mt-1">แก้ไขแล้ว ${hist.length} ครั้ง · ล่าสุด: ${esc(last.why || '')} · ${who(last)}</div>` : '';
  if (!(m.se && m.se.k === k)) return `${note}<div class="mt-1"><button class="btn btn-ghost btn-sm" data-act="se-open" data-id="${esc(a.id)}" data-k="${k}">แก้ไขข้อมูลขั้นนี้</button></div>`;
  const v = m.se, I = (id, lab, path, val, extra) => `<div class="field"><label for="${id}">${lab}</label><input id="${id}" data-modal="se.${path}" value="${esc(val ?? '')}" autocomplete="off" ${extra || ''}></div>`;
  let body = '';
  if (k === 'booked') body = I('se-rc', 'เลขที่ใบเสร็จมัดจำ', 'receipt_no', v.receipt_no) + I('se-dp', 'ยอดมัดจำ (บาท)', 'deposit', v.deposit, 'type="number" min="0" step="100" inputmode="numeric"');
  if (k === 'fin') body = `<div class="field"><label for="se-fc">บริษัทไฟแนนซ์</label><select id="se-fc" data-modal="se.company">${opt(FINANCE, v.company, 'เลือก')}</select></div>
    ${/HLTC/i.test(v.company || '') ? `<label class="flex items-center gap-2 text-sm self-center"><input type="checkbox" class="w-5 h-5" data-modal="se.dsp" ${v.dsp ? 'checked' : ''}> DSP (Double Smile Plus)</label>` : ''}`
    + I('se-fd', 'วันที่ผ่าน', 'date', v.date, `type="date" max="${todayISO()}"`);
  if (k === 'down' && v.rows) body = seRowsUI(v);
  else if (k === 'down') body = I('se-dn', 'เลขที่ใบเสร็จ', 'receipt_no', v.receipt_no) + I('se-da', 'ยอดเงิน (บาท)', 'amount', v.amount, 'type="number" min="0" step="100" inputmode="numeric"') + I('se-dd', 'วันที่ชำระ', 'date', v.date, `type="date" max="${todayISO()}"`);
  if (k === 'delivered') body = I('se-vd', 'วันที่ส่งมอบ', 'date', v.date, `type="date" max="${todayISO()}"`) + I('se-vp', 'เลขทะเบียนป้ายแดง', 'plate', v.plate)
    + `<div class="field"><label for="se-vi">บริษัทประกัน</label><input id="se-vi" list="se-ins" data-modal="se.insurer" value="${esc(v.insurer ?? '')}"><datalist id="se-ins">${INSURERS.map(x => `<option value="${esc(x)}">`).join('')}</datalist></div>`;
  return `${note}<div class="p-3 rounded-lg mt-2" style="background:var(--surface-2)"><b class="text-sm">แก้ไข${esc(FLOW_LABEL[k])}</b>
    ${k === 'down' && v.rows ? body : `<div class="grid sm:grid-cols-3 gap-3 items-end mt-2">${body}</div>`}
    <div class="field mt-2"><label for="se-why" class="req">เหตุผลที่แก้</label><input id="se-why" data-modal="se.why" value="${esc(v.why ?? '')}" placeholder="เช่น แอดมินคีย์ผิด" autocomplete="off"></div>
    <div class="flex gap-2 mt-2"><button class="btn btn-dark btn-sm" data-act="se-save" data-id="${esc(a.id)}">บันทึกการแก้ไข</button><button class="btn btn-ghost btn-sm" data-act="se-close">ยกเลิก</button></div>
    <div class="text-xs text-muted mt-1">ค่าเดิมเก็บไว้ในประวัติของขั้นนี้</div></div>`;
}
// 14/12: each payment row of the down / full-payment step, editable; the step's total, receipt list and date follow the rows
function seRowsUI(v) {
  return `<div class="flex flex-col gap-2 mt-2">${v.rows.map((x, i) => {
    const p = `se.rows.${i}.`, In = (f, lab, val, extra) => `<div class="field"><label for="se-r${i}-${f}">${lab}</label><input id="se-r${i}-${f}" data-modal="${p}${{ no: 'receipt_no', am: 'amount', dt: 'date', bk: 'bank', ck: 'cheque_no' }[f]}" value="${esc(val ?? '')}" autocomplete="off" ${extra || ''}></div>`;
    return `<div class="p-2 rounded-lg border border-line ${x.del ? 'opacity-50' : ''}"><div class="flex items-center gap-2 text-sm mb-1"><b>แถวที่ ${i + 1}</b><label class="ml-auto flex items-center gap-1 text-xs"><input type="checkbox" data-modal="${p}del" ${x.del ? 'checked' : ''}> ลบแถวนี้</label></div>
      <div class="grid sm:grid-cols-3 gap-2 items-end"><div class="field"><label for="se-r${i}-m">วิธีชำระ</label><select id="se-r${i}-m" data-modal="${p}method">${payMethods().map(([k, l]) => `<option value="${k}" ${x.method === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      ${In('no', 'เลขที่ใบเสร็จ', x.receipt_no)}${In('am', 'ยอดเงิน (บาท)', x.amount, 'type="number" min="0" step="1" inputmode="numeric"')}${In('dt', 'วันที่ชำระ', x.date, `type="date" max="${todayISO()}"`)}
      ${x.method === 'transfer' ? In('bk', 'ธนาคาร', x.bank) : ''}${x.method === 'cheque' ? In('ck', 'เลขที่เช็ค', x.cheque_no) : ''}</div></div>`;
  }).join('')}<div class="text-sm">รวมหลังแก้ <b>${money(v.rows.filter(x => !x.del).reduce((t, x) => t + num(x.amount), 0))}</b> บาท</div></div>`;
}
Object.assign(ACTIONS, {
  'se-open'(el) {
    const a = atById(el.dataset.id), k = el.dataset.k; if (!a || !stepEditOk(a, k)) return;
    const r = a.rec, f = r.flow || {};
    const pre = {
      booked: { receipt_no: r.receipt_no || '', deposit: r.deposit || '' },
      fin: { company: (f.fin && f.fin.company) || r.finance || '', dsp: !!r.dsp, date: (f.fin && f.fin.date) || '' },
      down: { rows: payItems(a).map(x => ({ method: x.method || 'cash', receipt_no: x.receipt_no || '', amount: x.amount ?? '', date: x.date || '', bank: x.bank || '', cheque_no: x.cheque_no || '', fee: x.fee || '', _src: x })) },
      delivered: { date: (f.delivered && f.delivered.date) || a.flow.deliveredDate || '', plate: (f.delivered && f.delivered.plate) || '', insurer: (f.delivered && f.delivered.insurer) || (a.rec.insn && a.rec.insn.co) || '' }
    }[k];
    S.modal.se = { k, why: '', ...pre }; render();
  },
  'se-close'() { S.modal.se = null; render(); },
  async 'se-save'(el) {
    const a = atById(el.dataset.id), v = S.modal.se; if (!a || !v || !stepEditOk(a, v.k)) return;
    const k = v.k, r = a.rec, f = r.flow || {}, why = String(v.why || '').trim();
    const bad = (t, id) => { toast(t, 'bad'); if (id) $('#' + id)?.focus(); };
    const dateOk = d => validDate(d) && d <= todayISO();
    const hist = (old, prev) => [...(prev || []), { old, why, ...actor() }];
    if (k === 'booked') {
      const no = String(v.receipt_no || '').trim(); if (!no) return bad('ใส่เลขที่ใบเสร็จมัดจำ', 'se-rc');
      const dup = derive().at.find(x => x.id !== a.id && !x.cancelled && String(x.rec.receipt_no || '').trim() === no && x.br === a.br);
      if (dup) return bad(`เลขที่ใบเสร็จนี้ใช้กับใบจองของ ${dup.cust} แล้ว`, 'se-rc');
      if (!why) return bad('ใส่เหตุผลที่แก้', 'se-why');
      if (!await saveFlow(a, { receipt_no: no, deposit: num(v.deposit) || null, receipt_hist: hist({ receipt_no: r.receipt_no || null, deposit: r.deposit || null }, r.receipt_hist) }, 'แก้ไขใบเสร็จมัดจำแล้ว')) return;
    } else {
      const prev = f[k] || {}, { hist: ph, ...old } = prev; let patch;
      if (k === 'fin') {
        if (!v.company) return bad('เลือกบริษัทไฟแนนซ์', 'se-fc');
        if (!dateOk(v.date)) return bad('วันที่ผ่านต้องไม่เกินวันนี้', 'se-fd');
        const dsp = /HLTC/i.test(v.company) ? !!v.dsp : false;
        patch = { finance: v.company, dsp, flow: { fin: { ...prev, company: v.company, dsp, date: v.date, hist: hist(old, ph) } } };
      } else if (k === 'down' && v.rows) {
        const keep = v.rows.filter(x => !x.del);
        if (!keep.length) return bad('ต้องเหลืออย่างน้อย 1 แถว (ถ้าจะลบทั้งหมด ใช้ปุ่มลบแถวในขั้นชำระ)');
        for (let i = 0; i < v.rows.length; i++) { const x = v.rows[i]; if (x.del) continue;
          if (!String(x.receipt_no || '').trim()) return bad('ใส่เลขที่ใบเสร็จทุกแถว', 'se-r' + i + '-no');
          if (!(num(x.amount) >= 0) || String(x.amount ?? '').trim() === '') return bad('ใส่ยอดเงินทุกแถว', 'se-r' + i + '-am');
          if (!dateOk(x.date)) return bad('วันที่ชำระต้องไม่เกินวันนี้', 'se-r' + i + '-dt');
          if (x.method === 'transfer' && !String(x.bank || '').trim()) return bad('ใส่ธนาคารที่โอน', 'se-r' + i + '-bk');
          if (x.method === 'cheque' && !String(x.cheque_no || '').trim()) return bad('ใส่เลขที่เช็ค', 'se-r' + i + '-ck'); }
        const items = keep.map(x => { const { _src, del, ...o } = x, src = { ...(_src || {}) }; delete src.legacy; ['bank', 'cheque_no', 'fee'].forEach(f2 => delete src[f2]);
          return { ...src, method: o.method, receipt_no: String(o.receipt_no).trim(), amount: num(o.amount), date: o.date,
            ...(o.method === 'transfer' ? { bank: String(o.bank).trim() } : {}), ...(o.method === 'cheque' ? { cheque_no: String(o.cheque_no).trim() } : {}), ...(o.method === 'card' && num(o.fee) ? { fee: num(o.fee) } : {}) }; });
        patch = { flow: { down: payDown(a, items, { hist: hist(old, ph) }) } };
      } else if (k === 'down') {
        if (!String(v.receipt_no || '').trim()) return bad('ใส่เลขที่ใบเสร็จ', 'se-dn');
        if (!dateOk(v.date)) return bad('วันที่ชำระต้องไม่เกินวันนี้', 'se-dd');
        patch = { flow: { down: { ...prev, receipt_no: String(v.receipt_no).trim(), amount: num(v.amount), date: v.date, hist: hist(old, ph) } } };
      } else {
        if (!dateOk(v.date)) return bad('วันที่ส่งมอบต้องไม่เกินวันนี้', 'se-vd');
        if (a.date && v.date < a.date) return bad('วันที่ส่งมอบต้องไม่ก่อนวันจอง', 'se-vd');
        if (!String(v.plate || '').trim()) return bad('ใส่เลขทะเบียนป้ายแดง', 'se-vp');
        if (!String(v.insurer || '').trim()) return bad('ใส่บริษัทประกัน', 'se-vi');
        patch = { flow: { delivered: { ...prev, date: v.date, plate: String(v.plate).trim(), insurer: String(v.insurer).trim(), hist: hist(old, ph) } } };
      }
      if (!why) return bad('ใส่เหตุผลที่แก้', 'se-why');
      if (!await saveFlow(a, patch, 'แก้ไขแล้ว เก็บค่าเดิมไว้ในประวัติ')) return;
    }
    S.modal.se = null; render();
  }
});
// payment rows in the step edit: a new method shows its own boxes, a deleted row greys out, the total follows (on leaving the box)
document.addEventListener('change', ev => { const k = ev.target && ev.target.dataset && ev.target.dataset.modal; if (k && /^se\.rows\.\d+\.(method|del|amount)$/.test(k) && S.modal && S.modal.se) render(); });
