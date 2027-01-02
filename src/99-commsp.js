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
  if (!r && mgFin == null && mgCash == null) return null;   // a Stock พิเศษ car's fin / cash margin alone counts as a rule too
  const on = (r && r.on) || {};
  return { noCamp: !!(r && r.noCamp), ch: r && r.ch === 'stock' ? 'stock' : '', fs: r && n(r.fs) != null ? n(r.fs) : null, on: { s1: n(on.s1), s2: n(on.s2), st: n(on.st), cash: n(on.cash) }, mgFin, mgCash, note: (r && r.note) || '', rule: !!r };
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
  if (cs.noCamp) t.push('นอกแคมเปญเท่านั้น (ห้ามแคมเปญ Honda + สิทธิพิเศษ)');
  return t.join(' · ');
}
function commSpNoCamp(x) { const cs = x && x.vin ? commSp(x.vin) : null; return !!(cs && cs.noCamp); }
// the rule as form fields (d.csp_*): used in the Stock พิเศษ form (sp: margins are the special car's own fields) and in the rule modal
function commSpToForm(r) {
  r = r || {}; const on = r.on || {}, s = x => x === null || x === undefined ? '' : x;
  return { csp_ch: r.ch === 'stock' ? 'stock' : '', csp_fs: s(r.fs), csp_mgFin: s(r.mgFin), csp_mgCash: s(r.mgCash), csp_on_s1: s(on.s1), csp_on_s2: s(on.s2), csp_on_st: s(on.st), csp_on_cash: s(on.cash), csp_nc: !!r.noCamp, csp_note: r.note || '' };
}
function commSpFromForm(d, sp) {
  const n = x => x === '' || x === null || x === undefined ? null : Number(x), st = d.csp_ch === 'stock';
  const r = { ch: st ? 'stock' : '', fs: st ? n(d.csp_fs) : null, mgFin: sp ? null : n(d.csp_mgFin), mgCash: sp ? null : n(d.csp_mgCash), noCamp: !!d.csp_nc,
    on: st ? { s1: null, s2: null, st: n(d.csp_on_st), cash: n(d.csp_on_cash) } : { s1: n(d.csp_on_s1), s2: n(d.csp_on_s2), st: null, cash: n(d.csp_on_cash) }, note: String(d.csp_note || '').trim() || null };
  const empty = !st && !r.noCamp && r.mgFin == null && r.mgCash == null && Object.values(r.on).every(v => v == null) && !r.note;
  if (empty) return null;
  if (st && r.fs == null) return { err: 'ค่าคอมพิเศษ: ใส่ Fn % ของช่อง STOCK (ไม่มีใส่ 0)' };
  return r;
}
function commSpStamp(r, prev) { return { ...r, ...actor(), hist: [...((prev && prev.hist) || []), { act: prev ? 'แก้ค่าคอมพิเศษรายคัน' : 'ตั้งค่าคอมพิเศษรายคัน', note: commSpText({ ...r, on: r.on }), ...actor() }].slice(-20) }; }
function commSpFields(d, pre, sp) {
  const act = sp ? 'sp-set' : 'csp-set';
  const seg = (v, t) => `<button type="button" class="btn btn-sm ${d.csp_ch === v ? 'btn-dark' : 'btn-ghost'}" data-act="${act}" data-k="csp_ch" data-v="${v}">${t}</button>`;
  const f = (k, label, ph = '') => `<div class="field min-w-0"><label for="csp-${k}">${label}</label><input id="csp-${k}" type="number" inputmode="numeric" step="any" data-modal="${pre}csp_${k}" value="${esc(d['csp_' + k] ?? '')}" placeholder="${esc(ph)}" style="display:block;width:100%;min-width:0;box-sizing:border-box"></div>`;
  return `<div class="p-3 rounded-lg flex flex-col gap-3" style="border:2px solid var(--warn);background:var(--warn-soft)"><b class="text-sm">ค่าคอมพิเศษของคันนี้ <span class="text-xs text-muted font-normal">(ผู้บริหารตั้ง · ว่างทั้งหมด = ค่าคอมปกติ)</span></b>
    ${sp ? '<p class="text-xs text-muted">Margin ใช้ช่อง Margin ไฟแนนซ์ / ซื้อสด ด้านบน</p>' : `<div class="grid sm:grid-cols-2 gap-3">${f('mgFin', 'Margin รถ ไฟแนนซ์ (บาท)', 'ว่าง = ตามตาราง')}${f('mgCash', 'Margin รถ ซื้อสด (บาท)', 'ว่าง = ตามตาราง')}</div>`}
    <div class="field"><label>ช่อง STEP</label><div class="flex flex-wrap gap-2">${seg('', 'Step ปกติ (ช่อง 1 / ช่อง 2)')}${seg('stock', 'STEP STOCK')}</div>
      <p class="text-xs text-muted mt-1">${d.csp_ch === 'stock' ? 'STOCK: คอม Margin 50% ของคงเหลือ สูงสุด 3,000 ต่อคัน · นับเป็นคัน STEP / Bonus · ซื้อสดก็อยู่ช่อง STOCK' : 'ใช้ช่อง 1 / ช่อง 2 ตามเงื่อนไขการขาย · ซื้อสด = ช่อง 1'}</p></div>
    ${d.csp_ch === 'stock' ? `<div class="grid sm:grid-cols-3 gap-3">${f('fs', 'Fn % (ไฟแนนซ์)', 'เช่น 20')}${f('on_st', 'Ontop ไฟแนนซ์ (บาท)')}${f('on_cash', 'Ontop ซื้อสด (บาท)')}</div>`
      : `<div class="grid sm:grid-cols-3 gap-3">${f('on_s1', 'Ontop ช่อง 1 (บาท)')}${f('on_s2', 'Ontop ช่อง 2 (บาท)')}${f('on_cash', 'Ontop ซื้อสด (บาท)')}</div>`}
    <label class="flex items-start gap-2 text-sm"><input type="checkbox" class="w-5 h-5" data-modal="${pre}csp_nc" ${d.csp_nc ? 'checked' : ''}> <span><b>ใช้ได้เฉพาะดอกเบี้ยนอกแคมเปญ</b><br><span class="text-xs text-muted">ห้ามแคมเปญ Honda และสิทธิพิเศษ Gen to Gen / Local Native / Loyalty · เงื่อนไขการขายล็อก "ไม่ใช้แคมเปญ Honda"</span></span></label>
    <div class="field"><label for="csp-note">หมายเหตุค่าคอมพิเศษ</label><input id="csp-note" data-modal="${pre}csp_note" value="${esc(d.csp_note || '')}" placeholder="เช่น RS แดงปีเก่า · Step ปกติ + Ontop"></div></div>`;
}
// the box in the car window (everyone but sales sees it; the executive's button opens the form: Stock พิเศษ form for a special car)
function commSpBox(c) {
  if (isSales() || !c || !c.vin) return '';
  const cs = commSp(c.vin), can = commSpCan();
  if (!cs) return '';
  const sp = !!(S.vehicles.get(c.vin) || {}).special;
  return `<section class="mb-3 p-3 rounded-lg border" style="border-color:var(--warn);background:var(--warn-soft)">
    <div class="flex flex-wrap items-center gap-2"><b class="text-sm">ค่าคอมพิเศษรายคัน</b>${chip('มีเงื่อนไขพิเศษ', 'warn')}
      ${can ? `<button class="btn btn-ghost btn-sm ml-auto" data-act="${sp ? 'sp-open' : 'csp-open'}" data-vin="${esc(c.vin)}">แก้</button>` : ''}</div>
    <p class="text-sm mt-1">${esc(commSpText(cs))}</p>${cs.note ? `<p class="text-xs text-muted mt-1">${esc(cs.note)}</p>` : ''}<p class="text-xs text-muted mt-1">แก้ได้ที่แท็บ สต็อก → รถพิเศษ → ค่าคอมพิเศษรายคัน · ใบสรุปค่าคอมใส่ช่อง / Ontop / Fn % ให้เอง (ผจก. แก้ได้)</p>
  </section>`;
}
// the list under the "รถพิเศษ" tab: every car with a rule (Stock พิเศษ or normal stock) + add by VIN
function commSpList(D) {
  if (isSales()) return '';
  const rows = [...S.vehicles.entries()].filter(([vin]) => commSp(vin)).map(([vin, v]) => ({ vin, v, cs: commSp(vin), c: carAny(vin, D) || carFull(vin, D) || { vin } }));
  const can = commSpCan();
  return `<section class="mt-6"><div class="flex flex-wrap items-center justify-between gap-2 mb-2"><h3 class="font-head text-lg font-semibold">ค่าคอมพิเศษรายคัน <span class="text-sm text-muted font-normal">${rows.length} คัน</span></h3>
    ${can ? '<button class="btn btn-red btn-sm" data-act="csp-add">+ เพิ่มรถ (ใส่เลขตัวถัง)</button>' : ''}</div>
    <p class="text-xs text-muted mb-2">ใช้ได้ทั้งรถพิเศษและรถ Stock ปกติ · ใบสรุปค่าคอมใส่ช่อง / Ontop / Fn % ให้เอง · เงื่อนไขการขายใช้ Margin ของคันนี้</p>
    ${rows.length ? `<div class="bg-surface border border-line rounded-lg scroll-x"><table class="tbl"><thead><tr><th>หมายเลขตัวถัง</th><th>รุ่น / เกรด / สี</th><th>ประเภท</th><th>เงื่อนไขค่าคอม</th><th>แคมเปญ</th><th></th></tr></thead><tbody>
      ${rows.map(({ vin, v, cs, c }) => `<tr><td class="nowrap">${c.spec ? vinLink(c) : `<span class="code">${esc(vin)}</span>`}${c.br ? ` <b class="text-xs">${esc(c.br)}</b>` : ''}</td><td class="nowrap">${c.spec ? specLabel(c.spec) : ''}</td>
        <td class="nowrap">${v.special ? chip('รถพิเศษ · ' + spReasonText(v.special), 'warn') : chip('Stock ปกติ', 'neutral')}</td>
        <td class="text-sm" style="min-width:16rem">${esc(commSpText({ ...cs, noCamp: false }))}${cs.note ? `<div class="text-xs text-muted">${esc(cs.note)}</div>` : ''}</td>
        <td class="nowrap text-sm">${cs.noCamp ? '<b style="color:var(--bad)">นอกแคมเปญเท่านั้น</b><div class="text-xs text-muted">ห้ามแคมเปญ Honda + สิทธิพิเศษ</div>' : 'ปกติ'}</td>
        <td>${can ? `<button class="btn btn-ghost btn-sm" data-act="${v.special ? 'sp-open' : 'csp-open'}" data-vin="${esc(vin)}">แก้</button>` : ''}</td></tr>`).join('')}</tbody></table></div>`
      : `<div class="bg-surface border border-line rounded-lg p-4 text-sm text-muted">ยังไม่มีรถที่ตั้งค่าคอมพิเศษ</div>`}</section>`;
}
function commSpModal(m) {
  const d = m.d;
  return `<div class="flex items-start justify-between gap-3 mb-1"><h2 class="font-head text-xl font-semibold">ค่าคอมพิเศษรายคัน</h2><button class="btn btn-ghost btn-sm" data-act="close">ปิด</button></div>
  ${m.add ? `<div class="field mb-3"><label for="csp-vin" class="req">เลขตัวถัง (VIN)</label><input id="csp-vin" data-modal="vin" value="${esc(m.vin || '')}" placeholder="เช่น MRHRV5896TT101134" autocomplete="off" style="text-transform:uppercase"></div>`
    : `<p class="text-sm mb-3"><span class="code font-medium">${esc(m.vin)}</span> ${esc(m.label || '')}</p>`}
  <div class="flex flex-col gap-4">${commSpFields(d, 'd.', false)}
    <div class="flex flex-wrap justify-between gap-2"><div>${m.has ? `<button class="btn btn-ghost" data-act="csp-del">ลบค่าคอมพิเศษ</button>` : ''}</div>
      <div class="flex gap-2"><button class="btn btn-ghost" data-act="csp-cancel">ยกเลิก</button><button class="btn btn-red" data-act="csp-save">บันทึก</button></div></div>
  </div>`;
}
Object.assign(ACTIONS, {
  'csp-open'(el) {
    if (!commSpCan()) return;
    const vin = el.dataset.vin, v = S.vehicles.get(vin) || {}, D = derive(), c = carAny(vin, D) || carFull(vin, D) || {};
    if (v.special) { ACTIONS['sp-open'](el); return; }
    S.modal = { kind: 'commsp', vin, label: c.spec ? specLabel(c.spec).replace(/<[^>]+>/g, ' ') : '', has: !!v.comm_sp, d: commSpToForm(v.comm_sp), back: S.modal && S.modal.kind === 'car' };
    render();
  },
  'csp-add'() { if (!commSpCan()) return; S.modal = { kind: 'commsp', add: true, vin: '', d: commSpToForm(null) }; render(); },
  'csp-set'(el) { S.modal.d[el.dataset.k] = el.dataset.v; render(); },
  'csp-cancel'() { const m = S.modal; S.modal = m && m.back && m.vin ? { kind: 'car', vin: m.vin } : null; render(); },
  async 'csp-save'() {
    const m = S.modal, vin = String(m.vin || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{17}$/.test(vin)) { toast('ใส่เลขตัวถัง 17 หลัก', 'bad'); return; }
    const D = derive(); if (m.add && !(carAny(vin, D) || carFull(vin, D))) { toast('ไม่พบรถเลขตัวถังนี้ในระบบ', 'bad'); return; }
    const cur0 = S.vehicles.get(vin);
    if (m.add && cur0 && cur0.special) { S.modal = null; ACTIONS['sp-open']({ dataset: { vin } }); return; }
    const r = commSpFromForm(m.d, false); if (r && r.err) { toast(r.err, 'bad'); return; }
    if (!r) { toast('ยังไม่ได้ใส่เงื่อนไข', 'bad'); return; }
    const cur = cur0 || { added: null, removed: null, branch: null }, prev = cur.comm_sp || null;
    if (await write('vehicles', vin, { ...cur, comm_sp: commSpStamp(r, prev), hist: [...(cur.hist || []), { k: 'comm_sp', old: prev, ...actor() }].slice(-40) })) { S.modal = m.back ? { kind: 'car', vin } : null; toast('บันทึกค่าคอมพิเศษแล้ว'); render(); }
  },
  async 'csp-del'() {
    const m = S.modal, cur = S.vehicles.get(m.vin); if (!cur || !cur.comm_sp) return;
    if (await write('vehicles', m.vin, { ...cur, comm_sp: null, hist: [...(cur.hist || []), { k: 'comm_sp', old: cur.comm_sp, ...actor() }].slice(-40) })) { S.modal = m.back ? { kind: 'car', vin: m.vin } : null; toast('ลบค่าคอมพิเศษแล้ว'); render(); }
  }
});
