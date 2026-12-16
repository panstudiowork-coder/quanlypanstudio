-- =====================================================================
-- Trang phục cho thuê: áo cưới, vest, áo dài, phụ kiện.
--
-- Không đặt cột "trạng thái" trên từng bộ đồ. Trạng thái đó sẽ là nguồn sự
-- thật thứ hai bên cạnh bảng lượt thuê, và hai nguồn sẽ lệch nhau ngay lần
-- đầu ai đó quên bấm trả đồ. Bộ nào đang bận suy ra từ lượt thuê.
-- =====================================================================

create extension if not exists btree_gist with schema extensions;

create table public.wardrobe_categories (
  id         bigint generated always as identity primary key,
  name       text not null unique,
  sort_order smallint not null default 0
);

create sequence public.wardrobe_code_seq start 1;

create table public.wardrobe_items (
  id           bigint generated always as identity primary key,
  code         text not null unique,
  name         text not null,
  category_id  bigint references public.wardrobe_categories (id) on delete set null,
  branch_id    bigint references public.branches (id) on delete set null,
  size         text,
  color        text,
  buy_price    bigint not null default 0,
  rental_price bigint not null default 0,
  is_active    boolean not null default true,
  note         text,
  created_by   bigint references public.staff (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint wardrobe_items_name_not_blank check (length(btrim(name)) > 0),
  constraint wardrobe_items_buy_price_non_negative check (buy_price >= 0),
  constraint wardrobe_items_rental_price_non_negative check (rental_price >= 0)
);

create table public.wardrobe_rentals (
  id          bigint generated always as identity primary key,
  item_id     bigint not null references public.wardrobe_items (id) on delete restrict,
  order_id    bigint references public.orders (id) on delete set null,
  customer_id bigint references public.customers (id) on delete set null,
  taken_on    date not null,
  due_on      date not null,
  returned_on date,
  fee         bigint not null default 0,
  deposit     bigint not null default 0,
  note        text,
  created_by  bigint references public.staff (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint wardrobe_rentals_dates_ordered check (due_on >= taken_on),
  constraint wardrobe_rentals_return_after_take
    check (returned_on is null or returned_on >= taken_on),
  constraint wardrobe_rentals_fee_non_negative check (fee >= 0 and deposit >= 0)
);

-- Cùng một bộ đồ không được bận hai lần chồng ngày nhau.
--
-- Dùng ràng buộc loại trừ chứ không dùng trigger: trigger đọc rồi mới ghi,
-- hai người đặt cùng lúc sẽ cùng đọc thấy trống rồi cùng ghi vào. Ràng buộc
-- này do chỉ mục giữ nên không có khe hở đó.
--
-- Khoảng bận tính tới ngày trả thật nếu đã trả, vì trả sớm thì bộ đồ rảnh
-- lại ngay chứ không phải chờ hết hạn.
set local search_path = public, extensions;
alter table public.wardrobe_rentals
  add constraint wardrobe_rentals_no_overlap
  exclude using gist (
    item_id with =,
    daterange(taken_on, coalesce(returned_on, due_on), '[]') with &&
  );
reset search_path;

create index wardrobe_items_category_idx on public.wardrobe_items (category_id);
create index wardrobe_items_branch_idx   on public.wardrobe_items (branch_id);
create index wardrobe_rentals_item_idx   on public.wardrobe_rentals (item_id);
create index wardrobe_rentals_order_idx  on public.wardrobe_rentals (order_id);
create index wardrobe_rentals_due_idx    on public.wardrobe_rentals (due_on);

create trigger wardrobe_items_assign_code before insert on public.wardrobe_items
  for each row execute function public.assign_code('TP', 'public.wardrobe_code_seq', '4');

create trigger wardrobe_items_touch_updated_at before update on public.wardrobe_items
  for each row execute function public.touch_updated_at();
create trigger wardrobe_rentals_touch_updated_at before update on public.wardrobe_rentals
  for each row execute function public.touch_updated_at();
