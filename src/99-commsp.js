// ค่าคอมพิเศษรายคัน (2/1/70, user): a car (stock or Stock พิเศษ) can carry its own commission rule, set by the executive
//   vehicles[vin].comm_sp = { ch: '' | 'stock', fs, on: { s1, s2, st, cash }, mgFin, mgCash, note, hist }
//   - ch 'stock': the round sheet puts the car in STEP STOCK (cash too) with Fn % fs; '' = the normal Step (ช่อง 1 / ช่อง 2 by the sale terms)
//   - Ontop by how it is sold: ช่อง 1 / ช่อง 2 / STOCK (finance) / ซื้อสด
//   - Margin รถ as fixed baht (finance / cash); blank = the normal margin table. A Stock พิเศษ car's marginFin / marginCash count too.
// Examples: HR-V RS IRB 2026 MRHRV5896TT101134 (normal Step, Ontop ช่อง 1 3,000 · ช่อง 2 / cash 1,000);
//           HR-V E returned MRHRV5855ST106742 (Margin fin 160,000 / cash 140,000, STOCK, Fn 20%, Ontop fin 10,000 / cash 5,000)
function commSp(vin) {
  if (!vin || !S.vehicles) return null;
  const v = S.vehicles.get(vin) || {}, r = v.comm_sp || null, sp = v.special && v.special.sellable === true ? v.special : null;
  const n = x => x === '' || x === null || x === undefined ? null : Number(x);
  const mgFin = r && n(r.mgFin) != null ? n(r.mgFin) : sp && n(sp.marginFin) != null ? n(sp.marginFin) : null;
  const mgCash = r && n(r.mgCash) != null ? n(r.mgCash) : sp && n(sp.marginCash) != null ? n(sp.marginCash) : null;
  if (!r && mgFin == null && mgCash == null) return null;
  const on = (r && r.on) || {};
  return { ch: r && r.ch === 'stock' ? 'stock' : '', fs: r && n(r.fs) != null ? n(r.fs) : null, on: { s1: n(on.s1), s2: n(on.s2), st: n(on.st), cash: n(on.cash) }, mgFin, mgCash, note: (r && r.note) || '', rule: !!r };
}
// the Ontop for the way the car went out (null = none set)
function commSpOntop(cs, chK, cash) { if (!cs) return null; return cash ? cs.on.cash : chK === 'S1' ? cs.on.s1 : chK === 'S2' ? cs.on.s2 : chK === 'ST' ? cs.on.st : null; }
function commSpCan() { return perms().write && S.role.role === 'exec'; }
function commSpText(cs) {
  if (!cs) return '';
  const t = [], m = x => x != null ? money(x) : null;
  if (cs.mgFin != null || cs.mgCash != null) t.push(`Margin ไฟแนนซ์ ${m(cs.mgFin) || 'ตามตาราง'} / ซื้อสด ${m(cs.mgCash) || 'ตามตาราง'}`); else t.push('Margin ตามตารางปกติ');
  t.push(cs.ch === 'stock' ? `ช่อง STEP STOCK${cs.fs != null ? ` · Fn ${cs.fs}%` : ''}` : 'Step ปกติ (ช่อง 1 / ช่อง 2 ตามเงื่อนไขการขาย)');
  const on = cs.ch === 'stock' ? [['ไฟแนนซ์', cs.on.st], ['ซื้อสด', cs.on.cash]] : [['ช่อง 1', cs.on.s1], ['ช่อง 2', cs.on.s2], ['ซื้อสด', cs.on.cash]];
  const ot = on.filter(([, v]) => v != null).map(([k, v]) => `${k} ${money(v)}`);
  if (ot.length) t.push('Ontop ' + ot.join(' · '));
  return t.join(' · ');
}
// the box in the car window (executive edits, managers / admins see it)
function commSpBox(c) {
  if (isSales() || !c || !c.vin) return '';
  const cs = commSp(c.vin), can = commSpCan();
  if (!cs && !can) return '';
  return `<section class="mb-3 p-3 rounded-lg border ${cs ? '' : 'border-line'}" style="${cs ? 'border-color:var(--warn);background:var(--warn-soft)' : 'background:var(--surface-2)'}">
    <div class="flex flex-wrap items-center gap-2"><b class="text-sm">ค่าคอมพิเศษรายคัน</b>${cs ? chip('มีเงื่อนไขพิเศษ', 'warn') : '<span class="text-xs text-muted">ไม่มี · ใช้เงื่อนไขค่าคอมปกติ</span>'}
      ${can ? `<button class="btn btn-ghost btn-sm ml-auto" data-act="csp-open" data-vin="${esc(c.vin)}">${cs && cs.rule ? 'แก้' : 'ตั้งค่าคอมพิเศษ'}</button>` : ''}</div>
    ${cs ? `<p class="text-sm mt-1">${esc(commSpText(cs))}</p>${cs.note ? `<p class="text-xs text-muted mt-1">${esc(cs.note)}</p>` : ''}<p class="text-xs text-muted mt-1">ใบสรุปค่าคอมใส่ช่อง / Ontop / Fn % ให้เอง (ผจก. แก้ได้) · เงื่อนไขการขายใช้ Margin นี้</p>` : ''}
  </section>`;
}
function commSpModal(m) {
  const d = m.d, seg = (v, t) => `<button type="button" class="btn btn-sm ${d.ch === v ? 'btn-dark' : 'btn-ghost'}" data-act="csp-ch" data-v="${v}">${t}</button>`;
  const f = (k, label, ph = '') => `<div class="field min-w-0"><label for="csp-${k}">${label}</label><input id="csp-${k}" type="number" inputmode="numeric" step="any" data-modal="d.${k}" value="${esc(d[k] ?? '')}" placeholder="${esc(ph)}"></div>`;
  const spNote = m.sp ? `<p class="text-xs text-muted">รถ Stock พิเศษ: Margin ไฟแนนซ์ / ซื้อสด ตั้งที่ "แก้ข้อมูล" ของรถพิเศษได้ด้วย · ถ้ากรอกที่นี่จะใช้ค่านี้ก่อน</p>` : '';
  return `<div class="flex items-start justify-between gap-3 mb-1"><h2 class="font-head text-xl font-semibold">ค่าคอมพิเศษรายคัน</h2><button class="btn btn-ghost btn-sm" data-act="close">ปิด</button></div>
  <p class="text-sm mb-3"><span class="code font-medium">${esc(m.vin)}</span> ${esc(m.label || '')}</p>
  <div class="flex flex-col gap-4">
    <div class="field"><label>ช่อง STEP</label><div class="flex flex-wrap gap-2">${seg('', 'Step ปกติ (ช่อง 1 / ช่อง 2)')}${seg('stock', 'STEP STOCK')}</div>
      <p class="text-xs text-muted mt-1">${d.ch === 'stock' ? 'STOCK: คอม Margin 50% ของคงเหลือ สูงสุด 3,000 ต่อคัน · นับเป็นคัน STEP / Bonus · ซื้อสดก็อยู่ช่อง STOCK' : 'ใช้ช่อง 1 / ช่อง 2 ตามเงื่อนไขการขาย · ซื้อสด = ช่อง 1'}</p></div>
    <div class="grid sm:grid-cols-2 gap-3">${f('mgFin', 'Margin รถ ไฟแนนซ์ (บาท)', 'ว่าง = ตามตาราง')}${f('mgCash', 'Margin รถ ซื้อสด (บาท)', 'ว่าง = ตามตาราง')}</div>${spNote}
    ${d.ch === 'stock' ? `<div class="grid sm:grid-cols-3 gap-3">${f('fs', 'Fn % (ไฟแนนซ์)', 'เช่น 20')}${f('on_st', 'Ontop ไฟแนนซ์ (บาท)')}${f('on_cash', 'Ontop ซื้อสด (บาท)')}</div>`
      : `<div class="grid sm:grid-cols-3 gap-3">${f('on_s1', 'Ontop ช่อง 1 (บาท)')}${f('on_s2', 'Ontop ช่อง 2 (บาท)')}${f('on_cash', 'Ontop ซื้อสด (บาท)')}</div>`}
    <div class="field"><label for="csp-note">หมายเหตุ</label><input id="csp-note" data-modal="d.note" value="${esc(d.note || '')}" placeholder="เช่น RS แดงปีเก่า · Step ปกติ + Ontop"></div>
    <div class="flex flex-wrap justify-between gap-2"><div>${m.has ? `<button class="btn btn-ghost" data-act="csp-del">ลบค่าคอมพิเศษ</button>` : ''}</div>
      <div class="flex gap-2"><button class="btn btn-ghost" data-act="csp-cancel">ยกเลิก</button><button class="btn btn-red" data-act="csp-save">บันทึก</button></div></div>
  </div>`;
}
Object.assign(ACTIONS, {
  'csp-open'(el) {
    if (!commSpCan()) return;
    const vin = el.dataset.vin, v = S.vehicles.get(vin) || {}, r = v.comm_sp || {}, on = r.on || {}, D = derive(), c = carAny(vin, D) || carFull(vin, D) || {};
    const s = x => x === null || x === undefined ? '' : x;
    S.modal = { kind: 'commsp', vin, label: c.spec ? specLabel(c.spec).replace(/<[^>]+>/g, ' ') : '', has: !!v.comm_sp, sp: !!v.special,
      d: { ch: r.ch === 'stock' ? 'stock' : '', fs: s(r.fs), mgFin: s(r.mgFin), mgCash: s(r.mgCash), on_s1: s(on.s1), on_s2: s(on.s2), on_st: s(on.st), on_cash: s(on.cash), note: r.note || '' } };
    render();
  },
  'csp-ch'(el) { S.modal.d.ch = el.dataset.v; render(); },
  'csp-cancel'() { const vin = S.modal && S.modal.vin; S.modal = vin ? { kind: 'car', vin } : null; render(); },
  async 'csp-save'() {
    const m = S.modal, d = m.d, n = x => x === '' || x === null || x === undefined ? null : Number(x);
    const st = d.ch === 'stock';
    const rule = { ch: st ? 'stock' : '', fs: st ? n(d.fs) : null, mgFin: n(d.mgFin), mgCash: n(d.mgCash),
      on: st ? { s1: null, s2: null, st: n(d.on_st), cash: n(d.on_cash) } : { s1: n(d.on_s1), s2: n(d.on_s2), st: null, cash: n(d.on_cash) }, note: String(d.note || '').trim() || null };
    if (st && !(rule.fs > 0) && !(rule.fs === 0)) { toast('ใส่ Fn % ของช่อง STOCK (ไม่มีใส่ 0)', 'bad'); return; }
    const cur = S.vehicles.get(m.vin) || { added: null, removed: null, branch: null }, prev = cur.comm_sp || null;
    const txt = commSpText({ ...rule, on: rule.on });
    const next = { ...rule, ...actor(), hist: [...((prev && prev.hist) || []), { act: prev ? 'แก้ค่าคอมพิเศษรายคัน' : 'ตั้งค่าคอมพิเศษรายคัน', note: txt, ...actor() }].slice(-20) };
    if (await write('vehicles', m.vin, { ...cur, comm_sp: next, hist: [...(cur.hist || []), { k: 'comm_sp', old: prev, ...actor() }].slice(-40) })) { S.modal = { kind: 'car', vin: m.vin }; toast('บันทึกค่าคอมพิเศษแล้ว'); render(); }
  },
  async 'csp-del'() {
    const m = S.modal, cur = S.vehicles.get(m.vin); if (!cur || !cur.comm_sp) return;
    if (await write('vehicles', m.vin, { ...cur, comm_sp: null, hist: [...(cur.hist || []), { k: 'comm_sp', old: cur.comm_sp, ...actor() }].slice(-40) })) { S.modal = { kind: 'car', vin: m.vin }; toast('ลบค่าคอมพิเศษแล้ว'); render(); }
  }
});
