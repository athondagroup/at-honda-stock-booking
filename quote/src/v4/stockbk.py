# ---------- 7m. ใบจอง → เว็บ AT stock (ขอ 24/11) + จำนวนรถในสต็อกตอนเลือกรุ่น/สี
# exec'd at the end of patch.py (uses rep / s from there)

# 1. stock per spec (ref/avail from the AT stock web): global + lookup through the price map (quote grade → Honda model/grade, colour → code)
rep("        const atColorCode = (name) => { const hit = AT_COLOR_CODE.find(([re]) => re.test(String(name || ''))); return hit ? hit[1] : ''; };",
"""        const atColorCode = (name) => { const hit = AT_COLOR_CODE.find(([re]) => re.test(String(name || ''))); return hit ? hit[1] : ''; };
        // รถในสต็อกต่อสเปก จากเว็บ AT stock (ref/avail): f = ว่าง · i = Quota กำลังมา · w = ใบจองรอรถ · b = ว่างแยกสาขา
        const AT_AVAIL = { specs: null, at: '' };
        const atSpecOf = (uiModel, gradeName, colorName) => {
            const m = (AT_PRICE_MAP[MODEL_MAPPING[uiModel]] || {})[gradeName], code = atColorCode(colorName);
            return m && code ? { model: m[0], grade: m[1], color: code } : null;
        };
        const atAvailOf = (uiModel, gradeName, colorName) => {
            if (!AT_AVAIL.specs) return null;
            const sp = atSpecOf(uiModel, gradeName, colorName); if (!sp) return null;
            return AT_AVAIL.specs[`${sp.model}|${sp.grade}|${sp.color}`] || { f: 0, i: 0, w: 0 };
        };""")
rep("            cfg.catalog = stock.catalog || null;\n            return cfg;",
    "            AT_AVAIL.specs = (stock.avail && stock.avail.specs) || null; AT_AVAIL.at = (stock.avail && stock.avail.at) || '';\n            cfg.catalog = stock.catalog || null;\n            return cfg;")

# 2. colour swatches: free cars as a badge, and one line for the chosen colour (not in the image / print)
rep("""                                                    <button key={c.name} type="button" title={c.name} onClick={() => setColor(c)} className={`w-8 h-8 rounded-full border-2 transition ${color?.name === c.name ? 'border-red-600 scale-110' : 'border-gray-200 hover:border-gray-400'}`} style={{ backgroundColor: c.code }}></button>
                                                ))}
                                            </div>""",
"""                                                    <button key={c.name} type="button" title={(() => { const av = atAvailOf(uiModel, grade.name, c.name); return av ? `${c.name} · ว่าง ${av.f} คัน` : c.name; })()} onClick={() => setColor(c)} className={`relative w-8 h-8 rounded-full border-2 transition ${color?.name === c.name ? 'border-red-600 scale-110' : 'border-gray-200 hover:border-gray-400'}`} style={{ backgroundColor: c.code }}>
                                                        {(() => { const av = atAvailOf(uiModel, grade.name, c.name); return av ? <span className={`absolute -top-2 -right-2 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold leading-[18px] text-center text-white ring-2 ring-white ${av.f > 0 ? 'bg-green-600' : av.i > 0 ? 'bg-amber-500' : 'bg-gray-400'}`}>{av.f}</span> : null; })()}
                                                    </button>
                                                ))}
                                            </div>
                                            {AT_AVAIL.specs && color && (() => {
                                                const av = atAvailOf(uiModel, grade.name, color.name);
                                                if (!av) return <div className="hide-in-image no-print text-xs text-gray-500 bg-gray-50 rounded-lg px-2.5 py-1.5"><i className="fa-solid fa-warehouse mr-1"></i>ยังจับคู่สต็อกของรุ่น/สีนี้ไม่ได้</div>;
                                                const short = av.f + av.i <= av.w;
                                                const br = av.b ? Object.entries(av.b).map(([k, n]) => `${k} ${n}`).join(' · ') : '';
                                                const t = AT_AVAIL.at ? new Date(AT_AVAIL.at) : null;
                                                return (
                                                    <div className={`hide-in-image no-print text-xs rounded-lg px-2.5 py-1.5 border ${av.f > 0 && !short ? 'bg-green-50 border-green-200 text-green-800' : short ? 'bg-red-50 border-red-200 text-red-700' : 'bg-amber-50 border-amber-200 text-amber-800'}`}>
                                                        <div className="font-bold"><i className="fa-solid fa-warehouse mr-1"></i>สต็อก AT: ว่าง {av.f} คัน{br ? ` (${br})` : ''} · Quota กำลังมา {av.i} · ใบจองรอรถ {av.w}</div>
                                                        <div className="opacity-80">{short ? 'รถไม่พอคิว ถ้าจองต้องรอ Honda จัดสรรเพิ่ม' : av.f > 0 ? 'มีรถว่าง จองแล้วล็อกรถได้' : 'ไม่มีรถว่างตอนนี้ รอ Quota ที่กำลังมา'}{t ? ` · อัปเดต ${t.toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}</div>
                                                    </div>
                                                );
                                            })()}""")

# 3. the quote log tells the id of the record it just added
rep("            const dbRef = useRef(null);\n            useEffect(() => {\n                let unsub = null, cancelled = false;\n                const timer = setTimeout(() => setReady(true), 10000);",
    "            const dbRef = useRef(null);\n            const lastId = useRef(null);\n            useEffect(() => {\n                let unsub = null, cancelled = false;\n                const timer = setTimeout(() => setReady(true), 10000);")
rep("                    try { await dbRef.current.collection('quotes').doc().set(rec); return 'db'; }",
    "                    try { const r = dbRef.current.collection('quotes').doc(); await r.set(rec); lastId.current = r.id; return 'db'; }")
rep("                writeLocal(list => [{ id: 'L' + Date.now() + Math.floor(Math.random() * 1000), ...rec }, ...list]);\n                return 'local';",
    "                const lid = 'L' + Date.now() + Math.floor(Math.random() * 1000); lastId.current = lid;\n                writeLocal(list => [{ id: lid, ...rec }, ...list]);\n                return 'local';")
rep("            return { entries, mode, ready, add, update, remove };", "            return { entries, mode, ready, add, update, remove, lastId: () => lastId.current };")

# 4. the booking: remember which quote record it is; send its draft + image to the AT stock web
_i = s.index("                quoteLog.add({\n                    uid: atCfg.viewer.id || '', kind: 'booking'")
_j = s.index("                });", _i)
s = s[:_i] + s[_i:_j] + "                }).then(() => setStockBkId(quoteLog.lastId()));" + s[_j + len("                });"):]
rep("                handleLoad(item); const d = item.data;", "                handleLoad(item); setStockBkId(item.id); const d = item.data;")
rep("            const generateBookingImage = async (formData) => {",
r"""            const [stockBkId, setStockBkId] = useState(null);
            const [stockSending, setStockSending] = useState('');
            // ร่างใบจองสำหรับเว็บ AT stock: ช่องเดียวกับฟอร์มใบจอง (เงื่อนไขการขาย / FOC / ใบสั่งแต่งรถ)
            const STOCK_FIN = { 'ฮอนด้า ลีสซิ่ง': 'HLTC', 'กรุงศรี': 'BAY', 'ไทยพาณิชย์': 'SCB', 'ธนชาต': 'TTB', 'ทหารไทยธนชาต': 'TTB', 'เกียรตินาคิน': 'KKP' };
            const STOCK_WHO = { honda: 'Honda แถม', dealer: 'AT แถม', customer: 'ลูกค้าซื้อ' };
            const stockDraft = () => {
                const b = bookingData || {}, cash = b.isCash || financeType === 'cash', sp = atSpecOf(uiModel, grade?.name, color?.name) || {};
                const finName = b.financeOption === 'อื่นๆ' ? (b.customFinance || '') : (b.financeOption || '');
                const term = parseInt(b.selectedTerm || terms[0] || 48), inst = calculatedInstallments?.[term] || {};
                const disc = (priceAdjustment < 0 ? -priceAdjustment : 0) + getExpenseValue(expenses.cashDiscount);
                const xp = [];
                if (getExpenseValue(expenses.vatDiscount) > 0) xp.push({ l: 'VAT', v: getExpenseValue(expenses.vatDiscount) });
                if (getExpenseValue(expenses.othersAdd) > 0) xp.push({ l: expenses.othersAddLabel || 'อื่น ๆ', v: getExpenseValue(expenses.othersAdd) });
                const po = [
                    ...gifts.map((g, i) => ({ g: String(g || '').trim(), v: parseFloat(giftValues[i]) || 0 })).filter(x => x.g && !giftAutoKind(x.g) && !atStdGifts().some(t => t.l === x.g)).map(x => ({ name: x.g, cost: x.v })),
                    ...(extraItems || []).filter(x => x && String(x.name || '').trim()).map(x => ({ name: x.name, part: x.part || '', cpay: true, cprice: Number(x.price) || 0, sale: Number(x.price) || 0, cost: 0 }))
                ];
                const remark = [b.remark, b.dspExtensionDetails, b.deliveryMonth && b.deliveryYear ? `รับรถ ${b.deliveryMonth}/${b.deliveryYear}` : ''].filter(Boolean).join(' · ');
                return {
                    customer: (b.customerName || customerName || '').trim(), phone: (b.customerPhone || '').trim(), sales: consultantName || '', br: (window.__QWEB && window.__QWEB.branch) || '',
                    model: sp.model || '', grade: sp.grade || '', color: sp.color || '', booking_date: b.bookingDate || '',
                    ...(() => { const m = (AT_PRICE_MAP[MODEL_MAPPING[uiModel]] || {})[grade?.name]; return m ? { price_tier: m[3], price_year: m[2] } : {}; })(),
                    purchase: cash ? 'ซื้อสด' : 'ไฟแนนซ์', finance: cash ? '' : (STOCK_FIN[finName] || 'อื่น ๆ'),
                    deposit: getExpenseValue(expenses.deposit) || '', discount: disc || '', insurance: STOCK_WHO[insurancePayers[1] || 'customer'],
                    foc_total: Math.round(totalGiftValue) || 0,
                    note: [STOCK_FIN[finName] || cash ? '' : `ไฟแนนซ์ ${finName}`, remark].filter(Boolean).join(' · '),
                    deal: {
                        ...(cash ? {} : { down: Math.round(downAmount) || 0, rate: inst.rate !== undefined && inst.rate !== '-' ? Number(inst.rate) : '', term, adv_inst: paymentType === 'beginning' }),
                        ...(priceAdjustment > 0 ? { price_add: priceAdjustment } : {}),
                        campaign_id: campaign && campaign.code && campaign.month ? `${campaign.month}|${campaign.code}` : '',
                        at_step: cash ? '' : atStep === 'step1' ? '1' : atStep === 'step2' ? '2' : '',
                        priv_gtg: privGtg || '', priv_ln: privLn ? 'cash' : '', priv_hk: privHk || '',
                        ins2_by: insuranceDuration >= 2 ? STOCK_WHO[insurancePayers[2] || 'customer'] : '', ins3_by: insuranceDuration >= 3 ? STOCK_WHO[insurancePayers[3] || 'customer'] : '',
                        reg_by: registrationPayer === 'dealer' ? 'AT แถม' : 'ลูกค้าซื้อ', reg_type: registrationType === 'corporate' ? 'นิติบุคคล' : 'บุคคลธรรมดา',
                        extra_pay: xp,
                        ...(!cash && Number(b.creditIns) > 0 ? { ins_credit: Number(b.creditIns), ins_credit_by: b.creditInsBy === 'pay' ? 'pay' : 'down' } : {}),
                        ...(!cash && isFinite(parseFloat(b.fnPct)) ? { fn_pct: parseFloat(b.fnPct) } : {})
                    },
                    po,
                    sum: { model: uiModelShort(uiModel), grade: grade?.name || '', color: color?.name || '', price: carPrice + colorPriceVal, tier: ((AT_PRICE_MAP[MODEL_MAPPING[uiModel]] || {})[grade?.name] || [])[3] || '', net: netPrice, cash, down: cash ? 0 : downAmount, term: cash ? '' : term, rate: inst.rate, monthly: inst.monthly, campaign: campaign?.name || '' }
                };
            };
            const sendToStock = async (imageUrl) => {
                const q = window.__QWEB;
                if (!q && window.__QPREVIEW) { alert('หน้าตัวอย่าง: ในเว็บจริงปุ่มนี้จะเก็บรูปใบจองและเงื่อนไขทั้งหมด แล้วเปิดฟอร์มใบจองในเว็บ AT stock ที่กรอกไว้ให้'); return; }
                if (!q || !q.uploadImage) return;
                if (!bookingData) { alert('สร้างใบจองก่อน แล้วค่อยส่งเข้าเว็บ AT stock'); return; }
                setStockSending('กำลังส่งเข้าเว็บ AT stock…');
                try {
                    const blob = await (await fetch(imageUrl)).blob();
                    const img = await q.uploadImage(blob);
                    const db = await window.claude.use('db');
                    const stock = { at: new Date().toISOString(), by: q.email, img, draft: JSON.parse(JSON.stringify(stockDraft())) };
                    let id = stockBkId;
                    if (id && !String(id).startsWith('L')) await db.collection('quotes').doc(id).update({ stock });
                    else {
                        const r = db.collection('quotes').doc();
                        await r.set(JSON.parse(JSON.stringify({ uid: atCfg.viewer.id || '', kind: 'booking', name: bookingData.customerName || quoteFileName, ...quoteSummary(), at: new Date().toISOString(), data: { ...collectState(), bookingData }, stock })));
                        id = r.id; setStockBkId(id);
                    }
                    const go = '../?qbk=' + encodeURIComponent(id) + '#book/new';
                    if (typeof window.__QGO === 'function') { window.__QGO(go); setStockSending(''); } else location.href = go;
                } catch (e) { setStockSending(''); alert('ส่งเข้าเว็บ AT stock ไม่สำเร็จ: ' + (e && e.message ? e.message : 'ลองใหม่อีกครั้ง')); }
            };

            const generateBookingImage = async (formData) => {""")
rep("canCreateSalesSummary={!!bookingData}", "canCreateSalesSummary={!!bookingData} onSendStock={sendToStock} sendState={stockSending}")
rep("        const ImagePreviewModal = ({ imageUrl, name, onClose, onCreateSalesSummary, canCreateSalesSummary, previewType }) => {",
    "        const ImagePreviewModal = ({ imageUrl, name, onClose, onCreateSalesSummary, canCreateSalesSummary, previewType, onSendStock, sendState }) => {")
_i = s.index("        const BookingFormModal = (")
_k = s.rindex("                            </div>\n                        </div>\n                    </div>\n                </div>\n            );\n        };", 0, _i)
s = s[:_k] + """                            </div>
                            {previewType === 'booking-card' && (window.__QWEB || window.__QPREVIEW) && onSendStock && (
                                <>
                                    <button onClick={() => onSendStock(imageUrl)} disabled={!!sendState} className="w-full flex items-center justify-center py-3 rounded-xl font-bold bg-gray-900 text-white hover:bg-black transition disabled:opacity-60"><i className="fa-solid fa-paper-plane mr-2"></i>{sendState || 'ส่งเข้าเว็บ AT stock (ลงใบจองต่อ)'}</button>
                                    <p className="text-[11px] text-gray-500 text-center leading-relaxed">รุ่น ราคา เงื่อนไขการขาย FOC ของแถม (ไปใบสั่งแต่งรถ) และรูปใบจองนี้ จะกรอกในฟอร์มใบจองของเว็บ AT stock ให้ · แนบสลิปมัดจำ ใส่เลขที่ใบจอง แล้วกดบันทึกที่นั่น</p>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            );
        };""" + s[_k + len("                            </div>\n                        </div>\n                    </div>\n                </div>\n            );\n        };"):]

# 5. history: the AT stock booking made from this quote
rep("                data: e.data, createdAt: new Date(e.at)\n            })), [quoteLog.entries, atCfg.isAdmin, atCfg.viewer.id]);",
    "                data: e.data, createdAt: new Date(e.at), stock: e.stock ? { at: e.stock.at } : null\n            })), [quoteLog.entries, atCfg.isAdmin, atCfg.viewer.id]);")
_i = s.index("        const HistoryModal = ({ history, onLoad, onDelete, onClose, onToggleStar, onEditName, onViewBooking, loading }) => {")
_i = s.index("\n", _i) + 1
s = s[:_i] + """            const [bkMap, setBkMap] = useState({});
            const stockIds = history.filter(h => h.stock).map(h => h.id).join(',');
            useEffect(() => {
                if (!stockIds || !window.__QWEB || !window.__QWEB.bookingsFor) return;
                let on = true; window.__QWEB.bookingsFor(stockIds.split(',')).then(m => on && setBkMap(m || {}), () => {});
                return () => { on = false; };
            }, [stockIds]);
""" + s[_i:]
rep("""                                                        <span>{new Date(item.createdAt).toLocaleDateString('th-TH', {day:'numeric', month:'short', year:'2-digit', hour:'2-digit', minute:'2-digit'})}</span>
                                                    </div>""",
"""                                                        <span>{new Date(item.createdAt).toLocaleDateString('th-TH', {day:'numeric', month:'short', year:'2-digit', hour:'2-digit', minute:'2-digit'})}</span>
                                                        {item.stock && (() => {
                                                            const b = bkMap[item.id];
                                                            const t = !b ? ['ส่งเข้า AT stock แล้ว · รอแนบสลิปและบันทึก', 'bg-amber-50 text-amber-700 border-amber-200']
                                                                : b.cancelled ? ['ใบจองถูกยกเลิก', 'bg-gray-100 text-gray-500 border-gray-200']
                                                                : b.receipt ? [`จองแล้ว · เลขที่ ${b.no || b.receipt}`, 'bg-green-50 text-green-700 border-green-200']
                                                                : ['บันทึกใบจองแล้ว · รอเลขที่ใบเสร็จมัดจำ', 'bg-blue-50 text-blue-700 border-blue-200'];
                                                            return <a href={b ? `../?bk=${encodeURIComponent(b.id)}` : `../?qbk=${encodeURIComponent(item.id)}#book/new`} className={`mt-1 self-start px-2 py-0.5 rounded-full border text-[11px] font-bold ${t[1]}`}><i className="fa-solid fa-warehouse mr-1"></i>{t[0]}</a>;
                                                        })()}
                                                    </div>""")

# 6. sales summary (26/11): company name by the sales' branch (same names as the AT stock web's documents); interest wording
rep("        const AT_AVAIL = { specs: null, at: '' };",
    "        const AT_AVAIL = { specs: null, at: '' };\n        const AT_COMPANY = { PSC: 'บริษัท เอที ฮอนด้า ออโตโมบิล (ภาษีเจริญ) จำกัด', ATE: 'บริษัท เอที ฮอนด้า ออโตโมบิล (เอกชัย-บางบอน) จำกัด', SPH: 'บริษัท เอที ฮอนด้า ออโตโมบิล (สามพราน) จำกัด', KPA: 'บริษัท เอที ฮอนด้า ออโตโมบิล (กำแพงแสน) จำกัด' };")
rep("const salesSummaryPurchaseText = salesSummaryIsCash ? 'ซื้อสด' : (isDSP || financeType === 'dsp' ? 'ผ่อน Double Smile Plus' : 'ผ่อนปกติ');",
    "const salesSummaryPurchaseText = salesSummaryIsCash ? 'ซื้อสด' : (isDSP || financeType === 'dsp' ? 'ผ่อน Double Smile Plus' : isUsingStandardRate ? `ดอกเบี้ยปกติ ${BANK_LABELS[selectedBank] || selectedBank || ''}`.trim() : 'ดอกเบี้ยแคมเปญ');")

# 7. booking form (28/11): ค่าประกันคุ้มครองสินเชื่อ (ถ้ามี) และ คอม FN % ที่เซลล์กรอก → ใบสรุปการขาย
rep("                customFinance: '',\n                selectedTerm: '48',",
    "                customFinance: '',\n                creditIns: '',\n                creditInsBy: 'down',\n                fnPct: '',\n                selectedTerm: '48',")
_a = "                                    \n                                    {isDSP && dspOptions && ("
assert s.count(_a) == 1, 'dsp anchor'
s = s.replace(_a, """                                    {form.purchaseType !== 'cash' && (
                                        <div className="grid grid-cols-2 gap-3">
                                            <div>
                                                <label className="block text-sm font-bold text-gray-700 mb-1">ค่าประกันคุ้มครองสินเชื่อ <span className="font-normal text-gray-400">(ถ้ามี)</span></label>
                                                <input type="number" inputMode="decimal" min="0" value={form.creditIns} onChange={e => setForm({...form, creditIns: e.target.value})} className="input-modern w-full p-2 rounded-lg text-sm" placeholder="บาท" />
                                                {Number(form.creditIns) > 0 && <select value={form.creditInsBy} onChange={e => setForm({...form, creditInsBy: e.target.value})} className="input-modern w-full p-2 rounded-lg text-sm mt-2"><option value="down">หักจากเงินดาวน์ (ยอดจัดเพิ่ม)</option><option value="pay">ลูกค้าชำระวันรับรถ</option></select>}
                                            </div>
                                            <div>
                                                <label className="block text-sm font-bold text-gray-700 mb-1">คอม FN % <span className="font-normal text-gray-400">(ภายใน)</span></label>
                                                <input type="number" inputMode="decimal" min="0" step="0.01" value={form.fnPct} onChange={e => setForm({...form, fnPct: e.target.value})} className="input-modern w-full p-2 rounded-lg text-sm" placeholder="เช่น 8" />
                                            </div>
                                        </div>
                                    )}
                                    {isDSP && dspOptions && (""")

# 8. คอม FN % (28/11): ค่ามาตรฐาน 8% · Double Smile Plus ตามตาราง HLTC: 8% ยกเว้น CR-V ใหม่ / Accord e:HEV ใหม่ / STEP WGN e:HEV = 6% · เซลล์แก้ได้
rep("            const [stockBkId, setStockBkId] = useState(null);",
    "            const fnDefaultPct = isDSP && /CR-V|Accord|STEP WGN/i.test(String(uiModel || '')) ? 6 : 8;\n            const [stockBkId, setStockBkId] = useState(null);")
rep("<BookingFormModal initialData={{ customerName: customerName || '', customerPhone: '' }}",
    "<BookingFormModal initialData={{ customerName: customerName || '', customerPhone: '', fnPct: String(fnDefaultPct) }}")
rep("                fnPct: '',\n                selectedTerm: '48',", "                fnPct: initialData.fnPct || '',\n                selectedTerm: '48',")
rep("""placeholder="เช่น 8" />""", """placeholder="8" />
                                                <p className="text-[11px] text-gray-400 mt-1 leading-snug">มาตรฐาน 8% · Double Smile 8% (CR-V / Accord / STEP WGN 6%) · บวกดอกเบี้ยเพิ่ม % สูงขึ้นตามตาราง HLTC</p>""")

# 9. booking form (29/11): แหล่งที่มาของการจอง (รายการเดียวกับเว็บ AT stock) · Lead ID เมื่อเลือก Lead Bot · รถเก่าเทิร์น → ร่างใบจอง AT stock
rep("                fnPct: initialData.fnPct || '',\n                selectedTerm: '48',",
    "                fnPct: initialData.fnPct || '',\n                source: '',\n                leadId: '',\n                trade: 'no',\n                tBrand: '',\n                tModel: '',\n                tYear: '',\n                tPrice: '',\n                tSale: '',\n                selectedTerm: '48',")
_a = "                            <div>\n                                <label className=\"block text-sm font-bold text-gray-700 mb-1\">หมายเหตุเพิ่มเติม</label>"
assert s.count(_a) == 1, 'remark anchor'
s = s.replace(_a, """                            <div className="flex flex-col gap-3 pt-3 border-t border-gray-100">
                                <div>
                                    <label className="block text-sm font-bold text-gray-700 mb-1">แหล่งที่มาของการจอง</label>
                                    <select value={form.source} onChange={e => setForm({...form, source: e.target.value})} className="input-modern w-full p-2 rounded-lg text-sm">
                                        <option value="">-- เลือกแหล่งที่มา --</option>
                                        {AT_SOURCES.map(x => <option key={x} value={x}>{x}</option>)}
                                    </select>
                                </div>
                                {/Lead Bot/.test(form.source) && (
                                    <div>
                                        <label className="block text-sm font-bold text-gray-700 mb-1">Lead ID จาก BOT</label>
                                        <input type="text" value={form.leadId} onChange={e => setForm({...form, leadId: e.target.value})} className="input-modern w-full p-2 rounded-lg text-sm" placeholder="Lead ID ที่ได้จาก Telegram" />
                                    </div>
                                )}
                                <div>
                                    <label className="block text-sm font-bold text-gray-700 mb-1">รถเก่าเทิร์น</label>
                                    <div className="flex bg-gray-100 p-1 rounded-lg">
                                        <button type="button" onClick={() => setForm({...form, trade: 'no'})} className={`flex-1 py-1.5 rounded-md text-sm font-bold transition ${form.trade !== 'yes' ? 'bg-white shadow text-gray-900' : 'text-gray-500'}`}>ไม่มี</button>
                                        <button type="button" onClick={() => setForm({...form, trade: 'yes'})} className={`flex-1 py-1.5 rounded-md text-sm font-bold transition ${form.trade === 'yes' ? 'bg-white shadow text-gray-900' : 'text-gray-500'}`}>มี</button>
                                    </div>
                                    {form.trade === 'yes' && (
                                        <div className="grid grid-cols-2 gap-2 mt-2">
                                            <label className="block text-[11px] text-gray-500">ยี่ห้อ<input type="text" value={form.tBrand} onChange={e => setForm({...form, tBrand: e.target.value})} className="input-modern w-full p-2 mt-0.5 rounded-lg text-sm" placeholder="ยี่ห้อ เช่น Toyota" /></label>
                                            <label className="block text-[11px] text-gray-500">รุ่น<input type="text" value={form.tModel} onChange={e => setForm({...form, tModel: e.target.value})} className="input-modern w-full p-2 mt-0.5 rounded-lg text-sm" placeholder="รุ่น เช่น Vios" /></label>
                                            <label className="block text-[11px] text-gray-500">ปี<input type="number" inputMode="numeric" value={form.tYear} onChange={e => setForm({...form, tYear: e.target.value})} className="input-modern w-full p-2 mt-0.5 rounded-lg text-sm" placeholder="ปี (ค.ศ.) เช่น 2019" /></label>
                                            <span></span>
                                            <label className="block text-[11px] text-gray-500">ราคาประเมิน<input type="number" inputMode="numeric" min="0" value={form.tPrice} onChange={e => setForm({...form, tPrice: e.target.value})} className="input-modern w-full p-2 mt-0.5 rounded-lg text-sm" placeholder="ราคาประเมิน" /></label>
                                            <label className="block text-[11px] text-gray-500">ราคาขาย<input type="number" inputMode="numeric" min="0" value={form.tSale} onChange={e => setForm({...form, tSale: e.target.value})} className="input-modern w-full p-2 mt-0.5 rounded-lg text-sm" placeholder="ราคาขาย" /></label>
                                        </div>
                                    )}
                                </div>
                            </div>
""" + _a)
rep("        const AT_AVAIL = { specs: null, at: '' };",
    "        const AT_AVAIL = { specs: null, at: '' };\n        const AT_SOURCES = ['Walk-in', 'Call', 'ลูกค้าแนะนำ', 'Online – เซลล์หาเอง', 'Lead Bot — รับเคสผ่าน Telegram', 'ลูกค้าเก่า', 'Service', 'Honda SPEAR'];")
rep("                    foc_total: Math.round(totalGiftValue) || 0,\n",
    """                    foc_total: Math.round(totalGiftValue) || 0,
                    source: b.source || '', lead_id: /Lead Bot/.test(b.source || '') ? String(b.leadId || '').trim() : '',
                    trade: b.trade === 'yes' ? 'yes' : 'no',
                    ...(b.trade === 'yes' ? { t_brand: String(b.tBrand || '').trim(), t_model: String(b.tModel || '').trim(), t_year: b.tYear || '', t_price: Number(b.tPrice) || '', t_sale: Number(b.tSale) || '' } : {}),
""")

# 10. ของแถมจากรายการ FOC (29/11): ป้าย Honda / Sub ตามร้าน · พิมพ์เองได้แต่เตือน "ไม่มีในรายการ FOC · ใส่ทุนเอง" · รหัส ร้าน ไปใบสั่งแต่งรถ
rep("        const atStdGifts = () => AT_GIFT_QUICK.filter(g => g.std);",
    """        const atStdGifts = () => AT_GIFT_QUICK.filter(g => g.std);
        const focTag = (x) => x ? (/honda/i.test(x.vendor || '') ? 'honda' : 'sub') : 'none';
        const FocChip = ({ t }) => t === 'honda' ? <span className="shrink-0 px-1.5 rounded-full text-[10px] font-bold bg-red-50 text-red-700">Honda</span>
            : t === 'sub' ? <span className="shrink-0 px-1.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-700">Sub</span> : null;""")
rep('<span className="block text-[10px] text-gray-400">{[x.model, x.cat, x.part, x.vendor, x.note]',
    '<span className="block mt-0.5"><FocChip t={focTag(x)} /></span><span className="block text-[10px] text-gray-400">{[x.model, x.cat, x.part, x.vendor, x.note]')
rep('className="hide-in-image no-print flex items-center gap-1 shrink-0">',
    '''className="hide-in-image no-print flex items-center gap-1 shrink-0">
                                                                {!giftAutoKind(r.name) && !atStdGifts().some(t => t.l === r.name.trim()) && (() => { const h = findFocCost(r.name, selectedModelKey); return h ? <span className="inline-flex items-center gap-1 text-[10px] text-gray-400 max-w-[9rem] truncate" title={[h.part, h.vendor].filter(Boolean).join(' · ')}><FocChip t={focTag(h)} /><span className="hidden sm:inline truncate">{h.part || ''}</span></span> : r.name.trim() ? <span className={`text-[10px] font-bold leading-tight text-right ${String(r.cost ?? '').trim() === '' ? 'text-amber-600' : 'text-gray-400'}`} title="ไม่มีในรายการ FOC ของรุ่นนี้ · ใส่ทุนเอง">ไม่มีใน FOC<br />ใส่ทุนเอง</span> : null; })()}''')
rep(".map(x => ({ name: x.g, cost: x.v })),",
    ".flatMap(x => { const h = findFocCost(x.g, selectedModelKey); const pcs = h ? String(h.pieces || '').split('|').filter(Boolean).map(t => { const [n, pt] = t.split('~'); return { name: n.trim(), part: (pt || '').trim() }; }) : []; if (pcs.length) return pcs.map((q, i) => ({ name: q.name, part: q.part || h.part || '', vendor: h.vendor || '', cat: h.cat || '', grp: x.g, ptag: h.cat === 'DVP Package' ? '(DVP)' : '', cost: i ? 0 : x.v, sale: i ? 0 : Number(h.sale) || 0 })); return [{ name: x.g, cost: x.v, ...(h ? { part: h.part || '', vendor: h.vendor || '', cat: h.cat || '', sale: Number(h.sale) || 0 } : { nofoc: true }) }]; }),")

# 11. stock แยกราคาเดิม / ราคาใหม่ (29/11): เลือกรุ่นราคาเดิม → นับเฉพาะรถราคาเดิม · ราคาใหม่ → รถที่เหลือ + Quota ทั้งหมด (Quota เป็นราคาใหม่)
#     สเปกที่ใบราคาไม่มีราคาเดิมแล้ว → แสดงรวมเหมือนเดิม
rep("            return AT_AVAIL.specs[`${sp.model}|${sp.grade}|${sp.color}`] || { f: 0, i: 0, w: 0 };",
    """            const a = AT_AVAIL.specs[`${sp.model}|${sp.grade}|${sp.color}`] || { f: 0, i: 0, w: 0 };
            const hasOld = Object.values(AT_PRICE_MAP).some(g => Object.values(g).some(x => x[0] === sp.model && x[1] === sp.grade && x[3] === 'old'));
            if (!hasOld) return a;
            const o = a.o || { f: 0, w: 0 }, tier = ((AT_PRICE_MAP[MODEL_MAPPING[uiModel]] || {})[gradeName] || [])[3];
            if (tier === 'old') return { f: o.f || 0, i: 0, w: o.w || 0, ...(o.b ? { b: o.b } : {}), tier: 'old' };
            const b = {}; Object.entries(a.b || {}).forEach(([k, n]) => { const r = n - ((o.b || {})[k] || 0); if (r > 0) b[k] = r; });
            return { f: Math.max(0, a.f - (o.f || 0)), i: a.i || 0, w: Math.max(0, a.w - (o.w || 0)), ...(Object.keys(b).length ? { b } : {}), tier: 'cur' };""")
rep("สต็อก AT: ว่าง {av.f} คัน", "สต็อก AT{av.tier === 'old' ? ' (ราคาเดิม)' : av.tier === 'cur' ? ' (ราคาใหม่)' : ''}: ว่าง {av.f} คัน")

# 12. ข้อมูลผู้ขาย (29/11): ผู้บริหาร / ผู้จัดการ / แอดมิน ก็ใช้ชื่อ เบอร์ LINE จาก "ข้อมูลของฉัน" เหมือนเซลล์ → หัวใบเสนอราคาและทุกเอกสาร อัปเดตทันทีที่บันทึก
rep("                    if (q.role !== 'sales') return null;",
    "                    if (q.role !== 'sales') { const c = profiles[viewer.id] || {}; return { name: q.name || viewer.name || q.email || '', phone: c.phone || '', line: c.line || '', role: q.role, branch: q.branch || '', active: true }; }")
rep("<i className=\"fa-solid fa-lock mr-1\"></i>ข้อมูลผู้ขายตามหลังบ้าน</p>", "<i className=\"fa-solid fa-lock mr-1\"></i>{window.__QWEB ? 'แก้เบอร์ / LINE ที่ปุ่มรูปคน (ข้อมูลของฉัน)' : 'ข้อมูลผู้ขายตามหลังบ้าน'}</p>")

# 13. City e:HEV SV ภายใน 2 สี (30/11): ภายในดำ = CBL / MTG · ภายในเทาแพลทินัม = CBX / MTX (รหัสในสต็อกและใบจอง) · ราคาใช้รหัสเดิมในใบราคา
rep("            const m = (AT_PRICE_MAP[MODEL_MAPPING[uiModel]] || {})[gradeName], code = atColorCode(colorName);\n            return m && code ? { model: m[0], grade: m[1], color: code } : null;",
    "            const m = (AT_PRICE_MAP[MODEL_MAPPING[uiModel]] || {})[gradeName], c0 = atColorCode(colorName);\n            const code = /ภายใน.*แพลทินัม|platinum interior/i.test(gradeName || '') ? ({ CBL: 'CBX', MTG: 'MTX' }[c0] || c0) : c0;\n            return m && code ? { model: m[0], grade: m[1], color: code } : null;")
# PMW / BSB มีแต่ภายในดำ (30/11) → ไม่ให้เลือกกับเกรด SV ภายในเทาแพลทินัม
rep('{ "name": "สีขาวแพลทินัม", "grades": ["e:HEV SV (ภายในสีดำ)", "e:HEV SV (ภายในสีเทาแพลทินัม)", "e:HEV RS"]',
    '{ "name": "สีขาวแพลทินัม", "grades": ["e:HEV SV (ภายในสีดำ)", "e:HEV RS"]')
rep('{ "name": "สีน้ำเงินบริลเลียนท์สปอร์ตตี้", "grades": ["e:HEV V", "e:HEV SV (ภายในสีดำ)", "e:HEV SV (ภายในสีเทาแพลทินัม)"]',
    '{ "name": "สีน้ำเงินบริลเลียนท์สปอร์ตตี้", "grades": ["e:HEV V", "e:HEV SV (ภายในสีดำ)"]')

# 14. รุ่นจากหลังบ้าน AT stock (30/11): รุ่นในใบราคา (ref/catalog) ที่ใบเสนอราคายังไม่มี → สร้างรุ่น เกรด สี ให้เอง
#     ชื่อรุ่น ชื่อสีภาษาไทย สีที่โชว์ กลุ่มค่าจด/ประกัน และแคมเปญ มาจาก catalog.quote ที่กรอกในหลังบ้าน AT stock · ราคา = ราคาปัจจุบันของปีรุ่นล่าสุด
rep("        const cfgApply = (cfg) => {\n",
    """        const AT_DYN = { keys: [], labels: [], camp: {}, names: {} };
        const atDynModels = (catalog) => {
            AT_DYN.keys.forEach(mk => { delete GRADES_DATA[mk]; delete MODEL_COLORS[mk]; delete AT_PRICE_MAP[mk]; delete OPTION_DATA[mk]; delete OPTION_DATA_BASE[mk]; delete RATE_TABLE_MAP[mk]; delete RATE_TABLE_MAP_BASE[mk]; delete AT_FEE_GROUP[mk]; delete AT_MODEL_CODES[mk]; delete INSURANCE_PREMIUMS[mk]; });
            AT_DYN.labels.forEach(l => { delete MODEL_MAPPING[l]; const i = UI_MODELS.indexOf(l); if (i >= 0) UI_MODELS.splice(i, 1); });
            AT_DYN.keys = []; AT_DYN.labels = []; AT_DYN.camp = {}; Object.keys(AT_DYN_NAMES).forEach(k => delete AT_DYN_NAMES[k]);
            const prices = catalog && Array.isArray(catalog.prices) ? catalog.prices : [];
            if (!prices.length) return;
            const known = new Set(); Object.values(AT_PRICE_MAP).forEach(g => Object.values(g).forEach(x => known.add(x[0])));
            const q = catalog.quote || {}, qm = q.models || {}, qc = q.colors || {};
            const byModel = {};
            prices.filter(p => !known.has(p.model) && Number(p.price) > 0 && (p.tier || 'cur') === 'cur').forEach(p => { (byModel[p.model] = byModel[p.model] || []).push(p); });
            Object.entries(byModel).forEach(([model, rows]) => {
                const meta = qm[model] || {}, mk = 'AT:' + model, label = String(meta.label || '').trim() || model;
                if (MODEL_MAPPING[label]) return;
                const grades = {};
                rows.forEach(p => { const y = Number(p.year) || 0; if (!grades[p.grade] || y > grades[p.grade].year) grades[p.grade] = { year: y, rows: [] }; });
                rows.forEach(p => { const g = grades[p.grade]; if ((Number(p.year) || 0) === g.year) g.rows.push(p); });
                const gl = Object.entries(grades).map(([name, g]) => ({ name, year: g.year, base: Math.min(...g.rows.map(p => Number(p.price))), rows: g.rows })).sort((a, b) => a.base - b.base);
                GRADES_DATA[mk] = gl.map(g => ({ name: g.name, price: g.base }));
                AT_PRICE_MAP[mk] = Object.fromEntries(gl.map(g => [g.name, [model, g.name, g.year, 'cur']]));
                const colors = {};
                gl.forEach(g => g.rows.forEach(p => {
                    const c = String(p.color || '').toUpperCase(), m = qc[c] || {}, name = String(m.th || '').trim() || c;
                    const o = colors[c] = colors[c] || { name, grades: [], code: m.hex || '#9ca3af', price: 0, priceByGrade: {} };
                    if (!o.grades.includes(g.name)) o.grades.push(g.name);
                    o.priceByGrade[g.name] = Number(p.price) - g.base;
                    AT_DYN_NAMES[name] = c;
                }));
                MODEL_COLORS[mk] = Object.values(colors);
                OPTION_DATA[mk] = []; OPTION_DATA_BASE[mk] = []; RATE_TABLE_MAP[mk] = {}; RATE_TABLE_MAP_BASE[mk] = {};
                if (meta.camp) AT_DYN.camp[mk] = meta.camp;
                if (meta.fee) {
                    AT_FEE_GROUP[mk] = { reg: meta.fee === 'civicEL' ? 'civic' : meta.fee, ins: meta.fee };
                    const twin = AT_GROUP_MKEY[meta.fee === 'civicEL' ? 'civicEL' : meta.fee]; if (twin && AT_MODEL_CODES[twin]) AT_MODEL_CODES[mk] = AT_MODEL_CODES[twin];
                }
                if (/AVANCIER/i.test(model + ' ' + label) || meta.camp === 'avancier') AT_MODEL_CODES[mk] = ['AV'];   // 9/12 own accessory list (pricelist_avancier 1/12), not CR-V's
                MODEL_MAPPING[label] = mk; UI_MODELS.push(label);
                AT_DYN.keys.push(mk); AT_DYN.labels.push(label);
            });
        };
        const cfgApply = (cfg) => {
            atDynModels(cfg.catalog);
""")
rep("""            Object.keys(OPTION_DATA_BASE).forEach(mk => {
                const rows = byMkey[mk];""", """            Object.entries(AT_DYN.camp).forEach(([mk, g]) => { const rs = cfg.camp.filter(r => cfgOn(r.active) && r.month === month && r.group === g); if (rs.length) byMkey[mk] = rs; });
            Object.keys(OPTION_DATA_BASE).forEach(mk => {
                const rows = byMkey[mk];""")
rep("        const atColorCode = (name) => { const hit = AT_COLOR_CODE.find(([re]) => re.test(String(name || ''))); return hit ? hit[1] : ''; };",
    "        const atColorCode = (name) => { const hit = AT_COLOR_CODE.find(([re]) => re.test(String(name || ''))); return hit ? hit[1] : (AT_DYN_NAMES[name] || ''); };\n        const AT_DYN_NAMES = {};")

# 15. หลังบ้านเหลือที่เว็บ AT stock ที่เดียว (30/11): บนเว็บ แท็บหลังบ้านของใบเสนอราคาพาไปหน้านั้น ๆ ในเว็บ AT stock
rep("{viewMode === 'admin' && (atCfg.isAdmin ? <AdminPanel api={atCfg} />",
    "{viewMode === 'admin' && (atCfg.isAdmin ? (window.__QWEB ? <AdminMoved /> : <AdminPanel api={atCfg} />)")
rep("        const AdminPanel = ({ api }) => {",
    """        const ADMIN_MOVED = [
            ['admin/cat', 'รุ่น เกรด สี และราคา', 'ราคารถ ราคาเดิม/ใหม่ · รุ่นใหม่: ชื่อรุ่น ชื่อสีภาษาไทย ค่าจด/ประกัน แคมเปญ ในหน้าใบเสนอราคา'],
            ['campdb', 'ตารางแคมเปญรายเดือน', 'ทางเลือก เงินช่วย Honda Margin สิทธิพิเศษ'],
            ['admin/qrate', 'ดอกเบี้ยใบเสนอราคา', 'ตารางดอกเบี้ยแคมเปญ และผูกดอกเบี้ยกับทางเลือก/ธนาคาร'],
            ['admin/fee', 'ค่าจดทะเบียน / ประกัน / FOC', 'อัตราค่าจด เบี้ยประกัน 1–3 ปี รายการ FOC และทุน'],
            ['admin/gift', 'ของแถมใช้บ่อย', 'ปุ่มของแถมด่วน และรายการเริ่มต้น'],
            ['admin/sales', 'รายชื่อเซลล์', 'ชื่อ สาขา ที่ใช้ในใบเสนอราคาและใบจอง'],
            ['admin/users', 'ผู้ใช้งานเว็บ', 'บัญชี บทบาท สาขา']
        ];
        const AdminMoved = () => (
            <div className="max-w-3xl mx-auto px-4 py-6">
                <h2 className="text-2xl sm:text-3xl font-bold text-gray-900">หลังบ้าน</h2>
                <p className="text-sm text-gray-500 mt-1 mb-4">ข้อมูลชุดเดียวกับเว็บ AT stock · แก้ที่เว็บ AT stock แล้วหน้าใบเสนอราคาใช้ทันที (เปิดหน้านี้ใหม่ถ้ายังไม่เห็น)</p>
                <div className="grid sm:grid-cols-2 gap-3">
                    {ADMIN_MOVED.map(([h, t, d]) => (
                        <a key={h} href={'../#' + h} className="block bg-white border border-gray-200 rounded-2xl p-4 hover:border-red-400 hover:shadow transition">
                            <span className="flex items-center justify-between gap-2"><b className="text-gray-900">{t}</b><i className="fa-solid fa-arrow-up-right-from-square text-red-500 text-sm"></i></span>
                            <span className="block text-sm text-gray-500 mt-1">{d}</span>
                        </a>
                    ))}
                </div>
            </div>
        );
        const AdminPanel = ({ api }) => {""")

# 16. ผูกดอกเบี้ยมีช่องเดือนแคมเปญ (ชีต · 30/11): แถวที่ใส่เดือนตรงกับแคมเปญใช้ก่อน · แถวว่างเดือน = ใช้ทุกเดือน
rep("bind: { tab: 'ผูกดอกเบี้ย', head: 'ประเภท', cols: ['type', 'bank', 'grp', 'no', 'code'],\n                heads: ['ประเภท', 'ธนาคาร (มาตรฐานเท่านั้น)', 'กลุ่มรุ่น / กลุ่มดอก', 'ทางเลือก', 'รหัสตาราง'] },",
    "bind: { tab: 'ผูกดอกเบี้ย', head: 'ประเภท', cols: ['type', 'bank', 'grp', 'no', 'code', 'month'],\n                heads: ['ประเภท', 'ธนาคาร (มาตรฐานเท่านั้น)', 'กลุ่มรุ่น / กลุ่มดอก', 'ทางเลือก', 'รหัสตาราง', 'เดือนแคมเปญ (ว่าง = ใช้ทุกเดือน)'] },")
s = s.replace("const b = cfg.bind.find(x => /แคมเปญ/.test(x.type) && x.grp === r.group && cfgStr(x.no) === cfgStr(r.no));",
              "const bOk = x => /แคมเปญ/.test(x.type) && x.grp === r.group && cfgStr(x.no) === cfgStr(r.no), b = cfg.bind.find(x => bOk(x) && cfgStr(x.month) === cfgStr(r.month)) || cfg.bind.find(x => bOk(x) && !cfgStr(x.month));")

# 17. DSP จากแท็บ DSP ในชีตฐานข้อมูลแคมเปญ (30/11): RV (Balloon) % · ดอกเบี้ย DSP · ดอกเบี้ยช่วงต่อขยาย → qcfg/dsp (ดึง/แก้ในหลังบ้าน AT stock)
#     ไม่มีเอกสาร = ใช้ค่าเดิมในโค้ด
rep("        const DSP_EXTENSION_RATE_CITY = 3.55;\n        const DSP_EXTENSION_RATE_GENERAL = 3.19;",
    "        const DSP_EXT = { city: 3.55, general: 3.19 };")
rep("            isCitySeriesModelKey(mKey) ? DSP_EXTENSION_RATE_CITY : DSP_EXTENSION_RATE_GENERAL",
    "            isCitySeriesModelKey(mKey) ? DSP_EXT.city : DSP_EXT.general")
rep("            cfg.contacts = (docs && docs.contacts && docs.contacts.map) || {};\n            return cfg;",
    "            cfg.contacts = (docs && docs.contacts && docs.contacts.map) || {};\n            cfg.dsp = docs && docs.dsp && Array.isArray(docs.dsp.rows) && docs.dsp.rows.length ? docs.dsp.rows : null;\n            return cfg;")
rep("        const cfgApply = (cfg) => {\n            atDynModels(cfg.catalog);",
    """        const DSP_BASE = JSON.stringify({ c: BALLOON_RATE_CITY, o: BALLOON_RATE_OTHERS, s: BALLOON_RATE_STEPWGN, e: BALLOON_RATE_EN2_DSP, rc: DSP_RATE_CITY, rg: DSP_RATE_GENERAL, x: DSP_EXT });
        const AT_DSP_INFO = { on: false, n: 0 };
        const atApplyDsp = (rows) => {
            const b = JSON.parse(DSP_BASE), put = (dst, src) => { Object.keys(dst).forEach(k => delete dst[k]); Object.assign(dst, src); };
            put(BALLOON_RATE_CITY, b.c); put(BALLOON_RATE_OTHERS, b.o); put(BALLOON_RATE_STEPWGN, b.s); put(BALLOON_RATE_EN2_DSP, b.e);
            ['general', 'firstJobber', 'youreTheOne'].forEach(k => put(DSP_RATE_CITY[k], b.rc[k])); put(DSP_RATE_GENERAL, b.rg); put(DSP_EXT, b.x);
            AT_DSP_INFO.on = false; AT_DSP_INFO.n = 0;
            if (!rows) return;
            const num = v => { const t = String(v ?? '').replace(/[^\\d.]/g, ''); return t === '' ? null : Number(t); };
            const terms = r => { const o = {}; [[48, 2], [60, 3], [84, 4]].forEach(([t, i]) => { const n = num(r[i]); if (n !== null) o[t] = n; }); return o; };
            const pct = o => Object.fromEntries(Object.entries(o).map(([t, n]) => [t, n > 1 ? n / 100 : n]));
            const BAL = { city: BALLOON_RATE_CITY, others: BALLOON_RATE_OTHERS, step: BALLOON_RATE_STEPWGN, en2: BALLOON_RATE_EN2_DSP };
            rows.forEach(r => {
                const item = String(r[0] || ''), grp = String(r[1] || '').trim();
                if (/RV|Balloon/i.test(item) && BAL[grp]) { put(BAL[grp], pct(terms(r))); AT_DSP_INFO.n++; }
                else if (/ต่อขยาย/.test(item) && (grp === 'city' || grp === 'general')) { const n = num(r[2]); if (n !== null) { DSP_EXT[grp] = n; AT_DSP_INFO.n++; } }
                else if (/ดอกเบี้ย\\s*DSP/i.test(item)) {
                    const t = terms(r), m = grp.match(/^city:(general|firstJobber|youreTheOne)$/);
                    if (m) { put(DSP_RATE_CITY[m[1]], t); AT_DSP_INFO.n++; } else if (grp === 'general') { put(DSP_RATE_GENERAL, t); AT_DSP_INFO.n++; }
                }
            });
            AT_DSP_INFO.on = AT_DSP_INFO.n > 0;
        };
        const cfgApply = (cfg) => {
            atDynModels(cfg.catalog);
            atApplyDsp(cfg.dsp);""")

# 18. ของแถมที่ลูกค้าเห็น (30/11): ชุด DVP / แพ็คเกจ แยกเป็นชิ้นตามใบสั่งแต่งรถ ไม่ขึ้นคำว่า DVP · ข้อมูลยังเป็นรายการเดียว (ทุน รหัส ใบสั่งแต่งเหมือนเดิม)
rep("        const findFocCost = (name, modelKey) => {",
    """        const giftPieces = (name, modelKey) => {
            const h = findFocCost(name, modelKey), p = h && String(h.pieces || '').split('|').map(t => t.split('~')[0].trim()).filter(Boolean);
            return p && p.length ? p : null;
        };
        const giftShowList = (list, modelKey) => (list || []).flatMap(g => giftPieces(g, modelKey) || [g]);
        const findFocCost = (name, modelKey) => {""")
rep("            const giftRows = gifts.map((g, i) => ({ name: g, cost: giftValues[i], i })).filter(x => String(x.name || '').trim() !== '');",
    "            const giftRows = gifts.map((g, i) => ({ name: g, cost: giftValues[i], i })).filter(x => String(x.name || '').trim() !== '');\n            const giftShowRows = giftRows.flatMap(r => { const p = giftPieces(r.name, selectedModelKey); return p ? p.map((pn, pj) => ({ ...r, pn, pj, pk: r.name })) : [r]; });")
rep("                                                    {giftRows.map((r, n) => (\n                                                        <li key={r.i} className=\"flex items-center gap-1.5 sm:gap-2 border-b border-gray-50 py-1 min-w-0\">",
    "                                                    {giftShowRows.map((r, n) => (\n                                                        <li key={r.pn !== undefined ? r.i + '-' + r.pj : r.i} className=\"flex items-center gap-1.5 sm:gap-2 border-b border-gray-50 py-1 min-w-0\">")
rep("                                                            {giftAutoKind(r.name)\n                                                                ? <span",
    "                                                            {r.pn !== undefined ? <span className=\"flex-1 min-w-0 text-sm sm:text-base text-gray-700\">{r.pn}{r.pj === 0 && <span className=\"hide-in-image no-print ml-1 text-[10px] text-gray-400\">· {String(r.pk).replace(/\\s*[:(].*$/, '')}</span>}</span> : giftAutoKind(r.name)\n                                                                ? <span")
rep("                                                            <span className=\"hide-in-image no-print flex items-center gap-1 shrink-0\">",
    "                                                            {(r.pn === undefined || r.pj === 0) && <span className=\"hide-in-image no-print flex items-center gap-1 shrink-0\">")
rep("""                                                            </span>
                                                        </li>
                                                    ))}
                                                </ol>""", """                                                            </span>}
                                                        </li>
                                                    ))}
                                                </ol>""")
rep("            const totalGiftCount = useMemo(() => gifts.filter(g => g.trim() !== '').length, [gifts]);",
    "            const totalGiftCount = useMemo(() => giftShowList(gifts.filter(g => g.trim() !== ''), selectedModelKey).length, [gifts, selectedModelKey]);")
rep("                    gifts: gifts.map(g => String(g || '').trim()).filter(Boolean),\n                    displayTerms:",
    "                    gifts: giftShowList(gifts.map(g => String(g || '').trim()).filter(Boolean), selectedModelKey),\n                    displayTerms:")
rep('<span className="text-sm font-normal text-gray-400 normal-case">({giftRows.length} รายการ)', '<span className="text-sm font-normal text-gray-400 normal-case">({giftShowRows.length} รายการ)')

# 19. ของแท้ Honda ระบุ "(ฮอนด้า)" ท้ายชื่อในรายการที่ลูกค้าเห็น (30/11) · ร้านใน FOC มีคำว่า Honda
rep("        const giftShowList = (list, modelKey) => (list || []).flatMap(g => giftPieces(g, modelKey) || [g]);",
    """        const giftIsHonda = (name, modelKey) => { const h = findFocCost(name, modelKey); return !!(h && /honda/i.test(h.vendor || '') && !/แคมเปญ/.test(h.cat || '')) && !/ฮอนด้า|honda/i.test(String(name || '').replace(/^ชุด.*?:/, '')); };
        const giftHondaTag = (name, modelKey) => giftIsHonda(name, modelKey) ? ' (ฮอนด้า)' : '';
        const giftShowList = (list, modelKey) => (list || []).flatMap(g => { const t = giftHondaTag(g, modelKey); return (giftPieces(g, modelKey) || [g]).map(x => x + t); });""")
rep("{r.pn !== undefined ? <span className=\"flex-1 min-w-0 text-sm sm:text-base text-gray-700\">{r.pn}",
    "{r.pn !== undefined ? <span className=\"flex-1 min-w-0 text-sm sm:text-base text-gray-700\">{r.pn}{giftHondaTag(r.pk, selectedModelKey)}")
rep(': <input type="text" value={r.name} title={r.name} onChange={(e) => editGiftName(r.i, e.target.value)} className="flex-1 min-w-0 bg-transparent outline-none text-sm sm:text-base text-gray-700 text-ellipsis" />}',
    ': giftIsHonda(r.name, selectedModelKey) ? <><input type="text" value={r.name} title={r.name} onChange={(e) => editGiftName(r.i, e.target.value)} className="hide-in-image flex-1 min-w-0 bg-transparent outline-none text-sm sm:text-base text-gray-700 text-ellipsis" /><span className="only-in-image flex-1 min-w-0 text-sm sm:text-base text-gray-700">{r.name} (ฮอนด้า)</span></> : <input type="text" value={r.name} title={r.name} onChange={(e) => editGiftName(r.i, e.target.value)} className="flex-1 min-w-0 bg-transparent outline-none text-sm sm:text-base text-gray-700 text-ellipsis" />}')

# 20. ใบที่บันทึกเป็นใบจองแล้ว ลบไม่ได้ (30/11): kind booking / มีข้อมูลใบจอง / ส่งเข้าเว็บ AT stock แล้ว · ปุ่มลบเป็นป้ายล็อก + ฐานข้อมูลไม่ให้ลบ
rep("""            const remove = async (id) => {
                if (dbRef.current && !String(id).startsWith('L')) {""", """            const quoteLocked = (e) => !!(e && (e.kind === 'booking' || e.stock || (e.data && e.data.bookingData)));
            const remove = async (id) => {
                if (quoteLocked(entries.find(x => x.id === id))) { alert('ใบที่บันทึกเป็นใบจองแล้ว ลบไม่ได้'); return false; }
                if (dbRef.current && !String(id).startsWith('L')) {""")
rep("            return { entries, mode, ready, add, update, remove, lastId: () => lastId.current };",
    "            return { entries, mode, ready, add, update, remove, locked: quoteLocked, lastId: () => lastId.current };")
_n = s.count("{confirmDeleteLog === e.id\n"); assert _n == 2, _n
s = s.replace("{confirmDeleteLog === e.id\n", "{(e.kind === 'booking' || e.stock || (e.data && e.data.bookingData)) ? <span className=\"inline-flex items-center gap-1 px-2 py-1 text-[11px] text-gray-400\" title=\"ใบที่บันทึกเป็นใบจองแล้ว ลบไม่ได้\"><i className=\"fa-solid fa-lock\"></i> ลบไม่ได้</span> : confirmDeleteLog === e.id\n")
rep("                                                {confirmDeleteId === item.id ? (",
    "                                                {(item.kind === 'booking' || item.stock || (item.data && item.data.bookingData)) ? (\n                                                    <span className=\"px-3 h-full flex items-center text-gray-300\" title=\"ใบที่บันทึกเป็นใบจองแล้ว ลบไม่ได้\"><i className=\"fa-solid fa-lock\"></i></span>\n                                                ) : confirmDeleteId === item.id ? (")

# 21. โปรเสริม Honda รายเดือน (ธ.ค. 69: Honda Pro ดีcember SP153/26) จากแท็บ "สิทธิพิเศษ Honda" เดือนปัจจุบัน
#     รหัสสิทธิ์ rate_off = ส่วนลดดอกเบี้ย (ยอด = %) · fuel = บัตรเติมน้ำมัน (ยอด = บาท) · เลือกได้ 1 อย่างต่อคัน
#     ลดดอกเบี้ย: รุ่นที่ร่วม + ตารางดอกเบี้ยแคมเปญเท่านั้น (ไม่ร่วม Standard Rate / DSP / ซื้อสด · ตกลง 1/12) · ใช้ร่วมได้ Honda Loyalty −0.15% (HLTC) และต้นงวด · ต่ำสุด 0%
#     บัตรน้ำมัน: ซื้อสดก็ได้ · ใส่ในรายการของแถมให้เอง (ทุน 0 · Honda ออก)
rep("        const getInterestDiscountEligibility = (mKey, mode = 'campaign', selectedBank = 'HLTC') => {",
    """        const AT_PROMO = { month: '', rate: null, fuel: null };
        const AT_PROMO_SEL = { cur: '' };
        const AT_PROMO_CODES = ['rate_off', 'fuel'];
        const promoMk = (mKey) => (typeof AT_MKEY !== 'undefined' && AT_MKEY[mKey]) || '';
        const promoRateOk = (mKey, mode) => !!(AT_PROMO.rate && AT_PROMO.rate.mk.has(promoMk(mKey)) && mode === 'campaign');
        const promoFuelOk = (mKey) => !!(AT_PROMO.fuel && AT_PROMO.fuel.mk.has(promoMk(mKey)));
        const getInterestDiscountEligibility = (mKey, mode = 'campaign', selectedBank = 'HLTC') => {
            const base = getInterestDiscountEligibilityBase(mKey, mode, selectedBank);
            if (AT_PROMO_SEL.cur !== 'rate' || !promoRateOk(mKey, mode)) return base;
            return { ...base, customerType: false, specialOcc: false, hondaCareSupport: false, hondaLoyalty: !!base.hondaLoyalty && (selectedBank || 'HLTC') === 'HLTC', promoRate: true };
        };
        const getInterestDiscountEligibilityBase = (mKey, mode = 'campaign', selectedBank = 'HLTC') => {""")
rep("            if (normalized.isHondaCareSupport) items.push({ key:'honda_care', amount:0.10, label:'ฮอนด้าเคียงข้างคุณ (-0.10%)' });",
    "            if (normalized.isHondaCareSupport) items.push({ key:'honda_care', amount:0.10, label:'ฮอนด้าเคียงข้างคุณ (-0.10%)' });\n            if (normalized.eligibility.promoRate) items.push({ key:'promo_rate', amount: AT_PROMO.rate.pct, label: `${AT_PROMO.rate.short} (-${AT_PROMO.rate.pct.toFixed(2)}%)` });")
# data: from privilege rows of this month; the privilege month itself ignores these codes
rep("            const pMonth = cfgPickMonth(cfgMonthsOf(pRows), want); AT_ACTIVE.months.priv = pMonth;",
    """            const pMonth = cfgPickMonth(cfgMonthsOf(pRows.filter(r => !AT_PROMO_CODES.includes(r.code))), want); AT_ACTIVE.months.priv = pMonth;
            { const pr = pRows.filter(r => r.month === want), pick = code => { const rs = pr.filter(r => r.code === code); if (!rs.length) return null; const n = cfgStr(rs[0].privName); return { mk: new Set(rs.map(r => r.mkey)), a1: cfgNum(rs[0].a1), name: n, short: (n.match(/^([^:·(]+)/) || [n])[0].trim(), cond: cfgStr(rs[0].cond) }; };
              AT_PROMO.month = want; AT_PROMO.rate = pick('rate_off'); AT_PROMO.fuel = pick('fuel'); if (AT_PROMO.rate) AT_PROMO.rate.pct = AT_PROMO.rate.a1 > 1 ? AT_PROMO.rate.a1 / 100 : AT_PROMO.rate.a1; if (AT_PROMO.rate && !(AT_PROMO.rate.pct > 0)) AT_PROMO.rate = null; }""")
rep("            AT_ACTIVE.privRows = pRows.filter(r => r.month === pMonth);",
    "            AT_ACTIVE.privRows = pRows.filter(r => r.month === pMonth && !AT_PROMO_CODES.includes(r.code));")
# state
rep("            const [isHondaCareSupport, setIsHondaCareSupport] = useState(false);",
    "            const [isHondaCareSupport, setIsHondaCareSupport] = useState(false);\n            const [promoPick, setPromoPick] = useState('');\n            const promoAutoGift = useRef('');")
rep("            const currentInterestDiscountEligibility = getInterestDiscountEligibility(selectedModelKey, activeInterestMode, selectedBank);",
    """            const promoAvail = { rate: financeType !== 'cash' && promoRateOk(selectedModelKey, activeInterestMode), fuel: promoFuelOk(selectedModelKey) };
            const promoEff = promoPick === 'rate' && promoAvail.rate ? 'rate' : promoPick === 'fuel' && promoAvail.fuel ? 'fuel' : '';
            AT_PROMO_SEL.cur = promoEff;
            const currentInterestDiscountEligibility = getInterestDiscountEligibility(selectedModelKey, activeInterestMode, selectedBank);""")
rep("                gradeName: grade?.name || ''\n            }), [",
    "                gradeName: grade?.name || '',\n                promo: promoEff\n            }), [\n                promoEff,")
rep("        const calculateInstallmentForTerm = (inputs, term, manualRates) => calculateInstallmentDetail(",
    "        const calculateInstallmentForTerm = (inputs, term, manualRates) => { AT_PROMO_SEL.cur = inputs.promo || ''; return calculateInstallmentForTermIn(inputs, term, manualRates); };\n        const calculateInstallmentForTermIn = (inputs, term, manualRates) => calculateInstallmentDetail(")
rep("(paymentType === 'beginning' || customerType !== 'general' || isSpecialOcc || (!isUsingStandardRate && (isHondaLoyalty || isHondaCareSupport))) && (",
    "(promoEff === 'rate' || paymentType === 'beginning' || customerType !== 'general' || isSpecialOcc || (!isUsingStandardRate && (isHondaLoyalty || isHondaCareSupport))) && (")
# fuel card into the gifts
rep("            const addGift = (name, cost = '') => {",
    """            useEffect(() => {
                const fuelName = AT_PROMO.fuel ? `บัตรเติมน้ำมัน ${formatCurrency(AT_PROMO.fuel.a1)} บาท` : '';
                const has = giftRows.some(r => /^บัตรเติมน้ำมัน/.test(String(r.name || '').trim()));
                if (promoEff === 'fuel' && fuelName && !has) { promoAutoGift.current = fuelName; setGiftList([...giftRows, { name: fuelName, cost: 0 }]); }
                else if (promoEff !== 'fuel' && promoAutoGift.current && has) { const n = promoAutoGift.current; promoAutoGift.current = ''; setGiftList(giftRows.filter(r => String(r.name || '').trim() !== n)); }
            }, [promoEff]);
            const addGift = (name, cost = '') => {""")
# the choice box, above the HLTC discount cards
rep("""                                                {financeType !== 'cash' && (
                                                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">""",
    """                                                {(AT_PROMO.rate || AT_PROMO.fuel) && (promoAvail.rate || promoAvail.fuel || (AT_PROMO.rate && AT_PROMO.rate.mk.has(promoMk(selectedModelKey)))) && (
                                                    <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3">
                                                        <div className="flex flex-wrap items-baseline justify-between gap-x-2"><span className="text-sm font-bold text-gray-800"><i className="fa-solid fa-gift text-red-500 mr-1"></i>{(AT_PROMO.rate || AT_PROMO.fuel).name.split(/[:·]/)[0]}</span><span className="text-[11px] text-gray-500">เลือกได้ 1 อย่างต่อคัน</span></div>
                                                        <div className="grid grid-cols-3 gap-1.5 mt-2">
                                                            {[['', 'ไม่ใช้', true], ['rate', AT_PROMO.rate ? `ลดดอกเบี้ย −${AT_PROMO.rate.pct.toFixed(2)}%` : 'ลดดอกเบี้ย', promoAvail.rate], ['fuel', AT_PROMO.fuel ? `บัตรน้ำมัน ${formatCurrency(AT_PROMO.fuel.a1)}` : 'บัตรน้ำมัน', promoAvail.fuel]].map(([k, t, ok]) => (
                                                                <button key={k || 'none'} type="button" disabled={!ok} onClick={() => ok && setPromoPick(k)} className={`text-xs sm:text-sm py-2 rounded-lg font-bold transition ${promoEff === k ? 'bg-red-600 text-white shadow' : ok ? 'bg-white text-gray-700 border border-gray-200' : 'bg-white/60 text-gray-300 border border-gray-100 cursor-not-allowed'}`}>{t}</button>
                                                            ))}
                                                        </div>
                                                        <p className="text-[11px] text-gray-600 mt-1.5">
                                                            {promoEff === 'rate' ? `ลด ${AT_PROMO.rate.pct.toFixed(2)}% จากดอกเบี้ยในตาราง · ใช้ร่วมได้เฉพาะ Honda Loyalty −0.15% (HLTC) และชำระต้นงวด · ส่วนลดอื่นล็อกไว้ · ดอกเบี้ยต่ำสุด 0%`
                                                                : promoEff === 'fuel' ? 'ใส่บัตรน้ำมันในรายการของแถมแล้ว (Honda ออก · ไม่ใช้งบ FOC) · ส่งให้ลูกค้าภายใน 60 วันหลังเดือนที่รับรถ'
                                                                : !promoAvail.rate && AT_PROMO.rate && AT_PROMO.rate.mk.has(promoMk(selectedModelKey)) ? (financeType === 'cash' ? 'ซื้อสดรับได้เฉพาะบัตรน้ำมัน' : 'ส่วนลดดอกเบี้ยใช้กับตารางดอกเบี้ยแคมเปญเท่านั้น (ไม่ร่วม Standard Rate / DSP) · เลือกบัตรน้ำมันได้') : (AT_PROMO.rate || AT_PROMO.fuel).cond}
                                                        </p>
                                                    </div>
                                                )}
                                                {financeType !== 'cash' && (
                                                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">""")

# 22. Margin มาตรฐานแบบบาทคงที่ + on top ซื้อสด + แถวเฉพาะสี (Avancier 1/12: สด 15,000 + on top 5,000 · ไฟแนนซ์ 30,000 + Step ช่อง 1 10,000 · RS2 on top 2,000 / 5,000)
#     รุ่นจากหลังบ้าน AT stock ใช้กลุ่มแคมเปญเป็นกุญแจ Margin / สิทธิพิเศษ (AT_MKEY)
rep("                if (meta.camp) AT_DYN.camp[mk] = meta.camp;",
    "                if (meta.camp) { AT_DYN.camp[mk] = meta.camp; AT_MKEY[mk] = meta.camp; }")
rep("AT_DYN.keys.forEach(mk => { delete GRADES_DATA[mk];", "AT_DYN.keys.forEach(mk => { delete AT_MKEY[mk]; delete GRADES_DATA[mk];")
rep("""            const atMarginStd = AT_MARGIN_STD[atMkey] || { cash: 0.03, fin: 0.03, step1: 0, step2: 0 };
            const atMarginPct = financeType === 'cash' ? atMarginStd.cash : atMarginStd.fin;
            const marginCar3Pct = useMemo(() => Math.round(carPrice * atMarginPct), [carPrice, atMarginPct]);
            const atStepAmount = financeType === 'cash' ? 0 : (atStep === 'step1' ? atMarginStd.step1 : atStep === 'step2' ? atMarginStd.step2 : 0);""",
"""            const atMarginStd0 = AT_MARGIN_STD[atMkey] || { cash: 0.03, fin: 0.03, step1: 0, step2: 0 };
            const atMarginStd = (atMarginStd0.byColor && atMarginStd0.byColor[String(atColorCode(color?.name) || '').toUpperCase()]) || atMarginStd0;
            const atMarginPct = financeType === 'cash' ? atMarginStd.cash : atMarginStd.fin;
            const atMarginAmt = (financeType === 'cash' ? atMarginStd.cashAmt : atMarginStd.finAmt) || 0;
            const atMarginLbl = atMarginAmt ? `Margin รถ (${financeType === 'cash' ? 'ซื้อสด' : 'ไฟแนนซ์'} บาทคงที่)` : `Margin รถ ${Math.round(atMarginPct * 1000) / 10}%`;
            const marginCar3Pct = useMemo(() => atMarginAmt || Math.round(carPrice * atMarginPct), [carPrice, atMarginPct, atMarginAmt]);
            const atStepAmount = financeType === 'cash' ? (atMarginStd.stepCash || 0) : (atStep === 'step1' ? atMarginStd.step1 : atStep === 'step2' ? atMarginStd.step2 : 0);""")
rep("<span className=\"text-slate-500\">Margin รถ ({Math.round(atMarginPct * 1000) / 10}% {financeType === 'cash' ? 'ซื้อสด' : 'ไฟแนนซ์'})</span>",
    "<span className=\"text-slate-500\">{atMarginAmt ? atMarginLbl : `Margin รถ (${Math.round(atMarginPct * 1000) / 10}% ${financeType === 'cash' ? 'ซื้อสด' : 'ไฟแนนซ์'})`}</span>")
rep("{financeType === 'cash' && <p className=\"text-[10px] text-slate-400 -mt-1 text-right\">AT แคมเปญใช้กับไฟแนนซ์เท่านั้น</p>}",
    "{financeType === 'cash' && <p className=\"text-[10px] text-slate-400 -mt-1 text-right\">{atMarginStd.stepCash ? `ซื้อสด: on top ${formatCurrency(atMarginStd.stepCash)} (Step ช่อง 1) อัตโนมัติ` : 'AT แคมเปญใช้กับไฟแนนซ์เท่านั้น'}</p>}")
rep("<KV k={`Margin รถ ${Math.round(atMarginPct * 1000) / 10}%`} v={dash(marginCar3Pct)} />", "<KV k={atMarginLbl} v={dash(marginCar3Pct)} />")

# 22b. ของแถมเริ่มต้นตามรุ่น (1/12): Avancier = Honda Exclusive Care 7 ปี (SP156/26) + บริการผู้ช่วยส่วนตัว · เปลี่ยนรุ่นไป/กลับ สลับชุดมาตรฐานให้ รายการที่เพิ่มเองคงไว้
rep("        const atStdGifts = () => AT_GIFT_QUICK.filter(g => g.std);",
    """        const atStdGifts = () => AT_GIFT_QUICK.filter(g => g.std);
        const AT_STD_BY_MODEL = {
            avancier: [
                { l: 'ฟรีประกันภัย 1 ปี แจ้งประกันผ่าน HAIB (เฉพาะบุคคลธรรมดา)', c: 0 },
                { l: 'ฟรีเช็กระยะค่าแรงและค่าอะไหล่ 7 ปี หรือ 140,000 กม.', c: 0 },
                { l: 'ฟรีฮอนด้า อัลติเมท แคร์ (พรีเมียม) รับประกันและช่วยเหลือฉุกเฉิน 24 ชม. รวม 7 ปี หรือ 180,000 กม.', c: 0 },
                { l: 'รับประกันแบตเตอรี่ไฮบริด 10 ปี', c: 0 },
                { l: 'บริการผู้ช่วยส่วนตัว (Concierge Service) 2 ปี', c: 0 }
            ]
        };
        const atStdFor = (mk) => AT_STD_BY_MODEL[AT_MKEY[mk] || ''] || null;""")
rep("""            useEffect(() => {
                const fuelName = AT_PROMO.fuel""", """            const stdPrevModel = useRef(null);
            useEffect(() => {
                const prev = stdPrevModel.current; stdPrevModel.current = selectedModelKey;
                const list = atStdFor(selectedModelKey);
                if (!list && !(prev && atStdFor(prev))) return;
                const all = new Set([...atStdGifts().map(g => g.l), ...Object.values(AT_STD_BY_MODEL).flat().map(g => g.l)]);
                const want = list || atStdGifts();
                const cur = giftRows.filter(r => all.has(String(r.name || '').trim())).map(r => String(r.name).trim());
                if (cur.length === want.length && want.every(g => cur.includes(g.l))) return;
                const kept = giftRows.filter(r => !all.has(String(r.name || '').trim()));
                setGiftList([...want.map(g => ({ name: g.l, cost: g.c !== undefined ? String(g.c) : ((findFocCost(g.l, selectedModelKey) || {}).cost ?? '') })), ...kept]);
            }, [selectedModelKey]);
            useEffect(() => {
                const fuelName = AT_PROMO.fuel""")
# ของแถมมาตรฐานของรุ่น (Avancier) นับเป็นรายการมาตรฐาน: ไม่ขึ้น "ไม่มีใน FOC" · ประกัน/ค่าจดที่คิดในใบเสนอราคาไม่นับว่ายังไม่มีทุน
rep("        const atStdFor = (mk) => AT_STD_BY_MODEL[AT_MKEY[mk] || ''] || null;",
    "        const atStdFor = (mk) => AT_STD_BY_MODEL[AT_MKEY[mk] || ''] || null;\n        const atIsStd = (name) => { const n = String(name || '').trim(); return atStdGifts().some(t => t.l === n) || Object.values(AT_STD_BY_MODEL).some(l => l.some(t => t.l === n)); };")
rep("!atStdGifts().some(t => t.l === x.g)", "!atIsStd(x.g)")
rep("!atStdGifts().some(t => t.l === r.name.trim())", "!atIsStd(r.name)")
# (14/12 ย้ายไป qfoc.jsx แล้ว) rep("const std = atStdGifts().some(t => t.l === x.g);", "const std = atIsStd(x.g);")
rep("{giftRows.some(r => !String(r.cost || '').trim()) && <p className=\"text-[10px] text-amber-700\">ยังไม่มีทุน {giftRows.filter(r => !String(r.cost || '').trim()).length} รายการ",
    "{giftRows.some(r => !String(r.cost || '').trim() && !giftAutoKind(r.name)) && <p className=\"text-[10px] text-amber-700\">ยังไม่มีทุน {giftRows.filter(r => !String(r.cost || '').trim() && !giftAutoKind(r.name)).length} รายการ")

# 23. รหัสสีของรุ่นจากหลังบ้าน (AT stock) ใช้ชื่อสีที่ตั้งในหลังบ้านก่อน — กันชื่อคล้ายรุ่นเดิมจับผิดรหัส
#     (Avancier "สีขาวแพลทินัม (มุก) หลังคาดำ" ต้องเป็น PMB ไม่ใช่ PMW → สต็อกไม่ขึ้น 1/12)
rep("const atColorCode = (name) => { const hit = AT_COLOR_CODE.find(([re]) => re.test(String(name || ''))); return hit ? hit[1] : (AT_DYN_NAMES[name] || ''); };",
    "const atColorCode = (name) => { if (AT_DYN_NAMES[name]) return AT_DYN_NAMES[name]; const hit = AT_COLOR_CODE.find(([re]) => re.test(String(name || ''))); return hit ? hit[1] : ''; };")

# 24. ชื่อรุ่นจากหลังบ้านเปลี่ยน (Avancier → AVANCIER 1/12) ใบที่ค้าง/บันทึกไว้ด้วยชื่อเดิมยังเปิดได้: เทียบชื่อแบบไม่สนตัวพิมพ์
rep("        const normalizeUiModelName = (value) => LEGACY_UI_MODEL_ALIASES[value] || value;",
    "        const normalizeUiModelName = (value) => { const v = LEGACY_UI_MODEL_ALIASES[value] || value; if (MODEL_MAPPING[v]) return v; const lc = String(v || '').trim().toLowerCase(); return UI_MODELS.find(m => m.toLowerCase() === lc) || v; };")
rep("            const selectedModelKey = MODEL_MAPPING[uiModel];",
    """            useEffect(() => {
                if (MODEL_MAPPING[uiModel]) return;
                const n = normalizeUiModelName(uiModel);
                if (n !== uiModel && MODEL_MAPPING[n]) setUiModel(n);
                else if (AT_DYN.keys.length && !String(uiModel || '').startsWith('AT:')) setUiModel(UI_MODELS[0]);
            });
            const selectedModelKey = MODEL_MAPPING[uiModel];""")

# 25. เลือกไฟแนนซ์ได้ในทางเลือกดอกเบี้ยแคมเปญ (1/12) — ตารางแคมเปญเดิมทุกไฟแนนซ์ · ส่วนลดตามไฟแนนซ์ (Loyalty / FJ / YTO = HLTC)
#     งวดเกิน 84 จากตารางแคมเปญ: 90 = BAY · 99 = KKP (Avancier SP156/26) · TTB เพิ่มในทางเลือกแคมเปญ
rep("        const BANK_LABELS = BANK_OPTIONS.reduce((acc, item) => ({ ...acc, [item.value]: item.label }), {});",
    """        const BANK_LABELS = BANK_OPTIONS.reduce((acc, item) => ({ ...acc, [item.value]: item.label }), {});
        BANK_LABELS.TTB = 'TTB / ทีทีบี'; BANK_LABELS.KK = 'KKP / เกียรตินาคินภัทร';
        const CAMP_BANK_OPTIONS = [...BANK_OPTIONS.map(b => b.value === 'SCB_STANDARD' ? { value: b.value, label: 'SCB / ไทยพาณิชย์' } : b.value === 'KK' ? { value: 'KK', label: 'KKP / เกียรตินาคินภัทร' } : b), { value: 'TTB', label: 'TTB / ทีทีบี' }];
        const BANK_TO_FINANCE_OPTION = { HLTC: 'ฮอนด้า ลีสซิ่ง', KL: 'กสิกรไทย', SCB_STANDARD: 'ไทยพาณิชย์', KK: 'เกียรตินาคิน', BAY: 'กรุงศรี', TTB: 'ธนชาต' };
        let AT_CAMP_BANK = 'HLTC';""")
rep("""            if (hasCampaignInterestRate(mKey, campaignId)) return [...CALCULATOR_BASE_TERM_OPTIONS];""",
    """            if (hasCampaignInterestRate(mKey, campaignId)) {
                const base = [...CALCULATOR_BASE_TERM_OPTIONS];
                const row = resolveRateTier(RATE_TABLE_MAP[mKey][campaignId], Number(downPct)).row;
                if (row && selectedBank === 'BAY' && row[90] !== undefined) base.push(90);
                if (row && selectedBank === 'KK' && row[99] !== undefined) base.push(99);
                return base;
            }""")
rep("""                mKey, mode, selectedBank: selectedBank || 'HLTC', customerType: cType,
                isBeg, isSpecialOcc, isHondaLoyalty, isHondaCareSupport
            });""", """                mKey, mode, selectedBank: selectedBank || AT_CAMP_BANK || 'HLTC', customerType: cType,
                isBeg, isSpecialOcc, isHondaLoyalty, isHondaCareSupport
            });""")
rep("""                if (!isCampaignFinanceSelectable(selectedModelKey, campaign?.id)) {
                    setFinanceType('standard');
                    setSelectedBank('HLTC');
                } else if (!currentFinanceModes.includes(financeType)) {
                    setFinanceType(currentFinanceModes.includes('standard') ? 'standard' : (currentFinanceModes[0] || 'standard'));
                }
                if (financeType !== 'standard') {
                    setSelectedBank('HLTC');
                }""", """                if (!isCampaignFinanceSelectable(selectedModelKey, campaign?.id)) {
                    setFinanceType('standard');
                    if (!CAMP_BANK_OPTIONS.some(b => b.value === selectedBank)) setSelectedBank('HLTC');
                } else if (!currentFinanceModes.includes(financeType)) {
                    setFinanceType(currentFinanceModes.includes('standard') ? 'standard' : (currentFinanceModes[0] || 'standard'));
                }
                if (financeType !== 'standard') {
                    setSelectedBank('HLTC');
                } else if (isCampaignFinanceSelectable(selectedModelKey, campaign?.id) && currentFinanceModes.includes('standard') && !BANK_OPTIONS.some(b => b.value === selectedBank)) {
                    setSelectedBank('HLTC');
                }""")
rep("""            const bankLabelNow = financeType === 'cash' ? '-'
                : (!hasPromoRateForCurrentCampaign && financeType === 'standard') ? (BANK_LABELS[selectedBank] || selectedBank)
                : 'HLTC / Honda Leasing';""", """            AT_CAMP_BANK = selectedBank || 'HLTC';
            const bankLabelNow = financeType === 'cash' ? '-'
                : (financeType === 'standard') ? (BANK_LABELS[selectedBank] || selectedBank)
                : 'HLTC / Honda Leasing';""")
rep("""{!isStandardEligible && <p className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-lg px-2 py-1.5 font-bold">ทางเลือกนี้ใช้ดอกเบี้ยแคมเปญ (HLTC) ตามตาราง</p>}""",
    """{!isStandardEligible && (
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <label htmlFor="q-bank-camp" className="text-[11px] font-bold text-gray-500">ไฟแนนซ์</label>
                                                        <select id="q-bank-camp" value={selectedBank} onChange={(e) => setSelectedBank(e.target.value)} className="flex-1 sm:flex-none bg-blue-50 border border-blue-200 rounded-lg px-2 py-2 sm:py-1.5 text-xs font-bold text-blue-900">
                                                            {CAMP_BANK_OPTIONS.map(bank => <option key={bank.value} value={bank.value}>{bank.label}</option>)}
                                                        </select>
                                                        <p className="w-full text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-lg px-2 py-1.5 font-bold">ทางเลือกนี้ใช้ดอกเบี้ยแคมเปญตามตาราง ทุกไฟแนนซ์ที่ร่วมแคมเปญ{availableFinanceTerms.some(t => t > 84) ? ` · ${BANK_LABELS[selectedBank] || selectedBank} ผ่อนได้ถึง ${Math.max(...availableFinanceTerms)} งวด` : ''}</p>
                                                    </div>
                                                )}""")
rep("""bankLabel: financeType === 'standard' ? (BANK_LABELS[selectedBank] || selectedBank) : (financeType === 'dsp' ? 'Double Smile Plus' : 'อัตราแคมเปญ'),""",
    """bankLabel: financeType === 'standard' ? (hasPromoRateForCurrentCampaign ? `อัตราแคมเปญ · ${BANK_LABELS[selectedBank] || selectedBank}` : (BANK_LABELS[selectedBank] || selectedBank)) : (financeType === 'dsp' ? 'Double Smile Plus' : 'อัตราแคมเปญ'),""")
rep("""financeOption: FINANCE_OPTIONS[0],
                customFinance: '',""", """financeOption: initialData.financeOption || FINANCE_OPTIONS[0],
                customFinance: '',""")
rep("""initialData={{ customerName: customerName || '', customerPhone: '', fnPct: String(fnDefaultPct) }}""",
    """initialData={{ customerName: customerName || '', customerPhone: '', fnPct: String(fnDefaultPct), financeOption: financeType === 'standard' ? (BANK_TO_FINANCE_OPTION[selectedBank] || '') : '' }}""")

# 26. HLTC FLEXI Choice (HLTC2026/46 · 1/12) — AVANCIER เท่านั้น · ใช้ในทางเลือกที่เปิด Standard Rate (เหมือน DSP)
#     ดาวน์ 20–30% · 48 งวด · 4.19% คงที่ (ปลายงวด ไม่มีส่วนลดใด ๆ) · RV = GFV 850,000 บาทคงที่ · คอม FN 4% (สูตรเดียวกับ DSP 8%/6%)
#     ค่างวด = ROUNDDOWN((ยอดจัด + ยอดจัด×4.19%×4 − 850,000) / 48) · ตัวเลขแก้ได้ในชีต DSP แถว "FLEXI …" กลุ่ม avancier
rep("        const DSP_EXTENSION_NOTE = ",
    """        const AT_FLEXI_DEF = { avancier: { rate: 4.19, rv: 850000, downMin: 20, downMax: 30, terms: [48], comm: 4, ext: 3.29 } };
        const AT_FLEXI = JSON.parse(JSON.stringify(AT_FLEXI_DEF));
        const atFlexiFor = (mKey) => AT_FLEXI[AT_MKEY[mKey] || ''] || null;
        const FLEXI_NOTE = '*FLEXI Choice: เงินก้อนสุดท้าย = รับประกันมูลค่ารถในอนาคต ณ ปีที่ 4 · ครบสัญญาเลือก Replace / Resell / Retain / Refinance · ต่อขยายผ่อนก้อนสุดท้ายได้สูงสุด 48 งวด ด้วยดอกเบี้ยมาตรฐานดาวน์ 10% ณ วันขยาย · ไม่ใช้กับรถเช่า รถรับจ้าง รถทดลองขับ และ Fleet';
        const DSP_EXTENSION_NOTE = """)
rep("""            AT_DSP_INFO.on = false; AT_DSP_INFO.n = 0;
            if (!rows) return;""", """            AT_DSP_INFO.on = false; AT_DSP_INFO.n = 0;
            Object.keys(AT_FLEXI).forEach(k => delete AT_FLEXI[k]); Object.assign(AT_FLEXI, JSON.parse(JSON.stringify(AT_FLEXI_DEF)));
            if (!rows) return;
            rows.forEach(r => {
                const item = String(r[0] || ''), grp = String(r[1] || '').trim(); if (!/^FLEXI/i.test(item) || !grp) return;
                const v = String(r[2] ?? '').replace(/[^\\d.]/g, ''), n = v === '' ? null : Number(v); if (n === null) return;
                const f = AT_FLEXI[grp] = AT_FLEXI[grp] || { rate: 0, rv: 0, downMin: 20, downMax: 30, terms: [48], comm: 4, ext: 0 };
                if (/ต่อขยาย/.test(item)) f.ext = n; else if (/ดอกเบี้ย/.test(item)) f.rate = n; else if (/ก้อนสุดท้าย|RV/i.test(item)) f.rv = n;
                else if (/ดาวน์ต่ำ/.test(item)) f.downMin = n; else if (/ดาวน์สูง/.test(item)) f.downMax = n; else if (/คอม/.test(item)) f.comm = n;
                else if (/งวด/.test(item)) f.terms = [n];
                AT_DSP_INFO.n++;
            });""")
rep("""            if (financeType === 'dsp') return getDspAllowedTerms(mKey, Number(downPct));""",
    """            if (financeType === 'flexi') { const fx = atFlexiFor(mKey); return fx ? [...fx.terms] : []; }
            if (financeType === 'dsp') return getDspAllowedTerms(mKey, Number(downPct));""")
rep("""            if (isActuallyDSP_original) {
                let dspRate = 0;""", """            if (forcedFinanceType === 'flexi' && !hasPromoRateForCampaign) {
                const fx = atFlexiFor(rawModelKeyForRate);
                if (!fx || !fx.rate || !fx.rv) return makeInvalidInstallment(term, 'FLEXI Choice ใช้ได้เฉพาะ AVANCIER');
                if (Number(downPct) < fx.downMin - 0.005 || Number(downPct) > fx.downMax + 0.005) return makeInvalidInstallment(term, `FLEXI Choice ดาวน์ ${fx.downMin}–${fx.downMax}% เท่านั้น`);
                if (!fx.terms.includes(Number(term))) return makeInvalidInstallment(term, `FLEXI Choice ผ่อน ${fx.terms.join(' / ')} งวดเท่านั้น`);
                const balloon = fx.rv;
                const totalInterest = financeAmount * (fx.rate / 100) * (term / 12);
                const monthly = Math.max(0, Math.floor((financeAmount + totalInterest - balloon) / term));
                const enteredExt = parseFloat(extensionInterest), extRate = Number.isFinite(enteredExt) ? enteredExt : fx.ext;
                const calcExt = (months) => (!balloon || !Number.isFinite(extRate)) ? 0 : Math.floor((balloon + balloon * (extRate / 100) * (months / 12)) / months);
                return { term, rate: fx.rate.toFixed(2), monthly, monthlyNet: monthly, balloon, ext12: calcExt(12), ext24: calcExt(24), ext36: calcExt(36), ext48: calcExt(48), totalInterest: Math.round(totalInterest), subsidyAmount: 0, subsidyMonths: 0, flexi: true };
            }

            if (isActuallyDSP_original) {
                let dspRate = 0;""")
# keep FLEXI in finance-mode resets; HLTC only
rep("""                } else if (!currentFinanceModes.includes(financeType)) {
                    setFinanceType(currentFinanceModes.includes('standard') ? 'standard' : (currentFinanceModes[0] || 'standard'));
                }""", """                } else if (!currentFinanceModes.includes(financeType) && !(financeType === 'flexi' && currentFinanceModes.includes('standard') && atFlexiFor(selectedModelKey))) {
                    setFinanceType(currentFinanceModes.includes('standard') ? 'standard' : (currentFinanceModes[0] || 'standard'));
                }""")
rep("""                if (financeType === 'dsp') {
                    setExtensionInterest(getDspExtensionRateByModel(selectedModelKey).toFixed(2));
                }""", """                if (financeType === 'dsp') {
                    setExtensionInterest(getDspExtensionRateByModel(selectedModelKey).toFixed(2));
                } else if (financeType === 'flexi' && atFlexiFor(selectedModelKey)) {
                    setExtensionInterest(Number(atFlexiFor(selectedModelKey).ext || 0).toFixed(2));
                }""")
rep("""            const isDSP = canUseDspForSelectedModel && financeType === 'dsp';""",
    """            const isFlexi = financeType === 'flexi' && !!atFlexiFor(selectedModelKey) && currentFinanceModes.includes('standard');
            const isDSP = (canUseDspForSelectedModel && financeType === 'dsp') || isFlexi;""")
rep("""            const fnDefaultPct = isDSP && /CR-V|Accord|STEP WGN/i.test(String(uiModel || '')) ? 6 : 8;""",
    """            const fnDefaultPct = isFlexi ? (atFlexiFor(selectedModelKey).comm || 4) : isDSP && /CR-V|Accord|STEP WGN/i.test(String(uiModel || '')) ? 6 : 8;""")
rep("""                : financeType === 'dsp' ? 'Double Smile Plus' : 'Standard Rate';""", """                : financeType === 'flexi' ? 'FLEXI Choice' : financeType === 'dsp' ? 'Double Smile Plus' : 'Standard Rate';""")
rep("""(isDSP || financeType === 'dsp' ? 'ผ่อน Double Smile Plus' :""", """(isFlexi ? 'ผ่อน FLEXI Choice (HLTC)' : isDSP || financeType === 'dsp' ? 'ผ่อน Double Smile Plus' :""")
rep("""(financeType === 'dsp' ? 'Double Smile Plus' : 'อัตราแคมเปญ'),""", """(financeType === 'flexi' ? 'FLEXI Choice · HLTC' : financeType === 'dsp' ? 'Double Smile Plus' : 'อัตราแคมเปญ'),""")
rep("""if (isDSP && !getDspAllowedTerms(selectedModelKey, downPct).includes(t)) return null;""",
    """if (isDSP && !(isFlexi ? (atFlexiFor(selectedModelKey)?.terms || []) : getDspAllowedTerms(selectedModelKey, downPct)).includes(t)) return null;""")
rep("""{isDSP && <div className="text-right text-[10px] text-gray-500 italic">{DSP_EXTENSION_NOTE}</div>}""",
    """{isDSP && <div className="text-right text-[10px] text-gray-500 italic">{isFlexi ? FLEXI_NOTE : DSP_EXTENSION_NOTE}</div>}""")
rep("""<span className="text-xs font-bold text-blue-800">ดอกเบี้ยขยายสัญญา (DSP)</span>""",
    """<span className="text-xs font-bold text-blue-800">{isFlexi ? 'ดอกเบี้ยช่วงต่อขยาย (FLEXI · ตัวอย่างตามเอกสาร HLTC)' : 'ดอกเบี้ยขยายสัญญา (DSP)'}</span>""")
rep("""financeOption: financeType === 'standard' ? (BANK_TO_FINANCE_OPTION[selectedBank] || '') : ''""",
    """financeOption: financeType === 'standard' ? (BANK_TO_FINANCE_OPTION[selectedBank] || '') : (isFlexi || financeType === 'dsp') ? 'ฮอนด้า ลีสซิ่ง' : ''""")
rep("""                    note: [STOCK_FIN[finName] || cash ? '' : `ไฟแนนซ์ ${finName}`, remark].filter(Boolean).join(' · '),""",
    """                    note: [STOCK_FIN[finName] || cash ? '' : `ไฟแนนซ์ ${finName}`, !cash && isFlexi ? 'FLEXI Choice (HLTC) · ก้อนสุดท้าย/GFV 850,000' : '', remark].filter(Boolean).join(' · '),""")
# ปุ่มเลือก FLEXI Choice ข้าง Standard Rate / DSP
rep("""<button type="button" onClick={() => canUseDspForSelectedModel && setFinanceType('dsp')} disabled={!canUseDspForSelectedModel} className={`px-2 sm:px-3 py-2 sm:py-1.5 rounded-lg text-xs font-bold transition ${financeType === 'dsp' ? 'bg-honda text-white shadow' : 'text-gray-500'} ${!canUseDspForSelectedModel ? 'opacity-30 cursor-not-allowed' : ''}`}>Double Smile Plus</button>""",
    """<button type="button" onClick={() => canUseDspForSelectedModel && setFinanceType('dsp')} disabled={!canUseDspForSelectedModel} className={`px-2 sm:px-3 py-2 sm:py-1.5 rounded-lg text-xs font-bold transition ${financeType === 'dsp' ? 'bg-honda text-white shadow' : 'text-gray-500'} ${!canUseDspForSelectedModel ? 'opacity-30 cursor-not-allowed' : ''}`}>Double Smile Plus</button>
                                                            {atFlexiFor(selectedModelKey) && <button type="button" onClick={() => { setFinanceType('flexi'); const fx = atFlexiFor(selectedModelKey); if (fx && (downPct < fx.downMin || downPct > fx.downMax)) { setManualDownAmount(null); setDownPct(fx.downMax); } }} className={`col-span-3 sm:col-span-1 px-2 sm:px-3 py-2 sm:py-1.5 rounded-lg text-xs font-bold transition ${financeType === 'flexi' ? 'bg-honda text-white shadow' : 'text-gray-500'}`}>FLEXI Choice</button>}""")
rep("""{isStandardEligible && financeType === 'standard' && <p className="text-[11px] text-red-600 font-bold">* Standard Rate ไม่สามารถใช้ร่วมกับ Honda Loyalty และ “ฮอนด้าเคียงข้างคุณ”</p>}""",
    """{isStandardEligible && financeType === 'standard' && <p className="text-[11px] text-red-600 font-bold">* Standard Rate ไม่สามารถใช้ร่วมกับ Honda Loyalty และ “ฮอนด้าเคียงข้างคุณ”</p>}
                                                {isFlexi && (() => { const fx = atFlexiFor(selectedModelKey); return <p className="text-[11px] text-blue-800 bg-blue-50 border border-blue-100 rounded-lg px-2 py-1.5 font-bold">FLEXI Choice (HLTC): ดอกเบี้ย {fx.rate}% คงที่ ปลายงวด · ดาวน์ {fx.downMin}–{fx.downMax}% · {fx.terms.join('/')} งวด · ก้อนสุดท้าย = รับประกันมูลค่ารถ {formatCurrency(fx.rv)} บาท ณ ปีที่ 4 · ไม่มีส่วนลดดอกเบี้ย · คอม FN {fx.comm}%</p>; })()}""")
rep("""            if (normalizedMode === 'cash') {
                return { customerType:false, specialOcc:false, hondaLoyalty:false, hondaCareSupport:false, beginning:false };
            }""", """            if (normalizedMode === 'cash' || normalizedMode === 'flexi') {
                return { customerType:false, specialOcc:false, hondaLoyalty:false, hondaCareSupport:false, beginning:false };
            }""")

# 27. (1/12 ค่ำ) ทุน FOC หายตอนเปิดหน้า · รูปใบเสนอราคาไม่แสดงทางเลือกแคมเปญ/ไฟแนนซ์ · ลบจากประวัติ = ซ่อน (รายงานเก็บไว้)
#     ออกใบจองแล้วล้างชื่อลูกค้า · รายงาน "เปิด" = หน้าต่างดูใบเสนอราคา / ใบสรุป ไม่พาไปหน้าใบเสนอราคา
# 27a. effect ราคาของแถมจากหลังบ้าน: รอบแรกตอน mount ใช้รายการเริ่มต้น (closure เก่า) แล้วล้างทุนของใบที่ดึงคืนจากเครื่อง → ข้ามรอบแรก
rep("""            useEffect(() => {
                setGiftValues(prev => {
                    let changed = false;
                    const next = prev.map((current, index) => {
                        const giftName = gifts[index] || '';""", """            const giftPriceEffReady = useRef(false);
            useEffect(() => {
                if (!giftPriceEffReady.current) { giftPriceEffReady.current = true; return; }
                setGiftValues(prev => {
                    let changed = false;
                    const next = prev.map((current, index) => {
                        const giftName = gifts[index] || '';""")
# 27b. รูป/พิมพ์ใบเสนอราคา: ไม่แสดงการชำระ·ไฟแนนซ์ และทางเลือกแคมเปญ
rep("""<span className="text-sm text-gray-600">การชำระ: <b className="text-gray-900">{financeLabel}</b>""",
    """<span className="hide-in-image no-print text-sm text-gray-600">การชำระ: <b className="text-gray-900">{financeLabel}</b>""")
rep("""                                            <label className="block">
                                                <span className="block text-xs font-bold text-gray-500 mb-1">แคมเปญ Honda</span>""",
    """                                            <label className="block hide-in-image no-print">
                                                <span className="block text-xs font-bold text-gray-500 mb-1">แคมเปญ Honda</span>""")
# 27c. ลบจากประวัติ = ซ่อน (hidden) · ทุกใบลบได้ · รายงานยังเห็น
rep("""            const handleDeleteHistory = async (id) => { await quoteLog.remove(id); };""",
    """            const handleDeleteHistory = async (id) => { await quoteLog.update(id, { hidden: { at: new Date().toISOString(), by: atCfg.viewer.id || '', name: consultantName || '' } }); };""")
rep("""            const history = useMemo(() => quoteLog.entries.filter(e => e.data && (atCfg.isAdmin || (e.uid && e.uid === atCfg.viewer.id))).map(e => ({""",
    """            const history = useMemo(() => quoteLog.entries.filter(e => e.data && !e.hidden && (atCfg.isAdmin || (e.uid && e.uid === atCfg.viewer.id))).map(e => ({""")
rep("""                                                {(item.kind === 'booking' || item.stock || (item.data && item.data.bookingData)) ? (
                                                    <span className="px-3 h-full flex items-center text-gray-300" title="ใบที่บันทึกเป็นใบจองแล้ว ลบไม่ได้"><i className="fa-solid fa-lock"></i></span>
                                                ) : confirmDeleteId === item.id ? (""", """                                                {confirmDeleteId === item.id ? (""")
resub(r"""\{\(e\.kind === 'booking' \|\| e\.stock \|\| \(e\.data && e\.data\.bookingData\)\) \? <span className="inline-flex items-center gap-1 px-2 py-1 text-\[11px\] text-gray-400" title="ใบที่บันทึกเป็นใบจองแล้ว ลบไม่ได้">.*?ลบ</button>\}""",
      """{e.hidden && <span className="inline-flex items-center px-2 py-1 text-[10px] text-gray-400" title={`ลบจากประวัติ ${fmtDateTime(e.hidden.at)}`}>ลบจากประวัติแล้ว</span>}""", 1, re.S)
resub(r"""\{\(e\.kind === 'booking' \|\| e\.stock \|\| \(e\.data && e\.data\.bookingData\)\) \? <span className="inline-flex items-center gap-1 px-2 py-1 text-\[11px\] text-gray-400" title="ใบที่บันทึกเป็นใบจองแล้ว ลบไม่ได้">.*?<i className="fa-solid fa-trash"></i></button>\}""",
      """{e.hidden && <span className="inline-flex items-center px-2 py-1 text-[10px] text-gray-400" title={`ลบจากประวัติ ${fmtDateTime(e.hidden.at)}`}>ลบจากประวัติแล้ว</span>}""", 1, re.S)
# 27d. ออกใบจองแล้ว (บันทึกรูปใบจองเสร็จ) ล้างชื่อลูกค้า
rep("""                setTimeout(async () => { await captureElement('booking-card', `Booking_${formData.customerName}`, 2); }, 500);""",
    """                setTimeout(async () => { await captureElement('booking-card', `Booking_${formData.customerName}`, 2); setCustomerName(''); }, 500);""")
# 27e. รายงาน → เปิดดูในหน้าต่าง
rep("""            const openLogEntry = (e) => { if (e && e.data) handleLoad({ data: e.data }); };""",
    """            const [viewLog, setViewLog] = useState(null);
            const openLogEntry = (e) => { if (e) setViewLog(e); };""")
rep("""        const HistoryModal = (""", """        const QuoteViewModal = ({ e, onClose, onLoad }) => {
            const [tab, setTab] = useState('quote');
            const d = e.data || {}, bd = d.bookingData || null, ex = d.expenses || {};
            const fc = (v) => { const n = Number(String(v ?? '').replace(/,/g, '')); return Number.isFinite(n) && String(v ?? '') !== '' ? formatCurrency(n) : '-'; };
            const gifts = (d.gifts || []).map((g, i) => ({ g: String(g || '').trim(), v: (d.giftValues || [])[i] })).filter(x => x.g);
            const focSum = gifts.reduce((s, x) => s + (parseFloat(x.v) || 0), 0);
            const cash = e.financeLabel === 'ซื้อสด';
            const Row = ({ k, v, b }) => <div className="flex justify-between gap-3 py-1 border-b border-gray-50 text-sm"><span className="text-gray-500">{k}</span><span className={`text-right ${b ? 'font-bold text-gray-900' : 'text-gray-800'}`}>{v}</span></div>;
            return (
                <div className="fixed inset-0 bg-black/60 z-[9999] flex items-center justify-center p-3" onClick={onClose}>
                    <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden" onClick={ev => ev.stopPropagation()} role="dialog" aria-label="ดูใบเสนอราคา">
                        <div className="px-4 py-3 border-b flex items-center justify-between gap-2">
                            <div className="min-w-0"><div className="font-bold text-gray-800 truncate">{uiModelShort(e.uiModel)} <span className="text-red-600">{e.grade}</span> · {e.color}</div><div className="text-xs text-gray-500 truncate">{e.customerName || e.name || '-'} · {e.consultantName || '-'} · {new Date(e.at).toLocaleString('th-TH', { day: 'numeric', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit' })}</div></div>
                            <button type="button" onClick={onClose} aria-label="ปิด" className="w-9 h-9 rounded-full bg-gray-100 text-gray-500 shrink-0 text-lg leading-none">×</button>
                        </div>
                        <div className="px-4 pt-3 flex gap-2">
                            {[['quote', 'ใบเสนอราคา'], ['sum', 'ใบสรุป']].map(([k, t]) => <button key={k} type="button" onClick={() => setTab(k)} className={`px-3 py-1.5 rounded-lg text-xs font-bold ${tab === k ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600'}`}>{t}</button>)}
                            <span className={`ml-auto self-center text-[10px] font-bold px-2 py-0.5 rounded-full border ${QUOTE_KIND_STYLE[e.kind] || 'bg-gray-50 text-gray-600 border-gray-200'}`}>{QUOTE_KIND_LABEL[e.kind] || e.kind}</span>
                        </div>
                        <div className="p-4 overflow-y-auto custom-scroll space-y-4">
                            {tab === 'quote' ? <>
                                <div><Row k="ราคารถ" v={fc(e.totalPrice)} /><Row k="ส่วนลด / ซับดาวน์" v={fc(d.priceAdjustment)} /><Row k="ราคาสุทธิ" v={fc(e.netPrice)} b />{!cash && <><Row k={`เงินดาวน์ (${parseFloat(Number(e.downPct || 0).toFixed(2))}%)`} v={fc(e.downAmount)} /><Row k="ยอดจัดไฟแนนซ์" v={fc(Number(e.netPrice) - Number(e.downAmount))} /></>}</div>
                                {!cash && Array.isArray(e.installments) && e.installments.length > 0 && <div className="rounded-xl border border-gray-100 overflow-hidden"><table className="w-full text-sm"><thead className="bg-gray-900 text-white text-xs"><tr><th className="py-1.5 px-3 text-left">งวด</th><th className="py-1.5 px-3 text-center">ดอกเบี้ย</th><th className="py-1.5 px-3 text-right">ค่างวด / เดือน</th></tr></thead><tbody>{e.installments.map(r => <tr key={r.t} className="border-t border-gray-100"><td className="py-1.5 px-3">{r.t} งวด</td><td className="py-1.5 px-3 text-center">{r.r}%</td><td className="py-1.5 px-3 text-right font-bold">{fc(r.m)}</td></tr>)}</tbody></table></div>}
                                <div><div className="text-xs font-bold text-gray-500 mb-1">ค่าใช้จ่ายวันรับรถ</div><Row k="ค่าเบี้ยประกันภัย" v={ex.insurance || '-'} /><Row k="ค่าจดทะเบียน" v={d.registrationPayer === 'dealer' ? 'เอทีแถม' : fc(ex.registration)} /><Row k="ค่ามัดจำป้ายแดง" v={fc(ex.redPlate)} />{ex.accessories ? <Row k="ค่าอุปกรณ์ตกแต่ง" v={fc(ex.accessories)} /> : null}<Row k="หัก มัดจำ" v={fc(ex.deposit)} /><Row k="รวมจ่ายวันรับรถ" v={fc(e.totalOnDelivery)} b /></div>
                                <div><div className="text-xs font-bold text-gray-500 mb-1">รายการของแถม ({gifts.length})</div><ol className="text-sm text-gray-700 list-decimal pl-5 space-y-0.5">{gifts.map((x, i) => <li key={i}>{x.g}</li>)}</ol></div>
                            </> : <>
                                <div><Row k="การชำระ" v={e.financeLabel || '-'} />{!cash && <Row k="ไฟแนนซ์" v={e.bankLabel || '-'} />}<Row k="แคมเปญ" v={e.campaignName || '-'} /></div>
                                <div><div className="text-xs font-bold text-gray-500 mb-1">ของแถม / FOC · ทุนรวม {formatCurrency(focSum)}</div>{gifts.map((x, i) => <Row key={i} k={x.g} v={x.v === undefined || x.v === '' ? '–' : fc(x.v)} />)}</div>
                                {bd && <div><div className="text-xs font-bold text-gray-500 mb-1">ข้อมูลใบจอง</div><Row k="ลูกค้า" v={`${bd.customerName || '-'} ${bd.customerPhone ? '· ' + bd.customerPhone : ''}`} /><Row k="วันที่จอง" v={bd.bookingDate || '-'} /><Row k="รับรถ" v={[bd.deliveryMonth, bd.deliveryYear].filter(Boolean).join(' ') || '-'} /><Row k="ไฟแนนซ์" v={bd.financeCompany || bd.financeOption || '-'} /><Row k="งวดที่เลือก" v={bd.selectedTerm || '-'} /><Row k="คอม FN %" v={bd.fnPct || '-'} /><Row k="แหล่งที่มา" v={bd.source || '-'} />{bd.dspExtensionDetails ? <Row k="DSP / FLEXI" v={bd.dspExtensionDetails} /> : null}{bd.remark ? <Row k="หมายเหตุ" v={bd.remark} /> : null}</div>}
                                {e.hidden && <p className="text-[11px] text-gray-400">ลบจากประวัติแล้ว {new Date(e.hidden.at).toLocaleString('th-TH')}</p>}
                            </>}
                        </div>
                        <div className="px-4 py-3 border-t flex justify-end gap-2"><button type="button" onClick={onLoad} className="px-3 py-2 rounded-lg bg-gray-100 text-gray-700 text-xs font-bold"><i className="fa-solid fa-pen-to-square mr-1"></i>โหลดไปแก้ในใบเสนอราคา</button><button type="button" onClick={onClose} className="px-4 py-2 rounded-lg bg-gray-900 text-white text-xs font-bold">ปิด</button></div>
                    </div>
                </div>
            );
        };
        const HistoryModal = (""")
rep("""                    {showHistory && <HistoryModal""", """                    {viewLog && <QuoteViewModal e={viewLog} onClose={() => setViewLog(null)} onLoad={() => { const x = viewLog; setViewLog(null); if (x && x.data) { handleLoad({ data: x.data }); setViewMode('quotation'); } }} />}
                    {showHistory && <HistoryModal""")

# 28. (1/12) แถบปุ่มล่าง: มือถือแสดงครบทุกปุ่ม ไม่มี "เพิ่มเติม" · ตัดปุ่ม "บันทึก" (บันทึกรูปบันทึกให้อยู่แล้ว)
#     รายงาน: ปุ่มเลือก ทั้งหมด / ใบจอง / ใบเสนอราคา ที่หัวรายการ
resub(r"""\n\s*\{ k: 'save', icon: 'fa-solid fa-floppy-disk'.*?\},(?=\n)""", "", 1)
rep("""<div className="container mx-auto px-2 sm:px-4 py-2 grid grid-cols-4 gap-1.5 sm:flex sm:flex-wrap sm:justify-center sm:gap-2">""",
    """<div className="container mx-auto px-2 sm:px-4 py-2 grid gap-1.5 sm:flex sm:flex-wrap sm:justify-center sm:gap-2" style={{ gridTemplateColumns: `repeat(${(bookingData || customerName) ? 5 : 4}, minmax(0, 1fr))` }}>""")
rep("""className={`${btn.primary || showMoreActions ? 'flex' : 'hidden'} ${btn.k === 'new' && btn.off ? 'sm:hidden' : 'sm:inline-flex'} flex-col""",
    """className={`${btn.k === 'new' && btn.off ? 'hidden' : 'flex sm:inline-flex'} flex-col""")
resub(r"""\n\s*<button type="button" onClick=\{\(\) => setShowMoreActions\(v => !v\)\}.*?</button>(?=\n)""", "", 1, re.S)
rep("""<div className="px-4 py-3 border-b border-gray-100 flex justify-between items-center"><h3 className="font-bold text-gray-800 text-sm">รายการ ({reportFiltered.length})</h3></div>""",
    """<div className="px-4 py-3 border-b border-gray-100 flex flex-wrap justify-between items-center gap-2"><h3 className="font-bold text-gray-800 text-sm">รายการ ({reportFiltered.length})</h3><div className="flex gap-1.5" role="group" aria-label="ประเภทรายการ">{[['all', 'ทั้งหมด'], ['booking', 'ใบจอง'], ['image', 'ใบเสนอราคา']].map(([k, t]) => <button key={k} type="button" onClick={() => setReportKind(k)} aria-pressed={reportKind === k} className={`px-3 py-1.5 rounded-full text-xs font-bold border ${reportKind === k ? 'bg-gray-900 text-white border-gray-900' : 'bg-white text-gray-600 border-gray-200'}`}>{t}</button>)}</div></div>""")
rep("""short: `เปรียบเทียบ ${savedQuotes.length}/5`""", """short: `เทียบ ${savedQuotes.length}/5`""")

# 29. (2/12) ทุนของแถมที่อยู่ในรายการ FOC ยังว่าง (เพิ่มตอนเป็นรุ่นอื่น / รายการ FOC ยังโหลดไม่เสร็จ / ใบเก่า)
#     → ใส่ทุนจาก FOC ของรุ่นปัจจุบันให้เองเมื่อช่องว่าง · เปลี่ยนรุ่นแล้วทุนที่ระบบใส่ให้ (เท่าทุน FOC รุ่นเดิม) เปลี่ยนตามรุ่นใหม่ · ทุนที่เซลล์พิมพ์เองไม่แตะ
rep("""            }, [gifts, giftValues, atCfg.version]);""", """            }, [gifts, giftValues, atCfg.version]);
            const focFillPrevModel = useRef(selectedModelKey);
            useEffect(() => {
                const prevModel = focFillPrevModel.current; focFillPrevModel.current = selectedModelKey;
                setGiftValues(prev => {
                    let ch = false;
                    const next = prev.map((v, i) => {
                        const nm = String(gifts[i] || '').trim();
                        if (!nm || giftAutoKind(nm) || AT_GIFT_QUICK.some(x => x.l === nm && x.c !== undefined)) return v;
                        const hit = findFocCost(nm, selectedModelKey);
                        if (!hit || hit.cost === undefined || hit.cost === null || hit.cost === '') return v;
                        const cur = String(v ?? '').trim();
                        const old = prevModel !== selectedModelKey ? findFocCost(nm, prevModel) : null;
                        if (cur === '' || (old && cur === String(old.cost))) { const nv = String(hit.cost); if (nv !== cur) { ch = true; return nv; } }
                        return v;
                    });
                    return ch ? next : prev;
                });
            }, [gifts, selectedModelKey, atCfg.version]);""")

# 30. (2/12) ช่องเลือก (แคมเปญ ไฟแนนซ์ ประกัน ค่าจด) บน iPad ใหญ่เกิน: กฎ 16px (กันซูม) ใช้กับ select เฉพาะจอมือถือ < 640px · กรอบเล็กลง
rep("""            input[type="text"], input[type="number"], input[type="tel"], input[type="date"], input:not([type]), select, textarea { font-size: 16px !important; }
        }""", """            input[type="text"], input[type="number"], input[type="tel"], input[type="date"], input:not([type]), textarea { font-size: 16px !important; }
        }
        @media (pointer: coarse) and (max-width: 639px) { select { font-size: 16px !important; } }
        @media (pointer: coarse) and (min-width: 640px) { select.q-sel { font-size: 13px !important; } }""")
rep("""className="w-full bg-yellow-50 border border-yellow-200 rounded-lg px-2 py-2 text-sm font-medium text-yellow-900 outline-none">""",
    """className="q-sel w-full bg-yellow-50 border border-yellow-200 rounded-md px-2 py-1 text-[13px] font-medium text-yellow-900 outline-none">""")
rep("""className="w-full sm:w-auto bg-blue-50 border border-blue-200 rounded-lg px-2 py-2 sm:py-1.5 text-xs font-bold text-blue-900">""",
    """className="q-sel w-full sm:w-auto bg-blue-50 border border-blue-200 rounded-md px-2 py-1 text-xs font-bold text-blue-900">""")
rep("""className="flex-1 sm:flex-none bg-blue-50 border border-blue-200 rounded-lg px-2 py-2 sm:py-1.5 text-xs font-bold text-blue-900">""",
    """className="q-sel flex-1 sm:flex-none bg-blue-50 border border-blue-200 rounded-md px-2 py-1 text-xs font-bold text-blue-900">""")
rep("""className="bg-white border border-gray-200 rounded px-1.5 py-1 font-bold text-blue-700">""", """className="q-sel bg-white border border-gray-200 rounded px-1.5 py-0.5 font-bold text-blue-700">""")
rep("""className="bg-white border border-gray-200 rounded px-1 py-1">""", """className="q-sel bg-white border border-gray-200 rounded px-1 py-0.5">""")
rep("""className="bg-white border border-gray-200 rounded px-1.5 py-1 text-gray-700" title={registrationFeeMatch""", """className="q-sel bg-white border border-gray-200 rounded px-1.5 py-0.5 text-gray-700" title={registrationFeeMatch""")
rep("""className={`border rounded px-1.5 py-1 ${registrationPayer === 'dealer'""", """className={`q-sel border rounded px-1.5 py-0.5 ${registrationPayer === 'dealer'""")
rep("""<div className="hide-in-image no-print rounded-lg bg-gray-50 border border-gray-200 p-2 text-xs space-y-1.5">""", """<div className="hide-in-image no-print rounded-md bg-gray-50 border border-gray-200 px-2 py-1.5 text-xs space-y-1">""")
rep("""<div className="hide-in-image no-print flex flex-wrap items-center gap-2 rounded-lg bg-gray-50 border border-gray-200 p-2 text-xs">""", """<div className="hide-in-image no-print flex flex-wrap items-center gap-2 rounded-md bg-gray-50 border border-gray-200 px-2 py-1.5 text-xs">""")
rep("""<p className="w-full text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-lg px-2 py-1.5 font-bold">ทางเลือกนี้ใช้ดอกเบี้ยแคมเปญ""", """<p className="w-full text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-md px-2 py-1 font-bold">ทางเลือกนี้ใช้ดอกเบี้ยแคมเปญ""")
