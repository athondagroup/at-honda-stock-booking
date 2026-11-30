-- ใบที่บันทึกเป็นใบจองแล้ว (kind booking / มีข้อมูลใบจอง / ส่งเข้าเว็บ AT stock) ลบไม่ได้ ไม่ว่าบัญชีไหน (30/11)
drop policy if exists docs_quotes_delete on public.docs;
create policy docs_quotes_delete on public.docs for delete to authenticated
  using (col = 'quotes'
         and coalesce(data->>'kind', '') <> 'booking'
         and not (data ? 'stock')
         and not coalesce((data->'data') ? 'bookingData', false)
         and ((select public.is_exec()) or data->>'uid' = (select auth.uid())::text));
