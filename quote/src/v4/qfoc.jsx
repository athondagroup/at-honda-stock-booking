            // 14/12 Margin / FOC ของใบนี้ (ใช้ทั้งใบสรุปการขาย และเก็บลงรายงานตอนบันทึก)
            const qFocCalc = () => {
                const mk = MODEL_MAPPING[uiModel];
                const money = (v) => { const n = Math.round(Number(v) || 0); return n < 0 ? `(${formatCurrency(-n)})` : formatCurrency(n); };
                const dash = (v) => (Number(v) || 0) ? money(v) : '-';
                const isCash = salesSummaryIsCash;
                const listPrice = carPrice + colorPriceVal;
                const cashDisc = customerTotalDiscount;
                const invPrice = netPrice;
                // ของแถม: แยก Honda แท้ / Sub ตามรายการ FOC · บริการมาตรฐานไม่มีทุน · ประกัน/จดทะเบียนไปอยู่ "แถมอื่น ๆ"
                const rows = gifts.map((g, i) => ({ g: String(g || '').trim(), v: parseFloat(giftValues[i]) || 0 })).filter(x => x.g && !giftAutoKind(x.g)).map(x => {
                    const hit = findFocCost(x.g, mk);
                    const std = atIsStd(x.g);
                    const grp = hit && /honda/i.test(hit.vendor || '') ? 'honda' : std && !x.v ? 'std' : 'sub';
                    return { ...x, code: hit ? (hit.part || '') : '', vendor: hit ? (hit.vendor || '') : '', grp };
                });
                const sumOf = (g) => rows.filter(r => r.grp === g).reduce((s, r) => s + r.v, 0);
                const focHonda = sumOf('honda'), focSub = sumOf('sub');
                const premiums = (INSURANCE_PREMIUMS[mk]?.[insuranceDuration] || []);
                const others = [
                    ...(cashDisc > 0 ? [{ code: 'DISC', g: isCash ? 'ส่วนลดเงินสด' : 'ส่วนลดราคารถ / ส่วนลดเงินดาวน์', v: cashDisc }] : []),
                    ...premiums.map((p, i) => ({ year: i + 1, p, by: insurancePayers[i + 1] || 'customer' })).filter(x => x.by !== 'customer').map(x => ({ code: 'INS-' + x.year, g: `ฟรีประกันภัยชั้น 1 ปีที่ ${x.year} (${x.by === 'honda' ? 'Honda แถม · ไม่หัก Margin' : 'AT แถม'})`, v: x.by === 'dealer' ? (insuranceCosts.dealer > 0 && effectiveDealerInsuranceCost !== insuranceCosts.dealer ? Math.round(x.p * effectiveDealerInsuranceCost / insuranceCosts.dealer) : Math.round(x.p)) : 0 })),
                    ...(registrationPayer === 'dealer' ? [{ code: 'REG-F', g: 'ฟรีค่าจดทะเบียน', v: effectiveDealerRegistrationCost }] : [])
                ];
                others.forEach(r => { r.v = Math.round(r.v); });
                const focOther = others.reduce((s, r) => s + r.v, 0);
                const focUsed = focHonda + focSub + focOther;
                const left = totalMarginSum - focUsed;
                return { mk, money, dash, isCash, listPrice, cashDisc, invPrice, rows, sumOf, focHonda, focSub, premiums, others, focOther, focUsed, left };
            };
