-- =====================================================================
-- Album giao ảnh và đánh giá của khách sau khi nhận ảnh.
--
-- Ảnh gốc không lưu trong hệ thống này: dung lượng ảnh cưới quá lớn so
-- với chi phí lưu trữ. Album ở đây là bản ghi việc giao: tên album, link
-- ngoài (Drive, Fshare…), mã truy cập, số ảnh, ngày giao và hạn tải.
-- =====================================================================

create type public.album_kind as enum ('online', 'print');

create sequence public.album_code_seq start 1;

create table public.albums (
  id           bigint generated always as identity primary key,
  code         text not null unique,
  order_id     bigint not null references public.orders (id) on delete cascade,
  name         text not null,
  kind         public.album_kind not null default 'online',
  link         text,
  access_code  text,
  photo_count  integer,
  delivered_at timestamptz,
  expires_on   date,
  note         text,
  created_by   bigint references public.staff (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint albums_name_not_blank  check (length(btrim(name)) > 0),
  constraint albums_photo_count_sane check (photo_count is null or photo_count >= 0),
  -- Album in không có link tải, album online thì giao là phải có link.
  constraint albums_online_needs_link check (
    kind <> 'online' or delivered_at is null or length(btrim(coalesce(link, ''))) > 0
  )
);

create index albums_order_idx on public.albums (order_id);

create trigger albums_assign_code before insert on public.albums
  for each row execute function public.assign_code('AL', 'public.album_code_seq', '5');
create trigger albums_touch_updated_at before update on public.albums
  for each row execute function public.touch_updated_at();

create table public.order_reviews (
  id          bigint generated always as identity primary key,
  order_id    bigint not null unique references public.orders (id) on delete cascade,
  rating      smallint not null,
  comment     text,
  reviewed_on date not null default current_date,
  created_by  bigint references public.staff (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint order_reviews_rating_range check (rating between 1 and 5)
);

create trigger order_reviews_touch_updated_at before update on public.order_reviews
  for each row execute function public.touch_updated_at();

-- --- Quyền: bám theo đơn cha, giống order_items và order_assignments ---
alter table public.albums        enable row level security;
alter table public.albums        force  row level security;
alter table public.order_reviews enable row level security;
alter table public.order_reviews force  row level security;

grant select, insert, update, delete on public.albums        to authenticated;
grant select, insert, update, delete on public.order_reviews to authenticated;
grant usage, select on sequence public.album_code_seq to authenticated;
revoke all on public.albums        from anon;
revoke all on public.order_reviews from anon;

create policy albums_select on public.albums
  for select to authenticated using ((select private.can_read_order(order_id)));
create policy albums_insert on public.albums
  for insert to authenticated with check ((select private.can_write_order(order_id)));
create policy albums_update on public.albums
  for update to authenticated
  using ((select private.can_write_order(order_id)))
  with check ((select private.can_write_order(order_id)));
create policy albums_delete on public.albums
  for delete to authenticated using ((select private.can_write_order(order_id)));

create policy order_reviews_select on public.order_reviews
  for select to authenticated using ((select private.can_read_order(order_id)));
create policy order_reviews_insert on public.order_reviews
  for insert to authenticated with check ((select private.can_write_order(order_id)));
create policy order_reviews_update on public.order_reviews
  for update to authenticated
  using ((select private.can_write_order(order_id)))
  with check ((select private.can_write_order(order_id)));
create policy order_reviews_delete on public.order_reviews
  for delete to authenticated using ((select private.can_write_order(order_id)));
