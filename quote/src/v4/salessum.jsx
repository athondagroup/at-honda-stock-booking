        // 9/12 สรุปยอด: กดชื่อเซลล์ → หน้ารายละเอียด (รายรุ่น) · กดรุ่น → เกรด + สี (เสนอ/จอง) · ปุ่มดูใบทั้งหมด → หน้ารายงานที่กรองไว้
        const qGradeN = (g) => String(g || '').replace(/\s*\([^)]*\)/g, '').replace(/\s*·.*$/, '').trim() || '-';
        const qColorInfo = (() => {
            let M = null;
            return (fam, code) => {
                if (!M) {
                    M = {};
                    Object.entries(MODEL_COLORS).forEach(([mk, cs]) => {
                        const f = qFam(mk);
                        (cs || []).forEach(c => {
                            const k = atColorCode(c.name); if (!k) return;
                            const v = { name: String(c.name || '').replace(/\s*\(.*$/, ''), hex: c.code || '' };
                            if (!M[f + '|' + k]) M[f + '|' + k] = v;
                            if (!M['|' + k]) M['|' + k] = v;
                        });
                    });
                }
                return M[fam + '|' + code] || M['|' + code] || { name: code || 'ไม่ระบุสี', hex: '' };
            };
        })();
        const qMx = (fam) => ({ fam, deals: 0, bk: 0, via: 0, g: {}, c: {} });
        const qMxAdd = (m, grade, code, isBk, via) => {
            const g = qGradeN(grade), k = code || '?';
            const G = m.g[g] || (m.g[g] = { name: g, q: 0, b: 0 }), C = m.c[k] || (m.c[k] = { code: k, q: 0, b: 0 });
            if (isBk) { m.bk++; G.b++; C.b++; if (via) m.via++; } else { m.deals++; G.q++; C.q++; }
        };
        const Q_GRADE_PAL = [['#534AB7', '#FFFFFF'], ['#7F77DD', '#FFFFFF'], ['#AFA9EC', '#26215C'], ['#CECBF6', '#26215C'], ['#EEEDFE', '#3C3489']];
        const QModelBars = ({ list, ready, onJump, jumpLabel }) => {
            const [openFam, setOpenFam] = useState('');
            const max = Math.max(1, ...list.map(m => Math.max(m.deals, m.bk)));
            const pct = (a, b) => b ? Math.round(a * 100 / b) + '%' : '–';
            if (!list.length) return <div className="py-6 text-center text-xs text-gray-400">ยังไม่มีข้อมูลเดือนนี้</div>;
            return (
                <div>
                    <div className="flex flex-wrap gap-3 text-[10px] text-gray-500 mb-2">
                        <span><i className="inline-block w-2.5 h-2.5 rounded-sm bg-gray-300 mr-1 align-[-1px]"></i>ดีลที่เสนอราคา</span>
                        <span><i className="inline-block w-2.5 h-2.5 rounded-sm bg-emerald-500 mr-1 align-[-1px]"></i>ใบจอง</span>
                        <span>ตัวเลข = เสนอ / จอง · % เปลี่ยนเป็นจอง · กดรุ่นเพื่อดูเกรดและสี</span>
                    </div>
                    {list.map(m => {
                        const isOpen = openFam === m.fam;
                        const grades = Object.values(m.g).sort((a, b) => (b.q + b.b) - (a.q + a.b));
                        const gTot = grades.reduce((a, x) => a + Math.max(x.q, x.b), 0) || 1;
                        const colors = Object.values(m.c).sort((a, b) => (b.q + b.b) - (a.q + a.b));
                        return (
                            <div key={m.fam} className="border-t border-gray-100 first:border-t-0">
                                <button type="button" onClick={() => setOpenFam(isOpen ? '' : m.fam)} className="w-full flex items-center gap-2 py-2 text-left">
                                    <i className={`fa-solid ${isOpen ? 'fa-chevron-down' : 'fa-chevron-right'} text-[10px] text-gray-400 w-3`}></i>
                                    <span className="w-24 sm:w-32 shrink-0 text-xs font-bold text-gray-900 truncate">{m.fam}</span>
                                    <span className="flex-1 h-3.5 bg-gray-100 rounded relative overflow-hidden">
                                        <span className="absolute left-0 top-0 bottom-0 bg-gray-300 rounded" style={{ width: (m.deals * 100 / max) + '%' }}></span>
                                        <span className="absolute left-0 top-0 bottom-0 bg-emerald-500 rounded" style={{ width: (ready ? m.bk * 100 / max : 0) + '%' }}></span>
                                    </span>
                                    <span className="w-20 shrink-0 text-right text-xs" style={{ fontVariantNumeric: 'tabular-nums' }}><b className="text-gray-900">{m.deals}</b>/<b className="text-emerald-600">{ready ? m.bk : '…'}</b> <span className="text-gray-400">{ready ? pct(m.via, m.deals) : ''}</span></span>
                                </button>
                                {isOpen && (
                                    <div className="pl-5 pb-3 space-y-2.5">
                                        <div>
                                            <div className="text-[10px] font-bold text-gray-500 mb-1">เกรด (เสนอ/จอง)</div>
                                            <div className="flex h-6 rounded-md overflow-hidden">
                                                {grades.map((x, j) => {
                                                    const [bg, fg] = Q_GRADE_PAL[Math.min(j, Q_GRADE_PAL.length - 1)];
                                                    return <div key={x.name} title={`${x.name} เสนอ ${x.q} จอง ${x.b}`} className="flex items-center justify-center text-[10px] font-bold whitespace-nowrap overflow-hidden px-1 border-r border-white last:border-r-0" style={{ width: (Math.max(x.q, x.b) * 100 / gTot) + '%', background: bg, color: fg }}>{x.name} {x.q}/{ready ? x.b : '…'}</div>;
                                                })}
                                            </div>
                                            <div className="text-[10px] text-gray-500 mt-1">{grades.map(x => `${x.name} ${x.q}/${ready ? x.b : '…'}`).join(' · ')}</div>
                                        </div>
                                        <div>
                                            <div className="text-[10px] font-bold text-gray-500 mb-1">สี (เสนอ/จอง)</div>
                                            <div className="flex flex-wrap gap-x-3 gap-y-1.5">
                                                {colors.map(x => {
                                                    const ci = qColorInfo(m.fam, x.code);
                                                    return (
                                                        <span key={x.code} className="inline-flex items-center gap-1 text-[11px] text-gray-700">
                                                            <span className="inline-block w-4 h-4 rounded-full border border-gray-300" style={{ background: ci.hex || 'repeating-linear-gradient(45deg,#e5e7eb 0 3px,#fff 3px 6px)' }}></span>
                                                            {ci.name} <b style={{ fontVariantNumeric: 'tabular-nums' }}>{x.q}/{ready ? x.b : '…'}</b>
                                                        </span>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                        {onJump && <button type="button" onClick={() => onJump(m.fam)} className="text-[11px] font-bold text-red-600">{jumpLabel || 'ดูใบทั้งหมดของรุ่นนี้'} <i className="fa-solid fa-arrow-right text-[9px]"></i></button>}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            );
        };
        // 14/12 กดการ์ดใบจอง → รายการใบจอง (เซลล์ ลูกค้า รุ่น เกรด สี สด/ไฟแนนซ์ ทางเลือก Margin FOC)
        const Q_BK_VIEWS = { all: 'ใบจองทั้งหมด', via: 'จองที่มีใบเสนอราคา', none: 'จองโดยไม่มีใบเสนอราคา' };
        const qBkOpt = (t) => { const m = String(t || '').match(/ทางเลือก[^·]*$/); return m ? m[0].trim() : String(t || '').replace(/^แคมเปญ[^·]*·[^·]*·\s*/, '').trim(); };
        const qNum = (v) => (v === null || v === undefined || v === '') ? null : Number(v);
        const QBookingList = ({ list, title, onClose }) => {
            const fc = (v) => v === null || isNaN(v) ? '–' : Math.round(v).toLocaleString('en-US');
            const sorted = [...list].sort((a, b) => String(b.bd || b.at || '').localeCompare(String(a.bd || a.at || '')));
            const sum = (k) => sorted.reduce((a, b) => a + (qNum(b[k]) || 0), 0);
            const noDeal = sorted.filter(b => qNum(b.mg) === null).length;
            return (
                <div id="ss-bklist" className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                    <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between gap-2">
                        <div className="font-bold text-gray-800 text-sm">{title} ({sorted.length})</div>
                        <button type="button" id="ss-bk-close" onClick={onClose} className="w-7 h-7 rounded-full bg-gray-50 text-gray-500" aria-label="ปิดรายการ"><i className="fa-solid fa-xmark text-xs"></i></button>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs min-w-[980px]">
                            <thead className="bg-gray-50 text-gray-500">
                                <tr>
                                    <th className="text-left py-2 px-3">วันที่จอง</th>
                                    <th className="text-left py-2 px-2">ที่ปรึกษาการขาย</th>
                                    <th className="text-left py-2 px-2">ลูกค้า</th>
                                    <th className="text-left py-2 px-2">รุ่น / เกรด / สี</th>
                                    <th className="text-left py-2 px-2">สด / ไฟแนนซ์</th>
                                    <th className="text-left py-2 px-2">ทางเลือก</th>
                                    <th className="text-right py-2 px-2">Margin</th>
                                    <th className="text-right py-2 px-3">FOC</th>
                                </tr>
                            </thead>
                            <tbody>
                                {sorted.map(b => {
                                    const f = qFam(b.model), ci = qColorInfo(f, b.color), cash = /สด/.test(b.buy || '');
                                    const d = b.bd || String(b.at || '').slice(0, 10);
                                    return (
                                        <tr key={b.id} className="border-t border-gray-100 align-top">
                                            <td className="py-2 px-3 whitespace-nowrap text-gray-600">{d ? new Date(d + 'T00:00:00+07:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' }) : '-'}{b.no ? <div className="text-[10px] text-gray-400">{b.no}</div> : null}</td>
                                            <td className="py-2 px-2 whitespace-nowrap"><div className="font-bold text-gray-900">{b.sales || '-'}</div><div className="text-[10px] text-gray-400">{b.br || ''}</div></td>
                                            <td className="py-2 px-2 text-gray-800">{b.cust || '-'}{b.via ? <div><span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-blue-50 text-blue-600">มีใบเสนอราคา</span></div> : null}</td>
                                            <td className="py-2 px-2"><div className="font-bold text-gray-900">{f} <span className="text-red-600">{b.grade || ''}</span></div><div className="text-[10px] text-gray-500 flex items-center gap-1"><span className="inline-block w-2.5 h-2.5 rounded-full border border-gray-300" style={{ background: ci.hex || '#fff' }}></span>{ci.name}</div></td>
                                            <td className="py-2 px-2 whitespace-nowrap"><div className={`font-bold ${cash ? 'text-emerald-700' : 'text-gray-800'}`}>{b.buy || '-'}</div>{!cash && <div className="text-[10px] text-gray-400">{[b.fin, b.rate && Number(b.rate) ? b.rate + '%' : '', b.term ? b.term + ' งวด' : ''].filter(Boolean).join(' · ')}</div>}</td>
                                            <td className="py-2 px-2 text-gray-600" title={b.camp || ''}><div className="w-[220px] whitespace-normal leading-snug">{b.camp ? qBkOpt(b.camp) : '-'}</div></td>
                                            <td className="py-2 px-2 text-right font-bold text-gray-900 whitespace-nowrap" style={{ fontVariantNumeric: 'tabular-nums' }}>{fc(qNum(b.mg))}</td>
                                            <td className="py-2 px-3 text-right whitespace-nowrap" style={{ fontVariantNumeric: 'tabular-nums' }}><div className="font-bold text-red-600">{fc(qNum(b.foc))}</div>{qNum(b.disc) ? <div className="text-[10px] text-gray-400">ส่วนลด {fc(qNum(b.disc))}</div> : null}</td>
                                        </tr>
                                    );
                                })}
                                {!sorted.length && <tr><td colSpan={8} className="py-8 text-center text-gray-400">ไม่มีใบจอง</td></tr>}
                            </tbody>
                            {sorted.length > 0 && (
                                <tfoot className="bg-gray-50 font-bold border-t border-gray-200">
                                    <tr>
                                        <td colSpan={6} className="py-2 px-3">รวม {sorted.length} ใบ{noDeal ? <span className="font-normal text-[10px] text-gray-400"> · {noDeal} ใบยังไม่มี Margin (นำเข้าจากฟอร์มเก่า)</span> : null}</td>
                                        <td className="py-2 px-2 text-right" style={{ fontVariantNumeric: 'tabular-nums' }}>{fc(sum('mg'))}</td>
                                        <td className="py-2 px-3 text-right text-red-600" style={{ fontVariantNumeric: 'tabular-nums' }}>{fc(sum('foc'))}</td>
                                    </tr>
                                </tfoot>
                            )}
                        </table>
                    </div>
                </div>
            );
        };
        const QSalesSummary = ({ entries, roster, fmtMonth, onJump }) => {
            const [bkView, setBkView] = useState('');
            const ymNow = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 7);
            const [ym, setYm] = useState(ymNow);
            const [br, setBr] = useState('all');
            const [bks, setBks] = useState(null);
            const [sel, setSel] = useState('');
            const months = useMemo(() => [...new Set([ymNow, ...(entries || []).map(e => String(e.at || '').slice(0, 7)).filter(Boolean)])].sort().reverse(), [entries]);
            useEffect(() => {
                let on = true; setBks(null);
                const q = window.__QWEB;
                if (!q || !q.bookingsSince) { setBks([]); return; }
                const from = new Date(Date.parse(ym + '-01T00:00:00+07:00') - 31 * 864e5).toISOString();
                q.bookingsSince(from).then(r => on && setBks(r || []), () => on && setBks([]));
                return () => { on = false; };
            }, [ym]);
            const brOf = useMemo(() => { const m = {}; (roster || []).forEach(r => { if (r && r.name) m[r.name.trim()] = r.br || ''; }); return m; }, [roster]);
            const data = useMemo(() => {
                const dup = qBkDups(entries);
                const qs = (entries || []).filter(e => !e.hidden && !dup.has(e.id) && ['image', 'saved', 'booking'].includes(e.kind) && !/ผู้ดูแลระบบ/.test(e.consultantName || ''));
                const tz = (t) => new Date(Date.parse(t) + 7 * 3600e3).toISOString();
                const inM = qs.filter(e => tz(e.at || '').slice(0, 7) === ym);
                const bkAll = (bks || []).filter(b => b.st !== 'cancelled');
                const bkM = bkAll.filter(b => (b.bd || tz(b.at || '')).slice(0, 7) === ym);
                const S = {}, M = {}, bkRows = [];
                const row = (n) => S[n] || (S[n] = { name: n, br: brOf[n] || '', imgs: 0, deals: new Set(), cust: new Set(), fam: {}, bk: 0, via: 0, link: 0, bkFam: {}, mods: {}, last: '' });
                const mrow = (f) => M[f] || (M[f] = qMx(f));
                const rmod = (r, f) => r.mods[f] || (r.mods[f] = qMx(f));
                inM.forEach(e => {
                    const n = (e.consultantName || '-').trim(), r = row(n), f = qFam(e.uiModel || e.modelKey), d = tz(e.at).slice(0, 10);
                    if (e.kind === 'image') r.imgs++;
                    const k = [f, e.grade || '', e.color || '', d].join('|');
                    if (!r.deals.has(k)) {
                        r.deals.add(k); r.fam[f] = (r.fam[f] || 0) + 1;
                        const code = atColorCode(e.color);
                        qMxAdd(mrow(f), e.grade, code, false); qMxAdd(rmod(r, f), e.grade, code, false);
                    }
                    if (qBkKey(e.customerName)) r.cust.add(qBkKey(e.customerName));
                    if (String(e.at) > r.last) r.last = e.at;
                });
                bkM.forEach(b => {
                    const n = (b.sales || '-').trim(), r = row(n), f = qFam(b.model), t = Date.parse(b.at || '') || 0;
                    if (!r.br && b.br) r.br = b.br;
                    r.bk++; r.bkFam[f] = (r.bkFam[f] || 0) + 1;
                    const linked = !!b.q;
                    const near = linked || qs.some(e => (e.consultantName || '').trim() === n && qFam(e.uiModel || e.modelKey) === f && Date.parse(e.at) <= t + 36e5 && Date.parse(e.at) >= t - 30 * 864e5);
                    if (linked) r.link++;
                    if (near) r.via++;
                    bkRows.push({ ...b, via: near });
                    qMxAdd(mrow(f), b.grade, b.color, true, near); qMxAdd(rmod(r, f), b.grade, b.color, true, near);
                });
                let rows = Object.values(S).map(r => ({ ...r, deals: r.deals.size, cust: r.cust.size }));
                if (br !== 'all') rows = rows.filter(r => r.br === br);
                rows.sort((a, b) => (b.deals - a.deals) || (b.bk - a.bk));
                const tot = rows.reduce((a, r) => ({ imgs: a.imgs + r.imgs, deals: a.deals + r.deals, cust: a.cust + r.cust, bk: a.bk + r.bk, via: a.via + r.via, link: a.link + r.link }), { imgs: 0, deals: 0, cust: 0, bk: 0, via: 0, link: 0 });
                const brs = [...new Set(Object.values(S).map(r => r.br).filter(Boolean))].sort();
                let models;
                if (br === 'all') models = Object.values(M);
                else { const T = {}; rows.forEach(r => Object.values(r.mods).forEach(m => { const t = T[m.fam] || (T[m.fam] = qMx(m.fam)); t.deals += m.deals; t.bk += m.bk; t.via += m.via; Object.values(m.g).forEach(x => { const g = t.g[x.name] || (t.g[x.name] = { name: x.name, q: 0, b: 0 }); g.q += x.q; g.b += x.b; }); Object.values(m.c).forEach(x => { const c = t.c[x.code] || (t.c[x.code] = { code: x.code, q: 0, b: 0 }); c.q += x.q; c.b += x.b; }); })); models = Object.values(T); }
                models.sort((a, b) => (b.deals - a.deals) || (b.bk - a.bk));
                const bkList = br === 'all' ? bkRows : bkRows.filter(b => (S[(b.sales || '-').trim()] || {}).br === br);
                return { rows, tot, brs, models, bkList };
            }, [entries, bks, ym, br, brOf]);
            const pct = (a, b) => b ? Math.round(a * 100 / b) + '%' : '–';
            const famTxt = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(' · ');
            const { rows, tot, brs, models, bkList } = data;
            useEffect(() => { setBkView(''); }, [ym, br, sel]);
            const bkPick = (who) => (v) => who ? bkList.filter(b => (b.sales || '-').trim() === who && (v === 'all' || (v === 'via') === !!b.via)) : bkList.filter(b => v === 'all' || (v === 'via') === !!b.via);
            const bkCard = (key, l, v, s, c) => {
                const on = key && ready;
                return (
                    <button type="button" key={l} disabled={!on} data-bk={key || ''} onClick={() => on && setBkView(bkView === key ? '' : key)} className={`text-left bg-white rounded-2xl border shadow-sm p-3 ${bkView && bkView === key ? 'border-red-400 ring-2 ring-red-100' : 'border-gray-100'} ${on ? 'hover:border-red-200 cursor-pointer' : 'cursor-default'}`}>
                        <div className="text-[10px] font-bold text-gray-500">{l}{on && <i className="fa-solid fa-list-ul text-[9px] text-gray-300 ml-1"></i>}</div>
                        <div className={`text-2xl font-black ${c}`}>{v}</div>
                        <div className="text-[10px] text-gray-400">{s}</div>
                    </button>
                );
            };
            const ready = !!bks;
            const cur = sel ? rows.find(r => r.name === sel) : null;
            const filters = (
                <div className="flex gap-2">
                    <select id="ss-month" value={ym} onChange={e => setYm(e.target.value)} className="border border-gray-200 rounded-lg px-2 py-1.5 text-xs font-bold bg-white">
                        {months.map(m => <option key={m} value={m}>{fmtMonth(m)}</option>)}
                    </select>
                    {!sel && (
                        <select id="ss-br" value={br} onChange={e => setBr(e.target.value)} className="border border-gray-200 rounded-lg px-2 py-1.5 text-xs font-bold bg-white">
                            <option value="all">ทุกสาขา</option>
                            {brs.map(b => <option key={b} value={b}>{b}</option>)}
                        </select>
                    )}
                </div>
            );
            if (sel) {
                const r = cur || { name: sel, br: brOf[sel] || '', imgs: 0, deals: 0, cust: 0, bk: 0, via: 0, link: 0, mods: {} };
                const list = Object.values(r.mods).sort((a, b) => (b.deals - a.deals) || (b.bk - a.bk));
                return (
                    <div className="max-w-3xl mx-auto space-y-4">
                        <div className="flex flex-wrap items-end justify-between gap-3">
                            <div className="flex items-start gap-2">
                                <button type="button" id="ss-back" onClick={() => setSel('')} className="mt-0.5 w-8 h-8 rounded-full bg-white border border-gray-200 text-gray-600 shrink-0" aria-label="กลับไปรายชื่อเซลล์"><i className="fa-solid fa-arrow-left text-xs"></i></button>
                                <div>
                                    <h2 className="text-xl font-bold text-gray-900">{r.name}</h2>
                                    <p className="text-xs text-gray-500">{r.br || 'ไม่ระบุสาขา'} · {fmtMonth(ym)}</p>
                                </div>
                            </div>
                            {filters}
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                            {[['', 'ดีลที่เสนอราคา', r.deals, `${r.imgs} รูปที่ส่ง`, 'text-gray-900'], ['', 'ลูกค้าที่มีชื่อ', r.cust, 'ในใบเสนอราคา', 'text-gray-900'], ['all', 'ใบจอง', ready ? r.bk : '…', ready ? `มีใบเสนอราคา ${r.via} · กดดูรายการ` : '', 'text-emerald-600'], ['', 'เปลี่ยนเป็นจอง', ready ? pct(r.via, r.deals) : '…', 'จองที่มีใบเสนอราคา ÷ ดีล', 'text-red-600']].map(([k, l, v, s, c]) => bkCard(k, l, v, s, c))}
                        </div>
                        {bkView && <QBookingList list={bkPick(r.name)(bkView)} title={'ใบจองของ ' + r.name} onClose={() => setBkView('')} />}
                        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
                            <div className="flex justify-between items-center mb-2">
                                <div className="font-bold text-gray-800 text-sm">แยกตามรุ่น</div>
                                {onJump && <button type="button" onClick={() => onJump({ ym, sales: r.name })} className="text-[11px] font-bold text-red-600">ดูใบทั้งหมดของ {r.name} <i className="fa-solid fa-arrow-right text-[9px]"></i></button>}
                            </div>
                            <QModelBars list={list} ready={ready} onJump={onJump ? (fam) => onJump({ ym, sales: r.name, fam }) : null} />
                        </div>
                    </div>
                );
            }
            return (
                <div className="max-w-7xl mx-auto space-y-4">
                    <div className="flex flex-wrap items-end justify-between gap-3">
                        <div>
                            <h2 className="text-xl font-bold text-gray-900">สรุปยอด · ใบเสนอราคา → ใบจอง</h2>
                            <p className="text-xs text-gray-500">ดีล = รุ่น เกรด สี เดียวกันในวันเดียวกัน นับครั้งเดียว (ส่งรูปซ้ำไม่นับเพิ่ม) · ใบจอง = ใบจองในเว็บ AT stock ของเดือนนี้ (ไม่รวมยกเลิก) · กดชื่อเซลล์หรือรุ่นเพื่อดูรายละเอียด</p>
                        </div>
                        {filters}
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
                        {[['', 'ดีลที่เสนอราคา', tot.deals, `${tot.imgs} รูปที่ส่ง`, 'text-gray-900'], ['all', 'ใบจองทั้งหมด', ready ? tot.bk : '…', 'จากเว็บ AT stock · กดดูรายการ', 'text-emerald-600'], ['via', 'จองที่มีใบเสนอราคา', ready ? tot.via : '…', `ส่งจากใบเสนอราคา ${tot.link}`, 'text-blue-600'], ['', 'เปลี่ยนเป็นจอง', ready ? pct(tot.via, tot.deals) : '…', 'จองที่มีใบเสนอราคา ÷ ดีล', 'text-red-600'], ['none', 'จองโดยไม่มีใบเสนอราคา', ready ? tot.bk - tot.via : '…', 'ยังไม่ได้ใช้หน้าเสนอราคา', 'text-amber-600']].map(([k, l, v, s, c]) => bkCard(k, l, v, s, c))}
                    </div>
                    {bkView && <QBookingList list={bkPick('')(bkView)} title={Q_BK_VIEWS[bkView] + (br !== 'all' ? ' · สาขา ' + br : '')} onClose={() => setBkView('')} />}
                    <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 items-start">
                        <div className="lg:col-span-3 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                            <div className="px-4 py-3 border-b border-gray-100 font-bold text-gray-800 text-sm">รายเซลล์ ({rows.length}) <span className="text-[10px] font-normal text-gray-400">กดชื่อเพื่อดูรายรุ่น</span></div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-xs">
                                    <thead className="bg-gray-50 text-gray-500">
                                        <tr>
                                            <th className="text-left py-2 px-3">ที่ปรึกษาการขาย</th>
                                            <th className="text-right py-2 px-2">ดีล</th>
                                            <th className="text-right py-2 px-2">มีชื่อลูกค้า</th>
                                            <th className="text-left py-2 px-3">รุ่นที่เสนอ</th>
                                            <th className="text-right py-2 px-2">ใบจอง</th>
                                            <th className="text-right py-2 px-3">เปลี่ยนเป็นจอง</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {rows.map(r => (
                                            <tr key={r.name} className="border-t border-gray-100 hover:bg-gray-50 cursor-pointer" onClick={() => { setSel(r.name); window.scrollTo(0, 0); }}>
                                                <td className="py-2 px-3"><div className="font-bold text-gray-900 whitespace-nowrap">{r.name} <i className="fa-solid fa-chevron-right text-[9px] text-gray-300"></i></div><div className="text-[10px] text-gray-400">{r.br || '-'}{r.last ? ' · ล่าสุด ' + new Date(r.last).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' }) : ''}</div></td>
                                                <td className="py-2 px-2 text-right font-black text-gray-900">{r.deals}</td>
                                                <td className={`py-2 px-2 text-right ${r.deals && r.cust * 2 < r.deals ? 'text-amber-600 font-bold' : 'text-gray-500'}`}>{r.cust}</td>
                                                <td className="py-2 px-3 text-gray-600">{famTxt(r.fam) || '-'}</td>
                                                <td className="py-2 px-2 text-right font-black text-emerald-600">{ready ? r.bk : '…'}</td>
                                                <td className={`py-2 px-3 text-right font-black ${r.deals && r.via ? 'text-red-600' : 'text-gray-400'}`}>{ready ? pct(r.via, r.deals) : '…'}</td>
                                            </tr>
                                        ))}
                                        {!rows.length && <tr><td colSpan={6} className="py-8 text-center text-gray-400">ยังไม่มีข้อมูลเดือนนี้</td></tr>}
                                    </tbody>
                                    {rows.length > 0 && (
                                        <tfoot className="bg-gray-50 font-bold border-t border-gray-200">
                                            <tr>
                                                <td className="py-2 px-3">รวม</td>
                                                <td className="py-2 px-2 text-right">{tot.deals}</td>
                                                <td className="py-2 px-2 text-right">{tot.cust}</td>
                                                <td className="py-2 px-3"></td>
                                                <td className="py-2 px-2 text-right text-emerald-600">{ready ? tot.bk : '…'}</td>
                                                <td className="py-2 px-3 text-right text-red-600">{ready ? pct(tot.via, tot.deals) : '…'}</td>
                                            </tr>
                                        </tfoot>
                                    )}
                                </table>
                            </div>
                        </div>
                        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
                            <div className="font-bold text-gray-800 text-sm mb-2">รายรุ่น{br !== 'all' ? ` · สาขา ${br}` : ' · ทั้งทีม'}</div>
                            <QModelBars list={models} ready={ready} onJump={onJump ? (fam) => onJump({ ym, fam }) : null} />
                        </div>
                    </div>
                </div>
            );
        };
