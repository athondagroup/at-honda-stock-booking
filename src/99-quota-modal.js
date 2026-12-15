// ---------- one Quota slot in a window (ขอ 26/10): opened from the lock lists; Only function declarations at the top level
const QUOTA_ST = { waiting: ['รอรถ', 'warn'], vin: ['ได้เลขตัวถังแล้ว รอรถถึง', 'warn'], arrived: ['รถถึงแล้ว', 'good'], sold: ['ขายแล้ว', 'ink'], cancel: ['ยกเลิกแล้ว', 'muted'] };
function quotaModal(m, D) {
  const q = D.quota.find(x => x.ref === m.ref);
  if (!q) return `<p>ไม่พบ Quota ${esc(m.ref)}</p><div class="flex justify-end mt-3"><button class="btn btn-ghost" data-act="close">ปิด</button></div>`;
  const row = (k, v) => v === null || v === undefined || v === '' ? '' : `<tr><td class="text-muted nowrap">${k}</td><td>${v}</td></tr>`;
  const ls = D.locks.filter(l => l.ref === q.ref || (q.vin && l.vin === q.vin));
  const st = QUOTA_ST[q.st] || [q.st || '–', 'neutral'], hideCust = isSales();
  return `<div class="flex items-start justify-between gap-3 mb-2"><div><h2 class="font-head text-xl font-semibold">Quota <span class="code">${esc(q.ref)}</span></h2>
    <div class="mt-1 flex flex-wrap gap-2">${chip(st[0], st[1])} ${chip(`${q.br || ''} ${BR[q.br]?.name || ''}`, 'neutral')} ${q.open ? chip('ว่าง ยังไม่มีใครจอง', 'good') : ''}</div></div>
    <button class="btn btn-ghost btn-sm" data-act="close">ปิด</button></div>
  <div class="grid md:grid-cols-2 gap-5"><table class="tbl text-sm"><tbody>
    ${row('รุ่น เกรด สี', specLabel(q.spec))}
    ${row('เดือนที่ส่ง', `${fmtM(q.m)}${q.week ? ' W' + q.week : ''}${q.qOrig && q.qfix && q.qfix.m ? ` <span class="text-xs text-muted">(เดิมตาม Quota: ${fmtM(q.qOrig.m)}${q.qOrig.week ? ' W' + q.qOrig.week : ''})</span>` : ''}`)}
    ${q.qfix && q.qfix.cancel ? row('ยกเลิกโควต้า', `<span style="color:var(--bad)">${esc(q.qfix.cancel.note || '')}</span> <span class="text-xs text-muted">${esc(q.qfix.cancel.role || '')} · ${fmtDT(q.qfix.cancel.at)}</span>`) : ''}
    ${row('จำนวน', q.qty ? `${q.qty} คัน` : '')}
    ${row('เลขตัวถัง', q.vin ? vinLink({ vin: q.vin }) : '')}
    ${row('ใบจอง', q.bk ? `<span class="code">${esc(q.bk)}</span>${q.booking && q.booking.cust && !hideCust ? ' · ' + esc(q.booking.cust) : ''}` : '')}
    ${row('ข้อความในชีต', q.vnote ? esc(q.vnote) : '')}
    </tbody></table>
    <div class="min-w-0"><h3 class="font-head font-semibold mb-2">ล็อก / คำขอ</h3>
      <div class="border border-line rounded-lg divide-y divide-line">${ls.map(l => lockRow(l, D, { compact: true })).join('') || '<div class="p-3 text-sm text-muted">ยังไม่มีคำขอล็อก</div>'}</div></div></div>
  ${qfixBox(q, m, D)}
  <div class="flex justify-end mt-4"><button class="btn btn-ghost" data-act="close">ปิด</button></div>`;
}
// 15/12: the branch manager / executive changes a quota's delivery month or cancels it (ids/qfix, per Ref; the Quota sheet is not written)
function qfixMap() { const d = S.ids.get('qfix'); return (d && d.fix) || {}; }
function qfixCan(q) { return !!q && perms().write && canApproveBr(q.br); }
function qfixMonths(m) { const [y, mo] = String(m || todayISO().slice(0, 7)).split('-').map(Number), out = []; for (let k = -3; k <= 6; k++) { const d = new Date(Date.UTC(y, mo - 1 + k, 1)); out.push(d.toISOString().slice(0, 7)); } return out; }
function qfixBox(q, m, D) {
  if (!qfixCan(q)) return '';
  const fx = q.qfix || {}, log = (fx.log || []).slice().reverse();
  const hist = log.length ? `<div class="text-xs text-muted mt-2">${log.map(h => `${fmtDT(h.at)} · ${esc(h.role || '')} · ${esc(h.act)}${h.note ? ' · ' + esc(h.note) : ''}`).join('<br>')}</div>` : '';
  if (fx.cancel) return `<section class="mt-4 p-3 rounded-lg border border-line"><h3 class="font-head font-semibold mb-1">แก้โควต้า</h3><p class="text-sm">โควต้านี้ยกเลิกแล้ว</p>
    ${m.qfAsk === 'restore' ? `<div class="flex flex-wrap gap-2 mt-2"><button class="btn btn-red btn-sm" data-act="qfix-restore" data-ref="${esc(q.ref)}">ยืนยันคืนโควต้า</button><button class="btn btn-ghost btn-sm" data-act="qfix-ask" data-k="">ไม่คืน</button></div>`
      : `<button class="btn btn-ghost btn-sm mt-2" data-act="qfix-ask" data-k="restore">คืนโควต้า</button>`}${hist}</section>`;
  const mo = m.qfM ?? q.m, wk = m.qfW ?? (q.week || ''), held = q.bk || q.booking || q.atb || q.lock || (q.temps || []).some(t => t.live);
  const ask = m.qfAsk;
  const monthPart = ask === 'month' ? `<div class="p-2 rounded text-sm mt-2" style="background:var(--warn-soft)">เปลี่ยนเดือนส่งจาก <b>${fmtM(q.m)}${q.week ? ' W' + q.week : ''}</b> เป็น <b>${fmtM(mo)}${wk ? ' W' + wk : ''}</b> ใช่ไหม?
      <div class="flex flex-wrap gap-2 mt-2"><button class="btn btn-red btn-sm" data-act="qfix-month" data-ref="${esc(q.ref)}">ยืนยันเปลี่ยนเดือน</button><button class="btn btn-ghost btn-sm" data-act="qfix-ask" data-k="">ยกเลิก</button></div></div>`
    : `<div class="flex flex-wrap items-end gap-2"><div class="field"><label for="qf-m">เดือนส่ง</label><select id="qf-m" data-modal="qfM">${qfixMonths(q.m).map(k => `<option value="${k}" ${k === mo ? 'selected' : ''}>${fmtM(k)}</option>`).join('')}</select></div>
      <div class="field"><label for="qf-w">สัปดาห์</label><select id="qf-w" data-modal="qfW"><option value="">–</option>${[1, 2, 3, 4, 5].map(w => `<option value="${w}" ${String(wk) === String(w) ? 'selected' : ''}>W${w}</option>`).join('')}</select></div>
      <button class="btn btn-dark btn-sm" data-act="qfix-ask" data-k="month" ${mo === q.m && String(wk) === String(q.week || '') ? 'disabled' : ''}>บันทึกเดือนใหม่</button></div>`;
  const cxPart = held ? '<p class="text-xs text-muted mt-3">ยกเลิกโควต้าไม่ได้: มีใบจองหรือล็อกอยู่ ปล่อยล็อก / เอาใบจองออกก่อน</p>'
    : ask === 'cancel' ? `<div class="p-2 rounded text-sm mt-3" style="background:var(--warn-soft)"><div class="field"><label for="qf-n">เหตุผลที่ยกเลิก (ต้องใส่)</label><input id="qf-n" data-modal="qfNote" value="${esc(m.qfNote || '')}"></div>
      <div class="flex flex-wrap gap-2 mt-2"><button class="btn btn-red btn-sm" data-act="qfix-cancel" data-ref="${esc(q.ref)}">ยืนยันยกเลิกโควต้า</button><button class="btn btn-ghost btn-sm" data-act="qfix-ask" data-k="">ไม่ยกเลิก</button></div></div>`
    : `<button class="btn btn-ghost btn-sm mt-3" style="color:var(--bad)" data-act="qfix-ask" data-k="cancel">ยกเลิกโควต้านี้</button>`;
  return `<section class="mt-4 p-3 rounded-lg border border-line"><h3 class="font-head font-semibold mb-2">แก้โควต้า <span class="text-xs text-muted font-normal">ผู้จัดการ / ผู้บริหาร · แก้ในเว็บ ไม่เขียนกลับชีต Quota</span></h3>${monthPart}${cxPart}${hist}</section>`;
}
async function qfixWrite(ref, fn, act, note) {
  let doc = S.ids.get('qfix') ? await claimFresh('ids', 'qfix', () => true) : { src: 'qfix', fix: {} };
  if (!doc) return false;
  doc.fix = doc.fix || {};
  const cur = doc.fix[ref] ? JSON.parse(JSON.stringify(doc.fix[ref])) : { log: [] };
  const next = fn(cur);
  next.log = [...(next.log || []), { act, note: note || '', ...actor() }].slice(-20); doc.fix[ref] = next;
  doc.src = 'qfix'; Object.assign(doc, actor());
  return write('ids', 'qfix', doc);
}
Object.assign(ACTIONS, {
  'qfix-ask'(el) { if (S.modal) { S.modal.qfAsk = el.dataset.k || ''; render(); } },
  async 'qfix-month'(el) {
    const D = derive(), q = D.quota.find(x => x.ref === el.dataset.ref), m = S.modal; if (!q || !qfixCan(q) || !m) return;
    const mo = m.qfM ?? q.m, wk = m.qfW ?? (q.week || ''), o = q.qOrig || { m: q.m, week: q.week };
    const back = mo === o.m && String(wk || '') === String(o.week || '');
    const ok = await qfixWrite(q.ref, x => { const y = { ...x }; if (back) { delete y.m; delete y.week; } else { y.m = mo; y.week = wk ? Number(wk) : null; } return y; }, 'เปลี่ยนเดือนส่ง', `${fmtM(q.m)}${q.week ? ' W' + q.week : ''} → ${fmtM(mo)}${wk ? ' W' + wk : ''}${back ? ' (กลับตาม Quota)' : ''}`);
    if (ok) { toast(`เปลี่ยนเดือนส่ง ${q.ref} เป็น ${fmtM(mo)}${wk ? ' W' + wk : ''} แล้ว`); delete m.qfAsk; delete m.qfM; delete m.qfW; render(); }
  },
  async 'qfix-cancel'(el) {
    const D = derive(), q = D.quota.find(x => x.ref === el.dataset.ref), m = S.modal; if (!q || !qfixCan(q) || !m) return;
    const note = String(m.qfNote || '').trim(); if (!note) { toast('ใส่เหตุผลก่อน', 'bad'); $('#qf-n')?.focus(); return; }
    if (q.bk || q.booking || q.atb || q.lock || (q.temps || []).some(t => t.live)) { toast('มีใบจองหรือล็อกอยู่ ยกเลิกไม่ได้', 'bad'); return; }
    const ok = await qfixWrite(q.ref, x => ({ ...x, cancel: { note, ...actor() } }), 'ยกเลิกโควต้า', note);
    if (ok) { toast(`ยกเลิกโควต้า ${q.ref} แล้ว`); delete m.qfAsk; delete m.qfNote; render(); }
  },
  async 'qfix-restore'(el) {
    const D = derive(), q = D.quota.find(x => x.ref === el.dataset.ref), m = S.modal; if (!q || !qfixCan(q)) return;
    const ok = await qfixWrite(q.ref, x => { const y = { ...x }; delete y.cancel; return y; }, 'คืนโควต้า', '');
    if (ok) { toast(`คืนโควต้า ${q.ref} แล้ว`); if (m) delete m.qfAsk; render(); }
  }
});
Object.assign(ACTIONS, { 'quota-open'(el) { S.modal = { kind: 'quota', ref: el.dataset.ref }; render(); } });
