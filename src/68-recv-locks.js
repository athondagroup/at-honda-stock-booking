// Only function declarations and ACTIONS here: the first render runs before this part of the file.
// ------------------------------------------------------------------ a received car takes over the locks of its Quota slot (ตกลง 13/10)
// Locks made on "Quota Ref" become locks of the VIN (the Ref stays on them). One car, one lock:
// first come first served — the lock approved first keeps the car and any other approved lock on it becomes the next in
// the queue (pending), with a note. Temporary locks follow the usual rule: a booking lock wins and the temp owner is alerted.
async function recvMoveLocks(vin, ref) {
  // 24/11: the one rule (qtDecide, 99-qtfollow.js): a sure Ref → VIN moves the lock as it is; anything unsure waits for the manager
  // ("ตรวจ: Quota → รถ" notice). No lock is put back in the queue automatically any more.
  if (!vin || !ref) return { moved: 0, queued: 0 };
  const D = derive(); let moved = 0, review = 0;
  for (const l of D.locks.filter(x => !x.vin && x.ref === ref)) { const d = qtDecide(l, D); if (d && d.move === vin) { if (await qtMove(l.id, vin, 'รับรถเข้า')) moved++; } else if (d && d.review) review++; }
  return { moved, queued: review };
}

// ---- removing a receive record entered by mistake (ตกลง 14/10): only one not confirmed yet (pending or ไม่ผ่าน).
// Records are never erased (history is kept); the record is marked removed and no longer shows anywhere.
function recvCanDelete(m) {
  const r = S.receipts.get(m.id); if (!r || r.hidden || r.status === 'confirmed') return false;
  const p = perms(); if (!p.write) return false;
  return (p.confirmReceive && branchOk(r.br)) || (r.by && r.by === S.me.id);
}
Object.assign(ACTIONS, {
  async 'recv-del'(el) {
    const id = el.dataset.id, r = S.receipts.get(id); if (!r || !recvCanDelete({ id })) return;
    if (!confirm('ลบรายการรับรถนี้? (ลงผิด ไม่เก็บเข้าระบบ)')) return;
    if (await write('receipts', id, { ...r, hidden: true, removed: { ...actor(), at: new Date().toISOString(), prev_status: r.status || null } })) { S.modal = null; toast('ลบรายการรับรถแล้ว'); render(); }
  }
});
