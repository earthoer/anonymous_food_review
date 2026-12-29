-- ---------------------------------------------------------------------------
-- ร้านเด็ด — schema สำหรับ Supabase (Postgres)
--
-- วิธีใช้: เปิด Supabase dashboard > SQL Editor > วางไฟล์นี้ทั้งไฟล์ > Run
--
-- หลักการความปลอดภัย: เว็บเป็น static site ที่ใช้ anon public key ฝั่ง browser
-- ดังนั้นทุกอย่างคุมด้วย Row Level Security
--   * select  : เปิดให้ทุกคน (ข้อมูลรีวิวเป็นสาธารณะอยู่แล้ว)
--   * insert  : เปิดให้ทุกคน (รีวิว/เพิ่มร้านแบบไม่ระบุตัวตน)
--   * update  : ปิดสนิท — แก้ได้ทางเดียวคือผ่านฟังก์ชัน report_review()
--   * delete  : ปิดสนิท — ลบได้จาก dashboard เท่านั้น
-- ไม่มีคอลัมน์ไหนเก็บ IP, cookie, user id หรือข้อมูลที่ระบุตัวผู้รีวิวได้
-- ---------------------------------------------------------------------------

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- ตาราง
-- ---------------------------------------------------------------------------

create table if not exists public.restaurants (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  area text check (char_length(area) <= 60),
  description text check (char_length(description) <= 500),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  created_at timestamptz not null default now()
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text not null check (char_length(comment) between 1 and 1000),
  photo_url text check (char_length(photo_url) <= 500),
  report_count integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists reviews_restaurant_id_idx on public.reviews (restaurant_id);
create index if not exists reviews_created_at_idx on public.reviews (created_at desc);
create index if not exists restaurants_area_idx on public.restaurants (area);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.restaurants enable row level security;
alter table public.reviews enable row level security;

drop policy if exists "restaurants are readable by everyone" on public.restaurants;
create policy "restaurants are readable by everyone"
  on public.restaurants
  for select
  to anon, authenticated
  using (true);

drop policy if exists "anyone can add a restaurant" on public.restaurants;
create policy "anyone can add a restaurant"
  on public.restaurants
  for insert
  to anon, authenticated
  with check (
    char_length(name) between 1 and 80
    and lat between -90 and 90
    and lng between -180 and 180
  );

drop policy if exists "reviews are readable by everyone" on public.reviews;
create policy "reviews are readable by everyone"
  on public.reviews
  for select
  to anon, authenticated
  using (true);

drop policy if exists "anyone can add a review" on public.reviews;
create policy "anyone can add a review"
  on public.reviews
  for insert
  to anon, authenticated
  with check (
    rating between 1 and 5
    and char_length(comment) between 1 and 1000
    and report_count = 0
  );

-- ไม่มี policy สำหรับ update/delete = ทำไม่ได้เลยผ่าน anon key

-- ---------------------------------------------------------------------------
-- RPC: รีพอทรีวิว (เพิ่ม report_count ได้อย่างเดียว ห้ามแตะคอลัมน์อื่น)
-- ---------------------------------------------------------------------------

create or replace function public.report_review(review_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.reviews as r
     set report_count = r.report_count + 1
   where r.id = review_id;
$$;

revoke all on function public.report_review(uuid) from public;
grant execute on function public.report_review(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Storage: bucket ชื่อ review-photos (สร้างเป็น public bucket จาก dashboard ก่อน)
-- public bucket อ่านได้อยู่แล้ว ที่ต้องเพิ่มคือสิทธิ์อัปโหลดของคนนิรนาม
-- ---------------------------------------------------------------------------

drop policy if exists "anyone can upload review photos" on storage.objects;
create policy "anyone can upload review photos"
  on storage.objects
  for insert
  to anon, authenticated
  with check (bucket_id = 'review-photos');

drop policy if exists "review photos are readable by everyone" on storage.objects;
create policy "review photos are readable by everyone"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'review-photos');
