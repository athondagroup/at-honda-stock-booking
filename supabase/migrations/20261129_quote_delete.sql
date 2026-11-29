-- ลบใบเสนอราคา / ใบจอง / รูปในประวัติ (29/11): ผู้บริหารลบได้ทุกใบ คนที่ทำใบนั้นลบของตัวเองได้
create policy docs_quotes_delete on public.docs for delete to authenticated
  using (col = 'quotes' and ((select public.is_exec()) or data->>'uid' = (select auth.uid())::text));
