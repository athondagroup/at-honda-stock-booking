// ------------------------------------------------------------------ ใบแจ้งประกันภัย / ใบแจ้งการจดทะเบียน (24/12)
// Printed with the accessories order (ใบสั่งแต่งรถ) so the customer signs them before taking the car. Filled from the booking,
// the sale terms and the car; what the web does not keep (address, ID, insurer, sum insured, registration choice) stays a
// dotted line to write by hand. The branch code is printed big in the top-right corner (spec.brTag), like the order.
function ddInfo(a) {
  const D = derive(), r = a.rec, d = r.deal || {}, f = r.flow || {}, vin = atVin(a) || '';
  const c = vin ? (carIdsFill((D.cars && D.cars.get(vin)) || carAny(vin, D), D) || {}) : {};
  const cash = isCash(r), fin = (f.fin && f.fin.company) || d.fin_co || r.finance || '';
  const price = num(d.price) || num(r.price) || 0, down = num(d.down), M = n => n ? money(n) : '';
  const hev = /e:?hev/i.test(`${a.model} ${a.grade}`);
  return { D, r, d, vin, engine: c.engine || '', cash, fin, price, M, down, downPct: price && down ? `${Math.round(down / price * 1000) / 10}%` : '',
    rate: d.rate !== undefined && d.rate !== null && d.rate !== '' ? `${d.rate}%` : '', term: d.term ? `${d.term} งวด` : '',
    grade: gradeShort(a.model, a.grade) || a.grade || '', gear: hev ? 'e-CVT' : 'CVT', phone: r.phone || '' };
}
function printInsNote(a) {
  const N = a.rec.insn || {}, sums = N.sums || [], prems = N.prems || [], M0 = v => v ? money(v) : '', M2 = v => v ? Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '';
  const x = ddInfo(a), d = x.d, by1 = d.ins1_by || (['AT แถม', 'Honda แถม', 'ลูกค้าซื้อ'].includes(x.r.insurance) ? x.r.insurance : '');
  const yr = (by, k) => by ? `${by}${k ? ` (${k})` : ''}` : '';
  const blocks = [
    { lines: [Object.assign([{ t: 'วันที่ส่งมอบ', v: fmtD((S.modal && S.modal.po && S.modal.po.ddate) || (x.r.flow && x.r.flow.po && x.r.flow.po.ddate) || ''), w: 0.25 }], { indent: 430, gap: 40 })] },
    { lines: [
      [{ t: 'พนักงานขาย', v: a.sales || '', w: 0.42, left: true }, { t: 'เลขที่ใบจอง', v: a.no || x.r.booking_no || '' }],
      [{ t: 'ชื่อผู้เอาประกัน', v: a.cust || '', w: 0.6, left: true }, { t: '', v: N.who === 'j' ? 'นิติบุคคล' : N.who === 'p' ? 'บุคคลธรรมดา' : '', left: true }],
      // 29/12: no ID / phone / address lines: the copy of the ID card goes with the form
      [{ box: false, t: 'แนบสำเนาบัตรประชาชนผู้เอาประกัน' }],
      [{ t: 'รถยนต์รุ่น', v: a.model || '', w: 0.34 }, { t: 'แบบ', v: x.grade, w: 0.18 }, { t: 'สี', v: a.color || '' }],
      [{ t: 'ราคารถยนต์', v: x.M(x.price), w: 0.24 }, { t: 'บาท' }],
      [{ t: 'หมายเลขตัวถัง', v: x.vin, w: 0.38 }, { t: 'หมายเลขเครื่องยนต์', v: x.engine }],
      [{ box: !!x.cash, t: 'ซื้อสด' }, { box: !x.cash, t: 'ไฟแนนซ์', v: x.cash ? '' : x.fin, w: 0.2 }, { t: 'ดาวน์', v: x.cash ? '' : x.downPct, w: 0.1 }, { t: 'ดอกเบี้ย', v: x.cash ? '' : x.rate, w: 0.1 }, { t: 'ผ่อน', v: x.cash ? '' : x.term }],
      [{ t: 'บริษัทประกันภัย', v: N.co || '', w: 0.5, left: true }, { t: 'ประเภทเบี้ย', v: N.plan ? INSN_PLAN[N.plan] : '', left: true }],
      [{ t: sums.length > 1 ? 'ปีที่ 1  ทุนประกัน' : 'ทุนประกัน', v: M0(sums[0]), w: 0.3 }, { t: 'บาท   เบี้ยประกัน', v: M2(prems[0]), w: 0.22 }, { t: 'บาท' }],
      ...sums.slice(1).map((v, i) => [{ t: `ปีที่ ${i + 2}  ทุนประกัน`, v: M0(v), w: 0.3 }, { t: 'บาท   เบี้ยประกัน', v: M2(prems[i + 1]), w: 0.22 }, { t: 'บาท' }]),
      [{ t: 'ประเภท' }, { box: N.kind === 'ระบุชื่อ', t: 'ระบุชื่อ' }, { box: N.kind === 'ไม่ระบุชื่อ', t: 'ไม่ระบุชื่อ' }, { box: N.kind === 'รถประจำตำแหน่ง', t: 'รถประจำตำแหน่ง' }],
      [{ t: 'ออกใบเสร็จในนาม', v: by1 === 'Honda แถม' ? 'HONDA' : '', w: 0.22, left: true }, ...(N.plan === 1 || !N.plan ? [{ t: '(ลูกค้า: กรมธรรม์ / ผู้จำหน่าย: ใบรับรองฯ)' }] : [])],
      [{ t: 'เงื่อนไขปีที่ 1' }, { box: by1 === 'ลูกค้าซื้อ', t: 'ลูกค้าซื้อเอง' }, { box: by1 === 'AT แถม', t: 'บริษัทแถม' }, { box: by1 === 'Honda แถม', t: 'เบี้ยแคมเปญ HONDA' }],
      [{ t: 'ลูกค้าชำระเพิ่ม', v: '', w: 0.3 }, { t: 'บาท   หมายเหตุ', v: x.d.ins1_kind || x.r.insurance_kind || '', left: true }],
      [{ t: 'ปีที่ 2', v: yr(d.ins2_by, d.ins2_kind), w: 0.36, left: true }, { t: 'ปีที่ 3', v: yr(d.ins3_by, d.ins3_kind), left: true }]
    ] },
    // 24/12: the campaign text can be long: a wrapping paragraph, not a one-line field (it ran off the page)
    d.campaign ? { para: `แคมเปญ: ${d.campaign}`, indent: 0, after: 6 } : { lines: [[{ t: 'แคมเปญ', v: '', left: true }]] },
    { space: 20 },
    { sign3: [{ t: 'ลูกค้า (ผู้เอาประกัน)', name: a.cust || '' }, { t: 'พนักงานขาย', name: a.sales || '' }] }
  ];
  const spec = { title: 'ใบแจ้งประกันภัย', font: '"Sarabun"', fs: 15, rowGap: 42, onePage: true, brTag: a.br, letter: { lines: brLetter(a.br), logo: hondaLogo(), logoH: 26 }, blocks };
  openDoc(spec, docName('ใบแจ้งประกันภัย', a.cust, x.vin || ''), S.modal && S.modal.kind === 'at' ? { ...S.modal } : { kind: 'at', id: a.id });
}
function printRegNote(a) {
  const x = ddInfo(a), d = x.d, own = d.reg_by === 'ลูกค้าจดเอง';
  const blocks = [
    { lines: [Object.assign([{ t: 'วันที่', v: fmtD(todayISO()), w: 0.25 }], { indent: 460, gap: 40 })] },
    { lines: [
      [{ t: 'ชื่อลูกค้า', v: a.cust || '', w: 0.5, left: true }, { t: 'เบอร์โทรศัพท์', v: x.phone }],
      [{ t: 'รถยนต์รุ่น', v: `${a.model || ''} ${x.grade}`.trim(), w: 0.44, left: true }, { t: 'สี', v: a.color || '', w: 0.14 }, { t: 'เกียร์', v: x.gear }],
      [{ t: 'หมายเลขตัวถัง', v: x.vin, w: 0.4 }, { t: 'หมายเลขเครื่องยนต์', v: x.engine }],
      [{ t: 'เงื่อนไขการชำระเงิน' }, { box: !!x.cash, t: 'เงินสด' }, { box: !x.cash, t: 'ไฟแนนซ์ บริษัท', v: x.cash ? '' : x.fin }],
      [{ t: `ผู้จ่ายค่าจดทะเบียน: ${d.reg_by || '–'}${d.reg_type ? ` · ${d.reg_type}` : ''}` }]
    ] },
    { h: 'ความประสงค์ของลูกค้าในการจดทะเบียน' },
    { lines: [
      [{ box: false, t: 'ลูกค้าล็อคเลขด้วยตนเอง', v: '', w: 0.3 }, { t: 'ติดต่อขนส่ง คุณ', v: '' }],
      Object.assign([{ t: 'ระบุจังหวัดที่ลูกค้าล็อคเลข', v: '', w: 0.24 }, { t: '(ต่างจังหวัดมีค่าแจ้งย้าย 500 บาท)' }], { indent: 24 }),
      [{ box: own, t: 'ลูกค้าจดทะเบียนเอง ระบุจังหวัด', v: '' }],
      Object.assign([{ t: '(ต่างจังหวัดมีค่าใช้จ่ายแจ้งย้าย 500 บาท) มีค่ามัดจำชุดจด 5,500 บาท' }], { indent: 24 }),
      [{ box: false, t: 'ลูกค้าให้บริษัทฯ จดทะเบียนได้เลย (ไม่เลือกเลข) จดจังหวัด', v: '' }],
      Object.assign([{ t: ['SPH', 'KPA'].includes(a.br) ? '(กรณีจดนครปฐม มีค่าใช้จ่ายแจ้งย้าย 500 บาท)' : '(กรณีจดต่างจังหวัด มีค่าใช้จ่ายแจ้งย้าย 500 บาท)' }], { indent: 24 }),   // 24/12: SPH / KPA sit in Nakhon Pathom, PSC / ATE in Bangkok
      [{ box: false, t: 'ลูกค้ารอแจ้งจด', v: '', w: 0.4 }, { t: 'ได้ไม่เกิน 90 วันทำการ' }]
    ] },
    { small: 'เกิน 90 วัน ธนาคาร/ไฟแนนซ์จะขอชุดจดทะเบียนคืนจากผู้จำหน่าย เมื่อลูกค้าจะจดทะเบียนต้องวางมัดจำชุดจดทะเบียนกับไฟแนนซ์ 5,000 บาท · ไม่จดทะเบียนเกิน 1 ปี ต้องนำรถไปตรวจสภาพที่สำนักงานขนส่งเอง · ป้ายแดงใช้ได้ 1 เดือนนับจากวันออกรถ' },
    { small: 'ล็อคเลขเองได้ที่ www.tabienrod.com (ผู้ยื่นต้องเป็นผู้เช่าซื้อหรือผู้ถือกรรมสิทธิ์): บุคคล ใช้ชื่อ-นามสกุล เลขบัตรประชาชน และหมายเลขตัวถัง · นิติบุคคล ใช้ชื่อบริษัท เลขทะเบียนนิติบุคคล และหมายเลขตัวถัง · อักษรหรือตัวเลขไม่ตรงเอกสารจะจดทะเบียนไม่ได้' },
    { small: `ฝ่ายทะเบียน ${brCompanyName(a.br)} เป็นเพียงผู้อำนวยความสะดวก หากมีความผิดพลาดของรายการล็อคเลข บริษัทฯ ไม่รับผิดชอบใด ๆ ทั้งสิ้น` },
    { space: 10 },
    { sign3: [{ t: 'ลูกค้ารับทราบ (เจ้าของรถยนต์)', name: a.cust || '' }, { t: 'พนักงานขาย', name: a.sales || '' }] }
  ];
  const spec = { title: 'ใบแจ้งการจดทะเบียน', font: '"Sarabun"', fs: 15, rowGap: 40, onePage: true, brTag: a.br, letter: { lines: brLetter(a.br), logo: hondaLogo(), logoH: 26 }, blocks };
  openDoc(spec, docName('ใบแจ้งการจดทะเบียน', a.cust, x.vin || ''), S.modal && S.modal.kind === 'at' ? { ...S.modal } : { kind: 'at', id: a.id });
}
Object.assign(ACTIONS, {
  'ins-print'(el) { const a = atById(el.dataset.id); if (a) printInsNote(a); },
  'reg-print'(el) { const a = atById(el.dataset.id); if (a) printRegNote(a); }
});
