-- Chạy một lần trong SQL Editor của Supabase để bật thống kê lượt truy cập.

create table if not exists page_views (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  path text not null,
  referrer text,
  visitor_id text,
  session_id text,
  ip text,
  ua text
);

alter table page_views enable row level security;

drop policy if exists "send view" on page_views;
create policy "send view" on page_views for insert to anon, authenticated with check (true);

drop policy if exists "read views" on page_views;
create policy "read views" on page_views for select to authenticated using (true);

grant insert on public.page_views to anon, authenticated;
grant select on public.page_views to authenticated;

create index if not exists page_views_created_at_idx on public.page_views (created_at desc);
create index if not exists page_views_ip_idx on public.page_views (ip);
