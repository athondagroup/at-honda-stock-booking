// AT Honda website: sign-in gate and the Supabase adapter.
// The app itself was built for claude.ai, where the page asks the host for its abilities through
// window.claude.use(name). Here the same names are answered by Supabase, so the app code is shared:
//   db        → table public.docs (one JSON document per record, live updates by Realtime)
//   user      → Supabase Auth (Google or e-mail link) + table public.members (role, branch, sales name)
//   assets    → Storage bucket "assets" (private; shown through short-lived signed links)
//   downloads → an ordinary browser download
//   sample    → Edge Function "ai-read" (Claude API), only when the company API key is set
//   mcp       → Edge Function "gsheet" (Google Form sheet), only when it is set up
(function () {
  'use strict';
  // 12/12: a Lead Bot link (?lead=…&name=…&tel=…) survives a sign-in redirect (the e-mail link / Google come back without the query)
  try { const p = new URLSearchParams(location.search); if (p.get('lead')) localStorage.setItem('ath-lead', JSON.stringify({ lead: p.get('lead'), name: p.get('name') || '', tel: p.get('tel') || '', at: Date.now() })); } catch (e) { /* ignore */ }
  const CFG = window.AT_CONFIG;
  const sb = window.supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' } });
  const gate = document.getElementById('gate');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ROLE_TH = { sales: 'เซลล์', admin: 'แอดมินสาขา', aum: 'ผู้จัดการ PSC, ATE', nuch: 'ผู้จัดการ SPH, KPA', exec: 'ผู้บริหาร' };

  function screen(html) { gate.hidden = false; gate.innerHTML = `<div class="gate-card"><div class="gate-brand">AT Honda</div><div class="gate-sub">สต็อก จอง และล็อกรถ</div>${html}</div>`; }
  // sign-in: e-mail + password (set once after the first e-mail link); the e-mail link stays for the first time
  // and for a forgotten password; Google shows only when it is switched on in Supabase (Authentication → Providers)
  let googleOn = null;
  async function googleEnabled() {
    if (googleOn !== null) return googleOn;
    try { const r = await fetch(CFG.url + '/auth/v1/settings', { headers: { apikey: CFG.key } }); const j = await r.json(); googleOn = !!(j && j.external && j.external.google); } catch (e) { googleOn = false; }
    return googleOn;
  }
  async function showLogin(msg) {
    const g = await googleEnabled(), last = localStorage.getItem('ath-email') || '';
    screen(`${msg ? `<p class="gate-msg">${msg}</p>` : ''}
      <form id="g-pass" class="gate-col">
        <input id="g-email" type="email" required placeholder="อีเมลที่ลงทะเบียนไว้" autocomplete="username" value="${esc(last)}">
        <input id="g-pw" type="password" placeholder="รหัสผ่าน" autocomplete="current-password">
        <button class="gate-btn">เข้าสู่ระบบ</button>
      </form>
      <div class="gate-or">ครั้งแรก หรือลืมรหัสผ่าน</div>
      <button class="gate-btn gate-ghost gate-wide" id="g-link">ส่งลิงก์เข้าระบบไปที่อีเมล</button>
      <p class="gate-note">กดลิงก์ในอีเมลแล้ว ระบบให้ตั้งรหัสผ่าน ครั้งต่อไปใช้อีเมล + รหัสผ่านได้เลย · ใช้อีเมลที่ผู้ดูแลระบบเพิ่มไว้แล้วเท่านั้น</p>
      ${g ? '<div class="gate-or">หรือ</div><button class="gate-btn gate-google" id="g-google">เข้าสู่ระบบด้วย Google</button>' : ''}`);
    const back = location.origin + location.pathname;
    const emailOf = () => document.getElementById('g-email').value.trim().toLowerCase();
    if (g) document.getElementById('g-google').onclick = async () => {
      const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: back } });
      if (error) showLogin(`เข้าสู่ระบบด้วย Google ไม่ได้: ${esc(error.message)}`);
    };
    document.getElementById('g-pass').onsubmit = async ev => {
      ev.preventDefault();
      const email = emailOf(), password = document.getElementById('g-pw').value;
      if (!password) { showLogin('ใส่รหัสผ่าน หรือกด "ส่งลิงก์เข้าระบบไปที่อีเมล" ถ้ายังไม่เคยตั้ง'); return; }
      localStorage.setItem('ath-email', email);
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) { showLogin(/invalid/i.test(error.message) ? 'อีเมลหรือรหัสผ่านไม่ถูก ถ้ายังไม่เคยตั้งรหัสผ่าน หรือลืม กดส่งลิงก์เข้าระบบ' : `เข้าระบบไม่ได้: ${esc(error.message)}`); return; }
      boot();
    };
    document.getElementById('g-link').onclick = async () => {
      const email = emailOf();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { showLogin('ใส่อีเมลก่อน แล้วกดส่งลิงก์'); return; }
      localStorage.setItem('ath-email', email);
      const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: back, shouldCreateUser: true } });
      showLogin(error ? `ส่งลิงก์ไม่ได้: ${esc(error.message)}` : `ส่งลิงก์ไปที่ ${esc(email)} แล้ว เปิดอีเมลแล้วกดลิงก์เพื่อเข้าระบบ`);
    };
  }
  // set (or change) the password; after the first e-mail link this shows once, and from the menu "ตั้งรหัสผ่าน"
  function showSetPass(email, done, msg) {
    screen(`<p class="gate-msg">${msg || `ตั้งรหัสผ่านสำหรับ <b>${esc(email)}</b> ครั้งต่อไปเข้าด้วยอีเมล + รหัสผ่านได้เลย ไม่ต้องรอลิงก์`}</p>
      <form id="g-set" class="gate-col">
        <input type="email" value="${esc(email)}" autocomplete="username" readonly hidden>
        <input id="g-p1" type="password" required minlength="6" placeholder="รหัสผ่านใหม่ (อย่างน้อย 6 ตัว)" autocomplete="new-password">
        <input id="g-p2" type="password" required minlength="6" placeholder="พิมพ์รหัสผ่านอีกครั้ง" autocomplete="new-password">
        <button class="gate-btn">บันทึกรหัสผ่าน</button>
      </form>
      <button class="gate-btn gate-ghost gate-wide" id="g-skip" style="margin-top:10px">ข้ามไปก่อน</button>`);
    document.getElementById('g-skip').onclick = () => { localStorage.setItem('ath-pw-skip', email); done(); };
    document.getElementById('g-set').onsubmit = async ev => {
      ev.preventDefault();
      const p1 = document.getElementById('g-p1').value, p2 = document.getElementById('g-p2').value;
      if (p1.length < 6) { showSetPass(email, done, 'รหัสผ่านต้องมีอย่างน้อย 6 ตัว'); return; }
      if (p1 !== p2) { showSetPass(email, done, 'รหัสผ่าน 2 ช่องไม่ตรงกัน ลองใหม่'); return; }
      const { error } = await sb.auth.updateUser({ password: p1, data: { pw_set: true } });
      if (error) { showSetPass(email, done, `ตั้งรหัสผ่านไม่ได้: ${esc(error.message)}`); return; }
      localStorage.setItem('ath-email', email);
      done();
    };
  }
  function showWaiting(email) {
    screen(`<p class="gate-msg">อีเมล <b>${esc(email)}</b> ยังไม่มีสิทธิ์ใช้งาน</p><p class="gate-note">แจ้งผู้ดูแลระบบให้เพิ่มอีเมลนี้ พร้อมบทบาทและสาขา แล้วกดเข้าใหม่</p>
      <div class="gate-row"><button class="gate-btn" id="g-retry">ลองอีกครั้ง</button><button class="gate-btn gate-ghost" id="g-out">ใช้อีเมลอื่น</button></div>`);
    document.getElementById('g-retry').onclick = () => location.reload();
    document.getElementById('g-out').onclick = async () => { await sb.auth.signOut(); location.reload(); };
  }

  // ---- db: collection(col).doc(id).set/get, collection(col).doc().id, collection(col).onSnapshot
  const hex = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b.toString(16).padStart(2, '0')).join('');
  const subs = {}; // col -> [{ map, emit }]
  let channel = null;
  const SYNC_KEY = 'w', SYNC_SELECT = () => 'id,data,updated_at', SYNC_FILTER = (col, q) => q, SYNC_SHAPE = (col, r) => r.data;
  const SYNC_RESET = (col, m) => (subs[col] || []).forEach(s => { s.map.clear(); m.forEach((v, k) => s.map.set(k, v)); s.emit(); });
  // ---- 08/12: ประหยัด egress ของ Supabase (Free plan 5 GB/เดือน เกินเพราะทุกครั้งที่กลับมาที่แท็บ หรือ Realtime หลุด
  // หน้าเว็บโหลดทุก collection ใหม่ทั้งก้อน เช่น quotes 3 MB+ ~1,700 ครั้ง/วัน)
  // ตอนนี้: เก็บสำเนาไว้ในเครื่อง (IndexedDB แยกตามผู้ใช้) แล้วถามเฉพาะแถวที่ updated_at ใหม่กว่าที่เคยเห็น + แถวที่ถูกลบ (docs_gone)
  // โหลดเต็มครั้งแรก ทุก 7 วัน หรือเมื่อถามแบบเฉพาะที่เปลี่ยนไม่ได้ · ผลที่แอปเห็นเหมือนเดิม (ส่งให้แอปหลังได้ข้อมูลล่าสุดแล้วเท่านั้น)
  // 16/12: ยังเกิน เพราะ (1) ทุกรอบส่งแถวในช่วง 5 นาทีสุดท้ายซ้ำทั้งก้อน (ids ~220 KB × ~200 รอบ/วัน)
  // (2) ถามไม่สำเร็จครั้งเดียวก็โหลดใหม่ทั้งก้อน (3) โหลดเต็มทุก 7 วัน · ตอนนี้: ถามแค่ id + เวลาแก้ในช่วงนั้นก่อน
  // แล้วดึงเฉพาะแถวที่ใหม่กว่าสำเนาในเครื่องจริง ๆ · ถามไม่สำเร็จ = ใช้สำเนาเดิม ลองใหม่รอบหน้า · โหลดเต็มทุก 30 วัน
  const SYNC_OVERLAP = 5 * 60e3, FULL_EVERY = 30 * 864e5;
  let UID = '', chanBroken = false;
  const idb = (() => {
    let p = null;
    const open = () => p || (p = new Promise((ok, bad) => {
      if (typeof indexedDB === 'undefined') { bad(new Error('no idb')); return; }
      const r = indexedDB.open('ath-docs', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('c');
      r.onsuccess = () => ok(r.result); r.onerror = () => bad(r.error); r.onblocked = () => bad(new Error('blocked'));
    }));
    const tx = async (mode, fn) => { const d = await open(); return new Promise((ok, bad) => { const t = d.transaction('c', mode), r = fn(t.objectStore('c')); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => bad(t.error); }); };
    return {
      get: k => tx('readonly', s => s.get(k)).catch(() => null),
      put: (k, v) => tx('readwrite', s => s.put(v, k)).catch(() => null),
      clear: () => tx('readwrite', s => s.clear()).catch(() => null)
    };
  })();
  const msOf = t => { const n = Date.parse(t || ''); return isNaN(n) ? 0 : n; };
  const store = {}; // col -> { map: id → data, at: id → updated_at (ms), wm, full, run }
  const stOf = col => store[col] || (store[col] = { map: null, at: new Map(), wm: 0, full: 0, last: 0, run: null, saveT: null });
  async function fetchRows(col, since, sel) {
    const out = []; let from = 0;
    for (;;) {
      let q = sb.from('docs').select(sel || SYNC_SELECT(col)).eq('col', col);
      q = SYNC_FILTER(col, q);
      if (since) q = q.gte('updated_at', since);
      const { data, error } = await q.order('id').range(from, from + 999);
      if (error) throw err(error);
      out.push(...data);
      if (data.length < 1000) return out;
      from += 1000;
    }
  }
  // whole rows for these ids only (100 to a request so the address stays short)
  async function fetchByIds(col, ids) {
    const out = [];
    for (let i = 0; i < ids.length; i += 100) {
      const { data, error } = await SYNC_FILTER(col, sb.from('docs').select(SYNC_SELECT(col)).eq('col', col)).in('id', ids.slice(i, i + 100));
      if (error) throw err(error);
      out.push(...data);
    }
    return out;
  }
  async function fetchGone(col, since) {
    const { data, error } = await sb.from('docs_gone').select('id').eq('col', col).gte('at', since);
    if (error) throw err(error);
    return data;
  }
  function saveSoon(col) {
    const st = stOf(col); if (!UID || st.saveT) return;
    st.saveT = setTimeout(() => {
      st.saveT = null; if (!st.map) return;
      idb.put(SYNC_KEY + '|' + UID + '|' + col, { v: 1, wm: st.wm, full: st.full, rows: [...st.map].map(([id, d]) => [id, d, st.at.get(id) || 0]) });
    }, 4000);
  }
  // a row from Realtime / one-row refresh: keep the shared copy up to date (never older than what we have)
  function keepRow(col, id, data, t) {
    const st = stOf(col); if (!st.map) return;
    const ms = msOf(t);
    if (data === undefined) { st.map.delete(id); st.at.delete(id); }
    else { if (ms && ms < (st.at.get(id) || 0)) return; st.map.set(id, data); if (ms) st.at.set(id, ms); }
    saveSoon(col);
  }
  async function fullLoad(st, col) {
    const rows = await fetchRows(col, '');
    const m = new Map(), at = new Map(); let wm = 0;
    rows.forEach(r => { const ms = msOf(r.updated_at); m.set(r.id, SYNC_SHAPE(col, r)); at.set(r.id, ms); if (ms > wm) wm = ms; });
    st.map = m; st.at = at; st.wm = wm; st.full = Date.now();
  }
  // brings store[col] up to date; { map, changed } — changed = something differs from what the page already had
  function syncCol(col) {
    const st = stOf(col);
    if (st.run) return st.run;
    if (st.map && !chanBroken && Date.now() - st.last < 10e3) return Promise.resolve({ map: st.map, changed: false });
    st.run = (async () => {
      let changed = false;
      if (!st.map && UID) {
        const c = await idb.get(SYNC_KEY + '|' + UID + '|' + col);
        if (c && c.v === 1 && Array.isArray(c.rows) && Date.now() - c.full < FULL_EVERY) {
          st.map = new Map(c.rows.map(r => [r[0], r[1]])); st.at = new Map(c.rows.map(r => [r[0], r[2]])); st.wm = c.wm || 0; st.full = c.full; changed = true;
        }
      }
      if (!st.map || !st.wm || Date.now() - st.full >= FULL_EVERY) { await fullLoad(st, col); changed = true; }
      else {
        const since = new Date(st.wm - SYNC_OVERLAP).toISOString();
        let rows, gone;
        try {
          let heads;
          [heads, gone] = await Promise.all([fetchRows(col, since, 'id,updated_at'), fetchGone(col, since)]);
          const need = heads.filter(r => !st.map.has(r.id) || msOf(r.updated_at) > (st.at.get(r.id) || 0)).map(r => r.id);
          rows = need.length ? await fetchByIds(col, need) : [];
        }
        catch (e) { return { map: st.map, changed }; } // keep the local copy; the next round (tab back, online, Realtime) asks again
        const live = new Set(rows.map(r => r.id));
        gone.forEach(g => { if (!live.has(g.id) && st.map.has(g.id)) { st.map.delete(g.id); st.at.delete(g.id); changed = true; } });
        rows.forEach(r => {
          const ms = msOf(r.updated_at);
          if (ms > st.wm) st.wm = ms;
          if (st.map.has(r.id) && ms <= (st.at.get(r.id) || 0)) return;
          st.map.set(r.id, SYNC_SHAPE(col, r)); st.at.set(r.id, ms); changed = true;
        });
      }
      st.last = Date.now();
      if (changed) saveSoon(col);
      return { map: st.map, changed };
    })();
    st.run.then(() => { st.run = null; }, () => { st.run = null; });
    return st.run;
  }
  async function loadCol(col) { const r = await syncCol(col); return new Map(r.map); }
  // all open collections, only what changed; several calls close together share one round
  let syncing = null, lastSync = 0, retryT = null;
  function syncAll(minGap) {
    if (syncing) return syncing;
    if (minGap && Date.now() - lastSync < minGap) return Promise.resolve();
    lastSync = Date.now();
    syncing = Promise.all(Object.keys(subs).filter(c => (subs[c] || []).length).map(async col => {
      try { const r = await syncCol(col); if (r.changed) SYNC_RESET(col, r.map); } catch (e) { /* next time */ }
    })).then(() => { syncing = null; }, () => { syncing = null; });
    return syncing;
  }
  function onChanStatus(stt) {
    if (paused) return;
    if (stt === 'CHANNEL_ERROR' || stt === 'TIMED_OUT' || stt === 'CLOSED') {
      chanBroken = true;
      if (!retryT) retryT = setTimeout(() => { retryT = null; syncAll(30e3); }, 3000);
    } else if (stt === 'SUBSCRIBED' && chanBroken) { chanBroken = false; syncAll(0); } // back online: pick up what was missed
  }
  // 25/12: ลด Realtime egress: (1) รับเฉพาะ collection ที่หน้านี้ฟังอยู่ (filter col=in.(...))
  // (2) แท็บถูกซ่อนเกิน 2 นาที = ปิด Realtime ไว้ก่อน กลับมาที่แท็บ = ต่อใหม่ แล้วดึงเฉพาะแถวที่เปลี่ยน (แถวที่ถูกแก้หลายรอบระหว่างนั้นโหลดครั้งเดียว)
  let paused = false, hideT = null, chanCols = '', chanT = null;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      if (!hideT) hideT = setTimeout(() => {
        hideT = null;
        if (document.visibilityState !== 'hidden' || !channel) return;
        paused = true; const old = channel; channel = null; chanCols = ''; sb.removeChannel(old);
      }, 2 * 60e3);
      return;
    }
    clearTimeout(hideT); hideT = null;
    if (paused) { paused = false; chanBroken = true; ensureChannel(); } // SUBSCRIBED → syncAll(0) picks up what was missed
    syncAll(3000);
  });
  window.addEventListener('online', () => syncAll(3000));
  async function refreshOne(col, id) {
    const { data, error } = await sb.from('docs').select('data,updated_at').eq('col', col).eq('id', id).maybeSingle();
    if (error) return;
    keepRow(col, id, data ? data.data : undefined, data && data.updated_at);
    (subs[col] || []).forEach(s => { if (data) s.map.set(id, data.data); else s.map.delete(id); s.emit(); });
  }
  // the channel follows the collections that have a listener; a new collection = a new channel with the new filter
  function ensureChannel() {
    clearTimeout(chanT);
    chanT = setTimeout(() => {
      if (paused) return;
      const cols = Object.keys(subs).filter(c => (subs[c] || []).length).sort().join(',');
      if (!cols || (channel && cols === chanCols)) return;
      if (channel) { const old = channel; channel = null; sb.removeChannel(old); }
      chanCols = cols;
      const ch = sb.channel('docs-' + Date.now()).on('postgres_changes', { event: '*', schema: 'public', table: 'docs', filter: `col=in.(${cols})` }, onRow);
      channel = ch;
      ch.subscribe(stt => { if (ch === channel) onChanStatus(stt); });
    }, 300);
  }
  function onRow(p) {
      const row = p.new && p.new.col ? p.new : p.old; if (!row || !row.col) return;
      if (p.eventType === 'DELETE') { keepRow(row.col, row.id, undefined); (subs[row.col] || []).forEach(s => { s.map.delete(row.id); s.emit(); }); return; }
      if (!subs[row.col]) return;
      if (p.new && p.new.data) { keepRow(row.col, row.id, p.new.data, p.new.updated_at); (subs[row.col] || []).forEach(s => { s.map.set(row.id, p.new.data); s.emit(); }); }
      else refreshOne(row.col, row.id);
  }
  const db = {
    collection(col) {
      return {
        doc(id) {
          id = id || hex(10);
          return {
            id,
            async set(body) { const { error } = await sb.from('docs').upsert({ col, id, data: body }); if (error) throw err(error); },
            async get() { const { data, error } = await sb.from('docs').select('data').eq('col', col).eq('id', id).maybeSingle(); if (error) throw err(error); return { exists: !!data, data: () => data ? data.data : undefined }; }
          };
        },
        onSnapshot(cb, onErr) {
          const s = { map: new Map(), emit: () => cb({ docs: [...s.map].map(([id, d]) => ({ id, data: () => d })) }) };
          (subs[col] ||= []).push(s);
          ensureChannel();
          loadCol(col).then(m => { m.forEach((v, k) => s.map.set(k, v)); s.emit(); }).catch(e => onErr && onErr(e));
          return () => { subs[col] = subs[col].filter(x => x !== s); };
        }
      };
    }
  };

  // ---- assets: private bucket, signed links (cached), swapped into <img> when ready
  // 25/12: ลด Storage egress: ลิงก์รูปเดิมใช้ซ้ำได้ 7 วัน (เก็บในเครื่อง) รูปเดิมจึงมาจาก cache ของเครื่อง/CDN แทนการโหลดใหม่ทุกครั้งที่เปิดเว็บ
  const SIGN_FOR = 7 * 86400, URL_KEY = 'ath-asset-urls';
  const urls = {}, want = new Set(); let timer = null;
  const urlExp = {};
  try { const o = JSON.parse(localStorage.getItem(URL_KEY) || '{}'); Object.keys(o).forEach(k => { if (o[k][1] - Date.now() > 864e5) { urls[k] = o[k][0]; urlExp[k] = o[k][1]; } }); } catch (e) { /* first visit */ }
  let urlSaveT = null;
  const keepUrl = (id, u) => { if (!u) return; urls[id] = u; urlExp[id] = Date.now() + SIGN_FOR * 1000; if (!urlSaveT) urlSaveT = setTimeout(() => { urlSaveT = null; try { const o = {}; Object.keys(urls).forEach(k => { if (urlExp[k]) o[k] = [urls[k], urlExp[k]]; }); localStorage.setItem(URL_KEY, JSON.stringify(o)); } catch (e) { /* storage full: in-memory only */ } }, 1000); };
  const PH = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  function fill() {
    document.querySelectorAll('img[src*="#asset="]').forEach(im => { const id = im.getAttribute('src').split('#asset=')[1]; if (urls[id]) im.src = urls[id]; });
  }
  async function sign() {
    timer = null; const ids = [...want]; want.clear(); if (!ids.length) return;
    const { data } = await sb.storage.from('assets').createSignedUrls(ids, SIGN_FOR);
    (data || []).forEach(x => { if (x.signedUrl) keepUrl(x.path, x.signedUrl); });
    fill();
  }
  window.__assetUrl = id => { if (urls[id]) return urls[id]; want.add(id); if (!timer) timer = setTimeout(sign, 30); return PH + '#asset=' + id; };
  new MutationObserver(() => { if (Object.keys(urls).length) fill(); }).observe(document.documentElement, { subtree: true, childList: true });
  const assets = {
    async upload(blob, o) {
      const id = hex(16), type = (o && o.type) || blob.type || 'image/jpeg';
      // a photo never changes after upload (new id each time), so the browser may keep it for a year
      const { error } = await sb.storage.from('assets').upload(id, blob, { contentType: type, upsert: false, cacheControl: '31536000' });
      if (error) throw err(error, /exceeded|too large/i.test(error.message || '') ? 'too_large' : undefined);
      const { data } = await sb.storage.from('assets').createSignedUrl(id, SIGN_FOR);
      keepUrl(id, data && data.signedUrl);
      return { id, url: urls[id], sizeBytes: blob.size, contentType: type };
    }
  };

  // ---- downloads
  const downloads = {
    async save({ filename, data }) {
      const blob = data instanceof Blob ? data : new Blob([data]);
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
      return { status: 'saved' };
    }
  };

  // ---- AI (Claude API through the Edge Function; the key never reaches the browser)
  const toB64 = b => new Promise((ok, bad) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = bad; r.readAsDataURL(b); });
  async function ai(body) {
    const { data, error } = await sb.functions.invoke('ai-read', { body });
    if (error) { let code = 'unavailable'; try { const j = await error.context.json(); code = j.code || code; } catch (e) { /* plain error */ } throw Object.assign(new Error(code), { code }); }
    return data;
  }
  async function makeSample() {
    let ready = false;
    try { ready = !!(await ai({ ping: true })).ready; } catch (e) { ready = false; }
    if (!ready) return null;
    const imgs = async list => Promise.all((list || []).map(async b => ({ type: b.type || 'image/jpeg', data: await toB64(b) })));
    const sample = async (input, o = {}) => { const r = await ai({ prompt: typeof input === 'string' ? input : JSON.stringify(input), images: await imgs(o.images), mode: 'text' }); return { text: r.text || '', truncated: false }; };
    sample.json = async (prompt, o = {}) => (await ai({ prompt, images: await imgs(o.images), mode: 'json' })).json;
    sample.limits = async () => ({ maxPromptBytes: 200000, images: { maxCount: 5, maxInputBytes: 5e6, mediaTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] } });
    return sample;
  }

  // ---- Google Form sheet (Edge Function), same call shape as the claude.ai connector
  // 30/11: a phone that wakes after a long time can still hold an expired login token for a moment — every function then
  // answers 401 and the page said "ใช้ Google Sheets ไม่ได้". Refresh the token first, and try once more after a refresh.
  async function freshToken(force) {
    try { const { data } = await sb.auth.getSession(); const s = data && data.session; if (force || !s || (s.expires_at || 0) * 1000 < Date.now() + 120000) await sb.auth.refreshSession(); } catch (e) { /* the call says */ }
  }
  async function pingFn(name) {
    for (let k = 0; k < 2; k++) {
      try { const { data, error } = await sb.functions.invoke(name, { body: { ping: true } }); if (!error && data) return data; } catch (e) { /* retry */ }
      await freshToken(true);
    }
    return null;
  }
  async function makeMcp() {
    const ping = await pingFn('gsheet'); if (!ping || !ping.ready) return null;
    return {
      async callTool(server, tool, input) {
        const { data, error } = await sb.functions.invoke('gsheet', { body: { tool, ...input } });
        if (error) {
          // the function says why (Google's status, and the account the sheet must be shared with)
          let info = {}; try { info = (error.context && typeof error.context.json === 'function') ? await error.context.json() : {}; } catch (e) { info = {}; }
          throw Object.assign(new Error('tool_error'), { code: 'tool_error', status: info.status || null, share_with: info.share_with || '', detail: info.message || '' });
        }
        return { content: [], payload: data };
      }
    };
  }

  async function start(session, m) {
    gate.hidden = true; gate.innerHTML = '';
    UID = session.user.id;
    const email = session.user.email.toLowerCase();
    const canSwitch = m.role === 'exec';
    // the role always comes from the members table; the executive may still try other roles on screen
    let role = { role: m.role, branch: m.branch || 'PSC', sales: m.sales_name || '' };
    if (canSwitch) { try { const prev = JSON.parse(localStorage.getItem('ath-role') || 'null'); if (prev && prev.role) role = prev; } catch (e) { /* first visit */ } }
    localStorage.setItem('ath-role', JSON.stringify(role));
    window.__WEB = { email, name: m.name || email, role: m.role, canSwitch, logout: async () => { await idb.clear(); try { await caches.delete('at-honda-assets-v1'); } catch (e) { /* no cache api */ } try { localStorage.removeItem(URL_KEY); } catch (e) { /* ignore */ } await sb.auth.signOut(); localStorage.removeItem('ath-role'); location.reload(); },
      setPassword: () => showSetPass(email, () => { gate.hidden = true; gate.innerHTML = ''; }),
      // the executive manages who may sign in (RLS lets only the executive change this table)
      members: {
        async list() { const { data, error } = await sb.from('members').select('email,name,role,branch,sales_name,active,user_id,updated_at').order('role').order('email'); if (error) throw err(error); return data; },
        async save(row) { const { error } = await sb.from('members').upsert({ ...row, email: row.email.toLowerCase(), updated_at: new Date().toISOString() }); if (error) throw err(error); }
      },
      // one-time move of the records and photos from the claude.ai version
      async importDocs(list, onStep) {
        for (let i = 0; i < list.length; i += 100) {
          const { error } = await sb.from('docs').upsert(list.slice(i, i + 100).map(d => ({ col: d.col, id: d.id, data: d.data })));
          if (error) throw err(error); if (onStep) onStep(Math.min(list.length, i + 100));
        }
      },
      async importAsset(id, blob, type) {
        const { error } = await sb.storage.from('assets').upload(id, blob, { contentType: type || 'image/jpeg', upsert: true });
        if (error && !/exists|duplicate/i.test(error.message || '')) throw err(error);
      } };
    const me = { id: session.user.id, name: m.name || email };
    const user = {
      async me() { return me; }, async id() { return me.id; }, isOwner: () => canSwitch, canEdit: () => canSwitch,
      async can(n) { return n === 'data.write' ? true : null; },
      async profiles(ids) {
        const out = {}; const { data } = await sb.from('members').select('user_id,name,email').in('user_id', ids);
        (data || []).forEach(r => { out[r.user_id] = { name: r.name || r.email }; });
        // people from the claude.ai version (ids like u_…), named in ref/people at the move
        if (ids.some(id => !out[id])) { const { data: p } = await sb.from('docs').select('data').eq('col', 'ref').eq('id', 'people').maybeSingle(); const map = (p && p.data && p.data.map) || {}; ids.forEach(id => { if (!out[id] && map[id]) out[id] = { name: map[id] }; }); }
        return out;
      }
    };
    await freshToken(false);
    const [sample, mcp, notify] = await Promise.all([makeSample(), makeMcp(),
      pingFn('booking-notify')]);
    // a booking keyed here goes to the Telegram groups and the form's sheet (Edge Function booking-notify)
    window.__WEB.notifyReady = notify && (notify.mgr || notify.sales || notify.sheet) ? notify : null;
    window.__WEB.sheetUpdate = async q => { try { const { data, error } = await sb.functions.invoke('booking-notify', { body: { sheetUpdate: q } }); return error ? { sheet: 'error' } : data; } catch (e) { return { sheet: 'error' }; } };
    // ใบจองจากหน้าใบเสนอราคา: อ่านร่างใบจองในใบเสนอราคา และรูปใบจองที่หน้านั้นเก็บไว้
    window.__WEB.quoteDoc = async id => { const { data, error } = await sb.from('docs').select('data').eq('col', 'quotes').eq('id', id).maybeSingle(); if (error) throw err(error); return data ? data.data : null; };
    window.__WEB.assetBlob = async id => { const { data, error } = await sb.storage.from('assets').download(id); if (error) throw err(error); return data; };
    window.__WEB.docsLog = async ids => { const { data, error } = await sb.from('docs_log').select('id,data,at').eq('col', 'ids').in('id', ids).order('seq'); if (error) throw error; return data || []; };
    window.__WEB.tgText = async q => { try { const { data, error } = await sb.functions.invoke('booking-notify', { body: { tgText: q } }); return error ? { mgr: 'error', sales: 'error' } : data; } catch (e) { return { mgr: 'error', sales: 'error' }; } };
    window.__WEB.notify = async body => { const { data, error } = await sb.functions.invoke('booking-notify', { body }); if (error) throw Object.assign(new Error('notify'), { code: 'unavailable' }); return data; };
    const caps = { db, user, assets, downloads, sample, mcp };
    window.claude = { use: async n => caps[n] || null };
    window.__startApp();
  }

  async function boot() {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) {
      const q = new URLSearchParams(location.hash.slice(1) || location.search.slice(1)), err = q.get('error_description') || q.get('error');
      if (err || q.get('code')) history.replaceState(null, '', location.pathname);
      showLogin(err ? `ลิงก์เข้าระบบใช้ไม่ได้ (${esc(err)}) ลิงก์ใช้ได้ครั้งเดียวและหมดอายุใน 1 ชั่วโมง กดส่งลิงก์ใหม่ หรือเข้าด้วยรหัสผ่าน` : q.get('code') ? 'ลิงก์นี้ต้องเปิดในเบราว์เซอร์เดียวกับที่กดส่งลิงก์ กดส่งลิงก์ใหม่อีกครั้ง' : '');
      return;
    }
    try { await sb.rpc('claim_member'); } catch (e) { /* names only */ }
    const { data: m } = await sb.from('members').select('*').eq('email', session.user.email.toLowerCase()).maybeSingle();
    if (!m || !m.active) { showWaiting(session.user.email); return; }
    const em = session.user.email.toLowerCase(), meta = session.user.user_metadata || {};
    // signed in by e-mail link and no password yet: offer to set one (once; "ข้ามไปก่อน" is remembered on this device)
    if (!meta.pw_set && (session.user.app_metadata || {}).provider !== 'google' && localStorage.getItem('ath-pw-skip') !== em) { showSetPass(em, () => start(session, m)); return; }
    start(session, m);
  }
  // reload only when someone who was using the app is signed out (a failed link also reports SIGNED_OUT: reloading
  // then would loop forever — 14/10)
  sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' && window.__WEB) idb.clear().then(() => location.reload()); });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => null);
  boot();
})();
