-- 08/12: ดึงเฉพาะแถวที่เปลี่ยน แทนการโหลดทั้ง collection ใหม่ (egress ของ Free plan เกิน)
-- หน้าเว็บจำ updated_at ล่าสุดที่เห็น แล้วถามเฉพาะแถวที่ updated_at ใหม่กว่านั้น (docs.updated_at มี trigger touch_doc อยู่แล้ว)
-- แถวที่ถูกลบหาจาก updated_at ไม่ได้ จึงเก็บ (col, id, เวลาที่ลบ) ไว้ใน docs_gone 30 วัน

create index if not exists docs_col_updated_idx on public.docs (col, updated_at);

create table if not exists public.docs_gone (
  col text not null,
  id text not null,
  at timestamptz not null default now(),
  primary key (col, id)
);
create index if not exists docs_gone_col_at_idx on public.docs_gone (col, at);
alter table public.docs_gone enable row level security;
drop policy if exists docs_gone_read on public.docs_gone;
create policy docs_gone_read on public.docs_gone for select to authenticated using ((select public.is_member()));
revoke insert, update, delete on public.docs_gone from anon, authenticated;

create or replace function public.mark_doc_gone() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.docs_gone (col, id, at) values (old.col, old.id, now())
    on conflict (col, id) do update set at = excluded.at;
  delete from public.docs_gone where at < now() - interval '30 days';
  return old;
end $$;

drop trigger if exists docs_gone_mark on public.docs;
create trigger docs_gone_mark after delete on public.docs for each row execute function public.mark_doc_gone();
