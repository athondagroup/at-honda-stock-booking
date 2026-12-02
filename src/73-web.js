// ------------------------------------------------------------------ the AT Honda website (Supabase): sign out (13/10)
Object.assign(ACTIONS, {
  'web-pass'() { if (window.__WEB && window.__WEB.setPassword) window.__WEB.setPassword(); },
  async 'web-logout'() { if (window.__WEB && window.__WEB.logout) await window.__WEB.logout(); }
});

// choosing "อื่น ๆ" as the booking source in the edit window shows the box to type it
// 3/12: เปลี่ยนช่องใดก็ได้ในฟอร์มแก้ไขใบจอง → วาดใหม่ ให้ช่อง "เหตุผลที่ขอแก้" และปุ่ม "บันทึก และส่งขออนุมัติ" ขึ้นทันที (เดิมขึ้นเฉพาะตอนเปลี่ยนแหล่งที่มา)
document.addEventListener('change', ev => { const t = ev.target; if (t && t.dataset && /^edit\./.test(t.dataset.modal || '') && S.modal && S.modal.edit) render(); });
