// ------------------------------------------------------------------ commission per round (1/12): the calculator commCalc v2569-11.3
// (artifact "ค่าคอมเซลล์ · ตามข้อมูลเว็บ AT stock") run on the cars the manager confirmed for the round. The engine below is the
// artifact's own code, unchanged in its sums; the web feeds it from the booking (sale terms, ใบสั่งแต่งรถ, insurance) and from what
// the manager types for the seller and round (salary, CSI, absence, support, adjustments), kept in ref doc crun:<round>:<seller>.
(function (root) {
  var VERSION = 'v2569-11.3';
  var CH = { S1: 'STEP ช่อง 1', S2: 'STEP ช่อง 2', ST: 'STEP STOCK', MG: 'เหมา' };
  var VAT = 1.07;
  var num = function (v) { var n = Number(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(n) ? n : 0; };
  var has = function (v) { return v !== '' && v != null && isFinite(Number(String(v).replace(/,/g, ''))); };
  var fmt = function (n) { return (Math.round(n * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 }); };
  function accCom(it) {
    var pre = num(it.price) / VAT;
    if (it.kind === 'genuine') return { com: pre * 0.05, note: 'อุปกรณ์แท้ ' + fmt(pre) + ' (ก่อน VAT) × 5%' };
    if (it.kind === 'alt') {
      var left = pre - num(it.foc);
      return { com: left > 0 ? left * 0.2 : 0, note: 'ของเทียบ (' + fmt(pre) + ' − FOC ' + fmt(num(it.foc)) + ') × 20%' + (left > 0 ? '' : ' → ไม่เหลือ 0') };
    }
    if (it.kind === 'ult') return it.discounted ? { com: 200, note: 'Ultimate Care มีส่วนลด → เหมา 200' } : { com: pre * 0.10, note: 'Ultimate Care ' + fmt(pre) + ' (ก่อน VAT) × 10%' };
    return { com: 0, note: 'ไม่รู้จักประเภทอุปกรณ์' };
  }
  var INS = {
    y2_super: ['Super Pack ขายปีที่ 2', 200], gift_super: ['Super Pack AT แถมปีที่ 2', 100],
    triple_buy2: ['Triple Pack ขายปีที่ 2', 200], triple_gift3: ['Triple Pack AT แถมปีที่ 3', 100],
    b2s3_triple: ['Triple Pack แถม 2 ขาย 3', 300], y23_triple: ['Triple Pack ขายปีที่ 2+3', 500],
    gift_triple: ['Triple Pack AT แถมปีที่ 2 (หรือ 2+3)', 300],
    honda_y1: ['Honda แถม ปีที่ 1 (ไม่มีค่าคอม)', 0], at_y1: ['AT แถม ปีที่ 1 (ไม่มีค่าคอม)', 0]
  };
  function csiAmount(p) { if (p < 95) return -1000; if (p < 96) return -500; if (p <= 98) return 0; if (p <= 99) return 500; return 1000; }
  function insCom(it) { var t = INS[it.type]; return t ? { com: t[1], note: t[0] + ' ' + fmt(t[1]) } : { com: 0, note: 'ไม่รู้จักประเภทประกัน' }; }
  function commCalc(rows, monthly) {
    monthly = monthly || {};
    var lines = [], cars = [];
    rows.forEach(function (r, i) {
      var ch = r.channel, hasName = !!(r.name && String(r.name).trim());
      var o = (has(r.margin) && has(r.foc)) ? num(r.margin) - num(r.foc) : 0;
      var p = 0, pNote = '';
      if (ch === CH.S2 || ch === CH.ST) {
        if (o > 0) {
          if (ch === CH.S2) { p = Math.min(o * 0.2, 2000); pNote = 'min(' + fmt(o) + ' × 20%, 2,000)'; }
          else { p = Math.min(o * 0.5, 3000); pNote = 'min(' + fmt(o) + ' × 50%, 3,000)'; }
        } else { pNote = 'คงเหลือ ≤ 0 ไม่เข้าเงื่อนไข'; p = 'ไม่เข้าเงื่อนไข'; }
      } else if (ch === CH.S1) pNote = 'ช่อง 1 ไม่มีส่วนพิเศษ';
      else if (ch === CH.MG) pNote = 'เหมา ไม่นำมารวม Margin';
      var fnAt = 0, fnSrc = '';
      var share = ch === CH.S1 ? 0.2 : (ch === CH.ST ? num(r.fnShare) : 0);
      var pct = has(r.fnPct) ? num(r.fnPct) : 8;
      if (has(r.fnAt) && ch === CH.S1) { fnAt = num(r.fnAt); fnSrc = 'FN พิมพ์ในชีต ' + fmt(fnAt); }
      else if (has(r.fnAmount) && has(r.fnRate) && share > 0) {
        var yrs = Math.min(num(r.fnYears), 6), com = num(r.fnAmount) * num(r.fnRate) / 100 * yrs * pct / 100;
        fnAt = com * share;
        fnSrc = fmt(num(r.fnAmount)) + ' × ' + num(r.fnRate) + '% × ' + fmt(yrs) + ' ปี × ' + pct + '% = ' + fmt(com) + ' → AT ' + (share * 100) + '% = ' + fmt(fnAt);
      } else if (ch === CH.ST && !(share > 0)) fnSrc = 'STOCK: ยังไม่ได้กรอก Fn % ของคันนี้ → 0';
      var accList = (r.acc || []).map(accCom), insList = (r.ins || []).map(insCom);
      var accSum = accList.reduce(function (s, x) { return s + x.com; }, 0), insSum = insList.reduce(function (s, x) { return s + x.com; }, 0);
      cars.push({ idx: i + 1, name: r.name || '', channel: ch || '', o: o, p: p, pNote: pNote, ontop: num(r.ontop), fnAt: fnAt, fnSrc: fnSrc,
        accSum: accSum, accNote: accList.map(function (x) { return x.note; }), insSum: insSum, insNote: insList.map(function (x) { return x.note; }),
        hasName: hasName, isStep: (ch === CH.S1 || ch === CH.S2 || ch === CH.ST), isMG: ch === CH.MG });
    });
    var pick = function (f) { return cars.filter(f); };
    var c1 = pick(function (c) { return c.channel === CH.S1; }), c2 = pick(function (c) { return c.channel === CH.S2; }), cS = pick(function (c) { return c.channel === CH.ST; }), cM = pick(function (c) { return c.isMG; });
    var n1 = c1.length, n2 = c2.length, nS = cS.length, nM = cM.length, L25 = n1 + n2 + nS;
    var m1 = rows.filter(function (r) { return r.channel === CH.S1; });
    var K26v = m1.reduce(function (s, r) { return s + num(r.margin); }, 0), L26v = m1.reduce(function (s, r) { return s + num(r.foc); }, 0);
    var K27 = K26v - L26v, K28 = c2.reduce(function (s, c) { return s + c.o; }, 0), K29 = cS.reduce(function (s, c) { return s + c.o; }, 0);
    lines.push({ key: 'K25', label: 'จำนวนคัน (มีชื่อ)', value: cars.filter(function (c) { return c.hasName; }).length, src: 'นับแถวที่มีชื่อ' });
    lines.push({ key: 'L25', label: 'คันที่นับ STEP/Bonus (ช่อง1+ช่อง2+STOCK, ไม่รวมเหมา)', value: L25, src: n1 + ' + ' + n2 + ' + ' + nS + ' = ' + L25 });
    lines.push({ key: 'K26', label: 'Margin รวม ช่อง 1', value: K26v, src: 'ΣMargin แถวช่อง 1' });
    lines.push({ key: 'L26', label: 'FOC รวม ช่อง 1', value: L26v, src: 'ΣFOC แถวช่อง 1' });
    lines.push({ key: 'K27', label: 'คงเหลือ ช่อง 1', value: K27, src: fmt(K26v) + ' − ' + fmt(L26v) });
    lines.push({ key: 'K28', label: 'คงเหลือ ช่อง 2', value: K28, src: 'Σ(Margin − FOC) ช่อง 2' + (c2.length ? ' = ' + c2.map(function (c) { return fmt(c.o); }).join(' + ') : '') });
    lines.push({ key: 'K29', label: 'คงเหลือ รถ STOCK', value: K29, src: 'Σ(Margin − FOC) STOCK' });
    var rate30 = n1 >= 9 ? 0.30 : n1 >= 4 ? 0.25 : n1 >= 1 ? 0.20 : 0;
    var K30 = K27 > 0 ? K27 * rate30 : 0;
    lines.push({ key: 'K30', label: 'คอม MG ช่อง 1', value: K30, src: K27 > 0 ? (fmt(K27) + ' × ' + (rate30 * 100) + '% (ช่อง 1 = ' + n1 + ' คัน)') : 'คงเหลือช่อง 1 ≤ 0 → 0' });
    var sumP2 = c2.reduce(function (s, c) { return s + (typeof c.p === 'number' ? c.p : 0); }, 0);
    var K31 = K28 < 0 ? 0 : Math.min(sumP2, K28 * 0.2);
    lines.push({ key: 'K31', label: 'คอม MG ช่อง 2', value: K31, src: K28 < 0 ? 'คงเหลือช่อง 2 ติดลบ → 0' : 'min(ΣP ช่อง 2 = ' + fmt(sumP2) + ', ' + fmt(K28) + ' × 20% = ' + fmt(K28 * 0.2) + ')' });
    var K32 = cS.reduce(function (s, c) { return s + (typeof c.p === 'number' ? c.p : 0); }, 0);
    lines.push({ key: 'K32', label: 'คอม MG STOCK', value: K32, src: 'ΣP ของ STOCK (ต่อคันสูงสุด 3,000)' });
    var negs = [], nNeg = 0, Sm = 0;
    if (K27 < 0) { negs.push('ช่อง1 ' + fmt(K27)); Sm += K27; nNeg += n1; }
    if (K28 < 0) { negs.push('ช่อง2 ' + fmt(K28)); Sm += K28; nNeg += n2; }
    if (K29 < 0) { negs.push('STOCK ' + fmt(K29)); Sm += K29; nNeg += nS; }
    var excess = Sm + 5000 * nNeg, K33 = 0, src33;
    if (nNeg === 0) src33 = 'ไม่มีช่องติดลบ → 0';
    else if (Sm >= -20000) src33 = 'ยอดติดลบรวม ' + fmt(Sm) + ' ไม่ถึง −20,000 → ไม่หัก';
    else if (excess >= 0) src33 = 'เฉลี่ยต่อคันไม่เกิน −5,000 (ยอด ' + fmt(Sm) + ' ÷ ' + nNeg + ' คัน) → ไม่หัก';
    else { K33 = 0.1 * excess; src33 = 'ส่วนที่เกิน ' + fmt(Sm) + ' + 5,000×' + nNeg + ' = ' + fmt(excess) + ' × 10% = ' + fmt(K33); }
    lines.push({ key: 'K33', label: 'หักส่วนเกิน', value: K33, src: src33 });
    var K34 = L25 >= 8 ? L25 * 1000 : L25 === 7 ? 5500 : L25 === 6 ? 3000 : L25 === 5 ? 1000 : 0;
    lines.push({ key: 'K34', label: 'Bonus', value: K34, src: 'จำนวน STEP ' + L25 + ' คัน → ' + (L25 >= 8 ? L25 + ' × 1,000' : fmt(K34)) });
    var t1 = Math.min(L25, 3) * 1000, t2 = Math.min(Math.max(L25 - 3, 0), 5) * 2000, t3 = Math.max(L25 - 8, 0) * 3000, K35 = t1 + t2 + t3;
    lines.push({ key: 'K35', label: 'STEP (ขั้นส่วนเพิ่ม)', value: K35, src: 'คัน 1–3 ×1,000 = ' + fmt(t1) + ' + คัน 4–8 ×2,000 = ' + fmt(t2) + ' + คัน 9+ ×3,000 = ' + fmt(t3) });
    var K36 = cars.reduce(function (s, c) { return s + c.ontop; }, 0);
    lines.push({ key: 'K36', label: 'คอม Ontop', value: K36, src: 'ΣOntop ทุกคัน' });
    var fnSum = cars.reduce(function (s, c) { return s + c.fnAt; }, 0), accTotal = cars.reduce(function (s, c) { return s + c.accSum; }, 0), insTotal = cars.reduce(function (s, c) { return s + c.insSum; }, 0);
    var K37 = fnSum + accTotal + insTotal;
    lines.push({ key: 'K37', label: 'คอม FN + อุปกรณ์ + ประกัน', value: K37, src: 'FN (ช่อง 1 20% + STOCK ตามรายคัน) ' + fmt(fnSum) + ' + อุปกรณ์ ' + fmt(accTotal) + ' + ประกัน ' + fmt(insTotal) });
    var K38 = num(monthly.salary);
    lines.push({ key: 'K38', label: 'เงินเดือน', value: K38, src: 'กรอกเอง' });
    var K39 = num(monthly.support);
    lines.push({ key: 'K39', label: 'Sales support (จากอันดับไตรมาส)', value: K39, src: monthly.supportSrc || 'กรอกเอง' });
    var K40 = K30 + K31 + K32 + K33 + K34 + K35 + K36 + K37 + K38 + K39;
    lines.push({ key: 'K40', label: 'รวมค่าคอม', value: K40, src: 'รวมรายการด้านบน' });
    var csiPct = monthly.csiPct, K42 = has(csiPct) ? csiAmount(num(csiPct)) : num(monthly.csi);
    lines.push({ key: 'K42', label: 'หัก/เพิ่ม CSI', value: K42, src: has(csiPct) ? 'CSI ' + num(csiPct) + '% → ' + fmt(K42) : 'ยังไม่กรอก CSI' });
    var K43 = -(num(monthly.absentDays) * 500 + num(monthly.lateMinutes) * 5);
    lines.push({ key: 'K43', label: 'ขาดงาน และ สาย', value: K43, src: '−(' + num(monthly.absentDays) + ' วัน × 500 + ' + num(monthly.lateMinutes) + ' นาที × 5)' });
    var K44 = nM * 1000;
    lines.push({ key: 'K44', label: 'เหมา', value: K44, src: nM + ' คันเหมา × 1,000' });
    var adjList = (monthly.adjustments || []).filter(function (a) { return has(a.amount); }), ADJ = adjList.reduce(function (s, a) { return s + num(a.amount); }, 0);
    lines.push({ key: 'ADJ', label: 'รายการปรับแก้ (+/−)', value: ADJ, src: adjList.length ? adjList.map(function (a) { return (a.label || 'ไม่ระบุ') + ' ' + (num(a.amount) >= 0 ? '+' : '') + fmt(num(a.amount)); }).join(' · ') : 'ไม่มี' });
    var K45 = K40 + K42 + K43 + K44 + ADJ;
    lines.push({ key: 'K45', label: 'ยอดสุดท้าย (ก่อนหัก ภงด./ปกส.)', value: K45, src: 'รวมค่าคอม + เหมา + CSI + ขาด/สาย + ปรับแก้' });
    var oldCom = num(monthly.oldCarCom);
    lines.push({ key: 'OLD', label: 'ค่าคอมรถเก่า (แยกนอกยอดสุทธิ)', value: oldCom, flag: 'แบ่งให้เซลล์ยังไม่ยืนยัน', src: 'กรอกเอง (1–2 คัน 7,000 / 3 คันขึ้นไป 8,000 ต่อคัน)' });
    return { version: VERSION, lines: lines, cars: cars, K: { K40: K40, K45: K45 } };
  }
  function salesSupport(months) {
    months = months || [];
    var total = months.reduce(function (s, m) { return s + num(m.newCars); }, 0), old = months.reduce(function (s, m) { return s + num(m.oldCars); }, 0), avg = total / 3;
    var newRank = avg >= 6 ? 'A' : avg >= 5 ? 'B' : avg >= 4 ? 'C' : avg >= 3 ? 'D' : 'E';
    var oldRank = old >= 3 ? 'A' : old === 2 ? 'B' : old === 1 ? 'C' : 'E';
    var ord = { A: 1, B: 2, C: 3, D: 4, E: 5 }, rank = ord[newRank] >= ord[oldRank] ? newRank : oldRank;
    var per = { A: 9000, B: 6000, C: 4000, D: 3000, E: 0 }[rank];
    return { total: total, avg: avg, old: old, newRank: newRank, oldRank: oldRank, rank: rank, perMonth: per,
      src: 'รถใหม่ ' + total + ' คัน (เฉลี่ย ' + fmt(avg) + '/เดือน) → ' + newRank + ' · รถเก่า ' + old + ' คัน → ' + oldRank + ' · ใช้อันดับต่ำกว่า ' + rank + ' = ' + fmt(per) + ' บาท/เดือน' };
  }
  root.CommCalc = { commCalc: commCalc, VERSION: VERSION, CH: CH, salesSupport: salesSupport, accCom: accCom, insCom: insCom, csiAmount: csiAmount };
})(typeof globalThis !== 'undefined' ? globalThis : this);

// ---------- web → engine
const CR_CH = { '1': 'S1', '2': 'S2', stock: 'ST', mg: 'MG' };
function crunId(R, seller) { return `crun:${R}:${seller || ''}`; }
function crunDoc(R, seller) { return S.ref.get(crunId(R, seller)) || {}; }
// insurance years 2–3 → the commission table (Super = 2-year pack, Triple = 3-year); AT/Honda year 1 earn nothing
function crIns(d) {
  const y2 = d.ins2_by || '', y3 = d.ins3_by || '', B = 'ลูกค้าซื้อ', A = 'AT แถม';
  if (!y2 && !y3) return [];
  if (!y3) return y2 === B ? ['y2_super'] : y2 === A ? ['gift_super'] : [];
  if (y2 === A && y3 === B) return ['b2s3_triple'];
  if (y2 === B && y3 === B) return ['y23_triple'];
  if (y2 === A && y3 === A) return ['gift_triple'];
  if (y2 === B && y3 === A) return ['triple_buy2', 'triple_gift3'];
  return [];
}
// accessories the customer paid for (ใบสั่งแต่งรถ): Honda genuine 5% · Ultimate Care 10% (200 if discounted) · other brands 20% of what is left over FOC
function crAcc(a) {
  const po = (a.rec.flow && a.rec.flow.po) || {};
  return (po.items || []).filter(x => x.cpay && poCharge(x) > 0).map(x => {
    const price = poCharge(x);
    if (/ultimate/i.test(x.cat || '') || x.ucare) return { kind: 'ult', price, discounted: num(x.sale) > 0 && price < num(x.sale) };
    if (/honda แท้/i.test(x.vendor || '')) return { kind: 'genuine', price };
    return { kind: 'alt', price, foc: num(x.cost) * (num(x.qty) || 1) };
  });
}
function crRow(a, D, run) {
  const d = a.rec.deal || {}, s = saleSum(a, D), cash = isCash(a.rec), set = (run.cars || {})[a.id] || {};
  const chK = set.mg ? 'MG' : cash ? 'S1' : set.ch === 'ST' ? 'ST' : CR_CH[d.at_step] || '', ch = chK ? CommCalc.CH[chK] : '';
  const r = { name: a.cust || '', channel: ch, margin: s.margin === null ? '' : s.margin, foc: num(s.disc) + num(s.foc.v), acc: crAcc(a), ins: crIns(d).map(t => ({ type: t })), ontop: num(set.ontop), fnShare: chK === 'ST' ? num(set.fs) / 100 : 0 };
  if (!cash && d.fin_amount && d.rate !== null && d.term) { r.fnAmount = d.fin_amount; r.fnRate = d.rate; r.fnYears = num(d.term) / 12; r.fnPct = d.fn_pct ?? 8; }
  const warn = [];
  if (!chK) warn.push('ยังไม่ระบุช่อง STEP');
  if (chK === 'ST' && !num(set.fs)) warn.push('STOCK: ยังไม่ใส่ Fn %');
  return { a, r, chK, set, warn, cash };
}
function crCars(D, R, seller) { return D.at.filter(a => !a.cancelled && (a.sales || '') === seller && claimOf(a) && claimOf(a).status === 'ok' && claimOf(a).round === R); }
function crCalc(D, R, seller) {
  const run = crunDoc(R, seller), xs = crCars(D, R, seller).map(a => crRow(a, D, run));
  const res = CommCalc.commCalc(xs.map(x => x.r), { salary: run.salary, support: run.support, supportSrc: run.support_src, csiPct: run.csi, absentDays: run.absent, lateMinutes: run.late, adjustments: run.adj || [], oldCarCom: run.old });
  const old = res.lines.find(l => l.key === 'OLD'); if (old) { old.label = 'รถเก่า'; old.flag = ''; old.src = 'กรอกเอง (1–2 คัน 7,000 / 3 คันขึ้นไป 8,000 ต่อคัน)'; }
  res.lines.push({ key: 'NET', label: 'สรุปรวมค่าคอม', value: num(res.K.K45) + num(old && old.value), src: 'รวมคอม + รถเก่า + CSI + ขาด/สาย + เหมา + ปรับแก้' });
  const L = k => res.lines.find(l => l.key === k) || { value: 0 };
  return { run, xs, res, L, warn: xs.some(x => x.warn.length), csiOk: run.csi !== undefined && run.csi !== null && run.csi !== '' };
}
// the sellers of the round (cars confirmed in the manager's branches)
function crSellers(D, R) {
  const m = new Map();
  for (const a of D.at) { const c = claimOf(a); if (!a.cancelled && c && c.round === R && claimScopeOk(a) && ['ok', 'sent'].includes(c.status)) { const k = a.sales || ''; const e = m.get(k) || { s: k, br: a.br, ok: 0, wait: 0 }; c.status === 'ok' ? e.ok++ : e.wait++; m.set(k, e); } }
  return [...m.values()].sort((p, q) => q.ok - p.ok || String(p.s).localeCompare(String(q.s), 'th'));
}
const crM = v => ((Math.round(num(v) * 100) / 100) || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
function crLinesTable(c, keys) {
  return `<table class="w-full text-sm">${keys.map(k => { const l = c.L(k); return `<tr class="border-t border-line"><td class="py-1 pr-2">${esc(l.label || '')}${l.flag ? ` <span class="chip" style="background:var(--warn-soft);color:var(--warn)">${esc(l.flag)}</span>` : ''}<div class="text-xs text-muted">${esc(l.src || '')}</div></td><td class="py-1 text-right num nowrap ${k === 'NET' ? 'font-semibold' : ''}" style="${num(l.value) < 0 ? 'color:var(--bad)' : ''}${k === 'NET' ? ';font-size:1.25rem;color:var(--red)' : ''}">${crM(l.value)}</td></tr>`; }).join('')}</table>`;
}
const CR_KEYS = ['K27', 'K28', 'K29', 'K30', 'K31', 'K32', 'K33', 'K34', 'K35', 'K36', 'K37', 'K38', 'K39', 'K40', 'OLD', 'K42', 'K43', 'K44', 'ADJ', 'NET'];
function crSumView(D, st) {
  const R = st.round, sellers = crSellers(D, R);
  if (!sellers.length) return `<p class="text-sm text-muted">รอบ ${fmtM(R)} ยังไม่มีคันที่ผู้จัดการยืนยัน · ยืนยันที่แท็บ "รอยืนยัน" หรือ "ข้อมูลครบ · เซลล์ยังไม่ส่ง" แล้วยอดจะคิดที่นี่</p>`;
  const cur = sellers.some(x => x.s === st.crS) ? st.crS : sellers[0].s; st.crS = cur;
  const list = sellers.map(x => { const c = x.ok ? crCalc(D, R, x.s) : null, rn = c ? c.run : {};
    const tag = !x.ok ? chip('รอยืนยันคัน', 'neutral') : rn.checked ? chip('ผจก. ตรวจแล้ว', 'good') : !c.csiOk ? chip('ยังไม่กรอก CSI', 'warn') : c.warn ? chip('ต้องเลือกช่อง', 'warn') : chip('รอ ผจก. ตรวจ', 'neutral');
    return `<tr class="border-t border-line cursor-pointer ${x.s === cur ? 'font-semibold' : ''}" style="${x.s === cur ? 'background:var(--surface-2)' : ''}" data-act="cr-pick" data-s="${esc(x.s)}"><td class="py-2 pr-2">${salesName(x.s)}<div class="text-xs text-muted font-normal">${esc(x.br || '')}</div></td><td class="text-right num">${x.ok}</td><td class="text-right num">${x.wait}</td><td class="text-right num">${c ? crM(c.L('NET').value) : '—'}</td><td class="pl-2">${tag}</td></tr>`; }).join('');
  const c = crCalc(D, R, cur), rn = c.run, lock = !!rn.checked, dis = lock ? 'disabled' : '';
  const inp = (k, label, v, extra) => `<div class="field"><label for="cr-${k}">${label}</label><input id="cr-${k}" type="number" inputmode="decimal" data-cr="${k}" value="${esc(v ?? '')}" ${dis} ${extra || ''}></div>`;
  const csiA = c.csiOk ? CommCalc.csiAmount(num(rn.csi)) : null;
  const sup = crSupport(D, R, cur);
  const carRows = c.xs.map((x, i) => { const rc = c.res.cars[i], s = saleSum(x.a, D);
    const cur = x.set.mg ? (x.cash ? 'S1' : x.set.ch === 'ST' ? 'ST' : CR_CH[(x.a.rec.deal || {}).at_step] || '') : x.chK;
    const chSel = x.cash ? '<span class="text-sm">ช่อง 1 <span class="text-xs text-muted">(ซื้อสด)</span></span>'
      : `<select data-crc="ch" data-id="${esc(x.a.id)}" ${dis || (x.set.mg ? 'disabled' : '')} class="p-1 rounded border border-line" style="background:var(--surface)"><option value="">—</option>${[['S1', 'ช่อง 1'], ['S2', 'ช่อง 2'], ['ST', 'STOCK']].map(([k, t]) => `<option value="${k}" ${cur === k ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
    const mgBox = `<label class="text-xs flex items-center gap-1 mt-1"><input type="checkbox" data-crc="mg" data-id="${esc(x.a.id)}" ${x.set.mg ? 'checked' : ''} ${dis}> เหมา</label>`;
    return `<tr class="border-t border-line align-top"><td class="py-2 pr-2">${i + 1}</td><td class="pr-2"><a class="underline" data-act="at-open" data-id="${esc(x.a.id)}">${esc(x.a.cust || '')}</a><div class="text-xs text-muted">${esc(x.a.model || '')} ${esc(x.a.grade || '')} · ${esc(atVin(x.a) || '')}</div>${x.warn.length ? `<div class="text-xs" style="color:var(--warn)">${x.warn.map(esc).join(' · ')}</div>` : ''}</td>
      <td class="pr-2">${chSel}${mgBox}${x.chK === 'ST' ? `<div class="mt-1"><input type="number" step="0.01" data-crc="fs" data-id="${esc(x.a.id)}" value="${esc(x.set.fs ?? '')}" ${dis} placeholder="Fn %" class="p-1 rounded border border-line w-20" style="background:var(--surface)"></div>` : ''}</td>
      <td class="text-right num">${crM(s.margin)}</td><td class="text-right num">${crM(num(s.disc) + num(s.foc.v))}</td><td class="text-right num" style="${rc.o < 0 ? 'color:var(--bad)' : ''}">${crM(rc.o)}</td><td class="text-right num">${typeof rc.p === 'number' ? crM(rc.p) : esc(rc.p)}</td>
      <td class="text-right num">${crM(rc.fnAt)}</td><td class="text-right num">${crM(rc.accSum)}</td><td class="text-right num">${crM(rc.insSum)}</td>
      <td class="text-right"><input type="number" data-crc="ontop" data-id="${esc(x.a.id)}" value="${esc(x.set.ontop ?? '')}" ${dis} placeholder="0" class="p-1 rounded border border-line w-20 text-right" style="background:var(--surface)"></td></tr>
      <tr><td></td><td colspan="10" class="pb-2 text-xs text-muted">${[rc.fnSrc, rc.pNote].concat(rc.accNote, rc.insNote).filter(Boolean).map(esc).join(' · ')}</td></tr>`; }).join('');
  const adj = (rn.adj || []).map((x, i) => `<div class="flex gap-2 mb-1"><input class="flex-1 p-1 rounded border border-line" style="background:var(--surface)" data-cra="label" data-i="${i}" value="${esc(x.label || '')}" ${dis}><input type="number" class="w-28 p-1 rounded border border-line text-right" style="background:var(--surface)" data-cra="amount" data-i="${i}" value="${esc(x.amount ?? '')}" ${dis}>${lock ? '' : `<button class="btn btn-ghost btn-sm" data-act="cr-adj-del" data-i="${i}">ลบ</button>`}</div>`).join('');
  return `<p class="text-sm text-muted mb-3">คิดตามสูตร commCalc ${CommCalc.VERSION} เฉพาะคันที่ผู้จัดการยืนยันแล้วในรอบ ${fmtM(R)} · ยืนยันเพิ่ม ยอดคิดใหม่เอง · ยังไม่ใช่ยอดจ่ายจนผู้บริหารอนุมัติ</p>
  <div class="grid gap-3" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,22rem),1fr))">
    <div class="min-w-0"><div class="card p-3 mb-3"><h3 class="font-semibold mb-1">เซลล์ในรอบ ${fmtM(R)}</h3><div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr><th class="text-left">เซลล์</th><th class="text-right">ยืนยัน</th><th class="text-right">รอ</th><th class="text-right">ยอดสุทธิ</th><th></th></tr></thead><tbody>${list}</tbody></table></div></div>
      <div class="card p-3 mb-3"><h3 class="font-semibold mb-2">กรอกรายเดือน · ${salesName(cur)}</h3>
        <div class="grid gap-2" style="grid-template-columns:1fr 1fr">${inp('salary', 'เงินเดือน', rn.salary)}${inp('csi', 'CSI เดือนนี้ (%)', rn.csi, 'step="0.01"')}${inp('absent', 'ขาดงาน (วัน)', rn.absent)}${inp('late', 'สาย (นาที)', rn.late)}${inp('support', 'Sales support (บาท)', rn.support)}${inp('old', 'ค่าคอมรถเก่า (บาท)', rn.old)}${inp('old_n', 'รถเก่าเทิร์นเดือนนี้ (คัน)', rn.old_n)}</div>
        <p class="text-xs text-muted mt-1">${csiA === null ? 'ยังไม่กรอก CSI' : `CSI ${num(rn.csi)}% → ${crM(csiA)}`} · ${esc(sup.src)}${lock ? '' : ` <button class="underline" data-act="cr-sup" data-v="${sup.perMonth}">ใช้ ${crM(sup.perMonth)}</button>`}</p>
        <div class="text-sm font-semibold mt-3 mb-1">รายการปรับแก้ (+/−)</div>${adj || '<p class="text-xs text-muted">ไม่มี</p>'}${lock ? '' : '<button class="btn btn-ghost btn-sm mt-1" data-act="cr-adj-add">+ เพิ่มรายการ</button>'}</div></div>
    <div class="min-w-0"><div class="card p-3 mb-3"><div class="flex flex-wrap items-center gap-2 mb-2"><h3 class="font-semibold flex-1">${salesName(cur)} · ${c.xs.length} คันที่ยืนยัน</h3>
        <button class="btn btn-ghost btn-sm" data-act="cr-check">${lock ? 'ยกเลิกการตรวจ' : 'ผจก. ตรวจแล้ว'}</button><button class="btn btn-red btn-sm" data-act="cr-print" ${!c.csiOk ? 'disabled title="กรอก CSI ก่อน"' : c.warn ? 'disabled title="เลือกช่องให้ครบทุกคันก่อน"' : ''}>พิมพ์ใบปะหน้า (เซลล์คนนี้)</button></div>
      ${lock ? `<p class="text-xs mb-2" style="color:var(--good)">ผจก. ตรวจแล้ว ${esc(rn.checked_by || '')} ${rn.checked_at ? fmtDT(rn.checked_at) : ''} · แก้ไม่ได้จนกว่าจะยกเลิกการตรวจ</p>` : ''}
      <div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr><th>#</th><th class="text-left">ลูกค้า / รถ</th><th class="text-left">ช่อง</th><th class="text-right">Margin</th><th class="text-right">FOC (ส่วนลด+ของแถม)</th><th class="text-right">คงเหลือ</th><th class="text-right">ส่วนพิเศษ (P)</th><th class="text-right">FN (AT)</th><th class="text-right">อุปกรณ์</th><th class="text-right">ประกัน</th><th class="text-right">Ontop</th></tr></thead><tbody>${carRows}</tbody></table></div>
      <div class="mt-3">${crLinesTable(c, CR_KEYS)}</div></div></div></div>${crOverview(D, R, sellers)}`;
}
// the round at a glance (1/12): one row per seller, for the web only (the printed cover is per seller)
function crOverview(D, R, sellers) {
  const rs = sellers.filter(x => x.ok).map(x => { const c = crCalc(D, R, x.s), v = k => num(c.L(k).value), mg = c.xs.filter(y => y.chK === 'MG').length;
    return { x, c, st: c.xs.filter(y => ['S1', 'S2', 'ST'].includes(y.chK)).length, mg, m: v('K30') + v('K31') + v('K32'), ex: v('K33'), sb: v('K34') + v('K35'), mgv: v('K44'), fn: v('K36') + v('K37'), sal: v('K38') + v('K39'), oth: v('K42') + v('K43') + v('ADJ'), net: v('NET'), old: v('OLD') }; });
  if (!rs.length) return '';
  const tot = k => rs.reduce((t, r) => t + num(r[k]), 0), td = (v, b) => `<td class="text-right num ${b ? 'font-semibold' : ''}" style="${v < 0 ? 'color:var(--bad)' : ''}">${crM(v)}</td>`;
  return `<div class="card p-3 mt-3"><h3 class="font-semibold mb-1">ภาพรวมรอบ ${fmtM(R)} · ทุกเซลล์</h3><p class="text-xs text-muted mb-2">ดูในเว็บเท่านั้น · ใบปะหน้าพิมพ์แยกรายคน</p><div class="overflow-x-auto"><table class="w-full text-sm">
    <thead><tr><th class="text-left">เซลล์</th><th class="text-right">STEP</th><th class="text-right">เหมา</th><th class="text-right">คอม Margin</th><th class="text-right">หักส่วนเกิน</th><th class="text-right">STEP + Bonus</th><th class="text-right">เหมา (บาท)</th><th class="text-right">FN + อุปกรณ์ + ประกัน + Ontop</th><th class="text-right">เงินเดือน + Support</th><th class="text-right">CSI / ขาด-สาย / ปรับแก้</th><th class="text-right">รถเก่า</th><th class="text-right">สรุปรวมค่าคอม</th><th class="text-left">ผจก. ตรวจ</th></tr></thead>
    <tbody>${rs.map(r => `<tr class="border-t border-line cursor-pointer" data-act="cr-pick" data-s="${esc(r.x.s)}"><td class="py-1 pr-2">${salesName(r.x.s)} <span class="text-xs text-muted">${esc(r.x.br || '')}</span></td><td class="text-right num">${r.st}</td><td class="text-right num">${r.mg}</td>${td(r.m)}${td(r.ex)}${td(r.sb)}${td(r.mgv)}${td(r.fn)}${td(r.sal)}${td(r.oth)}${td(r.old)}${td(r.net, true)}<td class="pl-2 text-xs">${r.c.run.checked ? fmtDT(r.c.run.checked_at) : '<span style="color:var(--warn)">ยังไม่ตรวจ</span>'}</td></tr>`).join('')}
    <tr class="border-t border-line font-semibold"><td class="py-1">รวม ${rs.length} คน</td><td class="text-right num">${tot('st')}</td><td class="text-right num">${tot('mg')}</td>${['m', 'ex', 'sb', 'mgv', 'fn', 'sal', 'oth', 'old', 'net'].map(k => td(tot(k), true)).join('')}<td></td></tr></tbody></table></div></div>`;
}
// Sales support suggestion: the seller's cars confirmed in the 3 rounds of the previous quarter (new cars; old cars as typed in those rounds)
function crSupport(D, R, seller) {
  const [y, m] = R.split('-').map(Number), q0 = Math.floor((m - 1) / 3) * 3 - 3, ms = [0, 1, 2].map(i => { const d = new Date(y, q0 + i, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; });
  const months = ms.map(mm => ({ newCars: D.at.filter(a => !a.cancelled && (a.sales || '') === seller && claimOf(a) && claimOf(a).status === 'ok' && claimOf(a).round === mm).length, oldCars: num(crunDoc(mm, seller).old_n) }));
  const s = CommCalc.salesSupport(months); s.src = `ไตรมาสก่อน (${ms.map(fmtM).join(', ')}): ` + s.src; return s;
}
function crSalesBox(D, R) {
  const me = D.at.find(a => isMine(a.sales)), seller = me ? me.sales : null; if (!seller) return '';
  const run = crunDoc(R, seller); if (!run.checked) return crCars(D, R, seller).length ? `<div class="card p-3 mb-3 text-sm text-muted">ยอดค่าคอมรอบ ${fmtM(R)} จะขึ้นที่นี่เมื่อผู้จัดการตรวจยอดแล้ว</div>` : '';
  const c = crCalc(D, R, seller);
  return `<div class="card p-3 mb-3"><div class="text-center"><div class="text-xs text-muted">ยอดค่าคอมรอบ ${fmtM(R)} (${c.xs.length} คันที่ยืนยัน)</div><div class="text-3xl font-semibold num" style="color:var(--red)">${crM(c.L('NET').value)}</div><div class="text-xs text-muted">ก่อนหัก ภงด./ปกส. · ยังไม่ใช่ยอดจ่ายจนผู้บริหารอนุมัติ</div></div>
    <details class="mt-2"><summary class="text-sm cursor-pointer">ที่มาของตัวเลข</summary>${crLinesTable(c, CR_KEYS)}</details></div>`;
}
function crCarShort(a) {
  const mt = String(a.model || '').split(/\s+/).filter(Boolean), up = new Set(mt.map(t => t.toUpperCase()));
  const toks = [...mt, ...String(a.grade || '').split(/\s+/).filter(t => t && !up.has(t.toUpperCase()))].map(t => /^HATCHBACK$/i.test(t) ? 'HB' : t);
  const nm = toks.map(t => /^[A-Z]{4,}$/.test(t) ? t.charAt(0) + t.slice(1).toLowerCase() : t).join(' ');   // CITY → City, HR-V / e:HEV / RS stay
  const v = atVin(a); return `${nm}${v ? ' #' + String(v).slice(-6) : ''}`;
}
function crPrint(D, R, seller) {
  const c = crCalc(D, R, seller); if (!c.xs.length) return;
  const v = k => crM(c.L(k).value), [y, m] = R.split('-').map(Number), nMg = c.xs.filter(x => x.chK === 'MG').length;
  const step = k => k === 'MG' ? 'เหมา' : CommCalc.CH[k] || '—';
  const cars = c.xs.map((x, i) => { const rc = c.res.cars[i], fl = x.a.flow || {};
    return [String(i + 1), `${x.a.cust || ''}\n${crCarShort(x.a)}`, `${x.a.date ? fmtD(x.a.date) : '–'}\n${fl.deliveredDate ? fmtD(fl.deliveredDate) : '–'}`, crM(rc.ontop), step(x.chK).replace('STEP ', ''), crM(x.r.margin), crM(x.r.foc), crM(rc.fnAt), crM(rc.insSum), crM(rc.accSum), x.a.rec.source || '', crM(rc.o), typeof rc.p === 'number' ? (x.chK === 'S1' ? '' : crM(rc.p)) : rc.p]; });
  const m1 = c.xs.filter(x => x.chK === 'S1'), sm = k => m1.reduce((t, x) => t + num(x.r[k]), 0);
  const sum = [['ยอดขาย', `ขายจริง ${c.xs.length} · หักเหมาเหลือ STEP ${c.L('L25').value}`], ['รวม (Margin / FOC) ช่อง 1', `${crM(sm('margin'))} / ${crM(sm('foc'))}`],
    ['คงเหลือ ช่อง 1', v('K27')], ['คงเหลือ ช่อง 2', v('K28')], ['คงเหลือ รถ STOCK', v('K29')], ['คอม MG ช่อง 1 (STEP)', v('K30')], ['คอม MG ช่อง 2 (20%)', v('K31')], ['คอม MG 50% สูงสุด 3,000/คัน', v('K32')],
    ['ยอดหักส่วนเกิน', v('K33')], ['Bonus', v('K34')], ['STEP', v('K35')], ['คอม Ontop', v('K36')], ['คอม FN + อุปกรณ์ + ประกัน', v('K37')], ['เงินเดือน', v('K38')], ['เงินสนับสนุนการขาย', v('K39')],
    ['รวม คอม', v('K40')], ['รถเก่า', v('OLD')], ['CSI', `${v('K42')}${c.run.csi !== undefined && c.run.csi !== '' ? ` (CSI ${c.run.csi}%)` : ''}`], ['ขาดงาน / สาย (นาทีละ 5 บาท)', v('K43')], ['เหมา (ไม่นับคัน ไม่นับ Margin)', v('K44')],
    ...(num(c.L('ADJ').value) ? [['รายการปรับแก้', `${v('ADJ')} · ${c.L('ADJ').src}`]] : []), ['สรุปรวมค่าคอม', v('NET')]];
  const spec = { title: `ค่าคอมประจำเดือน ${TH_MON_FULL()[m - 1]} ${y + 543}`, sub: `${String(salesName(seller)).replace(/<[^>]*>/g, '')} · สาขา ${c.xs[0].a.br || ''} · ${c.run.checked ? `ผจก. ตรวจแล้ว ${c.run.checked_by || ''} ${c.run.checked_at ? fmtDT(c.run.checked_at) : ''}` : 'ผจก. ยังไม่ได้ตรวจ'}`, font: '"Sarabun"', fs: 12, compact: true, landscape: true, paged: true,
    meta: [`รอบ ${fmtM(R)}`, `สูตร ${CommCalc.VERSION}`, `พิมพ์ ${fmtD(todayISO())}`],
    blocks: [{ items: { cols: ['#', 'ลูกค้า / รุ่น / ตัวถัง', 'จอง / ออกรถ', 'On top', 'STEP / เหมา', 'Margin', 'FOC ที่ใช้', 'FN', 'ประกัน', 'อุปกรณ์', 'ที่มา', 'คงเหลือ', 'MG พิเศษ'], widths: [0.03, 0.22, 0.075, 0.05, 0.065, 0.075, 0.075, 0.065, 0.055, 0.06, 0.085, 0.075, 0.07], rows: cars } },
      { keep: 430, items: { cols: ['สรุป', 'บาท', 'สรุป', 'บาท'], widths: [0.27, 0.23, 0.27, 0.23], rows: (() => { const h = Math.ceil(sum.length / 2), out = []; for (let i = 0; i < h; i++) out.push([...sum[i], ...(sum[i + h] || ['', ''])]); return out; })() } },
      { items: { cols: ['สำหรับเจ้าหน้าที่ฝ่ายบัญชี', 'Commission', 'เงินเดือน', 'หัก ภงด. 5%', 'หัก ปกส.'], widths: [0.24, 0.19, 0.19, 0.19, 0.19], rows: [['', '', '', '', '']] } },
      { sign: ['ที่ปรึกษาการขาย', 'ผู้จัดการฝ่ายขาย', 'ผู้บริหาร'] }] };
  openDoc(spec, docName('ค่าคอม', String(seller).split(/\s+/)[0], R));
}
// STEP channel changed in the round summary goes back into the booking's sale terms (1/12): at_step, the AT campaign margin for that
// step (the month's standard table) and the total margin follow, the old values kept in the terms' history
async function crSetStep(a, D, step) {
  const r = S.bookings.get(a.id); if (!r || !r.deal || !r.deal.at) return false;
  const d = r.deal; if (d.at_step === step) return true;
  const st = marginStdFor(termsCtxAt(a, D), d.campaign_id), oldAt = num(d.margin_at), newAt = step === '1' ? num(st.step1) : num(st.step2);
  const nd = { ...d, hist: [...(d.hist || []), dealOld(d)].slice(-20), at_step: step, margin_at: newAt, margin: num(d.margin) - oldAt + newAt, at: new Date().toISOString(), ...actor(), how: `แก้ช่อง STEP เป็นช่อง ${step} จากสรุปค่าคอม`, why: null };
  const ok = await write('bookings', a.id, { ...r, deal: nd, log: [...(r.log || []), { ...actor(), act: 'แก้ช่อง STEP (สรุปค่าคอม)', note: `ช่อง ${d.at_step || '–'} → ${step} · AT แคมเปญ ${money(oldAt)} → ${money(newAt)}` }].slice(-40) });
  if (ok) toast(`แก้เงื่อนไขการขายแล้ว: ช่อง ${step} · AT แคมเปญ ${money(newAt)}`); return ok;
}
async function crSave(R, seller, fn, act) {
  const id = crunId(R, seller), cur = { ...(S.ref.get(id) || {}) };
  if (cur.checked && act !== 'uncheck') { toast('ผจก. ตรวจแล้ว ยกเลิกการตรวจก่อนแก้', 'bad'); return false; }
  const nx = fn(cur); nx.round = R; nx.seller = seller; nx.at = new Date().toISOString(); nx.by = S.me.name || '';
  nx.hist = [...(cur.hist || []), { act, at: nx.at, by: nx.by }].slice(-40);
  return write('ref', id, nx);
}
Object.assign(ACTIONS, {
  'cr-pick'(el) { claimState(derive()).crS = el.dataset.s || ''; render(); },
  async 'cr-check'() { const D = derive(), st = claimState(D), c = crCalc(D, st.round, st.crS), on = !c.run.checked;
    if (on && !c.csiOk) { toast('กรอก CSI ก่อน', 'bad'); return; }
    if (on && c.warn) { toast('ยังมีคันที่ต้องเลือกช่อง / ใส่ Fn %', 'bad'); return; }
    await crSave(st.round, st.crS, r => ({ ...r, checked: on, checked_at: on ? new Date().toISOString() : null, checked_by: on ? S.me.name || '' : null, k45: on ? c.L('NET').value : null, ver: CommCalc.VERSION }), on ? 'ผจก. ตรวจยอดค่าคอม' : 'uncheck'); render(); },
  'cr-print'() { const D = derive(), st = claimState(D); crPrint(D, st.round, st.crS); },
  async 'cr-sup'(el) { const D = derive(), st = claimState(D); await crSave(st.round, st.crS, r => ({ ...r, support: num(el.dataset.v) }), 'Sales support ตามอันดับ'); },
  async 'cr-adj-add'() { const D = derive(), st = claimState(D); await crSave(st.round, st.crS, r => ({ ...r, adj: [...(r.adj || []), { label: 'รายการใหม่', amount: 0 }] }), 'เพิ่มรายการปรับแก้'); },
  async 'cr-adj-del'(el) { const D = derive(), st = claimState(D), i = Number(el.dataset.i); await crSave(st.round, st.crS, r => ({ ...r, adj: (r.adj || []).filter((_, j) => j !== i) }), 'ลบรายการปรับแก้'); }
});
document.addEventListener('change', async ev => {
  const t = ev.target; if (!t || !t.dataset || !(t.dataset.cr || t.dataset.crc || t.dataset.cra) || !claimApprover()) return;
  const D = derive(), st = claimState(D), R = st.round, s = st.crS, v = t.value === '' ? '' : (t.type === 'number' ? Number(t.value) : t.value);
  if (t.dataset.cr) await crSave(R, s, r => ({ ...r, [t.dataset.cr]: v }), 'แก้ ' + t.dataset.cr);
  else if (t.dataset.crc) {
    const id = t.dataset.id, k = t.dataset.crc, val = k === 'mg' ? t.checked : v;
    if (crunDoc(R, s).checked) { toast('ผจก. ตรวจแล้ว ยกเลิกการตรวจก่อนแก้', 'bad'); render(); return; }
    if (k === 'ch' && (val === 'S1' || val === 'S2')) { const a = D.at.find(x => x.id === id); if (a && !(await crSetStep(a, D, val === 'S1' ? '1' : '2'))) { render(); return; } }
    await crSave(R, s, r => ({ ...r, cars: { ...(r.cars || {}), [id]: { ...((r.cars || {})[id] || {}), [k]: k === 'ch' ? (val === 'ST' ? 'ST' : '') : val } } }), k === 'mg' ? (val ? 'ติ๊กเหมา' : 'เอาเหมาออก') : 'แก้รายคัน ' + k);
  }
  else { const i = Number(t.dataset.i); await crSave(R, s, r => ({ ...r, adj: (r.adj || []).map((x, j) => j === i ? { ...x, [t.dataset.cra]: t.dataset.cra === 'amount' ? num(v) : v } : x) }), 'แก้รายการปรับแก้'); }
});
