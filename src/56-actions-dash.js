// ------------------------------------------------------------------ executive dashboard actions
// "AI วิเคราะห์": the summary numbers of the page (no customer names) go to Claude through the Edge Function ai-read
const EXEC_AI_ERR = { unavailable: 'ตอนนี้ใช้ AI วิเคราะห์ไม่ได้ ลองใหม่ภายหลัง', not_granted: 'บัญชีนี้ใช้ AI วิเคราะห์ไม่ได้', rate_limited: 'ใช้ AI ถี่เกินไป รอสักครู่แล้วลองใหม่' };
const aiMsg = e => EXEC_AI_ERR[e && e.code] || 'AI วิเคราะห์ไม่สำเร็จ ลองอีกครั้ง';
Object.assign(ACTIONS, {
  'exec-period'(el) { S.filters.ePeriod = el.dataset.k; if (el.dataset.k === 'custom' && !(S.filters.eFrom && S.filters.eTo)) { S.filters.eFrom = todayISO().slice(0, 8) + '01'; S.filters.eTo = todayISO(); } render(); },
  async 'exec-ai'() {
    const D = derive(), E = execData(D), key = aiKey(E);
    const sample = S.cap.sample;
    if (!sample) { S.ai.exec = { key, state: 'error', msg: EXEC_AI_ERR.unavailable }; render(); return; }
    S.ai.exec = { key, state: 'running' }; render();
    try {
      const res = await sample(EXEC_PROMPT(execSummary(D, E)), { modelTier: 'default', cache: false });
      S.ai.exec = { key, state: 'done', text: String(res && res.text || '').trim() || 'AI ไม่ได้ตอบกลับ ลองอีกครั้ง' };
    } catch (e) { S.ai.exec = { key, state: 'error', msg: aiMsg(e) }; }
    render();
  }
});
