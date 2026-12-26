// ------------------------------------------------------------------ derived model
const LOCK_DAYS_BY = { booking: 15, temp: 7, dealer: 15 };
const UNDO_HOURS = 24;          // a mis-pressed lock action can be reversed for this long
const FIN_GRACE = 1;          // days after the 15th day before a finance lock goes to the manager
const MGR_GRACE = 1;          // days after a 15-day lock ends that the manager has to extend it; then the queue is released
const AT_TO_IDS_DAYS = 3;     // AT form not in IDS this many days after booking → alert
const MGR_BR = { aum: MGR_OF.aum, nuch: MGR_OF.nuch, exec: BRS };
// "บริษัท เอที ฮอนด้า ออโตโมบิล (สามพราน) จำกัด" → SPH; anything else → null
function atBranchOf(name) {
  const t = String(name || '').replace(/\s+/g, ' ');
  if (!/เอที ?ฮอนด้า/.test(t)) return null;
  const w = [['ภาษีเจริญ', 'PSC'], ['เอกชัย', 'ATE'], ['บางบอน', 'ATE'], ['สามพราน', 'SPH'], ['กำแพงแสน', 'KPA']].find(([k]) => t.includes(k));
  return w ? w[1] : null;
}
// ติดจอง = allocated (web or IDS), invoiced / sold with a customer · ล็อก = a queue lock not allocated yet (9/11)
function specCat(st) { return st === 'free' ? 'free' : st === 'company' ? 'company' : ['locked', 'pending', 'noted', 'temp'].includes(st) ? 'lock' : 'held'; }
function carStatus(c, inv, bkByVin) {
  if (inv && !inv.company) return inv.ddate ? 'delivered' : 'invoiced';
  if (c.company) return 'company';
  if (c.sold) return 'sold';
  const bv = bkByVin.get(c.vin);
  if (c.bkno || (bv && (!c.fromBr || !bv.br || bv.br === c.br))) return 'booked';
  if (c.bknote) return 'noted';
  return 'free';
}
const FLOW = ['booked', 'fin', 'assign', 'po', 'down', 'delivered', 'confirmed'];
const FLOW_LABEL = { booked: 'จอง (เลขที่ใบเสร็จมัดจำ)', fin: 'ไฟแนนซ์ผ่าน', assign: 'จัดสรรรถ', po: 'ใบสั่งแต่งรถ', down: 'ชำระดาวน์ / ชำระครบ (หลังแต่งรถ)', delivered: 'ส่งมอบ (ป้ายแดง + ประกัน)', confirmed: 'ผู้จัดการยืนยัน' };
const isCash = r => r.purchase === 'ซื้อสด';
function flowOf(a, today) {
  const f = a.rec.flow || {}, m = a.match;
  const done = {
    booked: !!String(a.rec.receipt_no || '').trim(),
    fin: isCash(a.rec) || !!(f.fin && f.fin.ok),
    // IDS allocating a car to this booking (VIN in Stock / DL) counts as the allocation, so nobody presses it twice
    assign: !!(f.assign && f.assign.vin) || !!(m && m.vin) || !!a.logVin,
    po: !!(f.po && f.po.at),
    down: payDone(a),
    delivered: !!(f.delivered && f.delivered.date && (f.delivered.plate || f.delivered.src === 'IDS')),
    confirmed: !!(f.confirm && f.confirm.at)
  };
  const idsDate = (m && m.ddate) || null;
  const idsDelivered = !!(idsDate || a.rec.delivered_flag);
  const monthStart = today.slice(0, 8) + '01';
  // delivered before this month according to IDS / the old form: history, nothing left to do here
  const history = idsDelivered && !done.delivered && !(idsDate && idsDate >= monthStart);
  let stage = 'booked';
  for (const k of FLOW) if (done[k]) stage = k;
  if (idsDelivered && FLOW.indexOf(stage) < FLOW.indexOf('delivered') && history) stage = 'delivered';
  // IDS shows delivered this month but the sales has not updated AT yet: only the delivery step is left
  const lateUpdate = idsDelivered && !done.delivered && !history;
  // delivered in the IDS file this month: the delivery counts; the red plate and insurer can be added later
  // the sales may skip the PO for now (24/10): the flow moves on, the PO stays missing until made (before delivery)
  const poSkip = !done.po && !!(f.po_skip && f.po_skip.at);
  // 19/11: no waiting for the manager after the delivery (the confirmation for commission stays optional)
  const next = history ? null : lateUpdate ? null : (FLOW.find(k => !done[k] && k !== 'confirmed' && !(k === 'po' && poSkip)) || null);
  return { done, stage, next, poSkip, idsDelivered, history, lateUpdate, deliveredDate: (f.delivered && f.delivered.date) || idsDate || a.rec.delivered_date || null };
}
const r0 = a => a.rec || {};
const sameName = (x, y) => norm(x) === norm(y);
// IDS keyed the booking under another sales ID (a borrowed or old ID): the AT sales confirms once that the case is theirs
function ownerCheckOf(a) {
  if (a.cancelled || a.demo || !a.match || a.match.status === 'possible' && !a.match.manual) return null;
  if (!a.idsSales || !a.sales || sameName(a.idsSales, a.sales)) return null;
  const oc = a.rec.owner_confirm, od = a.rec.owner_dispute;
  if (oc && sameName(oc.ids_name, a.idsSales)) return 'confirmed';
  if (a.done) return 'auto';
  if (od && sameName(od.ids_name, a.idsSales)) return 'disputed';
  return 'pending';
}
let deriveCache = null;
function derive() {
  const key = `${S.dataV}|${S.idsV}|${todayISO()}`;
  if (deriveCache && deriveCache.key === key) return deriveCache.D;
  const D = deriveNow(key);
  deriveCache = { key, D };
  return D;
}
function deriveNow(key) {
  const today = todayISO(), X0 = idsData(), rpFile = (S.ref.get('honda_rpt') || {}).v || {};
  const X1 = Object.keys(rpFile).length ? { ...X0, inv: X0.inv.map(i => invByFile(i, rpFile)) } : X0;   // invoice month = the month of Honda's campaign file (2/11)
  // 15/12: the seller typed in the web for an IDS booking number (ids/bkfix) also replaces the seller on its invoice (DL):
  // a car sold with no AT form counts for the real seller, not the admin who keyed it in IDS
  const fxm = typeof idsFixMap === 'function' ? idsFixMap() : {}, fxS = i => { const f = i && i.no && fxm[String(i.no)]; return f && f.set && f.set.sales && f.set.sales !== i.sales ? f.set.sales : null; };
  const X = X1.inv.some(fxS) ? { ...X1, inv: X1.inv.map(i => { const v = fxS(i); return v ? { ...i, salesIds: i.sales, sales: v } : i; }) } : X1;
  const invByVin = new Map();
  // latest invoice per car; on the same date the sale to a customer wins over the sale between AT Honda branches
  // (PSC sells to SPH on 31/03 and SPH sells to the customer the same day: the car is SPH's customer's)
  // a DL row with no invoice date counts on its delivery date (11/11: the customer invoice must not lose to an older transfer invoice)
  X.inv.forEach(i => { const p = invByVin.get(i.vin), a = i.idate || i.ddate || '', b = p ? p.idate || p.ddate || '' : '';
    if (!p || a > b || (a === b && p.company && !i.company) || (a === b && !!p.company === !!i.company && !p.ddate && i.ddate)) invByVin.set(i.vin, i); });

  // IDS bookings
  // web changes to IDS bookings (ids/bkfix) go on top of each upload
  // an invoice / delivery (DL) that carries this booking's number: the car is already IDS-allocated and sold, even if the
  // booking file is older and still shows no frame number (so it must not sit in the "รอรถ" queue)
  const invByNo = new Map();
  X.inv.forEach(i => { if (i.no && i.vin && !i.company) invByNo.set(String(i.no), i); });
  // IDS updates never make a booking vanish (ตกลง 10/11): an IDS booking a later Booking file lacks, with no web form and
  // no invoice, stays as "ไม่อยู่ในไฟล์ IDS ล่าสุด" (not in the queue) until the manager answers; "ยังจองอยู่" puts it back in the queue
  const goneBk = []; { const last = new Map();
    for (const [uid, u] of S.uploads) {
      if (u.src !== 'booking' || !Array.isArray(u.out) || !u.at || daysBetween(String(u.at).slice(0, 10), today) > 60) continue;
      for (const x of u.out) if (x.no) { const p = last.get(String(x.no)); if (!p || String(p.u.at) < String(u.at)) last.set(String(x.no), { u, x }); }
    }
    const have = new Set(X.bookings.map(b => String(b.no)));
    for (const [no, { u, x }] of last) {
      if (have.has(no) || x.atId || invByNo.has(no) || !(x.flag || x.why === 'ไม่มีใบจองในเว็บ' || (x.res && x.res.still))) continue;
      if (x.res && !x.res.still) continue;
      if (!(x.res && x.res.still) && typeof bkOutWebCx === 'function' && bkOutWebCx({ ...x, atId: null }, u.br)) continue;   // the web booking of that customer is cancelled (12/11)
      const [m, g, c] = String(x.spec || '||').split('|');
      goneBk.push({ br: u.br, no, date: x.date || null, model: m || null, grade: g || null, color: c || null, sales: x.sales || null, cust: x.cust || null, ids: null, vin: null, ref: null, ws: null, gone: !(x.res && x.res.still), goneAt: u.at });
    } }
  const idsB = [...X.bookings, ...goneBk].map(idsFixApply).map(b => {
    const iv = !b.vin && b.ids !== CANCEL ? invByNo.get(String(b.no)) : null;
    if (iv) b = { ...b, vin: iv.vin };
    // model / grade / colour empty in IDS (no MTO) but the frame number is known: offer what Stock or DL says (needs a confirm click)
    let vs = null;
    if ((!b.model || !b.grade) && !(b.fix && b.fix.set && b.fix.set.model)) {
      const sm = vinSpecMap(X), src = (b.vin && sm.get(b.vin)) || sm.get('no:' + b.no) || (iv && iv.model && iv.grade ? iv : null);
      if (src) vs = { model: src.model, grade: src.grade, color: src.color || b.color || null, vin: b.vin || src.vin || null };
    }
    return {
      ...b, vinSugg: vs, key: 'ids:' + b.no, src: 'IDS', spec: specKey(b.model, b.grade, b.color),
      match: b.match || (b.ids === CANCEL ? 'cancel' : b.vin ? 'car' : (b.ref || b.ws) ? 'quota' : 'waiting')
    };
  });
  const bkByVin = new Map(), bkByNo = new Map();
  idsB.forEach(b => { if (b.match !== 'cancel' && b.vin) bkByVin.set(b.vin, b); bkByNo.set(b.no, b); });

  // cars: IDS stock + cars received here, minus removed, with transfers applied
  const cars = new Map();
  // a car invoiced to another AT Honda branch has moved there: it is that branch's stock from now on
  // (the old branch's file may still list it). If the new branch's file has it too, its own row is used.
  const stockBrs = new Map(); X.cars.forEach(c => { if (!stockBrs.has(c.vin)) stockBrs.set(c.vin, new Set()); stockBrs.get(c.vin).add(c.br); });
  // the booking / customer / seller / Advance a car gets from IDS + the invoice: every car row, also one gone from the Stock file (20/11)
  function carEnrich(car) {
    // invoiced but not handed over (advance invoice, ตกลง 22/10): what the branch said about it
    const inv0 = invByVin.get(car.vin), adv = ['invoiced', 'sold'].includes(car.st) && !(inv0 && (inv0.company || inv0.ddate)) ? advOf(car.vin, inv0) : null;
    if (adv) {
      car.advance = { ...adv, cust: (inv0 && inv0.cust) || car.cust || null };
      if (adv.kind === 'fake') { car.advFake = true; car.st = 'free'; car.advCust = car.advance.cust; car.advBk = car.bkno || car.bk || null; car.cust = null; car.bkno = null; car.bk = null; }
    }
    let b = car.advFake ? null : bkByVin.get(car.vin) || ((car.bkno || car.bk) ? bkByNo.get(car.bkno || car.bk) : null);
    if (b && car.fromBr && b.br && b.br !== car.br) b = null;
    car.bk = car.bk || car.bkno || b?.no || null;
    car.cust = car.cust || b?.cust || null;
    // once invoiced, IDS drops the booking from its Booking report: the seller then comes from the invoice (DL) (9/11)
    car.sales = b?.sales || (!car.advFake && inv0 && !inv0.company && inv0.sales) || null;
  }
  X.cars.forEach(c0 => {
    const to = c0.company ? atBranchOf(c0.cust) : null;
    let c = c0;
    if (to && to !== c0.br) {
      if (stockBrs.get(c0.vin).has(to)) return;
      c = { ...c0, br: to, fromBr: c0.br, company: false, sold: false, bkno: null, bknote: null, cust: null, note: [c0.note, `โอนจาก ${c0.br}`].filter(Boolean).join(' · ') };
    }
    const car = { ...c, src: 'IDS', prodIds: c.prod || null };
    if (!car.st) car.st = carStatus(car, invByVin.get(car.vin), bkByVin);
    carEnrich(car);
    cars.set(car.vin, car);
  });
  const removed = [];
  for (const [vin, o] of S.vehicles) {
    const car0 = cars.get(vin);
    // 24/11: a received car gets its IDS allocation / invoice like a stock row (IDS Booking can list the car before the Stock file does)
    if (o.added && !car0) { const rc = { ...o.added, vin, src: 'รับเข้าในระบบนี้ รอไฟล์ IDS' }; rc.st = carStatus(rc, invByVin.get(vin), bkByVin) || 'free'; carEnrich(rc); cars.set(vin, rc); }
    // pulled back into stock as a special car (company Advance / Demon / returned by the customer): IDS no longer lists it
    else if (o.special && !car0 && !o.removed) { const i = invByVin.get(vin) || {}, sp = o.special, e = (!i.model && typeof carlogAll === 'function' && (carlogAll().get(vin) || {}).e) || {};
      cars.set(vin, { vin, br: sp.br || i.br || e.br, model: i.model || e.m, grade: i.grade || e.g, color: i.color || e.c, st: spStatus(sp), src: 'ดึงกลับเข้า Stock พิเศษ (ไม่อยู่ในไฟล์ Stock IDS)', special: sp, fromInv: false }); }
    // keyed as sold/moved to this branch from another branch's Stock upload: it is this branch's stock until its own IDS file lists the car
    else if (o.moved && !car0 && !o.removed) { const [m, g, c] = String(o.moved.spec || '').split('|'), q = v => (v && v !== '?' ? v : null);
      // 15/12: IDS Booking / the invoice of the new branch can list the car before its Stock file does: allocated, not free
      const mc = { vin, br: o.moved.to, fromBr: o.moved.from, model: q(m), grade: q(g), color: q(c), st: 'free', note: `โอนจาก ${o.moved.from}`, src: `ย้ายมาจาก ${o.moved.from} รอไฟล์ Stock สาขา ${o.moved.to}` };
      mc.st = carStatus(mc, invByVin.get(vin), bkByVin) || 'free'; carEnrich(mc); cars.set(vin, mc); }
    // an Advance invoice with no real customer (the car is free to sell): IDS drops invoiced cars from its Stock file, the car stays
    // here as a free Advance car while its invoice is not handed over (10/11)
    else if (o.advance && o.advance.kind === 'fake' && !car0 && !o.removed && !o.special) { const i = invByVin.get(vin), ad = i && !i.ddate && !i.company ? advOf(vin, i) : null;
      if (ad) cars.set(vin, { vin, br: ad.br || i.br, model: i.model, grade: i.grade, color: i.color, st: 'free', advFake: true, advance: { ...ad, cust: i.cust || null }, advCust: i.cust || null, cust: null, bk: null, bkno: null,
        src: 'Advance · ออกใบกำกับไว้ก่อน (ไม่อยู่ในไฟล์ Stock IDS)', fromAdv: true }); }
    else if (o.added && car0) car0.received = o.added;
    const car = cars.get(vin);
    if (!car) continue;
    if (o.branch) car.br = o.branch;
    car.xfer = o.xfer || null;
    if (o.special) { car.special = o.special; if (car0 && ['company', 'free'].includes(car.st)) car.st = spStatus(o.special); }
    // production date keyed here (from the label on the car), kept even after IDS later has its own value
    car.prodKey = (o.prod_info && o.prod_info.date) || (o.added && o.added.prod) || null;
    car.prodInfo = o.prod_info || null;
    if (o.removed) { removed.push({ ...car, removed: o.removed }); cars.delete(vin); }
  }
  // IDS updates only change a car's status, they never make it vanish (ตกลง 10/11): a car an earlier Stock file had and a later
  // one lacks stays. Invoiced, not handed over = stays as invoiced; no invoice, no move, no removal, nobody answered "where did it go"
  // = stays as "รอตรวจ" (not free, cannot be locked) until the admin / manager answers (the answer on the upload, as before).
  { const lastOut = new Map();
    for (const [uid, u0] of S.uploads) { const u = { ...u0, id: uid };
      if (u.src !== 'stock' || !Array.isArray(u.out) || !u.at || daysBetween(String(u.at).slice(0, 10), today) > 60) continue;
      for (const x of u.out) { const p = lastOut.get(x.vin); if (!p || String(p.u.at) < String(u.at)) lastOut.set(x.vin, { u, x }); }
    }
    for (const [vin, { u, x }] of lastOut) {
      if (cars.has(vin) || x.res) continue;
      const o = S.vehicles.get(vin) || {};
      if (o.removed || o.moved || o.special) continue;
      const i = invByVin.get(vin), ab = [...S.bookings.values()].find(r => r && r.status !== 'cancelled' && !r.demo && r.flow && r.flow.assign && r.flow.assign.vin === vin);
      let st = null;
      if (i && !i.other && !i.ddate) st = 'invoiced';
      else if (!i && !ab && x.flag) st = 'review';
      if (!st) continue;
      const [m, g, c] = String(x.spec || '||').split('|');
      // 20/11: everything known about the frame number stays (the car log keeps the last Stock row: production date, year, IDS allocation)
      const e = (typeof carlogAll === 'function' && (carlogAll().get(vin) || {}).e) || {}, al = Array.isArray(e.al) && e.al.length ? e.al[e.al.length - 1] : null;
      const no = x.bk || (i && !i.company && i.no) || (bkByVin.get(vin) || {}).no || (al && al.no) || null;
      cars.set(vin, { vin, br: u.br, model: m || e.m || null, grade: g || e.g || null, color: c || e.c || null, year: e.y || null, st, prod: x.p || e.p || null, prodIds: x.p || e.p || null, bkno: no, bk: no, cust: st === 'invoiced' ? (i.cust || x.cust || (al && al.cust) || null) : x.cust || (al && al.cust) || null,
        gone: { at: u.at, asof: u.asof || null, upload: u.id || null }, src: st === 'review' ? 'ไม่อยู่ในไฟล์ IDS ล่าสุด · รอตรวจ' : 'ออกใบกำกับแล้ว · ไม่อยู่ในไฟล์ Stock IDS ล่าสุด' });
      // 22/12: a production date keyed on such a car (from the label) counts too (the keyed dates were applied before these cars were added)
      { const cc = cars.get(vin); cc.prodKey = (o.prod_info && o.prod_info.date) || (o.added && o.added.prod) || null; cc.prodInfo = o.prod_info || null; }
      carEnrich(cars.get(vin));
    } }
  // a car invoiced by a branch is that branch's car (ตกลง 11/11): moved there automatically, the old branch kept as "โอนจาก"
  for (const car of cars.values()) {
    const i = invByVin.get(car.vin);
    if (!i || i.company || i.other || car.special || !BRS.includes(i.br) || i.br === car.br) continue;
    car.invMoved = { from: car.br, to: i.br, idate: i.idate || null }; car.fromBr = car.fromBr || car.br; car.br = i.br;
  }
  // IDS is the reference; the keyed date is used only while IDS has none. Car age counts from the production date.
  for (const car of cars.values()) {
    car.prodIds = car.src === 'IDS' || car.gone ? car.prodIds || null : null;
    car.prodKey = car.prodKey || null;
    car.prod = car.prodIds || car.prodKey || null;
    car.prodSrc = car.prodIds ? 'IDS' : car.prodKey ? 'key' : null;
    car.prodDiff = !!(car.prodIds && car.prodKey && car.prodIds !== car.prodKey);
  }
  // invoiced and handed over (DL has a delivery date): the car has left, so it is no longer stock.
  // Company cars invoiced to AT Honda itself stay (they are still at the branch).
  const deliveredOut = [];
  for (const [vin, car] of cars) { const i = invByVin.get(vin); if (i && !i.company && i.ddate && !car.special) { deliveredOut.push({ ...car, inv: i }); cars.delete(vin); } }

  // AT Honda bookings: the reference for who owns the customer
  const at = [];
  for (const [id, r] of S.bookings) {
    at.push({
      key: 'app:' + id, id, src: 'AT', rec: r, no: r.booking_no || null, date: r.booking_date, br: r.br, sales: salesCanon(r.sales),
      cust: r.customer, model: r.model, grade: r.grade, color: r.color, spec: specKey(r.model, r.grade, r.color),
      deposit: (Number(r.deposit) || 0) + (r.deposit_from ? Number(r.deposit_from.amount) || 0 : 0), slip: (r.slip_imgs || []).length > 0 || r.slip === true || !!r.doc_url || !!r.deposit_from,
      cancelled: r.status === 'cancelled', demo: (!!r.demo && !demoSaleRec(r)) || !!r.hidden, demoCar: demoSaleRec(r), created_at: r.created_at,
      // a model change approved later puts the booking at the back of the queue
      qdate: r.queue_date || r.booking_date
    });
  }
  const M = matchForms(at, idsB, [...cars.values()], X.inv);
  const idsByKey = new Map(idsB.map(b => [b.key, b]));
  for (const [k, a] of M.idsCx) a.idsLeftKey = k;
  for (const [k, a] of M.idsGone || []) a.idsGoneKey = k;
  for (const a of at) {
    a.match = M.result.get(a.key) || null;
    a.near = M.near.get(a.key) || null;
    a.dupAsk = M.dupAsk.get(a.key) || null;
    a.idsLeft = a.idsLeftKey ? idsByKey.get(a.idsLeftKey) || null : null;
    a.idsGone = a.idsGoneKey ? idsByKey.get(a.idsGoneKey) || null : null;   // cancelled here and already 'waiting to be cancelled' in IDS
    const bk = a.match && a.match.recs.find(r => r.kind === 'booking');
    a.ids = bk ? idsByKey.get(bk.key) : null;
    // matched to an IDS booking whose name is spelt differently: IDS is the reference, the form's spelling is kept beside it
    if (a.ids && a.ids.cust && normName(a.ids.cust) !== normName(a.cust)) { a.custForm = a.cust; a.cust = a.ids.cust; }
    // 4/12: the same once the IDS booking left the file (delivered): the stock / DL record it is matched to names the buyer
    // (e.g. the buyer changed from บุญรอด to สมศรี and the form was paired by hand with สมศรี's IDS booking)
    else if (!a.ids && a.match && a.match.status === 'matched') {
      const r = a.match.recs.find(x => x.kind === 'dl' && x.name) || a.match.recs.find(x => x.kind === 'stock' && x.name);
      if (r && normName(r.name) !== normName(a.cust)) { a.custForm = a.cust; a.cust = r.name; }
    }
    // 5/12: the name in IDS is another person (the buyer changed) → "เปลี่ยนชื่อผู้จอง"; the same name spelled differently → a grey note
    if (a.custForm) a.custRen = nameSpellOnly(a.custForm, a.cust) ? 'spell' : 'rename';
    if (!a.no && a.match) a.no = a.match.no;
    a.idsSales = a.match ? a.match.idsSales : a.idsLeft ? a.idsLeft.sales || null : a.idsGone ? a.idsGone.sales || null : null;
    // IDS is the reference for model / grade / colour; the booking keeps its place in the queue and nobody retypes it.
    // Any difference in model / grade / colour is shown side by side for a person to confirm first (still in progress);
    // delivered bookings take the IDS values straight away.
    const mm = a.match;
    const ic = mm && mm.idsColor ? String(mm.idsColor).toUpperCase() : (a.color || '');
    a.specDiff = !!(mm && mm.idsModel && mm.idsGrade && (mm.idsModel !== a.model || mm.idsGrade !== a.grade || ic !== String(a.color || '').toUpperCase()));
    // 9/12: the sales keyed IDS wrong: the booking keeps the form's model / grade / colour (the car locked for it) and asks for IDS to be
    // fixed, while IDS still shows the values reported wrong; once IDS matches (or shows something else) the note no longer applies
    const iw = a.rec && a.rec.ids_wrong;
    a.idsWrong = iw && iw.ids && mm && a.specDiff && iw.ids.model === mm.idsModel && iw.ids.grade === mm.idsGrade && String(iw.ids.color || '').toUpperCase() === ic ? iw : null;
    const stillOpen = !a.cancelled && !a.demo && !(a.flow0 = flowOf(a, today)).history && !(a.flow0.done.delivered || a.flow0.lateUpdate);
    if (mm && a.specDiff && !a.idsWrong && (mm.manual || (!stillOpen && mm.status === 'matched'))) {
      a.atSpec = { model: a.model, grade: a.grade, color: a.color };
      a.model = mm.idsModel; a.grade = mm.idsGrade; a.color = ic;
      a.spec = specKey(a.model, a.grade, a.color);
      a.specFromIds = true;
    }
    a.flow = flowOf(a, today);
    a.done = a.flow.history || a.flow.done.delivered || a.flow.lateUpdate;
    a.active = !a.cancelled && !a.demo && !a.done;
    a.ageDays = a.date ? daysBetween(a.date, today) : null;
    // same customer name but a different model in IDS: a person confirms it is the same deal, or a second car
    a.matchAsk = !!(a.match && !a.match.manual && a.active && !a.idsWrong && (a.match.status === 'possible' || a.specDiff));
    a.ownerCheck = ownerCheckOf(a);
    a.change = r0(a).change && r0(a).change.status === 'pending' ? r0(a).change : null;
    a.multi = r0(a).multi || null;
    // cross-branch: commission follows the sales who owns the case, sales volume goes to the branch that delivers
    a.salesBr = salesBranch(a.sales);
    const dlRec = a.match && a.match.recs.find(x => x.kind === 'dl');
    // the invoice (DL) branch once delivered, otherwise the branch on the booking; a car moved in from another branch's stock does not change it
    a.xfer = r0(a).xfer || null;
    a.delivBr = (dlRec && dlRec.br) || (a.xfer && a.xfer.to) || a.br;
    a.cross = !!(a.salesBr && a.delivBr && a.salesBr !== a.delivBr);
  }
  // two live AT bookings with the same customer and the same model / grade / colour: a duplicate to check (or a real second car)
  { const live = at.filter(x => !x.cancelled && !x.demo && !x.done), byK = new Map();
    for (const x of live) { const k = nameKey(x.cust).n + '|' + (x.spec || ''); (byK.get(k) || byK.set(k, []).get(k)).push(x); }
    for (const g of byK.values()) if (g.length > 1) for (const x of g) {
      const no = new Set(x.rec.dup_no || []);
      const o = g.filter(y => y !== x && !no.has('at:' + y.id) && !multiOk(x.rec.multi, y.id) && !multiOk(y.rec.multi, x.id));
      if (o.length) x.dupAt = o;
    } }
  // a car handed over in the delivery step here (date + red plate) also leaves stock, before DL catches up
  for (const a of at) {
    const f = a.rec.flow || {}, vin = f.assign && f.assign.vin;
    if (!a.cancelled && vin && f.delivered && f.delivered.date && cars.has(vin)) { deliveredOut.push({ ...cars.get(vin), handed: f.delivered }); cars.delete(vin); }
  }
  const atByKey = new Map(at.map(a => [a.key, a]));
  const atByIdM = new Map(at.map(a => [a.id, a]));
  at.forEach(a => { const mw = a.rec.multi; if (mw && mw.with) mw.with.forEach(id => { const o = atByIdM.get(id); if (o) o.multiOf = a.id; }); });
  at.forEach(a => { if (a.near) a.near.forEach(h => { h.other = h.usedBy ? atByKey.get(h.usedBy) || null : null; }); });
  const atByIds = new Map(at.filter(a => a.ids && !a.cancelled).map(a => [a.ids.key, a]));
  // 18/11: IDS allocated a car to this booking, then both the booking and the car left the IDS files (invoiced, DL not in yet):
  // the car log still knows the pair, so the booking keeps its car until DL comes (no car on the booking from Stock / IDS any more)
  { const logNo = new Map();
    if (typeof carlogAll === 'function') for (const [vin, x] of carlogAll()) { const e = x.e || {}; if (!e.out || cars.has(vin)) continue; const al = (e.al || [])[(e.al || []).length - 1]; if (al && al.no) logNo.set(String(al.no).replace(/\D/g, ''), { vin, e }); }
    const held = new Set(at.filter(a => !a.cancelled && !a.demo).map(a => (a.rec.flow && a.rec.flow.assign && a.rec.flow.assign.vin) || (a.match && a.match.vin)).filter(Boolean));
    if (logNo.size) for (const a of at) {
      if (a.cancelled || a.demo || (a.rec.flow && a.rec.flow.assign && a.rec.flow.assign.vin) || (a.match && a.match.vin)) continue;
      const nos = [a.rec.booking_no, a.no, a.idsLeft && a.idsLeft.no, a.idsGone && a.idsGone.no, ...((a.match && a.match.recs) || []).map(r => r.no)].filter(Boolean).map(x => String(x).replace(/\D/g, ''));
      const hit = nos.map(n => logNo.get(n)).find(Boolean);
      if (hit && !held.has(hit.vin) && !X.inv.some(i => i.vin === hit.vin)) { a.logVin = hit.vin; a.logOut = hit.e.out; held.add(hit.vin); a.flow = flowOf(a, today); }
     }
    // 30/11: a web booking with no IDS number of its own (the form was matched by name): the lock that IDS closed for it
    // ("IDS จัดสรรคันนี้ให้ใบจองนี้แล้ว") still names its car, after the booking and the car left the IDS files
    const lkVin = new Map();
    for (const l of S.locks.values()) if (l && l.status === 'done' && l.ids_done && l.vin && l.bkref) lkVin.set(l.bkref, l);
    if (lkVin.size) for (const a of at) {
      if (a.cancelled || a.demo || a.logVin || (a.rec.flow && a.rec.flow.assign && a.rec.flow.assign.vin) || (a.match && a.match.vin)) continue;
      const l = lkVin.get('app:' + a.id) || lkVin.get(a.key);
      if (l && !held.has(l.vin)) { a.logVin = l.vin; a.logOut = { d: String(l.ids_done.at || '').slice(0, 10), why: `IDS จัดสรร ${l.ids_done.no || ''}` }; a.lockNo = l.ids_done.no || null; held.add(l.vin); a.flow = flowOf(a, today); }
    } }

  // still no seller on a car that a web booking holds (allocated or matched): the web booking's seller (9/11)
  for (const a of at) {
    if (a.cancelled || a.demo) continue;
    const v = (a.rec.flow && a.rec.flow.assign && a.rec.flow.assign.vin) || (a.match && a.match.vin), car = v && cars.get(v);
    if (car && !car.sales && !car.advFake && a.sales) car.sales = a.sales;
  }
  // queue rows: IDS bookings (linked to their AT form when found) + AT bookings not yet in IDS
  const bookings = [];
  // the form was cancelled in the web but IDS still has the booking: it leaves the queue, the IDS admin is told to cancel it in IDS (2/11)
  const cxByIds = new Map(at.filter(a => a.cancelled && a.idsLeft).map(a => [a.idsLeft.key, a]));
  // a booking cancelled in the web lets go of its car at once (ตกลง 3/11): IDS may still show the car as booked, the web shows it free
  { const used = new Set(at.filter(a => !a.cancelled && !a.demo).flatMap(a => [a.rec.booking_no, a.ids && a.ids.no, a.match && a.match.vin, (a.rec.flow && a.rec.flow.assign && a.rec.flow.assign.vin) || null].filter(Boolean).map(String)));
    for (const a of at) {
      if (!a.cancelled || a.demo) continue;
      const nos = [a.rec.booking_no, a.ids && a.ids.no, a.idsLeft && a.idsLeft.no].filter(Boolean).map(String), vin = (a.rec.flow && a.rec.flow.assign && a.rec.flow.assign.vin) || (a.match && a.match.vin) || null;
      for (const car of cars.values()) {
        if (car.st !== 'booked' || car.advFake) continue;
        const no = String(car.bkno || car.bk || '');
        const byName = car.cust && car.model === a.model && keyScore(nameKey(a.cust), nameKey(car.cust)) >= 2 && !at.some(x => !x.cancelled && !x.demo && keyScore(nameKey(x.cust), nameKey(car.cust)) >= 2 && x.model === a.model);
        if (!((no && nos.includes(no) && !used.has(no)) || (vin && car.vin === vin && !used.has(String(vin))) || (byName && !used.has(no)))) continue;
        if (invByVin.get(car.vin)) continue;
        car.withdrawn = { cust: a.cust, no: no || null, at: a.rec.cancel && a.rec.cancel.at || null };
        car.st = 'free'; car.bkno = null; car.bk = null; car.cust = null; car.sales = null;
      }
    } }
  idsB.forEach(b => { if (cxByIds.has(b.key)) { b.cxForm = cxByIds.get(b.key); b.state = 'cxform'; return; } b.app = atByIds.get(b.key) || null; b.owner = b.app ? b.app.sales : b.sales; b.qdate = b.app && b.app.rec.queue_date ? b.app.rec.queue_date : b.date; bookings.push(b); });
  at.filter(a => !a.ids && a.active).forEach(a => {
    const kind = a.match ? a.match.kind : null;
    // a web form with no IDS booking (yet) is not counted as waiting and does not queue for a car (ตกลง 10/11)
    bookings.push({ ...a, app: a, owner: a.sales, match: kind === 'stock' ? 'car' : kind === 'dl' ? 'car' : 'waiting', vin: a.match ? a.match.vin : null, noIds: !kind });
  });
  const bookingByKey = new Map();
  bookings.forEach(b => { bookingByKey.set(b.key, b); if (b.app) bookingByKey.set(b.app.key, b); });
  // a "รถ Demon" form: the branch keeps a stock car as its demo, so the car must not show free (12/11). It never queues; it is a row
  // that a manager locks to a car (the lock holds until IDS turns the car into a company car).
  const demoRows = at.filter(a => a.demo && !a.demoCar && !a.cancelled && !a.done).map(a => ({ key: a.key, app: a, hid: !!a.rec.hidden, state: 'demo', match: 'demo', spec: a.spec, model: a.model, grade: a.grade, color: a.color, cust: 'รถ Demo', no: null, br: a.br, owner: a.sales, sales: a.sales, date: a.date, qdate: a.date }));
  demoRows.forEach(b => bookingByKey.set(b.key, b));
  at.forEach(a => { a.row = bookingByKey.get(a.key) || null; });

  // locks: a unit is a car (VIN) or a quota slot (Ref); several temporary locks may queue on one unit
  const locks = [...S.locks.entries()].filter(([, l]) => !l.hidden).map(([id, l]) => ({ id, ...l }));
  const unitKeys = l => [l.vin ? 'V:' + l.vin : null, l.ref ? 'R:' + l.ref : null].filter(Boolean);
  // Only a car that is already handed over cannot be locked. IDS allocation, invoices and company cars can be
  // advanced invoices made for the sales target (not really sold), so those requests stay open to approve, with a note.
  // When IDS allocates the car to this lock's own booking, the lock is done.
  const idsRefBk = new Map();
  idsB.forEach(b => { if (b.match !== 'cancel') { if (b.ref) idsRefBk.set(b.ref, b); if (b.ws) idsRefBk.set(b.ws, b); } });
  X.quota.forEach(q => { if (q.bk && !idsRefBk.has(q.ref)) idsRefBk.set(q.ref, bkByNo.get(q.bk) || { no: q.bk }); });
  const outByVin = new Map(deliveredOut.map(c => [c.vin, c]));
  const replacedBy = new Set(locks.filter(x => x.replaced && ['approved', 'allocated'].includes(x.status)).map(x => x.replaced));
  for (const l of locks) {
    l.type = l.type === 'customer' ? 'booking' : (l.type || 'booking');
    // 19/11: a "dealer" lock whose name is a booking number was meant for that booking (typed "5101138052"): read it as the booking's lock
    if (l.type === 'dealer' && ['approved', 'allocated', 'pending'].includes(l.status) && /^\d{8,12}$/.test(String(l.dealer_name || '').replace(/\s/g, ''))) { const no = String(l.dealer_name).replace(/\D/g, ''), b = bookings.find(x => String(x.no || '').replace(/\D/g, '') === no && x.state !== 'cancel');
      if (b) { l.bkFix = { from: 'dealer', no }; l.type = 'booking'; l.bkref = b.app ? b.app.key : b.key; l.bk_br = b.br || l.bk_br || null; l.dealer_name = null; } }
    // a request read from the Stock sheet before the nickname was known: match the nickname again with today's list
    // (or the sales came from the matched booking): the old "ยังไม่รู้ว่า … คือเซลล์คนไหน" warning no longer applies
    if (l.sales_nick || (l.warnings || []).length) {
      const s = !l.sales && l.sales_nick ? salesOfNick(l.sales_nick) : null; if (s) l.sales = s;
      if (l.sales || (l.sales_nick && salesOfNick(l.sales_nick))) l.warnings = (l.warnings || []).filter(w => !/^ยังไม่รู้ว่า/.test(w));
    }
    l.days = LOCK_DAYS_BY[l.type] || 15;
    const bk = l.bkref ? bookingByKey.get(l.bkref) : null;
    const rec = bk && bk.app ? bk.app.rec : null;
    l.booking = bk;
    l.owner = l.sales || (bk ? bk.owner : null);
    // finance approved (or cash) and the delivery date confirmed: the queue stays locked, no release, no more asking (ตกลง 19/10)
    const finOk = !!(bk && bk.app && bk.app.flow && bk.app.flow.done && bk.app.flow.done.fin) || !!(rec && rec.fin_status === 'ผ่าน');
    l.hold = !!(l.type === 'booking' && rec && rec.delivery_plan && finOk && l.status === 'approved') || !!(bk && bk.state === 'demo' && l.status === 'approved');
    l.holdUntil = l.hold && rec && rec.delivery_plan && !(bk && bk.state === 'demo') ? rec.delivery_plan : null;
    l.daysLeft = l.status === 'approved' && l.end ? daysBetween(today, l.end) : null;
    l.finWait = !!(l.type === 'booking' && rec && rec.purchase === 'ไฟแนนซ์' && rec.fin_status !== 'ผ่าน');
    const due = l.status === 'approved' && !l.hold && l.daysLeft !== null;
    // 15-day locks (booking, dealer): on the last day the manager is alerted to extend or release;
    // with no update from the manager by MGR_GRACE days after that, the queue is released by itself.
    // Temporary locks (7 days) simply end.
    // 19/11: a lock never runs out by itself and needs no extending: past its days it stays, and the manager / sales are asked
    // once a week whether the car is still needed (l.over = days past the lock's days)
    l.mgrDue = false; l.autoReleased = false; l.expired = false; l.finDue = false; l.needExt = false; l.releaseOn = null;
    l.over = due && l.daysLeft < 0 ? -l.daysLeft : 0;
    l.heldDays = l.status === 'approved' && l.start ? daysBetween(l.start, today) : null;
    l.live = l.status === 'pending' || l.status === 'allocated' || (l.status === 'approved' && !l.autoReleased && !l.expired);
    if (l.live && replacedBy.has(l.id)) l.live = false;   // a newer typed lock replaced it (its release is on the way, 19/11)
    // IDS has allocated this car / slot: our lock steps aside (the same deal = done, another deal = a manager closes it)
    // 19/11: a car invoiced as an Advance with no real customer is free to sell: its invoice name is not a buyer, a lock on it never conflicts
    const advFree = (() => { if (!l.vin) return false; const ar = advRec(l.vin), i = invByVin.get(l.vin); return !!(ar && i && !i.ddate && advInvNo(ar.inv) === advInvNo(i.inv)); })();
    if (['pending', 'approved', 'allocated'].includes(l.status) && !advFree) {
      const gone = l.vin ? outByVin.get(l.vin) : null;
      const car = l.vin && !gone ? cars.get(l.vin) : null;
      const qb = !l.vin && l.ref ? idsRefBk.get(l.ref) : null;
      // an invoice in the customer's name (not the company's) counts too: the same name closes the lock, another name asks
      if (gone || (car && !car.advFake && (car.st === 'booked' || (['invoiced', 'sold'].includes(car.st) && car.cust))) || qb) {
        const a = bk ? bk.app : null, idsNo = gone ? gone.bk || null : car ? car.bk : qb.no;
        const handedHere = gone && gone.handed && a && a.rec.flow && a.rec.flow.assign && a.rec.flow.assign.vin === l.vin;
        const same = (l.type === 'dealer' && !!gone) || !!handedHere
          || !!(bk && ((a && a.match && (a.match.vin === l.vin || a.match.recs.some(x => (l.vin && x.vin === l.vin) || (idsNo && x.no === idsNo))))
            || (idsNo && (bk.no === idsNo || (a && a.no === idsNo))) || (bk.src === 'IDS' && l.vin && bk.vin === l.vin)));
        const src = gone || car, info = { same, st: gone ? 'delivered' : 'booked', no: idsNo || null, cust: src ? (gone && gone.inv && gone.inv.cust) || src.cust || null : (qb && qb.cust) || null };
        // the customer IDS gave the car to has the lock's customer name (a temporary lock has no booking to compare): done (ตกลง 19/10)
        // 3/12: the lock's booking may have left the open list once delivered (bk null): fall back to the form's own customer, then
        // the customer written in the sheet text ("เบียร / สุมลทิพย์ สีหนู")
        const ap = bk && bk.app ? bk.app : l.bkref ? atByKey.get(l.bkref) : null, stc = String(l.sheet_text || '').split('/').slice(1).join(' ').trim();
        const lcs = [(bk && bk.cust) || '', (ap && ap.cust) || '', l.prospect || '', stc].filter(Boolean), lc = lcs[0] || '';
        const byName = !same && !!(lc && info.cust && lcs.some(n => keyScore(nameKey(n), nameKey(info.cust)) >= 2));
        if (byName) { info.same = true; info.byName = true; }
        // 3/12: an IDS allocation with booking no. + customer + the booking's sales (all three) is final: a lock for someone else
        // on this car is released at once (lockIdsSync writes it down and tells the sales); the car follows IDS
        const ib = idsNo ? bkByNo.get(idsNo) : null, full = !!(idsNo && info.cust && ib && ib.sales);
        if (gone || same || byName) { l.idsTook = info; l.live = false; }
        else if (full) { info.sales = ib.sales; l.idsOver = info; l.live = false; }
        else { l.idsInfo = info; l.idsAsk = !l.ids_keep; }
      }
    }
  }
  // 3/12: the lock's customer has been given another car by IDS (booking no. + customer + sales, same model): this lock is released
  // and its car is free again (unless something else holds it)
  { const alloc = [];
    for (const c of cars.values()) { if (c.advFake || c.st !== 'booked' || !c.bk || !c.cust) continue; const ib = bkByNo.get(c.bk); if (!ib || !ib.sales) continue;
      alloc.push({ vin: c.vin, no: c.bk, cust: c.cust, sales: ib.sales, model: String(c.spec || '').split('|')[0], nk: nameKey(c.cust) }); }
    for (const l of locks) {
      if (!l.live || l.status === 'pending' || l.type === 'dealer' || !l.vin) continue;
      const lc = String((l.booking && l.booking.cust) || l.prospect || '').split('/').pop().trim(); if (!lc) continue;
      const nk = nameKey(lc), lm = String((cars.get(l.vin) || {}).spec || l.spec || '').split('|')[0];
      const hit = alloc.find(x => x.vin !== l.vin && (!lm || !x.model || x.model === lm) && keyScore(nk, x.nk) >= 2);
      if (hit) { l.idsMoved = { vin: hit.vin, no: hit.no, cust: hit.cust, sales: hit.sales }; l.live = false; }
    }
  }
  // 19/11: a temporary lock and a booking lock on the same unit for the same customer = one lock: the booking lock wins,
  // the temporary one is not counted (ltSweep closes it as "converted")
  for (const t of locks) {
    if (!t.live || t.type !== 'temp') continue;
    const fn = nameKey(String(t.prospect || '').split('/').pop() || '');
    // also: a temporary request read from the sheet, when the same sales' booking now holds the car (the sheet text moved on)
    const b = locks.find(x => x.id !== t.id && x.live && x.type === 'booking' && ((t.vin && x.vin === t.vin) || (!t.vin && t.ref && x.ref === t.ref))
      && ((fn.n && x.booking && x.booking.cust && keyScore(nameKey(x.booking.cust), fn) >= 1) || (t.imported && t.owner && x.owner && t.owner === x.owner)));
    if (b) { t.live = false; t.superseded = b.id; }
  }
  // 23/11: a lock request for a booking IDS has already given a car to (matched / delivered): nothing left to approve
  for (const l of locks) {
    if (l.status !== 'pending' || l.type !== 'booking' || !l.booking || !l.booking.vin || l.idsTook || l.superseded) continue;
    const b = l.booking, dl = invByVin.get(b.vin);
    l.bkDone = { vin: b.vin, no: b.no || null, cust: b.cust || null, delivered: !!(dl && dl.ddate), ddate: dl && dl.ddate || null }; l.live = false;
  }
  const pendByUnit = new Map();
  locks.filter(l => l.status === 'pending').sort((a, b) => (a.requested_at || '').localeCompare(b.requested_at || ''))
    .forEach(l => { const k = l.vin ? 'V:' + l.vin : 'R:' + l.ref; (pendByUnit.get(k) || pendByUnit.set(k, []).get(k)).push(l); });
  for (const arr of pendByUnit.values()) arr.forEach((l, i) => { l.queuePos = i + 1; l.queueN = arr.length; });
  const unitLocks = new Map();
  locks.filter(l => l.live).forEach(l => unitKeys(l).forEach(k => (unitLocks.get(k) || unitLocks.set(k, []).get(k)).push(l)));
  const lockStateOf = (keys) => {
    const ls = [...new Set(keys.flatMap(k => unitLocks.get(k) || []))];
    const hard = ls.find(l => l.type !== 'temp' && l.status !== 'pending') || ls.find(l => l.type !== 'temp');
    const temps = ls.filter(l => l.type === 'temp');
    // a confirmed booking lock bumps the temporary queue on that unit
    if (hard && hard.status !== 'pending') temps.forEach(t => { t.bumped = hard; });
    else if (hard) temps.forEach(t => { t.challenged = hard; });
    return { hard: hard || null, temps, all: ls };
  };
  // a car given to a booking in the delivery steps (จัดสรร) and not handed over yet
  const assignedBy = new Map();
  at.forEach(a => { const f = a.rec.flow || {}; if (!a.cancelled && !a.demo && f.assign && f.assign.vin && !(f.delivered && f.delivered.date)) assignedBy.set(f.assign.vin, a); });
  for (const car of cars.values()) {
    const basis = car.prod || car.consign || car.stockin;
    car.age = basis ? daysBetween(basis, today) : null;
    car.ageFrom = car.prod ? 'prod' : car.consign ? 'consign' : car.stockin ? 'stockin' : null;
    // two ages shown apart (บทวิเคราะห์ 19/10): days in stock, and days since production (none = รอระบุ)
    const inS = car.consign || car.stockin; car.stockAge = inS ? daysBetween(inS, today) : null; car.prodAge = car.prod ? daysBetween(car.prod, today) : null;
    car.spec = specKey(car.model, car.grade, car.color);
    // a returned / Demo car marked for sale is free again, whatever IDS still says about the old sale (ตกลง 11/11)
    if (car.special && car.special.sellable === true && car.special.reason !== 'adv' && ['sold', 'invoiced', 'company'].includes(car.st)) { car.stIds = car.st; car.st = 'free'; }
    const ls = lockStateOf(['V:' + car.vin, car.ref ? 'R:' + car.ref : null].filter(Boolean));
    car.lock = ls.hard; car.temps = ls.temps;
    car.status = ls.hard ? (ls.hard.status === 'pending' ? 'pending' : ls.hard.status === 'allocated' ? 'allocated' : 'locked')
      : (car.st === 'free' && ls.temps.length ? 'temp' : car.st);
    car.assignedTo = assignedBy.get(car.vin) || null;
    if (car.assignedTo && ['free', 'temp', 'noted', 'locked', 'pending'].includes(car.status)) car.status = 'assigned';
    // the second label of a car (9/11): Advance (invoiced, no customer) · Demo (company car) · คืนรถ — kept whatever its status
    const spR = car.special && car.special.reason;
    car.kind = car.advFake || spR === 'adv' ? 'adv' : spR === 'demo' ? 'demo' : spR === 'returned' ? 'ret' : null;
  }
  // special cars (รถพิเศษ) are kept apart from stock: looping over the stock skips them, get/has still find them
  // except the ones marked sellable: those are free cars for sale like any other (ว่าง = everything ready to sell, 9/11)
  cars.values = function* () { for (const c of Map.prototype.values.call(this)) if (!c.special || c.special.sellable === true) yield c; };
  // an IDS booking whose file row has no frame number yet, but the IDS stock already lists a car under its number (or its form
  // matched that car): IDS has allocated it, so it is not waiting for a car (ตกลง 30/10)
  const carByBk = new Map();
  for (const c of cars.values()) if (c.bk && !c.advFake && ['booked', 'invoiced', 'sold'].includes(c.st)) carByBk.set(String(c.bk), c);
  for (const b of bookings) {
    if (b.match !== 'waiting' || b.vin) continue;
    const am = b.app && b.app.match, mc = (b.no && carByBk.get(String(b.no))) || (b.app && b.app.no && carByBk.get(String(b.app.no)))
      || (am && am.status !== 'possible' && (am.kind === 'stock' || am.kind === 'dl') && am.vin ? cars.get(am.vin) : null);
    if (mc && !(mc.fromBr && b.br && mc.br !== b.br)) { b.vin = mc.vin; b.match = 'car'; }
  }
  for (const b of bookings) {
    const l = locks.find(x => x.live && x.type === 'booking' && (x.bkref === b.key || (b.app && x.bkref === b.app.key)));
    b.lock = l || null;
    // a temporary lock taken for this customer (same seller, spec and name) holds the queue too (9/11)
    const tl = !l && b.match === 'waiting' && b.state !== 'cxform' ? locks.find(x => x.live && x.type === 'temp' && (x.bkref ? (x.bkref === b.key || (b.app && x.bkref === b.app.key))
      : x.prospect && x.spec === b.spec && (x.sales || x.owner) === (b.owner || b.sales) && keyScore(nameKey(x.prospect), nameKey(b.cust)) >= 2)) : null;
    if (tl) b.tempLock = tl;
    if (l) b.state = l.status === 'pending' ? 'pending' : l.status === 'allocated' ? 'allocated' : 'locked';
    else if (b.match === 'cancel') b.state = 'cancel';
    else if (b.app && b.app.active && b.app.rec.cancel_wait) b.state = 'cxwait';   // รอยกเลิกใบจอง: out of the queue (23/11)
    else if (tl) b.state = 'locked';
    else if (b.match === 'waiting' && b.app && b.app.rec.flow && b.app.rec.flow.assign && b.app.rec.flow.assign.vin) b.state = 'allocated';
    else if (b.gone) b.state = 'gone';
    // IDS booking marked "ไม่ต้องมีฟอร์ม · ลูกค้า Make รถ Advanced": no real customer, so it does not queue (12/11)
    else if (!b.app && b.skip && /advance/i.test(b.skip.reason || '') && b.match === 'waiting') b.state = 'adv';
    // a customer buying a demo car (form status "รถ Demon"): matched to IDS as usual, takes the demo car, does not queue for a new one (12/11)
    else if (b.app && b.app.demoCar && b.match === 'waiting') b.state = 'democar';
    // a web form not in the IDS booking file yet queues like the rest, by the booking date on the form (ตกลง 11/11); b.noIds marks it
    else if (b.match === 'car') b.state = 'idscar';

    else if (b.match === 'quota') b.state = 'idsquota';
    else b.state = 'waiting';
  }
  // an IDS number that is the old / other-branch number of a form's booking (IDS re-issued it, or the customer moved branch) is that
  // booking, not a second one: it does not queue (13/11)
  const altKeys = new Set(); at.forEach(a => { if (a.cancelled) return; ((a.match && a.match.alt) || []).forEach(x => altKeys.add(x.key)); ((a.rec && a.rec.ids_alt) || []).forEach(k => altKeys.add(k)); });
  for (const b of bookings) if (!b.app && altKeys.has(b.key) && b.state === 'waiting') { b.state = 'alt'; b.mergedInto = true; }
  // ไม่ต้องมีฟอร์ม · โอนลูกค้าให้สาขาอื่น / ใบจองซ้ำ (12/11): one booking, not two. The new IDS booking (keyed at the new branch, same customer
  // and model) or the booking picked as the repeat takes this one's place in the queue (the earlier date) and this row folds into it.
  // Until the new branch keys its IDS booking the transferred one keeps queueing ("รอใบจองใหม่ที่ <to>").
  for (const b of bookings) {
    if (b.app || !b.skip || !['waiting', 'idscar', 'idsquota'].includes(b.state)) continue;
    const early = nb => { const d = b.qdate || b.date || ''; if (d && d < (nb.qdate || nb.date || '9')) nb.qdate = d; };
    if (b.skip.to) {
      const k = searchKey(b.cust || ''), m = String(b.spec || '').split('|')[0];
      const nb = k ? bookings.find(x => x !== b && x.br === b.skip.to && x.no && searchKey(x.cust || '') === k && String(x.spec || '').split('|')[0] === m && !['cancel', 'cxform'].includes(x.state) && !x.mergedInto) : null;
      if (nb) { early(nb); nb.xferFrom = { no: b.no, br: b.br }; b.mergedInto = nb.no; b.state = 'xfer'; } else b.xferWait = b.skip.to;
    } else if (b.skip.dup) {
      const nb = bookings.find(x => x !== b && ((x.app && x.app.key === b.skip.dup.key) || x.key === b.skip.dup.key) && !x.mergedInto);
      if (nb) { early(nb); nb.dupOf = (Array.isArray(nb.dupOf) ? nb.dupOf : []).concat(b.no); b.mergedInto = nb.no || nb.cust; b.state = 'dup'; }
    }
  }
  // FIFO queue per spec
  const bySpec = {};
  bookings.filter(b => b.state === 'waiting').sort((a, b) => (a.qdate || a.date || '').localeCompare(b.qdate || b.date || '') || a.key.localeCompare(b.key))
    .forEach(b => { (bySpec[b.spec] ||= []).push(b); b.pos = bySpec[b.spec].length; });

  // quota
  const stockByRef = new Map();
  for (const c of cars.values()) if (c.ref) stockByRef.set(c.ref, c);
  const bkByRef = new Map();
  bookings.forEach(b => { if (b.ref) bkByRef.set(b.ref, b); if (b.ws) bkByRef.set(b.ws, b); });
  // a quota whose car or booking number was taken by a web booking (allocated in the booking, or the web booking's number) is not free (9/11)
  const atByVin = new Map(), atByNo = new Map();
  at.forEach(a => { if (a.cancelled || a.demo) return; const v = (a.rec.flow && a.rec.flow.assign && a.rec.flow.assign.vin) || (a.match && a.match.vin) || a.logVin; if (v) atByVin.set(v, a); if (a.no) atByNo.set(String(a.no), a); });
  // 15/12: the month / week changed in the web and quota cancelled in the web (ids/qfix, per Ref), kept over every Quota upload
  const qfx = typeof qfixMap === 'function' ? qfixMap() : {};
  const quota = X.quota.map(q0 => {
    const fx = qfx[q0.ref], q = fx && (fx.m || fx.cancel) ? { ...q0, qOrig: { m: q0.m, week: q0.week }, qfix: fx, ...(fx.m ? { m: fx.m, week: fx.week || null } : {}) } : q0;
    if (fx && fx.cancel) return { ...q, vin: q.vin || null, st: 'cancel', car: null, booking: null, atb: null, bk: q.bk || null, spec: specKey(q.model, q.grade, q.color), lock: null, temps: [], branchHold: null, open: false };
    const car = (q.vin && cars.get(q.vin)) || stockByRef.get(q.ref) || null;
    const vin = q.vin || car?.vin || null;
    const st0 = q.st || (invByVin.get(vin) ? 'sold' : car ? 'arrived' : vin ? 'vin' : 'waiting');
    // received into this system (or in the IDS stock) counts as arrived even if the quota file is older (13/10)
    const st = car && (st0 === 'waiting' || st0 === 'vin') ? (invByVin.get(car.vin) ? 'sold' : 'arrived') : st0;
    const b = (q.bk && bkByNo.get(q.bk)) || bkByRef.get(q.ref) || (vin ? bkByVin.get(vin) : null) || null;
    const atb = (vin && atByVin.get(vin)) || (q.bk && atByNo.get(String(q.bk))) || (b && b.no && atByNo.get(String(b.no))) || null;
    const ls = lockStateOf(['R:' + q.ref, vin ? 'V:' + vin : null].filter(Boolean));
    const branchHold = q.vnote && BR[q.vnote.toUpperCase()] ? q.vnote.toUpperCase() : null;
    return { ...q, vin, st, car, booking: b, atb, bk: q.bk || b?.no || atb?.no || null, spec: specKey(q.model, q.grade, q.color), lock: ls.hard, temps: ls.temps, branchHold,
      open: (st === 'waiting' || st === 'vin') && !(q.bk || b || atb) && !ls.hard && !ls.temps.some(t => t.live) && !(car && car.status && car.status !== 'free') };
  });

  // per spec summary
  const specs = {};
  const sp = k => (specs[k] ||= { key: k, total: 0, free: 0, temp: 0, locked: 0, pending: 0, held: 0, waiting: 0, incoming: 0, freeBy: {}, totalBy: {}, incomingBy: {}, waitingBy: {} });
  for (const car of cars.values()) {
    const s = sp(car.spec);
    s.total++; s.totalBy[car.br] = (s.totalBy[car.br] || 0) + 1;
    if (car.status === 'free') { s.free++; s.freeBy[car.br] = (s.freeBy[car.br] || 0) + 1; }
    if (car.status === 'temp') { s.temp++; s.locked++; }   // a temporary lock is not free (ตกลง 2/11) but a booking can still take the car
    if (car.status === 'locked' || car.status === 'allocated') s.locked++;
    if (car.status === 'pending') s.pending++;
    // taken for a customer (booked, typed name, locked, sold) but not company cars
    if (car.status !== 'free' && car.status !== 'temp' && car.status !== 'company') s.held++;
    // the spec table's columns, each car in one only (ตกลง 22/10): ว่าง · ติดจอง (IDS / sold) · ล็อก (this web, sheet name) · รถบริษัท
    const cat = specCat(car.status); s.cat = s.cat || { free: 0, held: 0, lock: 0, company: 0 }; s.cat[cat]++;
    if ((car.age ?? -1) > (s.maxAge ?? -1)) s.maxAge = car.age;
  }
  bookings.filter(b => b.state === 'waiting').forEach(b => { const s = sp(b.spec); s.waiting++; s.waitingBy[b.br] = (s.waitingBy[b.br] || 0) + 1; });
  quota.forEach(q => { if ((q.st === 'waiting' || q.st === 'vin') && (q.lock || (q.temps || []).some(t => t.live))) { const s = sp(q.spec); (s.qlocks = s.qlocks || []).push(q); } });
  quota.forEach(q => { if (q.open) { const s = sp(q.spec), n = q.qty || 1; s.incoming += n; s.incomingBy[q.br] = (s.incomingBy[q.br] || 0) + n; } });
  for (const s of Object.values(specs)) {
    s.short = s.waiting > s.free + s.incoming;
    s.low = s.short;
  }

  // per branch summary
  const sum = {};
  BRS.forEach(b => { sum[b] = { stock: 0, free: 0, held: 0, locked: 0, ids: 0, waiting: 0, at: 0, atNoIds: 0, quotaIn: 0, quota: 0 }; });
  for (const c of cars.values()) {
    const s = sum[c.br]; if (!s) continue;
    s.stock++;
    if (c.status === 'free') s.free++;
    else if (['locked', 'pending', 'allocated', 'temp'].includes(c.status)) s.locked++;
    else s.held++;
  }
  idsB.forEach(b => { if (b.match !== 'cancel' && sum[b.br]) sum[b.br].ids++; });
  bookings.forEach(b => { if (b.state === 'waiting' && sum[b.br]) sum[b.br].waiting++; });
  at.forEach(a => { if (a.active && sum[a.br]) { sum[a.br].at++; if (!a.match) sum[a.br].atNoIds++; } });
  quota.forEach(q => { const s = sum[q.br]; if (!s) return; s.quota += q.qty || 1; if (q.open) s.quotaIn += q.qty || 1; });

  const receipts = [...S.receipts.entries()].filter(([, r]) => !r.hidden).map(([id, r]) => ({ id, ...r })).sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
  const D = { today, X, cars, removed, deliveredOut, locks, idsB, at, bookings, demoRows, bookingByKey, bySpec, quota, specs, sum, receipts, invByVin, idsOnly: M.idsOnly };
  D.spCars = [...Map.prototype.values.call(cars)].filter(c => c.special); S.spCount = D.spCars.length;
  if (key) deriveCache = { key, D };   // alerts may read derive() (bookings gone from IDS, 18/11): no recursion
  D.alerts = buildAlerts(D);
  return D;
}

// ------------------------------------------------------------------ alerts: who needs to do what
// to: { sales?, br?, roles: ['sales'|'admin'|'manager'] }
function buildAlerts(D) {
  const out = [], today = D.today;
  const add = (id, to, tone, title, text, act) => out.push({ id, to, tone, title, text, act });
  const asof = br => D.X.src[br] && D.X.src[br].booking ? D.X.src[br].booking.asof : null;
  // allocated in the web, IDS not yet showing the car under this booking: the branch admin keys it in IDS; the alert closes by itself
  // when an uploaded IDS file gives the car to this booking (booking number + full name), no second confirmation (ตกลง 1/11)
  for (const a of D.at) {
    const f = a.rec.flow || {}, v = f.assign && f.assign.vin;
    if (!v || !a.active || a.cancelled || a.demo || (f.delivered && f.delivered.date) || (a.match && a.match.vin === v)) continue;
    const c = D.cars.get(v);
    add('idsal:' + a.id, { br: c ? c.br : a.br, roles: ['admin'] }, 'warn', 'จัดสรรในเว็บแล้ว ต้องจัดสรรใน IDS', `${a.cust} · ${v}${c ? ' · ' + (c.model || '') + ' ' + (c.color || '') : ''} · ${a.sales || ''} · อัปโหลดไฟล์ IDS ที่มีเลขใบจองและชื่อลูกค้าเต็ม ระบบปิดรายการนี้เอง`, { act: 'at-open', id: a.id });
  }
  for (const a of D.at) {
    if (!a.active || a.match || a.demoCar) continue;   // 19/11: "รถ Demon" forms are not chased into IDS
    const ref = asof(a.br);
    const age = ref && a.date ? daysBetween(a.date, ref) : null;
    // 18/11: the booking had an IDS booking number and a later Booking file no longer has it = it LEFT IDS (not "not in IDS yet")
    const bo = typeof bkOutOf === 'function' ? bkOutOf(a) : null;
    if (bo || a.logVin) {
      if (a.logVin || !bkOutPending(bo.o, bo.u.br)) continue;   // handled already (car allocated and left stock / a reason chosen)
      add('atids:' + a.id, { br: a.br, roles: ['admin', 'manager'] }, 'bad', 'ใบจองออกจาก IDS แล้ว · เลือกเหตุผล',
        `${a.cust} · ${a.model} ${gradeShort(a.model, a.grade)} ${a.color || ''} · ใบจอง IDS ${bo.o.no || ''} หายจากไฟล์ Booking ที่อัปโหลด ${fmtD(bo.u.at)} · ไม่พบใน DL · เลือก: แก้ไขเป็นใบ IDS ใหม่ / ยกเลิก / แจ้งขายแล้ว รอ DL / ยังเก็บ`, { act: 'bkout-goto', id: bo.u.id, q: bo.o.no || '', label: 'ดูในรายการอัปโหลด', inline: { u: bo.u.id, i: bo.u.out.indexOf(bo.o) } });
      continue;
    }
    if (age === null || age < AT_TO_IDS_DAYS) continue;
    add('atids:' + a.id, { sales: a.sales, br: a.br, roles: ['sales', 'admin', 'manager'] }, 'bad', 'ใบจองยังไม่อยู่ใน IDS',
      `${a.cust} · ${a.model} ${gradeShort(a.model, a.grade)} ${a.color || ''} · จอง ${fmtD(a.date)} ผ่านมา ${age} วันแล้วยังไม่พบใน IDS (Booking / Stock / DL) ณ ${fmtD(ref)} เซลล์คีย์ลง IDS / แอดมินอัปเดตไฟล์ IDS${a.near && a.near.some(h => h.other) ? ' · พบชื่อลูกค้านี้ในใบจองอื่นที่ส่งมอบแล้ว ตรวจว่าซ้ำหรือไม่' : ''}`, { act: 'at-open', id: a.id });
  }
  for (const a of D.at) {
    const car = `${a.cust} · ${a.model} ${gradeShort(a.model, a.grade)} ${a.color || ''}`, go = { act: 'at-open', id: a.id };
    const ro = a.rec.reassigned_out;
    if (ro && !a.cancelled && ro.at && daysBetween(ro.at.slice(0, 10), today) <= 7) add('reas:' + a.id + ':' + ro.vin, { sales: a.sales, br: a.br, roles: ['sales', 'admin', 'manager'] }, 'warn', 'รถที่จัดสรรให้ใบจองนี้ ถูกเปลี่ยนไปให้ใบจองอื่น',
      `${car} · รถ ${ro.vin} ไปให้ ${ro.to || 'ใบจองอื่น'} (${ro.role || ''} ${fmtD(ro.at.slice(0, 10))}) · ใบจองนี้กลับไปรอรถ`, go);
    { const pr = a.rec.flow && a.rec.flow.po && a.rec.flow.po.req; if (pr && pr.at && !a.cancelled) add('poreq:' + a.id, { br: a.br, roles: pr.tier === 'exec' ? ['exec'] : pr.tier === 'mgr' ? ['manager'] : ['admin', 'manager'] }, 'warn', pr.tier === 'admin' ? 'เซลล์ขอแก้ใบสั่งแต่ง (FOC) รออนุมัติ' : 'เซลล์ขอแก้ใบสั่งแต่ง (FOC) เกินเงื่อนไข · ส่งผู้จัดการอนุมัติ', `${car} · ${a.sales || ''} · FOC ${pr.inc > 0 ? '+' : ''}${money(pr.inc)}${pr.why ? ' · ' + pr.why : ''}`, { act: 'po-open', id: a.id }); }
    if (a.rec.deal && a.rec.deal.req && a.rec.deal.req.at && !a.cancelled) add('dealreq:' + a.id, { br: a.br, roles: ['admin', 'manager'] }, 'warn', 'เซลล์ขอแก้เงื่อนไขการขาย รออนุมัติ', `${car} · ${a.sales || ''}${a.rec.deal.req.why ? ' · ' + a.rec.deal.req.why : ''}`, go);
    if (a.matchAsk) add('matchq:' + a.id, { sales: a.sales, br: a.br, roles: ['sales', 'admin'] }, 'warn', a.match.status === 'possible' ? 'ชื่อลูกค้าตรงกับ IDS แต่รุ่นไม่ตรง ยืนยันการจับคู่' : 'เกรดหรือสีในฟอร์มไม่ตรงกับ IDS ยืนยันการจับคู่',
      `${car} · ใน IDS เป็น ${a.match.idsModel} ${gradeShort(a.match.idsModel, a.match.idsGrade)} ${a.match.idsColor || ''} ใช่ใบเดียวกันหรือเป็นการจองเพิ่มอีกคัน`, go);
    if (a.ownerCheck === 'pending') add('owner:' + a.id, { sales: a.sales, br: a.br, roles: ['sales', 'admin'] }, 'warn', 'ยืนยันเจ้าของเคส (ชื่อเซลล์ใน IDS ไม่ตรง)',
      `${car} · IDS คีย์ด้วย ID ${a.idsSales} · ฟอร์ม AT เป็นของ ${a.sales} กด "เคสของฉัน" ครั้งเดียว แล้วจะไม่เตือนอีก`, go);
    if (a.ownerCheck === 'disputed') add('ownerd:' + a.id, { br: a.br, roles: ['manager'] }, 'bad', 'เซลล์แจ้งว่าไม่ใช่เคสของตัวเอง เลือกเจ้าของเคส',
      `${car} · ฟอร์ม AT: ${a.sales} · IDS: ${a.idsSales}${a.rec.owner_dispute.note ? ' · ' + a.rec.owner_dispute.note : ''}`, go);
    // รอยกเลิกใบจอง: the documents still have to come in; the sales only hears about it when they did not ask to cancel themselves (23/11)
    if (a.active && a.rec.cancel_wait) { const w = a.rec.cancel_wait, asked = a.change && a.change.type === 'cancel';
      add('cxw:' + a.id, { sales: a.sales, br: a.br, roles: asked ? ['admin'] : ['sales', 'admin'] }, 'bad', 'รอยกเลิกใบจอง · นำส่งเอกสารขอถอนจอง',
        `${car} · ${w.reason || ''}${w.note ? ' ' + w.note : ''} · ${asked ? 'เซลล์ส่งคำขอยกเลิกแล้ว แอดมินตรวจเอกสาร' : 'แนบเอกสาร แล้วกด "ขอยกเลิกใบจอง" ในใบนี้'}`, go); }
    if (a.change) add('chg:' + a.id, { br: a.br, roles: ['manager'] }, a.change.type === 'cancel' ? 'bad' : 'warn', a.change.type === 'cancel' ? 'ขอยกเลิกใบจอง รออนุมัติ' : 'ขอแก้ไขใบจอง รออนุมัติ',
      `${car} · เซลล์ ${a.sales} · ${a.change.type === 'cancel' ? a.change.reason : changeText(a.change)}`, go);
    const last = (a.rec.changes || []).slice(-1)[0];
    if (last && last.decided && ['approved', 'rejected'].includes(last.status) && daysBetween(last.decided.at.slice(0, 10), today) <= 3)
      add('chgd:' + a.id + ':' + last.id, { sales: a.sales, br: a.br, roles: ['sales'] }, last.status === 'approved' ? 'muted' : 'bad',
        `${last.type === 'cancel' ? 'คำขอยกเลิก' : 'คำขอแก้ไข'}${last.status === 'approved' ? 'ได้รับอนุมัติแล้ว' : 'ไม่ได้รับอนุมัติ'}`, `${car}${last.decided.note ? ' · ' + last.decided.note : ''}`, go);
    if (a.cancelled && !a.demo && a.rec.cancel && a.rec.cancel.at && !a.rec.cancel.refund && !a.rec.cancel.dep_by && daysBetween(a.rec.cancel.at.slice(0, 10), today) <= 30)
      add('cxdep:' + a.id, { sales: a.sales, br: a.br, roles: ['sales', 'admin'] }, 'warn', 'ยกเลิกแล้ว ยังไม่ได้เลือกเรื่องเงินมัดจำ (คืน / ริบ)', car, go);
    if (a.cancelled && a.rec.cancel && a.rec.cancel.refund === 'refund' && !(a.rec.refund && a.rec.refund.at) && daysBetween((a.rec.cancel.at || '').slice(0, 10) || today, today) <= 30)
      add('refund:' + a.id, { sales: a.sales, br: a.br, roles: ['sales', 'admin'] }, 'warn', 'ยกเลิกแล้ว กรอกบัญชีคืนเงิน แล้วพิมพ์เอกสารให้เซ็น', `${car} · คืน ${money(a.rec.cancel.amount)} บาท แนบเลขที่บัญชีและรูปหน้าสมุดบัญชี`, go);
    // the paper form: the executive presses once it is signed; the sales hears back
    const cx = a.cancelled && a.rec.cancel && a.rec.cancel.at && !a.rec.cancel.exec_skip ? a.rec.cancel : null;   // moved to another booking: ends at the manager (26/12)
    if (cx && !cx.exec_ok && (cx.refund !== 'refund' || (a.rec.refund && a.rec.refund.at)) && daysBetween(cx.at.slice(0, 10), today) <= 60)
      add('cxexec:' + a.id, { br: a.br, roles: ['exec'] }, 'warn', cx.refund === 'refund' ? 'รอผู้บริหารอนุมัติจ่ายคืนเงินจอง' : 'รอผู้บริหารอนุมัติเอกสารยกเลิก', `${car} · เซลล์ ${a.sales}${cx.refund === 'refund' ? ` · คืน ${money(cx.amount)} บาท` : ''} · กดเมื่อเอกสารเซ็นครบ`, go);
    if (cx && cx.exec_ok && daysBetween(cx.exec_ok.at.slice(0, 10), today) <= 3)
      add('cxok:' + a.id, { sales: a.sales, br: a.br, roles: ['sales', 'admin'] }, 'muted', cx.refund === 'refund' ? 'ผู้บริหารอนุมัติจ่ายคืนเงินจองแล้ว' : 'ผู้บริหารอนุมัติเอกสารยกเลิกแล้ว', `${car}${cx.doc_no ? ' · ' + cx.doc_no : ''}`, go);
  }
  const gf = gformCfg();
  if (gf) for (const a of D.at) if (gformDue(a) && (a.rec.created_at || '') >= (gf.at || ''))
    add('gform:' + a.id, { sales: a.sales, br: a.br, roles: ['sales'] }, 'warn', 'ยังไม่ได้ส่งใบจองเข้า Google Form (ช่วงทดลอง)', `${a.cust} · ${a.model} ${gradeShort(a.model, a.grade)} ${a.color || ''} · เปิดใบจองแล้วกด "เปิด Google Form ที่กรอกให้แล้ว"`, { act: 'at-open', id: a.id });
  for (const a of D.at) if (a.cancelled && !a.demo && a.rec.cancel && a.rec.cancel.refund === 'transfer' && !a.rec.cancel.to)
    add('trheld:' + a.id, { sales: a.sales, br: a.br, roles: ['sales', 'admin', 'manager'] }, 'warn', 'มัดจำรอโอนไปใบจองใหม่',
      `${a.cust} · ${specLabelText(a.spec)} · ${money((a.rec.cancel.transfer || {}).amount ?? a.deposit)} บาท · ลงใบจองใหม่ของลูกค้าแล้วกดผูก`, { act: 'tr-open', id: a.id, label: 'ผูกกับใบจองใหม่' });
  // a form cancelled in the web while IDS still holds the booking: the admin of the IDS branch cancels it in IDS (2/11)
  for (const a of D.at) if (a.cancelled && a.idsLeft && !a.demo) add('cxids:' + a.idsLeft.key, { br: a.idsLeft.br, roles: ['admin', 'manager'] }, 'warn', 'ยกเลิกในเว็บแล้ว ต้องยกเลิกใน IDS',
    `${a.cust} · ใบจอง IDS ${a.idsLeft.no || ''} (${a.idsLeft.br}) · ${a.model} ${gradeShort(a.model, a.grade)} ${a.color || ''} ยกเลิกฟอร์มแล้ว ไปยกเลิกใบจองนี้ใน IDS แจ้งหายไปจากคิวเมื่ออัปโหลดไฟล์ IDS รอบหน้า`, { act: 'book-filter', st: 'cxids', label: 'ดูรายการ' });
  // a customer moved to another branch: the destination admin keys the new IDS booking and allocates a car (2/11)
  for (const a of D.at) if (a.xfer && a.active && typeof bkxWaiting === 'function' && bkxWaiting(a)) add('bkx:' + a.id, { br: a.xfer.to, roles: ['admin', 'manager'] }, 'warn', 'ลูกค้าโอนมาสาขานี้ ต้องคีย์ใบจองใน IDS',
    `${a.cust} · ${specLabelText(a.spec)} · จองที่ ${a.br} (${a.sales || ''}) · ถอนจองที่ ${a.xfer.from} แล้วคีย์ใหม่ที่ ${a.xfer.to} · จัดสรรรถและใส่ใบเสร็จใหม่`, { act: 'at-open', id: a.id, label: 'เปิดใบจอง' });
  for (const a of D.at) if (a.dupAsk && a.active) add('dupids:' + a.id, { sales: a.sales, br: a.br, roles: ['sales', 'admin', 'manager'] }, 'warn', 'ใบจอง IDS ซ้ำ ชื่อ รุ่น เกรด สีตรงกัน',
    `${a.cust} · ${specLabelText(a.spec)} · IDS ${a.dupAsk.bk.no} กับ ${a.dupAsk.y.no} · เป็นใบเดียวกัน (IDS ออกเลขใหม่) หรือจอง 2 คัน`, { act: 'at-open', id: a.id, label: 'ตรวจ' });
  for (const a of D.at) if (a.dupAt && a.active) add('dupat:' + a.id, { sales: a.sales, br: a.br, roles: ['sales', 'admin', 'manager'] }, 'warn', 'ใบจองซ้ำ ชื่อ รุ่น เกรด สีตรงกัน',
    `${a.cust} · ${specLabelText(a.spec)} · จอง ${fmtD(a.date)} ซ้ำกับ ${a.dupAt.map(o => fmtD(o.date)).join(', ')} · ตรวจว่าคีย์ซ้ำหรือจอง 2 คัน`, { act: 'at-open', id: a.id, label: 'ตรวจ' });
  for (const b of D.idsOnly) {
    if (b.dupOf) continue;
    add('idsat:' + b.no, { sales: b.sales, br: b.br, roles: ['sales', 'admin', 'manager'] }, 'bad', 'มีใน IDS แต่ยังไม่ลงฟอร์ม AT Honda',
      `ใบจอง ${b.no} · ${b.cust || ''} · ${b.model} ${gradeShort(b.model, b.grade)} ${b.color || ''} · ชื่อใน IDS: ${b.sales || '–'} กรุณาลงใบจอง AT Honda พร้อมแนบใบจอง หรือจับคู่กับฟอร์มที่ลงไว้แล้ว (ถ้าไม่ใช่ลูกค้าของคุณ แจ้งผู้จัดการ)`, { act: 'ids-claim', id: b.no, more: [{ act: 'idspair-open', id: b.key, label: 'จับคู่กับฟอร์มที่มี' }, { act: 'idsfix-open', id: b.no, label: 'แก้ไข / ไม่ต้องมีฟอร์ม' }, { act: 'go', view: 'book', label: 'ดูใบจอง', q: b.no }] });
  }
  for (const l of D.locks) {
    const br = l.car_br, who = l.owner;
    const unit = l.vin ? l.vin : `Quota ${l.ref}`;
    const cust = l.booking ? l.booking.cust || '' : l.type === 'temp' ? l.prospect || '' : l.dealer_name || '';
    if (l.idsAsk && ['pending', 'approved', 'allocated'].includes(l.status)) add('idsask:' + l.id, { sales: who, br, roles: ['sales', 'manager'] }, 'bad', 'IDS จัดสรรรถที่มีล็อกให้ลูกค้าชื่ออื่น',
      `${unit} · ล็อกให้ ${cust || '–'} (${who || ''}) · IDS จัดสรรให้ ${l.idsInfo.cust || '–'}${l.idsInfo.no ? ' ใบจอง ' + l.idsInfo.no : ''} · ผู้จัดการเลือกใบจองที่ตรง`, { act: 'lock-goto', id: l.id, q: 'list', label: 'เลือกใบจองที่ตรง' });
    // IDS allocated this car to another deal (or it is sold / invoiced): the request or lock here must be closed
    if (l.idsTook && !l.idsTook.same && ['pending', 'approved'].includes(l.status)) {
      const t = l.idsTook, why = t.st === 'booked' ? `IDS จัดสรรให้ใบจอง ${t.no || ''}${t.cust ? ' ' + t.cust : ''} แล้ว` : `ส่งมอบแล้ว${t.cust ? ' ให้ ' + t.cust : ''}`;
      add('idstook:' + l.id, { sales: who, br, roles: ['sales', 'manager'] }, 'bad', `${l.status === 'pending' ? 'คำขอล็อก' : 'ล็อก'}ใช้ไม่ได้แล้ว: ${why}`,
        `${unit} · ${specLabelText(l.spec)} · ${cust} · เซลล์ ${who || l.sales_nick || ''} · ผู้จัดการกด${l.status === 'pending' ? 'ไม่อนุมัติ' : 'ปล่อยล็อก'}เพื่อปิดรายการ`, { act: 'lock-goto', id: l.id });
      continue;
    }
    { const so = lockSpecOff(l, D); if (so) add('lkspec:' + l.id, { br: l.bk_br || (so.a && so.a.br) || l.car_br, roles: ['admin', 'manager'] }, 'warn', `ล็อกข้ามสเปก · แก้ไขใบจอง${so.ids ? 'ใน IDS' : ''}เป็นสเปกของรถ`,
      `${(so.a && so.a.cust) || so.b.cust || ''} · ${l.vin || 'Quota ' + (l.ref || '')} · ${specOffText(so)}`, so.a ? { act: 'at-open', id: so.a.id, label: 'เปิดใบจอง' } : null); }
    if (l.status === 'pending' && !l.idsTook && !l.superseded && !l.bkDone) add('lockp:' + l.id, { br, roles: ['manager'] }, 'warn', l.type === 'temp' ? 'ขอล็อกชั่วคราว รออนุมัติ' : l.type === 'dealer' ? 'ขอล็อกแลก/ขายดีลเลอร์ รออนุมัติ' : 'ขอล็อกให้ใบจอง รออนุมัติ', `${unit} · ${specLabelText(l.spec)} · ${who || l.sales_nick || ''}${l.sheet_text || l.imported ? ' · จากชีต Stock' : ''}`, { act: 'lock-goto', id: l.id });
    // the last day of a 15-day lock: the manager extends or releases; no update = the queue is released on releaseOn
    if (l.over && l.live) add(`lkage:${l.id}:${Math.floor((l.over - 1) / 7)}`, { sales: who, br, roles: ['sales', 'manager'] }, 'warn', `ล็อกค้างมา ${l.heldDays} วัน · ตรวจว่ายังใช้คันนี้ไหม`,
      `${unit} · ${specLabelText(l.spec)}${cust ? ' · ' + cust : ''} · เซลล์ ${who || '–'} · เกินกำหนด ${l.days || ''} วันมา ${l.over} วัน · ยังใช้: ไม่ต้องทำอะไร · ไม่ใช้แล้ว: ปล่อยล็อก`, l.vin ? { act: 'xfer-open', id: l.vin, label: 'เปิดรถ' } : { act: 'go', view: 'lock', sub: 'active', label: 'ดูล็อก' });
    if (l.mgrDue) add('lockx:' + l.id, { br, roles: ['manager'] }, 'warn', `ครบ ${l.days} วันแล้ว${l.finWait ? ' ไฟแนนซ์ยังไม่ผ่าน' : ''} ต่อล็อกหรือปล่อย`,
      `${unit} · ${cust} · เซลล์ ${who || ''} · ถ้าไม่ต่อ ระบบปล่อยคิววันที่ ${fmtD(l.releaseOn)}`, { act: 'go', view: 'lock', sub: 'active' });
    // a manager locked a car of another branch (2/11): the owner branch is told and may release it (with a reason); the asking branch is told when it is released
    if (l.req_br && l.req_br !== l.car_br) {
      if (['approved', 'allocated'].includes(l.status)) add('lockc:' + l.id, { br: l.car_br, roles: ['admin', 'manager'] }, 'warn', `รถของสาขา ${l.car_br} ถูกผู้จัดการสาขา ${l.req_br} ล็อกแล้ว`,
        `${unit} · ${specLabelText(l.spec)}${cust ? ' · ' + cust : ''} · ${l.status === 'approved' ? `ล็อกถึง ${fmtD(l.end)} · ` : ''}ไม่ว่างแล้ว · ผู้จัดการสาขา ${l.car_br} ปลดล็อกได้ (ต้องใส่เหตุผล)`, { act: 'lock-goto', id: l.id, label: 'ดู / ปลดล็อก' });
      if (l.status === 'released' && l.rel && !l.rel.self && daysBetween(l.rel.at.slice(0, 10), today) <= 7) add('lockrel:' + l.id, { br: l.req_br, roles: ['admin', 'manager'] }, 'bad', `ล็อกรถสาขา ${l.car_br} ที่สาขาคุณขอไว้ ถูกปลดแล้ว`,
        `${unit} · ${specLabelText(l.spec)}${cust ? ' · ' + cust : ''} · เหตุผล: ${l.rel.reason || '–'}`, { act: 'lock-goto', id: l.id, label: 'ดู' });
    }
    if (l.finDue) add('lockf:' + l.id, { sales: who, br, roles: ['sales'] }, 'warn', 'ครบ 15 วัน อัปเดตสถานะไฟแนนซ์', `${unit} · ${cust} · ผู้จัดการต้องต่อล็อกภายใน ${fmtD(addDays(l.releaseOn, -1))} ไม่งั้นระบบปล่อยคิว`, l.booking && l.booking.app ? { act: 'at-open', id: l.booking.app.id } : null);
    else if (!l.mgrDue && l.status === 'approved' && !l.hold && l.live && l.daysLeft !== null && l.daysLeft <= 2 && l.daysLeft >= 0) add('locke:' + l.id, { sales: who, br, roles: ['sales', 'manager'] }, 'warn', `ล็อกจะหมดใน ${l.daysLeft} วัน`, `${unit} · ${l.type === 'temp' ? 'ลูกค้าที่จะมาจอง ' + (l.prospect || '') : cust}`, { act: 'go', view: 'lock', sub: 'active' });
    if (l.autoReleased && daysBetween(l.releaseOn, today) <= 3) add('lockr:' + l.id, { sales: who, br, roles: ['sales', 'manager'] }, 'muted', `ปล่อยคิวแล้ว: ครบ ${l.days} วัน ผู้จัดการไม่ได้ต่อ`, `${unit} · ${cust} · รถกลับเป็นว่าง ต้องการรถคันนี้ให้ขอล็อกใหม่`, { act: 'go', view: 'lock', sub: 'active' });
    if (l.type === 'temp' && l.status === 'bumped' && l.bumped_at && daysBetween(l.bumped_at.slice(0, 10), today) <= 3)
      add('lockb:' + l.id, { sales: who, br, roles: ['sales', 'manager'] }, 'bad', 'มีคนจองรถคันนี้ไปก่อนแล้ว',
        `${unit} ที่${l.prospect ? ` ${l.owner || ''} ล็อกชั่วคราวไว้ให้ ${l.prospect}` : 'ล็อกชั่วคราวไว้'} ถูกล็อกให้ใบจองของ ${l.bumped_by || ''} ล็อกชั่วคราวถูกปล่อยแล้ว`, { act: 'lock-goto', id: l.id });
    if (l.type === 'temp' && (l.status === 'pending' || l.status === 'approved') && (l.bumped || l.challenged)) {
      const h = l.bumped || l.challenged;
      add('lockb:' + l.id, { sales: who, br, roles: ['sales', 'manager'] }, 'bad', l.bumped ? 'มีคนจองรถคันนี้ไปก่อนแล้ว' : 'มีคนแนบใบจองขอรถคันนี้ก่อน',
        `${unit} ที่คุณล็อกชั่วคราวไว้ให้ ${l.prospect || 'ลูกค้า'} ตอนนี้${l.bumped ? 'ถูกล็อกให้ใบจองของ' : 'มีคำขอล็อกจากใบจองของ'} ${h.owner || ''} ${l.bumped ? 'ล็อกชั่วคราวของคุณถูกปล่อย' : 'รอผู้จัดการอนุมัติ'}`, { act: 'go', view: 'lock', sub: 'active' });
    }
  }
  // a manager swapped the car of a booking (same spec): the other branch's manager is told, the sales sees the new frame,
  // and the admins update the allocation in IDS
  for (const l of D.locks) {
    const sw = l.swap;
    if (!sw || !sw.at || daysBetween(sw.at.slice(0, 10), today) > 3) continue;
    const cust = l.booking ? l.booking.cust || '' : '';
    const txt = `${cust ? cust + ' · ' : ''}${specLabelText(l.spec)} · ${sw.from_vin} (${sw.from_br || '?'}) → ${sw.to_vin} (${sw.to_br}) · ${sw.reason}${sw.note ? ' ' + sw.note : ''} · โดย ${sw.role}`;
    const go = { act: 'go', view: 'lock', sub: 'active' };
    if (mgrRoleOf(sw.to_br) !== sw.rk) add('swap:' + l.id, { br: sw.to_br, roles: ['manager'] }, 'warn', `เปลี่ยนคัน: ใช้รถสาขา ${sw.to_br} ให้ใบจองแล้ว (แจ้งให้ทราบ)`, txt, go);
    if (l.owner) add('swaps:' + l.id, { sales: l.owner, br: sw.bk_br, roles: ['sales'] }, 'warn', 'ผู้จัดการเปลี่ยนคันรถของลูกค้าแล้ว', txt, l.booking && l.booking.app ? { act: 'at-open', id: l.booking.app.id } : go);
    if (l.status === 'approved') add('swapa:' + l.id, { br: sw.to_br, roles: ['admin'] }, 'warn', 'เปลี่ยนคันแล้ว จัดสรรคันใหม่ใน IDS', txt, go);
    if (['allocated', 'assigned'].includes(sw.was) && sw.from_br) add('swapo:' + l.id, { br: sw.from_br, roles: ['admin'] }, 'warn', 'เปลี่ยนคันแล้ว ยกเลิกการจัดสรรคันเดิมใน IDS', txt, go);
  }
  // a manager (or the executive) acted on a lock of a branch another manager looks after: tell that manager (3 days)
  for (const l of D.locks) {
    const own = mgrRoleOf(l.car_br); if (!own) continue;
    (l.history || []).forEach((h, i) => {
      if (!h.rk || h.rk === own || !(h.rk === 'exec' || MGR_OF[h.rk]) || !h.at || daysBetween(h.at.slice(0, 10), today) > 3 || /^ขอ|^ถอน/.test(h.act || '')) return;
      const cust = l.booking ? l.booking.cust || '' : l.prospect || '';
      add('xmgr:' + l.id + ':' + i, { br: l.car_br, roles: ['manager'] }, 'warn', `${h.act} ล็อกสาขา ${l.car_br} โดย ${h.role} (แจ้งให้ทราบ)`,
        `${l.vin || 'Quota ' + l.ref} · ${specLabelText(l.spec)}${cust ? ' · ' + cust : ''}${h.note ? ' · ' + h.note : ''}`, { act: 'go', view: 'lock', sub: 'active' });
    });
  }
  for (const r of D.receipts) if (r.status === 'pending') add('recv:' + r.id, { br: r.br, roles: ['admin', 'manager'] }, 'warn', 'รับรถเข้า รอยืนยัน', `${r.doc_no || ''} · ${(r.cars || []).length} คัน`, { act: 'recv-open', id: r.id });
  for (const a of D.at) {
    if (a.cancelled || a.demo) continue;
    if (false && (a.flow.done.delivered || a.flow.lateUpdate) && !a.flow.done.confirmed) add('conf:' + a.id, { br: a.br, roles: ['manager'] }, 'warn', 'ส่งมอบแล้ว รอผู้จัดการยืนยัน', `${a.cust} · ${a.model} · เซลล์ ${a.sales}`, { act: 'at-open', id: a.id });
  }
  // a car asked for / sent to another branch: the other branch's admin and manager are told (ตกลง 2/11)
  for (const [vin, o] of S.vehicles) {
    const x = o && o.xfer, c = x && D.cars.get(vin); if (!c) continue;
    const to = x.dir === 'pull' ? x.from : x.to;
    add('xfer:' + vin, { br: to, roles: ['admin', 'manager'] }, 'warn', x.dir === 'pull' ? `สาขา ${x.to} ขอรถเข้าสาขา กดยืนยันย้าย Stock` : `สาขา ${x.from} แจ้งขายรถให้สาขา ${x.to} กดรับรถเข้า Stock`,
      `${vin} · ${specLabelText(c.spec)} · ${x.role || ''}${x.note ? ' · ' + x.note : ''}`, { act: 'xfer-open', id: vin, label: x.dir === 'pull' ? 'ดูคำขอ' : 'ดูรายการ' });
  }
  for (const br of BRS) {
    const m = D.X.src[br];
    const d = m && m.stock ? daysBetween(m.stock.asof, today) : null;
    if (d !== null && d > 3) add('stale:' + br, { br, roles: ['admin'] }, 'muted', `ไฟล์ Stock IDS สาขา ${br} เก่า ${d} วัน`, 'อัปโหลดไฟล์ล่าสุดเพื่อให้การจับคู่และการแจ้งเตือนถูกต้อง', { act: 'go', view: 'upload' });
  }
  if (typeof ltNotices === 'function') ltNotices(D, add);
  if (typeof bkstatNotices === 'function') bkstatNotices(D, add);
  // the same customer name locked / asked for on two cars or quota slots (11/11): the manager of the seller's branch looks
  { const g = new Map();
    for (const l of D.locks) {
      if (!(l.live || l.status === 'pending') || l.type === 'dealer') continue;
      const t = l.sheet_text && l.sheet_text.includes('/') ? sheetNorm(l.sheet_text) : l.prospect ? sheetNorm(`${l.sales || l.sales_nick || ''}/${l.prospect}`) : '';
      if (!t || /\/$/.test(t)) continue;
      (g.get(t) || g.set(t, []).get(t)).push(l);
    }
    for (const [t, ls] of g) {
      const uid = l => l.vin || ((D.quota.find(q => q.ref === l.ref) || {}).vin) || 'Quota ' + l.ref;   // a quota slot with the car's frame number = the same car (11/11)
      const units = [...new Set(ls.map(uid))]; if (units.length < 2) continue;
      const l0 = ls[0], who = l0.sales || l0.owner || null, br = (who && salesBranch(who)) || l0.bk_br || l0.car_br;
      add('lockdup:' + t, { br, roles: ['manager'] }, 'warn', `ล็อกชื่อซ้ำ ${units.length} คัน: "${l0.sheet_text || l0.prospect}"`,
        `${ls.map(l => `${l.car_br} ${l.vin || 'Quota ' + l.ref} (${l.status === 'pending' ? 'รออนุมัติ' : 'ล็อกแล้ว'})`).join(' · ')}${who ? ' · เซลล์ ' + who : ''} · เลือกเก็บคันเดียว`, { act: 'go', view: 'lock', sub: 'active', label: 'ดู' });
    } }
  // 24/11: a quota lock that could not follow its car on its own (two cars, the car already locked, a request the old rule queued)
  if (typeof qtReviews === 'function') for (const r of qtReviews(D)) {
    const ls = r.ids.map(id => D.locks.find(x => x.id === id)).filter(Boolean), l0 = ls[0] || {};
    add('qtf:' + r.key, { br: l0.car_br, roles: ['manager'] }, 'bad', `ตรวจ: ${r.ref ? 'Quota ' + r.ref + ' → ' : ''}รถ ${r.vins.join(' / ')}`,
      `${r.kind === 'multi' ? 'Quota นี้ชี้ไปที่รถหลายคัน เลือกคันที่ใช่' : 'มีล็อกมากกว่า 1 รายการบนคันเดียว เลือกรายการที่เก็บไว้'} · ${ls.map(l => `"${ltTextOf(l)}" (${l.status === 'pending' ? 'รออนุมัติ' : 'ล็อกแล้ว'})`).join(' · ')}`,
      { act: 'qtf-open', id: r.key, label: 'เลือก' });
  }
  for (const br of BRS) {
    const n = D.bookings.filter(b => b.br === br && b.state === 'gone');
    if (n.length) add('bkgone:' + br, { br, roles: ['admin', 'manager'] }, 'bad', `ใบจอง IDS ${n.length} ใบ ไม่อยู่ในไฟล์ Booking ล่าสุด · รอตรวจ`,
      `${n.slice(0, 3).map(b => `${b.no} ${b.cust || ''}`).join(', ')}${n.length > 3 ? ' …' : ''} · ยังไม่หาย แต่ไม่นับคิวจนกว่าผู้จัดการจะตอบ (ยังจองอยู่ / ยกเลิก)`, { act: 'go', view: 'upload', label: 'ตรวจ' });
  }
  // cars kept as "รอตรวจ" (not in the latest Stock IDS file, no invoice, nobody answered): the branch admin / manager say where each went
  for (const br of BRS) {
    const n = [...D.cars.values()].filter(c => c.br === br && c.status === 'review');
    if (n.length) add('review:' + br, { br, roles: ['admin', 'manager'] }, 'bad', `รถ ${n.length} คัน ไม่อยู่ในไฟล์ Stock IDS ล่าสุด · รอตรวจ ตอบว่าไปไหน`,
      `${n.slice(0, 4).map(c => c.vin).join(', ')}${n.length > 4 ? ' …' : ''} · ยังไม่หายจากเว็บ แต่ล็อก/ขายไม่ได้จนกว่าจะตอบ (ยังอยู่ = กลับเป็นรถว่าง)`, { act: 'go', view: 'upload', label: 'ตรวจ' });
  }
  return out;
}
const specLabelText = k => { const [m, g, c] = String(k || '?|?|?').split('|'); return `${m} ${gradeShort(m, g)} ${colorTxt(m, c)}`; };
function myAlerts(D) {
  const r = S.role.role, mine = [];
  for (const a of D.alerts) {
    const t = a.to;
    // a notice already read (or made by this person) is gone (10/11)
    if (a.act && a.act.ack && S.me && (a.act.by === S.me.id || ((a.act.acks || {})[S.me.id] || []).includes(String(a.act.id).split('|')[1]))) continue;
    if (r === 'sales') { if (t.roles.includes('sales') && t.sales && t.sales === S.role.sales) mine.push(a); }
    else if (r === 'admin') { if (t.roles.includes('admin') && t.br === S.role.branch) mine.push(a); }
    else if (r === 'aum' || r === 'nuch') { if (t.roles.includes('manager') && (!t.br || MGR_BR[r].includes(t.br))) mine.push(a); }
    else if (r === 'exec') { if (t.roles.includes('manager') || t.roles.includes('exec')) mine.push(a); }
  }
  // requests waiting for a decision come first, so they are not buried under the "not in IDS" list
  const PRI = ['chg:', 'idstook:', 'lockp:', 'lockx:', 'ownerd:', 'conf:', 'swapa:', 'swapo:', 'swap:', 'swaps:', 'chgd:', 'refund:', 'gform:', 'owner:', 'matchq:'];
  const pri = a => { const i = PRI.findIndex(k => a.id.startsWith(k)); return i < 0 ? 99 : i; };
  return mine.sort((x, y) => pri(x) - pri(y));
}
// S.brScope: the branches a manager looks after, set while drawing their sales / analysis tabs (13/10)
const inBr = x => S.br ? x.br === S.br : (!S.brScope || S.brScope.includes(x.br));
// the person who did it, or the branch manager, can reverse the last lock action within UNDO_HOURS
// the person who pressed it can undo within 24 hours; the manager of the car's branch (พี่อั้ม for dealer trades) at any time (ตกลง 13/10)
const lkD = l => (l && l.id && derive().locks.find(x => x.id === l.id)) || l;
const lockMgr = l => l.type === 'dealer' ? perms().approveDealer || canLockMgr(l) : canLockMgr(l);
const canUndo = l => !!(l.undo && l.undo.at && ['pending', 'approved', 'allocated', 'rejected', 'released', 'withdrawn'].includes(l.status) && (lockMgr(l) || (l.undo.role === roleLabel() && Date.now() - Date.parse(l.undo.at) < UNDO_HOURS * 3600e3)));
// the managers are equal, so the screen says which of them acted
const decidedBy = l => { const h = [...(l.history || [])].reverse().find(x => /อนุมัติ|ไม่อนุมัติ|ผู้จัดการ|ปล่อยล็อก|จัดสรร/.test(x.act || '')); return h || null; };

// ------------------------------------------------------------------ store: shared db when available, in-page otherwise
let DB = null, USER = null;
const COLS = ['bookings', 'locks', 'vehicles', 'receipts', 'ids', 'uploads', 'ref'];
async function write(col, id, data) {
  if (S.mode === 'readonly') { toast('บัญชีนี้ดูได้อย่างเดียว บันทึกไม่ได้', 'bad'); return false; }
  const body = plain(data);
  // a vehicle record never loses what it held: every field that is replaced or cleared goes into hist first (who changed it, when)
  if (col === 'vehicles') {
    const prev = S.vehicles.get(id) || {}, hist = [...(body.hist || prev.hist || [])];
    for (const k of new Set([...Object.keys(prev), ...Object.keys(body)])) {
      if (k === 'hist' || prev[k] == null || JSON.stringify(prev[k]) === JSON.stringify(body[k] ?? null)) continue;
      hist.push({ k, old: prev[k], ...actor() });
    }
    if (hist.length) body.hist = hist;
  }
  if (DB) {
    try { await DB.collection(col).doc(id).set(body); }
    catch (e) {
      const canW = e && e.code === 'invalid_argument' && USER ? await USER.can('data.write').catch(() => null) : null;
      if (e && (e.code === 'not_granted' || canW === false)) { S.mode = 'readonly'; renderChrome(); toast('บัญชีนี้ไม่มีสิทธิ์บันทึก ขอสิทธิ์ Editor จากเจ้าของหน้า', 'bad'); }
      else if (e && e.code === 'invalid_argument') toast('บันทึกไม่ได้ ข้อมูลใหญ่เกินหรือรูปแบบไม่ถูกต้อง', 'bad');
      else if (e && e.code === 'quota_exceeded') toast('พื้นที่เก็บข้อมูลเต็ม', 'bad');
      else toast('บันทึกไม่สำเร็จ ลองอีกครั้ง', 'bad');
      return false;
    }
  }
  // apply locally at once; the shared snapshot that follows carries the same data
  S[col].set(id, body);
  if (col === 'ids') S.idsV++;
  S.dataV++;
  render();
  return true;
}
const newId = col => DB ? DB.collection(col).doc().id : col[0].toUpperCase() + rid();
// First action wins: both managers can have the same request open. Before a decision, hold a short lease on the record,
// read it fresh, and stop with "who already did it" when the request is no longer in the state the button was drawn for.
const lastStep = d => { const h = (d && d.history || []).slice(-1)[0]; return h ? `${h.act} โดย ${(h.by && S.profiles[h.by]) || h.role || ''} เมื่อ ${fmtDT(h.at)}` : ''; };
async function claimFresh(col, id, ok, stepOf = lastStep) {
  let cur = S[col].get(id) || null;
  if (DB) {
    try {
      const ref = DB.collection(col).doc(id);
      if (typeof ref.acquire === 'function') {
        const lease = await ref.acquire({ holder: S.me.id || 'tab-' + TAB_ID, ttlMs: 8000 });
        if (lease && !lease.acquired) { toast('มีคนกำลังทำรายการนี้อยู่ รอสักครู่แล้วลองอีกครั้ง', 'bad'); return null; }
      }
      if (typeof ref.get === 'function') {
        const snap = await ref.get();
        cur = snap.exists ? snap.data() : null;
        if (cur) { S[col].set(id, cur); S.dataV++; }
      }
    } catch (e) { /* fall back to what this view already has */ }
  }
  if (!cur) { toast('ไม่พบรายการนี้แล้ว', 'bad'); render(); return null; }
  if (!ok(cur)) { const w = stepOf(cur); toast(`มีคนดำเนินการรายการนี้ไปก่อนแล้ว${w ? ': ' + w : ''}`, 'bad'); render(); return null; }
  return JSON.parse(JSON.stringify(cur));
}
async function connect() {
  const cl = window.claude;
  if (!cl || typeof cl.use !== 'function') { S.mode = 'local'; render(); return; }
  try {
    const [db, user, sample, assets, downloads] = await Promise.all([cl.use('db'), cl.use('user'), cl.use('sample'), cl.use('assets'), cl.use('downloads')]);
    S.cap.downloads = downloads || null;
    USER = user;
    S.cap.sample = sample || null;
    S.cap.assets = assets || null;
    if (sample) { try { const lim = await sample.limits(); S.cap.images = lim && lim.images ? lim.images : null; } catch (e) { S.cap.images = null; } }
    if (user) {
      S.me = await user.me();
      if (await user.can('data.write') === false) S.mode = 'readonly';
    }
    if (!db) { S.mode = 'local'; render(); return; }
    DB = db;
    if (S.mode !== 'readonly') S.mode = 'shared';
    COLS.forEach(col => db.collection(col).onSnapshot(snap => {
      const prev = S[col], next = new Map(snap.docs.map(d => [d.id, d.data()]));
      S[col] = next;
      // 30/11: ref/avail is only for the quotation page: a change to it alone does not redraw this web
      if (col === 'ref' && prev && prev.size === next.size && [...next].every(([k, v]) => k === 'avail' || prev.get(k) === v)) return;
      (S.colsLoaded = S.colsLoaded || new Set()).add(col);   // 19/11: sweeps that write wait until every collection has arrived once
      if (col === 'ids') S.idsV++;
      S.dataV++;
      if (col === 'ids' && !S.seedTried && typeof carlogSeed === 'function') { S.seedTried = true; setTimeout(() => carlogSeed().catch(e => console.error('carlog seed', e)).then(() => perms().approve && perms().write && typeof lockIdsSync === 'function' ? lockIdsSync() : null).then(r => { if (r && (r.done || r.ask)) { toast(`ล็อกที่ IDS จัดสรรแล้ว: สำเร็จ ${r.done} · รอเลือกใบจอง ${r.ask}`); render(); } }).catch(e => console.error('lockids', e)), 6000); }
      scheduleRender();
    }, () => { toast('การเชื่อมต่อข้อมูลขาดหาย กรุณาโหลดหน้าใหม่', 'bad'); }));
    render();
  } catch (e) {
    S.mode = 'local'; render();
  }
}
// 30/11: the screen being touched or scrolled: new data waits until it stops (a redraw mid-scroll made phones stick)
let busyTimer = null;
['touchstart', 'touchmove', 'wheel'].forEach(ev => document.addEventListener(ev, () => { S.touchAt = Date.now(); }, { passive: true, capture: true }));
document.addEventListener('touchend', () => { S.touchAt = Date.now(); }, { passive: true, capture: true });
document.addEventListener('scroll', () => { S.touchAt = Date.now(); }, { passive: true, capture: true });
function scheduleRender() {
  if (S.touchAt && Date.now() - S.touchAt < 700) { if (!busyTimer) busyTimer = setTimeout(() => { busyTimer = null; scheduleRender(); }, 400); return; }
  // a phone photo picker is open: redrawing now would replace the file input and its choice would be lost
  if (S.picking && Date.now() - S.picking < 180000) { S.pendingRender = true; return; }
  const a = document.activeElement;
  if (a && /INPUT|SELECT|TEXTAREA/.test(a.tagName) && a.type !== 'file' && ($('#main').contains(a) || $('#modal-root').contains(a))) { S.pendingRender = true; return; }
  render();
}
document.addEventListener('focusout', () => setTimeout(() => {
  if (S.picking) return;
  if (S.pendingRender && !(document.activeElement && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName))) { S.pendingRender = false; render(); }
}, 0));

function actor() { return { by: S.me.id || null, role: roleLabel(), rk: S.role.role, at: new Date().toISOString() }; }
async function names(ids) {
  const want = [...new Set(ids.filter(Boolean))].filter(id => !(id in S.profiles));
  if (!USER || !want.length) return;
  want.forEach(id => { S.profiles[id] = ''; });
  try { const ps = await USER.profiles(want); want.forEach(id => { S.profiles[id] = ps[id]?.name || ''; }); render(); } catch (e) { /* names are optional */ }
}
const who = h => {
  const n = h && h.by ? S.profiles[h.by] : '';
  return n ? `${esc(n)} <span class="text-muted">· ${esc(h?.role || '')}</span>` : `<span class="text-muted">${esc(h?.role || '')}</span>`;
};

// ------------------------------------------------------------------ photos and AI reading
async function shrink(file, max = 2000, q = 0.85) {
  // decode with createImageBitmap, falling back to an <img> element (iPhone gallery photos are often HEIC,
  // which some phones only decode that way); always hand back a JPEG so storage and AI accept it
  let src = null, w = 0, h = 0, url = null;
  try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); w = src.width; h = src.height; } catch (e) { src = null; }
  if (!src) {
    try {
      url = URL.createObjectURL(file);
      src = await new Promise((ok, bad) => { const im = new Image(); im.onload = () => ok(im); im.onerror = bad; im.src = url; });
      w = src.naturalWidth; h = src.naturalHeight;
    } catch (e) { src = null; }
  }
  try {
    if (!src || !w || !h) throw new Error('decode');
    const s = Math.min(1, max / Math.max(w, h));
    const cv = document.createElement('canvas');
    cv.width = Math.round(w * s); cv.height = Math.round(h * s);
    cv.getContext('2d').drawImage(src, 0, 0, cv.width, cv.height);
    const blob = await new Promise(r => cv.toBlob(b => r(b), 'image/jpeg', q));
    if (blob) return blob;
    throw new Error('encode');
  } catch (e) {
    if (/^image\/(jpeg|png|webp|gif)$/.test(file.type)) return file;
    const err = new Error('เปิดรูปนี้ไม่ได้ ลองเลือกรูป JPG/PNG หรือกดถ่ายรูปแทน'); err.code = 'decode'; throw err;
  } finally { if (url) try { URL.revokeObjectURL(url); } catch (e) { /* ignore */ } }
}
// Keeps the photo with the record. Returns an asset id, or null when this view cannot store files.
async function storeImage(blob) {
  if (S.cap.assets) {
    try {
      const r = await S.cap.assets.upload(blob, { type: blob.type && blob.type.startsWith('image/') ? blob.type : 'image/jpeg' });
      S.assetUrls[r.id] = r.url;
      return r.id;
    } catch (e) { toast(e && e.code === 'too_large' ? 'รูปใหญ่เกินไป' : 'เก็บรูปไม่สำเร็จ', 'bad'); return null; }
  }
  if (DB) return null;
  const id = 'local-' + rid();
  S.assetUrls[id] = URL.createObjectURL(blob);
  return id;
}
// on the AT Honda website (Supabase) photos come from private storage; in claude.ai from the artifact's store
const imgSrc = id => S.assetUrls[id] || (window.__assetUrl ? window.__assetUrl(id) : '/_blob/' + id);
const AI_ERR = {
  unavailable: 'หน้านี้ใช้ AI อ่านรูปไม่ได้ในมุมมองนี้ กรอกข้อมูลเองได้',
  not_granted: 'ยังไม่ได้อนุญาตให้หน้านี้ใช้ Claude อ่านรูป กรอกข้อมูลเองได้',
  sampling_disabled: 'บัญชีนี้ใช้ Claude อ่านรูปไม่ได้ กรอกข้อมูลเองได้',
  images_unavailable: 'มุมมองนี้ส่งรูปให้ AI ไม่ได้ กรอกข้อมูลเองได้',
  image_rejected: 'อ่านรูปนี้ไม่ได้ ลองถ่ายใหม่เป็น JPG หรือ PNG',
  rate_limited: 'ใช้ AI ถี่เกินไป รอสักครู่แล้วลองใหม่',
  invalid_json: 'AI ตอบไม่ครบ ลองกดอ่านอีกครั้ง',
  refused: 'AI ไม่อ่านรูปนี้ ลองรูปอื่นหรือกรอกเอง',
  session_expired: 'ต้องเข้าสู่ระบบ claude.ai ใหม่'
};
// ตกลง 29/11: ปิดการอ่านรูปด้วย AI ทุกช่องทาง ทุกช่องคีย์เอง
AI_ERR.off = 'ปิดการอ่านด้วย AI แล้ว กรอกข้อมูลเอง';
const aiMsg = e => AI_ERR[e && e.code] || 'AI อ่านไม่สำเร็จ ลองอีกครั้งหรือกรอกเอง';
async function aiRead(prompt, images, signal) {
  throw { code: 'off' };
  const sample = S.cap.sample; // eslint-disable-line no-unreachable
  if (!sample || !S.cap.images) throw { code: sample ? 'images_unavailable' : 'unavailable' };
  return sample.json(prompt, { images, signal, modelTier: 'default', cache: false });
}
const catalogHint = () => Object.entries(CATALOG).map(([m, gs]) => Object.entries(gs).map(([g, cs]) => `${m} | ${g} | ${cs.join(' ')}`).join('\n')).join('\n');

// vin -> {model, grade, color} from the stock files and the DL, built once per data version
let _vsm = null, _vsmK = null;
function vinSpecMap(X) {
  if (_vsm && _vsmK === X) return _vsm;
  const m = new Map();
  [...(X.cars || []), ...(X.inv || [])].forEach(c => { if (c.vin && c.model && c.grade && !m.has(c.vin)) m.set(c.vin, c); });
  // no frame number on the booking: the stock file / DL may still carry its booking number
  [...(X.cars || []), ...(X.inv || [])].forEach(c => { const n = c.bkno || c.no; if (n && c.model && c.grade && !m.has('no:' + n)) m.set('no:' + n, c); });
  _vsm = m; _vsmK = X; return m;
}

// the form's status column "รถ Demon" = a real customer buying a demo car (12/11); only a test drive (ทดลองขับ / เทสไดร์ in the model) is no booking
function demoSaleRec(r) { return !!(r && (r.demo_car || (r.demo && !/ทดลองขับ|เทสไดร์/.test(String(r.model_text || ''))))); }

// two spellings of one person: the IDS-match rule, or first name and surname each within two letters (นัฐกาน ↔ ณัฐกาน, ธรรมนุส ↔ ธรรมสุข)
function nameSpellOnly(x, y) {
  if (keyScore(nameKey(x), nameKey(y)) >= 2) return true;
  const parts = s => stripTitles(String(s || '').toLowerCase()).replace(/เเ/g, 'แ').replace(TONES, '').split(/\s+/).filter(Boolean);
  const lev = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
  const p = parts(x), q = parts(y);
  if (p.length < 2 || p.length !== q.length) return false;
  return p.every((w, i) => lev(w, q[i]) <= (w.length >= 5 ? 2 : 1));
}

// 5/12: "จองเพิ่ม" said by the sales who keyed the booking is a claim, not a decision: the duplicate check stays until an
// admin / manager / executive answers it (คีย์ซ้ำ → รวมใบ, or ไม่ซ้ำ ลูกค้าจอง 2 คัน)
function multiOk(m, otherId) { return !!m && (m.with || []).includes(otherId) && m.rk !== 'sales'; }
