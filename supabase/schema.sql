-- Chạy một lần trong SQL Editor của Supabase.
-- Sau đó tạo user tại Authentication > Users (email + mật khẩu dùng để đăng nhập CMS).
-- Điền Project URL và anon key vào js/supabase-public.js rồi đẩy site.

create table if not exists pages (
  path text primary key,
  title text not null default '',
  main_html text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists site_settings (
  id text primary key,
  label text not null,
  value text not null
);

create table if not exists leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text,
  phone text,
  email text,
  need text,
  note text
);

alter table pages enable row level security;
alter table site_settings enable row level security;
alter table leads enable row level security;

drop policy if exists "read pages" on pages;
create policy "read pages" on pages for select to anon, authenticated using (true);

drop policy if exists "staff write pages" on pages;
create policy "staff write pages" on pages for all to authenticated using (true) with check (true);

drop policy if exists "read settings" on site_settings;
create policy "read settings" on site_settings for select to anon, authenticated using (true);

drop policy if exists "staff write settings" on site_settings;
create policy "staff write settings" on site_settings for all to authenticated using (true) with check (true);

drop policy if exists "send lead" on leads;
create policy "send lead" on leads for insert to anon, authenticated with check (true);

drop policy if exists "read leads" on leads;
create policy "read leads" on leads for select to authenticated using (true);

drop policy if exists "delete leads" on leads;
create policy "delete leads" on leads for delete to authenticated using (true);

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

grant select on public.pages to anon, authenticated;
grant insert, update, delete on public.pages to authenticated;
grant select on public.site_settings to anon, authenticated;
grant insert, update, delete on public.site_settings to authenticated;
grant insert on public.leads to anon, authenticated;
grant select, delete on public.leads to authenticated;
grant insert on public.page_views to anon, authenticated;
grant select on public.page_views to authenticated;

alter table public.leads add column if not exists need text;

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'leads' and column_name = 'track'
  ) then
    execute 'alter table public.leads alter column track drop not null';
  end if;
end $$;

insert into site_settings (id, label, value) values
  ('phone-text', 'Số điện thoại hiển thị', '0941 192 193'),
  ('phone-link', 'Số trong đường dẫn gọi, số thứ nhất', '0941192193'),
  ('phone2-text', 'Số điện thoại thứ hai', '0768 9797 66'),
  ('phone2-link', 'Số trong đường dẫn gọi, số thứ hai', '0768979766'),
  ('office-short', 'Trụ sở, dòng ngắn trên thanh trên', '38 Cộng Hòa, P. Tân Sơn Nhất, TP.HCM'),
  ('office-full', 'Trụ sở, dòng đủ', '38 Cộng Hòa, Phường Tân Sơn Nhất, Thành phố Hồ Chí Minh'),
  ('warehouse-short', 'Kho, dòng ngắn', '38/6 đường Thiên Quang, xã Bà Điểm, TP.HCM'),
  ('warehouse-full', 'Kho, dòng đủ', '38/6 đường Thiên Quang, xã Bà Điểm, Thành phố Hồ Chí Minh'),
  ('hanoi-short', 'Hà Nội, dòng ngắn', '23 Kho Lăng, Sóc Sơn'),
  ('hanoi-full', 'Hà Nội, dòng đủ', 'Số 23 đường Kho Lăng, Sóc Sơn, Hà Nội')
on conflict (id) do nothing;
