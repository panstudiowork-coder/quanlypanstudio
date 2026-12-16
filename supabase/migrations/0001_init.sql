-- =====================================================================
-- Studio Manager — schema khởi tạo (Giai đoạn 1)
-- Tiền tệ: toàn bộ cột tiền dùng bigint, đơn vị ĐỒNG (VND không có phần lẻ).
-- Quy ước: tên bảng/cột viết thường, snake_case, số nhiều cho bảng.
-- =====================================================================

create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 1. Tổ chức: chi nhánh, bộ phận, nhóm quyền, cấp bậc, nhân viên
-- ---------------------------------------------------------------------

create table public.branches (
  id          bigint generated always as identity primary key,
  code        text not null unique,
  name        text not null,
  address     text,
  phone       text,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint branches_code_not_blank check (length(btrim(code)) > 0),
  constraint branches_name_not_blank check (length(btrim(name)) > 0)
);

create table public.departments (
  id          bigint generated always as identity primary key,
  name        text not null unique,
  description text,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Nhóm quyền. permissions là mảng mã quyền, ví dụ:
-- 'orders.view', 'orders.create', 'wallet.company.approve'
create table public.roles (
  id          bigint generated always as identity primary key,
  name        text not null unique,
  description text,
  permissions text[] not null default '{}',
  is_system   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Cấp bậc quyết định hệ số nhân hoa hồng
create table public.staff_levels (
  id                    bigint generated always as identity primary key,
  name                  text not null unique,
  commission_multiplier numeric(6,3) not null default 1.000,
  sort_order            smallint not null default 0,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  constraint staff_levels_multiplier_positive check (commission_multiplier >= 0)
);

create table public.staff (
  id            bigint generated always as identity primary key,
  user_id       uuid unique references auth.users (id) on delete set null,
  code          text not null unique,
  full_name     text not null,
  phone         text,
  email         text,
  branch_id     bigint references public.branches (id) on delete restrict,
  department_id bigint references public.departments (id) on delete set null,
  role_id       bigint references public.roles (id) on delete restrict,
  level_id      bigint references public.staff_levels (id) on delete set null,
  base_salary   bigint not null default 0,
  hired_on      date,
  is_owner      boolean not null default false,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint staff_base_salary_non_negative check (base_salary >= 0)
);

-- Index cho các cột dùng trong RLS và join
create index staff_user_id_idx    on public.staff (user_id);
create index staff_branch_id_idx  on public.staff (branch_id);
create index staff_role_id_idx    on public.staff (role_id);
create index staff_level_id_idx   on public.staff (level_id);
create index staff_department_idx on public.staff (department_id);

-- Cấu hình chung của studio (một dòng duy nhất)
create table public.studio_settings (
  id              boolean primary key default true,
  name            text not null default 'Studio',
  logo_url        text,
  tax_code        text,
  address         text,
  phone           text,
  email           text,
  order_prefix    text not null default 'DH',
  customer_prefix text not null default 'KH',
  expense_prefix  text not null default 'CP',
  updated_at      timestamptz not null default now(),
  constraint studio_settings_single_row check (id)
);

-- ---------------------------------------------------------------------
-- 2. Danh mục: sản phẩm, hạng mục, kênh, nguồn khách
-- ---------------------------------------------------------------------

create table public.product_groups (
  id         bigint generated always as identity primary key,
  name       text not null unique,
  sort_order smallint not null default 0,
  created_at timestamptz not null default now()
);

create table public.products (
  id              bigint generated always as identity primary key,
  code            text not null unique,
  name            text not null,
  group_id        bigint references public.product_groups (id) on delete set null,
  branch_id       bigint references public.branches (id) on delete set null,
  price           bigint not null default 0,
  commission_rate numeric(6,3) not null default 0,   -- phần trăm, ví dụ 5.000 = 5%
  vat_rate        numeric(5,2) not null default 0,
  pit_rate        numeric(5,2) not null default 0,
  track_stock     boolean not null default false,
  stock_qty       integer not null default 0,
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint products_price_non_negative      check (price >= 0),
  constraint products_commission_in_range     check (commission_rate between 0 and 100),
  constraint products_vat_in_range            check (vat_rate between 0 and 100),
  constraint products_pit_in_range            check (pit_rate between 0 and 100)
);

create index products_group_id_idx  on public.products (group_id);
create index products_branch_id_idx on public.products (branch_id);
create index products_active_idx    on public.products (is_active) where is_active;

-- Hạng mục đơn (Chụp studio, Chụp cưới, Kỷ yếu…)
create table public.order_categories (
  id         bigint generated always as identity primary key,
  name       text not null unique,
  sort_order smallint not null default 0,
  is_active  boolean not null default true
);

-- Kênh khách liên hệ (Facebook, Zalo, Walk-in…)
create table public.channels (
  id         bigint generated always as identity primary key,
  name       text not null unique,
  sort_order smallint not null default 0,
  is_active  boolean not null default true
);

-- Nguồn khách biết đến studio (Quảng cáo, Giới thiệu, Khách cũ…)
create table public.customer_sources (
  id          bigint generated always as identity primary key,
  name        text not null unique,
  sort_order  smallint not null default 0,
  is_returning boolean not null default false,  -- đánh dấu nguồn "Khách cũ"
  is_active   boolean not null default true
);

-- Chiến dịch marketing (tối giản cho Giai đoạn 1, đủ để đo ROAS)
create table public.campaigns (
  id         bigint generated always as identity primary key,
  name       text not null,
  channel_id bigint references public.channels (id) on delete set null,
  started_on date,
  ended_on   date,
  ad_spend   bigint not null default 0,
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  constraint campaigns_ad_spend_non_negative check (ad_spend >= 0),
  constraint campaigns_date_order check (ended_on is null or started_on is null or ended_on >= started_on)
);

-- ---------------------------------------------------------------------
-- 3. Khách hàng
-- ---------------------------------------------------------------------

create table public.customers (
  id          bigint generated always as identity primary key,
  code        text not null unique,
  full_name   text not null,
  phone       text,
  email       text,
  address     text,
  birthday    date,
  branch_id   bigint references public.branches (id) on delete set null,
  channel_id  bigint references public.channels (id) on delete set null,
  source_id   bigint references public.customer_sources (id) on delete set null,
  referrer_id bigint references public.customers (id) on delete set null,
  note        text,
  created_by  bigint references public.staff (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint customers_name_not_blank check (length(btrim(full_name)) > 0),
  constraint customers_not_own_referrer check (referrer_id is null or referrer_id <> id)
);

create index customers_branch_id_idx on public.customers (branch_id);
create index customers_phone_idx     on public.customers (phone) where phone is not null;
create index customers_created_at_idx on public.customers (created_at desc);
-- Tìm theo tên không dấu/không phân biệt hoa thường
create index customers_name_trgm_idx on public.customers using gin (full_name gin_trgm_ops);

-- ---------------------------------------------------------------------
-- 4. Đơn hàng
-- ---------------------------------------------------------------------

-- Trạng thái đơn cho phép tự định nghĩa thêm. is_final = trạng thái đóng đơn.
create table public.order_statuses (
  id         bigint generated always as identity primary key,
  code       text not null unique,
  name       text not null,
  color      text not null default '#64748b',
  sort_order smallint not null default 0,
  is_final   boolean not null default false,
  is_active  boolean not null default true
);

create table public.orders (
  id              bigint generated always as identity primary key,
  code            text not null unique,
  branch_id       bigint not null references public.branches (id) on delete restrict,
  customer_id     bigint not null references public.customers (id) on delete restrict,
  status_id       bigint not null references public.order_statuses (id) on delete restrict,
  category_id     bigint references public.order_categories (id) on delete set null,
  campaign_id     bigint references public.campaigns (id) on delete set null,
  channel_id      bigint references public.channels (id) on delete set null,
  source_id       bigint references public.customer_sources (id) on delete set null,
  referrer_id     bigint references public.customers (id) on delete set null,

  -- Các mốc thời gian hiển thị trên lịch
  shoot_at        timestamptz,
  select_at       timestamptz,
  edit_due_at     timestamptz,
  deliver_at      timestamptz,

  -- Tiền: total_amount và paid_amount do trigger tính lại, không ghi tay
  total_amount    bigint not null default 0,
  discount_amount bigint not null default 0,
  paid_amount     bigint not null default 0,

  is_locked       boolean not null default false,
  locked_at       timestamptz,
  locked_by       bigint references public.staff (id) on delete set null,

  note            text,
  created_by      bigint references public.staff (id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),

  constraint orders_total_non_negative    check (total_amount >= 0),
  constraint orders_discount_non_negative check (discount_amount >= 0),
  constraint orders_paid_non_negative     check (paid_amount >= 0),
  constraint orders_locked_consistent     check (is_locked = (locked_at is not null))
);

-- Còn lại phải thu. Cột sinh ra để lọc "Chưa thu" mà không phải tính lại.
alter table public.orders
  add column remaining_amount bigint
  generated always as (total_amount - discount_amount - paid_amount) stored;

create index orders_branch_id_idx    on public.orders (branch_id);
create index orders_customer_id_idx  on public.orders (customer_id);
create index orders_status_id_idx    on public.orders (status_id);
create index orders_campaign_id_idx  on public.orders (campaign_id);
create index orders_category_id_idx  on public.orders (category_id);
create index orders_channel_id_idx   on public.orders (channel_id);
create index orders_source_id_idx    on public.orders (source_id);
create index orders_referrer_id_idx  on public.orders (referrer_id);
create index orders_created_by_idx   on public.orders (created_by);
create index orders_shoot_at_idx     on public.orders (shoot_at desc nulls last);
create index orders_created_at_idx   on public.orders (created_at desc);
-- Index riêng cho màn hình công nợ: chỉ các đơn còn nợ
create index orders_unpaid_idx on public.orders (branch_id, shoot_at)
  where remaining_amount > 0;

-- Dòng sản phẩm trong đơn.
-- Các cột *_snapshot được "chụp" tại thời điểm lưu: đổi bảng giá hay tỷ lệ hoa
-- hồng về sau không làm sai lệch đơn cũ.
create table public.order_items (
  id                       bigint generated always as identity primary key,
  order_id                 bigint not null references public.orders (id) on delete cascade,
  product_id               bigint references public.products (id) on delete set null,
  product_code_snapshot    text,
  product_name_snapshot    text not null,
  qty                      integer not null default 1,
  unit_price               bigint not null default 0,
  discount                 bigint not null default 0,
  commission_rate_snapshot numeric(6,3) not null default 0,
  vat_rate_snapshot        numeric(5,2) not null default 0,
  sort_order               smallint not null default 0,
  created_at               timestamptz not null default now(),
  constraint order_items_qty_positive       check (qty > 0),
  constraint order_items_price_non_negative check (unit_price >= 0),
  constraint order_items_discount_in_range  check (discount >= 0 and discount <= qty * unit_price)
);

alter table public.order_items
  add column line_total bigint
  generated always as (qty * unit_price - discount) stored;

create index order_items_order_id_idx   on public.order_items (order_id);
create index order_items_product_id_idx on public.order_items (product_id);

-- Phân công nhân viên theo vai trò trong đơn
create type public.assignment_role as enum ('consult', 'shoot', 'edit');

create table public.order_assignments (
  id                        bigint generated always as identity primary key,
  order_id                  bigint not null references public.orders (id) on delete cascade,
  staff_id                  bigint not null references public.staff (id) on delete restrict,
  role_type                 public.assignment_role not null,
  level_multiplier_snapshot numeric(6,3) not null default 1.000,
  created_at                timestamptz not null default now(),
  unique (order_id, staff_id, role_type)
);

create index order_assignments_order_id_idx on public.order_assignments (order_id);
create index order_assignments_staff_id_idx on public.order_assignments (staff_id);

-- Thanh toán của khách cho đơn
create type public.payment_method as enum ('cash', 'transfer');
create type public.approval_status as enum ('pending', 'approved', 'rejected');

create table public.order_payments (
  id                bigint generated always as identity primary key,
  order_id          bigint not null references public.orders (id) on delete cascade,
  amount            bigint not null,
  method            public.payment_method not null default 'transfer',
  -- Nơi tiền chảy vào: ví cá nhân người thu (null) hoặc một ví cửa hàng
  wallet_account_id bigint,
  collected_by      bigint references public.staff (id) on delete set null,
  status            public.approval_status not null default 'approved',
  paid_at           timestamptz not null default now(),
  note              text,
  created_at        timestamptz not null default now(),
  constraint order_payments_amount_positive check (amount > 0)
);

create index order_payments_order_id_idx     on public.order_payments (order_id);
create index order_payments_collected_by_idx on public.order_payments (collected_by);
create index order_payments_wallet_idx       on public.order_payments (wallet_account_id);
create index order_payments_paid_at_idx      on public.order_payments (paid_at desc);

-- Nhật ký thay đổi đơn. action phân biệt màu trên giao diện lịch sử.
create type public.history_action as enum ('create', 'update', 'delete');

create table public.order_history (
  id          bigint generated always as identity primary key,
  order_id    bigint not null references public.orders (id) on delete cascade,
  action      public.history_action not null,
  entity      text not null,          -- 'order' | 'item' | 'payment' | 'status' | 'assignment'
  description text not null,
  actor_id    bigint references public.staff (id) on delete set null,
  created_at  timestamptz not null default now()
);

create index order_history_order_id_idx on public.order_history (order_id, created_at desc);

-- ---------------------------------------------------------------------
-- 5. Ví và chi phí
-- ---------------------------------------------------------------------

create type public.wallet_account_kind as enum ('bank', 'cash_box');

-- Ví cửa hàng: tài khoản ngân hàng hoặc két tiền mặt
create table public.wallet_accounts (
  id             bigint generated always as identity primary key,
  name           text not null,
  kind           public.wallet_account_kind not null,
  bank_name      text,
  account_no     text,
  account_holder text,
  branch_id      bigint references public.branches (id) on delete set null,
  is_active      boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  -- Tài khoản ngân hàng bắt buộc có số tài khoản; két tiền mặt thì không
  constraint wallet_accounts_bank_needs_number
    check (kind <> 'bank' or (account_no is not null and length(btrim(account_no)) > 0))
);

create index wallet_accounts_branch_id_idx on public.wallet_accounts (branch_id);

alter table public.order_payments
  add constraint order_payments_wallet_account_fkey
  foreign key (wallet_account_id) references public.wallet_accounts (id) on delete set null;

-- Giao dịch ví. Một bảng duy nhất cho mọi luồng tiền nội bộ.
--   staff -> staff          : chuyển nội bộ, người nhận duyệt
--   staff -> wallet_account : nộp quỹ, chủ studio duyệt
--   wallet_account -> staff : cửa hàng chi cho nhân viên
--   wallet_account -> null  : rút lợi nhuận ra khỏi hệ thống
--   null -> wallet_account  : nộp trực tiếp vào quỹ
create type public.wallet_tx_kind as enum (
  'staff_to_staff',
  'staff_to_account',
  'account_to_staff',
  'account_deposit',
  'profit_withdraw',
  'order_collection'
);

create table public.wallet_transactions (
  id               bigint generated always as identity primary key,
  kind             public.wallet_tx_kind not null,
  amount           bigint not null,

  from_staff_id    bigint references public.staff (id) on delete set null,
  to_staff_id      bigint references public.staff (id) on delete set null,
  from_account_id  bigint references public.wallet_accounts (id) on delete set null,
  to_account_id    bigint references public.wallet_accounts (id) on delete set null,

  -- source_fund: ví nguồn nào bị trừ (tiền mặt hay chuyển khoản)
  -- delivery_method: cách giao tiền thực tế, có thể khác source_fund
  source_fund      public.payment_method not null default 'cash',
  delivery_method  public.payment_method not null default 'cash',

  status           public.approval_status not null default 'pending',
  order_payment_id bigint references public.order_payments (id) on delete cascade,

  occurred_on      date not null default current_date,
  note             text,
  created_by       bigint references public.staff (id) on delete set null,
  approved_by      bigint references public.staff (id) on delete set null,
  approved_at      timestamptz,
  reject_reason    text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),

  constraint wallet_tx_amount_positive check (amount > 0),
  constraint wallet_tx_approved_consistent
    check ((status = 'approved') = (approved_at is not null)),
  constraint wallet_tx_reject_needs_reason
    check (status <> 'rejected' or (reject_reason is not null and length(btrim(reject_reason)) > 0)),
  -- Mỗi loại giao dịch phải có đúng hai đầu hợp lệ
  constraint wallet_tx_endpoints_valid check (
    case kind
      when 'staff_to_staff'   then from_staff_id is not null and to_staff_id   is not null and from_staff_id <> to_staff_id
      when 'staff_to_account' then from_staff_id is not null and to_account_id is not null
      when 'account_to_staff' then from_account_id is not null and to_staff_id is not null
      when 'account_deposit'  then to_account_id is not null
      when 'profit_withdraw'  then from_account_id is not null
      when 'order_collection' then order_payment_id is not null
    end
  )
);

create index wallet_tx_from_staff_idx   on public.wallet_transactions (from_staff_id);
create index wallet_tx_to_staff_idx     on public.wallet_transactions (to_staff_id);
create index wallet_tx_from_account_idx on public.wallet_transactions (from_account_id);
create index wallet_tx_to_account_idx   on public.wallet_transactions (to_account_id);
create index wallet_tx_order_payment_idx on public.wallet_transactions (order_payment_id);
create index wallet_tx_pending_idx on public.wallet_transactions (status, created_at desc)
  where status = 'pending';

-- Chi phí
create table public.expense_groups (
  id         bigint generated always as identity primary key,
  name       text not null unique,
  sort_order smallint not null default 0
);

create table public.expense_categories (
  id         bigint generated always as identity primary key,
  group_id   bigint references public.expense_groups (id) on delete set null,
  name       text not null,
  sort_order smallint not null default 0,
  unique (group_id, name)
);

create table public.expenses (
  id                bigint generated always as identity primary key,
  code              text not null unique,
  branch_id         bigint references public.branches (id) on delete set null,
  group_id          bigint references public.expense_groups (id) on delete set null,
  category_id       bigint references public.expense_categories (id) on delete set null,
  description       text not null,
  amount            bigint not null,
  source_fund       public.payment_method not null default 'cash',
  -- Chi từ ví cửa hàng (có wallet_account_id) hay từ ví cá nhân (staff_id)
  wallet_account_id bigint references public.wallet_accounts (id) on delete set null,
  staff_id          bigint references public.staff (id) on delete set null,
  status            public.approval_status not null default 'pending',
  spent_on          date not null default current_date,
  created_by        bigint references public.staff (id) on delete set null,
  approved_by       bigint references public.staff (id) on delete set null,
  approved_at       timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint expenses_amount_positive check (amount > 0),
  constraint expenses_approved_consistent check ((status = 'approved') = (approved_at is not null)),
  constraint expenses_has_one_source check (num_nonnulls(wallet_account_id, staff_id) = 1)
);

create index expenses_branch_id_idx  on public.expenses (branch_id);
create index expenses_category_idx   on public.expenses (category_id);
create index expenses_group_idx      on public.expenses (group_id);
create index expenses_staff_id_idx   on public.expenses (staff_id);
create index expenses_wallet_idx     on public.expenses (wallet_account_id);
create index expenses_spent_on_idx   on public.expenses (spent_on desc);

-- ---------------------------------------------------------------------
-- 6. Trigger: updated_at, sinh mã, tính lại tiền, khoá đơn
-- ---------------------------------------------------------------------

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'branches','departments','roles','staff_levels','staff','products',
    'customers','orders','wallet_accounts','wallet_transactions','expenses'
  ]
  loop
    execute format(
      'create trigger %I_touch_updated_at before update on public.%I
         for each row execute function public.touch_updated_at()',
      t, t
    );
  end loop;
end;
$$;

-- Sinh mã tự động -------------------------------------------------------

create sequence public.order_code_seq    start 1;
create sequence public.customer_code_seq start 1;
create sequence public.expense_code_seq  start 1;
create sequence public.staff_code_seq    start 1;

create or replace function public.assign_code()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_prefix text := tg_argv[0];
  v_seq    text := tg_argv[1];
  v_width  int  := tg_argv[2]::int;
begin
  if new.code is null or length(btrim(new.code)) = 0 then
    new.code := v_prefix || lpad(nextval(v_seq::regclass)::text, v_width, '0');
  end if;
  return new;
end;
$$;

create trigger orders_assign_code before insert on public.orders
  for each row execute function public.assign_code('DH', 'public.order_code_seq', '5');

create trigger customers_assign_code before insert on public.customers
  for each row execute function public.assign_code('KH', 'public.customer_code_seq', '5');

create trigger expenses_assign_code before insert on public.expenses
  for each row execute function public.assign_code('CP', 'public.expense_code_seq', '5');

create trigger staff_assign_code before insert on public.staff
  for each row execute function public.assign_code('NV', 'public.staff_code_seq', '3');

-- Tính lại tiền của đơn --------------------------------------------------
-- total_amount và paid_amount luôn do trigger ghi, không tin số client gửi lên.

create or replace function public.recalc_order_totals(p_order_id bigint)
returns void
language sql
set search_path = ''
as $$
  update public.orders o
  set total_amount = coalesce(
        (select sum(i.line_total) from public.order_items i where i.order_id = o.id), 0
      ),
      paid_amount = coalesce(
        (select sum(p.amount) from public.order_payments p
          where p.order_id = o.id and p.status = 'approved'), 0
      )
  where o.id = p_order_id;
$$;

create or replace function public.on_order_child_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform public.recalc_order_totals(coalesce(new.order_id, old.order_id));
  return coalesce(new, old);
end;
$$;

create trigger order_items_recalc
  after insert or update or delete on public.order_items
  for each row execute function public.on_order_child_change();

create trigger order_payments_recalc
  after insert or update or delete on public.order_payments
  for each row execute function public.on_order_child_change();

-- Khoá đơn ---------------------------------------------------------------
-- Đơn đã HOÀN TẤT bị khoá để bảo vệ số liệu hoa hồng đã chốt.
-- Chỉ chủ studio mới mở khoá được.

create or replace function public.guard_locked_order()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_is_owner boolean;
  v_order_locked boolean;
  v_order_id bigint := coalesce(new.order_id, old.order_id);
begin
  select coalesce(s.is_owner, false) into v_is_owner
  from public.staff s where s.user_id = (select auth.uid());

  if coalesce(v_is_owner, false) then
    return coalesce(new, old);
  end if;

  select o.is_locked into v_order_locked from public.orders o where o.id = v_order_id;

  if coalesce(v_order_locked, false) then
    raise exception 'Đơn hàng đã hoàn tất và bị khoá. Liên hệ chủ studio để mở khoá.'
      using errcode = 'check_violation';
  end if;

  return coalesce(new, old);
end;
$$;

create trigger order_items_guard_locked
  before insert or update or delete on public.order_items
  for each row execute function public.guard_locked_order();

create trigger order_payments_guard_locked
  before insert or update or delete on public.order_payments
  for each row execute function public.guard_locked_order();

create or replace function public.guard_locked_order_self()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_is_owner boolean;
begin
  select coalesce(s.is_owner, false) into v_is_owner
  from public.staff s where s.user_id = (select auth.uid());

  if coalesce(v_is_owner, false) then
    return new;
  end if;

  if old.is_locked then
    raise exception 'Đơn hàng đã hoàn tất và bị khoá. Liên hệ chủ studio để mở khoá.'
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

create trigger orders_guard_locked
  before update on public.orders
  for each row execute function public.guard_locked_order_self();

-- ---------------------------------------------------------------------
-- 7. RLS — hàm trợ giúp
-- Tất cả đều security definer + search_path rỗng, và tự kiểm tra auth.uid()
-- bên trong thân hàm. Dùng trong policy phải bọc (select ...) để Postgres
-- gọi một lần cho cả query thay vì gọi lại trên từng dòng.
-- ---------------------------------------------------------------------

create or replace function private.staff_id()
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select s.id from public.staff s
  where s.user_id = (select auth.uid()) and s.is_active
  limit 1
$$;

create or replace function private.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select s.is_owner from public.staff s
      where s.user_id = (select auth.uid()) and s.is_active limit 1),
    false
  )
$$;

create or replace function private.branch_id()
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select s.branch_id from public.staff s
  where s.user_id = (select auth.uid()) and s.is_active
  limit 1
$$;

create or replace function private.has_perm(p_perm text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select s.is_owner or p_perm = any(r.permissions)
       from public.staff s
       left join public.roles r on r.id = s.role_id
      where s.user_id = (select auth.uid()) and s.is_active
      limit 1),
    false
  )
$$;

-- Đúng khi bản ghi thuộc chi nhánh của người đang đăng nhập (chủ studio thấy hết)
create or replace function private.can_see_branch(p_branch_id bigint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select s.is_owner or p_branch_id is null or s.branch_id = p_branch_id
       from public.staff s
      where s.user_id = (select auth.uid()) and s.is_active
      limit 1),
    false
  )
$$;

revoke execute on function
  private.staff_id(), private.is_owner(), private.branch_id(),
  private.has_perm(text), private.can_see_branch(bigint)
from public, anon;

grant execute on function
  private.staff_id(), private.is_owner(), private.branch_id(),
  private.has_perm(text), private.can_see_branch(bigint)
to authenticated;

-- ---------------------------------------------------------------------
-- 8. RLS — bật trên mọi bảng
-- ---------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array[
    'branches','departments','roles','staff_levels','staff','studio_settings',
    'product_groups','products','order_categories','channels','customer_sources',
    'campaigns','customers','order_statuses','orders','order_items',
    'order_assignments','order_payments','order_history','wallet_accounts',
    'wallet_transactions','expense_groups','expense_categories','expenses'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
  end loop;
end;
$$;

-- Danh mục dùng chung: ai đăng nhập cũng đọc được, chỉ người có quyền mới sửa.
do $$
declare
  t text;
begin
  foreach t in array array[
    'branches','departments','staff_levels','product_groups','order_categories',
    'channels','customer_sources','order_statuses','expense_groups','expense_categories'
  ]
  loop
    execute format($f$
      create policy %1$I_select on public.%1$I
        for select to authenticated
        using ((select private.staff_id()) is not null)
    $f$, t);

    execute format($f$
      create policy %1$I_write on public.%1$I
        for all to authenticated
        using ((select private.has_perm('settings.edit')))
        with check ((select private.has_perm('settings.edit')))
    $f$, t);
  end loop;
end;
$$;

-- Cấu hình studio
create policy studio_settings_select on public.studio_settings
  for select to authenticated using ((select private.staff_id()) is not null);
create policy studio_settings_write on public.studio_settings
  for all to authenticated
  using ((select private.has_perm('settings.edit')))
  with check ((select private.has_perm('settings.edit')));

-- Nhóm quyền: chỉ chủ studio đụng được, tránh nhân viên tự nâng quyền
create policy roles_select on public.roles
  for select to authenticated using ((select private.staff_id()) is not null);
create policy roles_write on public.roles
  for all to authenticated
  using ((select private.is_owner()))
  with check ((select private.is_owner()));

-- Nhân viên: ai cũng xem được danh bạ cùng chi nhánh; sửa thì cần quyền.
-- Cột is_owner chỉ chủ studio mới đặt được (xem trigger bên dưới).
create policy staff_select on public.staff
  for select to authenticated
  using (
    (select private.is_owner())
    or user_id = (select auth.uid())
    or (select private.can_see_branch(branch_id))
  );
create policy staff_insert on public.staff
  for insert to authenticated
  with check ((select private.has_perm('staff.create')));
create policy staff_update on public.staff
  for update to authenticated
  using ((select private.has_perm('staff.edit')) or user_id = (select auth.uid()))
  with check ((select private.has_perm('staff.edit')) or user_id = (select auth.uid()));
create policy staff_delete on public.staff
  for delete to authenticated using ((select private.has_perm('staff.delete')));

-- Chặn tự phong chủ studio hoặc tự đổi nhóm quyền của mình
create or replace function public.guard_staff_privilege()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select private.is_owner()) then
    return new;
  end if;
  if new.is_owner is distinct from old.is_owner then
    raise exception 'Chỉ chủ studio mới đổi được quyền chủ studio.'
      using errcode = 'insufficient_privilege';
  end if;
  if new.role_id is distinct from old.role_id and not (select private.has_perm('staff.edit')) then
    raise exception 'Bạn không có quyền đổi nhóm quyền của nhân viên.'
      using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

create trigger staff_guard_privilege before update on public.staff
  for each row execute function public.guard_staff_privilege();

-- Sản phẩm
create policy products_select on public.products
  for select to authenticated using ((select private.staff_id()) is not null);
create policy products_insert on public.products
  for insert to authenticated with check ((select private.has_perm('products.create')));
create policy products_update on public.products
  for update to authenticated
  using ((select private.has_perm('products.edit')))
  with check ((select private.has_perm('products.edit')));
create policy products_delete on public.products
  for delete to authenticated using ((select private.has_perm('products.delete')));

-- Chiến dịch
create policy campaigns_select on public.campaigns
  for select to authenticated using ((select private.staff_id()) is not null);
create policy campaigns_write on public.campaigns
  for all to authenticated
  using ((select private.has_perm('campaigns.edit')))
  with check ((select private.has_perm('campaigns.edit')));

-- Khách hàng: giới hạn theo chi nhánh
create policy customers_select on public.customers
  for select to authenticated
  using ((select private.has_perm('customers.view')) and (select private.can_see_branch(branch_id)));
create policy customers_insert on public.customers
  for insert to authenticated
  with check ((select private.has_perm('customers.create')) and (select private.can_see_branch(branch_id)));
create policy customers_update on public.customers
  for update to authenticated
  using ((select private.has_perm('customers.edit')) and (select private.can_see_branch(branch_id)))
  with check ((select private.has_perm('customers.edit')) and (select private.can_see_branch(branch_id)));
create policy customers_delete on public.customers
  for delete to authenticated
  using ((select private.has_perm('customers.delete')) and (select private.can_see_branch(branch_id)));

-- Đơn hàng
create policy orders_select on public.orders
  for select to authenticated
  using ((select private.has_perm('orders.view')) and (select private.can_see_branch(branch_id)));
create policy orders_insert on public.orders
  for insert to authenticated
  with check ((select private.has_perm('orders.create')) and (select private.can_see_branch(branch_id)));
create policy orders_update on public.orders
  for update to authenticated
  using ((select private.has_perm('orders.edit')) and (select private.can_see_branch(branch_id)))
  with check ((select private.has_perm('orders.edit')) and (select private.can_see_branch(branch_id)));
create policy orders_delete on public.orders
  for delete to authenticated
  using ((select private.has_perm('orders.delete')) and (select private.can_see_branch(branch_id)));

-- Bảng con của đơn: quyền bám theo đơn cha
create or replace function private.can_read_order(p_order_id bigint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.orders o
    where o.id = p_order_id
      and (select private.has_perm('orders.view'))
      and (select private.can_see_branch(o.branch_id))
  )
$$;

create or replace function private.can_write_order(p_order_id bigint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.orders o
    where o.id = p_order_id
      and (select private.has_perm('orders.edit'))
      and (select private.can_see_branch(o.branch_id))
  )
$$;

revoke execute on function private.can_read_order(bigint), private.can_write_order(bigint) from public, anon;
grant execute on function private.can_read_order(bigint), private.can_write_order(bigint) to authenticated;

do $$
declare
  t text;
begin
  foreach t in array array['order_items','order_assignments'] loop
    execute format($f$
      create policy %1$I_select on public.%1$I
        for select to authenticated
        using ((select private.can_read_order(order_id)))
    $f$, t);
    execute format($f$
      create policy %1$I_write on public.%1$I
        for all to authenticated
        using ((select private.can_write_order(order_id)))
        with check ((select private.can_write_order(order_id)))
    $f$, t);
  end loop;
end;
$$;

-- Thanh toán đơn có quyền riêng, tách khỏi quyền sửa đơn
create policy order_payments_select on public.order_payments
  for select to authenticated using ((select private.can_read_order(order_id)));
create policy order_payments_insert on public.order_payments
  for insert to authenticated
  with check ((select private.has_perm('orders.payment.create')) and (select private.can_read_order(order_id)));
create policy order_payments_delete on public.order_payments
  for delete to authenticated
  using ((select private.has_perm('orders.payment.delete')) and (select private.can_read_order(order_id)));

-- Lịch sử đơn: đọc theo đơn, ghi do hệ thống/người có quyền sửa đơn
create policy order_history_select on public.order_history
  for select to authenticated using ((select private.can_read_order(order_id)));
create policy order_history_insert on public.order_history
  for insert to authenticated with check ((select private.can_read_order(order_id)));

-- Ví cửa hàng
create policy wallet_accounts_select on public.wallet_accounts
  for select to authenticated using ((select private.has_perm('wallet.company')));
create policy wallet_accounts_insert on public.wallet_accounts
  for insert to authenticated with check ((select private.has_perm('wallet.company.create')));
create policy wallet_accounts_update on public.wallet_accounts
  for update to authenticated
  using ((select private.has_perm('wallet.company.edit')))
  with check ((select private.has_perm('wallet.company.edit')));
create policy wallet_accounts_delete on public.wallet_accounts
  for delete to authenticated using ((select private.has_perm('wallet.company.delete')));

-- Giao dịch ví: nhân viên thấy giao dịch của chính mình; ai có quyền thống kê
-- hoặc quyền ví cửa hàng thì thấy rộng hơn.
create policy wallet_tx_select on public.wallet_transactions
  for select to authenticated
  using (
    (select private.has_perm('wallet.staff_wallets'))
    or (select private.has_perm('wallet.company'))
    or from_staff_id = (select private.staff_id())
    or to_staff_id   = (select private.staff_id())
  );

create policy wallet_tx_insert on public.wallet_transactions
  for insert to authenticated
  with check (
    case kind
      when 'staff_to_staff'   then (select private.has_perm('wallet')) and from_staff_id = (select private.staff_id())
      when 'staff_to_account' then (select private.has_perm('wallet')) and from_staff_id = (select private.staff_id())
      when 'account_to_staff' then (select private.has_perm('wallet.company.withdraw'))
      when 'account_deposit'  then (select private.has_perm('wallet.company.deposit'))
      when 'profit_withdraw'  then (select private.has_perm('wallet.company.profit_withdraw'))
      when 'order_collection' then (select private.has_perm('orders.payment.create'))
    end
  );

-- Sửa/xoá: người gửi chỉ đụng được khi còn "chờ duyệt"; chủ studio thì luôn được.
create policy wallet_tx_update on public.wallet_transactions
  for update to authenticated
  using (
    (select private.is_owner())
    or (select private.has_perm('wallet.company.edit'))
    or (status = 'pending' and from_staff_id = (select private.staff_id()))
    or (status = 'pending' and to_staff_id = (select private.staff_id())
        and (select private.has_perm('wallet.approve')))
  )
  with check (
    (select private.is_owner())
    or (select private.has_perm('wallet.company.edit'))
    or from_staff_id = (select private.staff_id())
    or to_staff_id   = (select private.staff_id())
  );

create policy wallet_tx_delete on public.wallet_transactions
  for delete to authenticated
  using (
    (select private.is_owner())
    or (select private.has_perm('wallet.company.delete'))
    or (status = 'pending' and from_staff_id = (select private.staff_id()))
  );

-- Không cho xoá lệnh thu từ đơn ở phía ví: phải xoá thanh toán bên đơn hàng,
-- bản ghi ví sẽ tự mất theo (on delete cascade).
create or replace function public.guard_order_collection_delete()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.kind = 'order_collection' then
    raise exception 'Không xoá được lệnh thu từ đơn ở đây. Hãy xoá khoản thanh toán trong đơn hàng.'
      using errcode = 'check_violation';
  end if;
  return old;
end;
$$;

create trigger wallet_tx_guard_order_collection
  before delete on public.wallet_transactions
  for each row
  when (old.order_payment_id is not null)
  execute function public.guard_order_collection_delete();

-- Chi phí
create policy expenses_select on public.expenses
  for select to authenticated
  using (
    ((select private.has_perm('expenses.view')) and (select private.can_see_branch(branch_id)))
    or staff_id = (select private.staff_id())
    or created_by = (select private.staff_id())
  );
create policy expenses_insert on public.expenses
  for insert to authenticated
  with check ((select private.has_perm('expenses.create')) and (select private.can_see_branch(branch_id)));
create policy expenses_update on public.expenses
  for update to authenticated
  using (
    (select private.has_perm('expenses.approve'))
    or ((select private.has_perm('expenses.edit')) and status = 'pending'
        and created_by = (select private.staff_id()))
  )
  with check (
    (select private.has_perm('expenses.approve'))
    or (select private.has_perm('expenses.edit'))
  );
create policy expenses_delete on public.expenses
  for delete to authenticated
  using (
    (select private.has_perm('expenses.delete'))
    or (status = 'pending' and created_by = (select private.staff_id()))
  );

-- ---------------------------------------------------------------------
-- 9. View phục vụ màn hình
-- ---------------------------------------------------------------------

-- Lịch làm việc suy ra thẳng từ các mốc của đơn, không lưu trùng dữ liệu
-- nên không bao giờ lệch với đơn hàng.
create view public.calendar_events
with (security_invoker = true)
as
  select o.id as order_id, o.code, o.branch_id, c.full_name as customer_name,
         'shoot'::text as kind, 'Chụp ảnh'::text as kind_label, o.shoot_at as starts_at
    from public.orders o join public.customers c on c.id = o.customer_id
   where o.shoot_at is not null
  union all
  select o.id, o.code, o.branch_id, c.full_name,
         'select', 'Khách chọn ảnh', o.select_at
    from public.orders o join public.customers c on c.id = o.customer_id
   where o.select_at is not null
  union all
  select o.id, o.code, o.branch_id, c.full_name,
         'edit', 'Hạn chỉnh sửa', o.edit_due_at
    from public.orders o join public.customers c on c.id = o.customer_id
   where o.edit_due_at is not null
  union all
  select o.id, o.code, o.branch_id, c.full_name,
         'deliver', 'Giao ảnh', o.deliver_at
    from public.orders o join public.customers c on c.id = o.customer_id
   where o.deliver_at is not null;

-- Số dư ví cửa hàng, tách tiền mặt / chuyển khoản.
-- Chỉ tính giao dịch đã duyệt.
create view public.wallet_account_balances
with (security_invoker = true)
as
select
  a.id as account_id,
  a.name,
  a.kind,
  a.branch_id,
  coalesce(sum(case when t.delivery_method = 'cash'     then t.signed else 0 end), 0) as cash_balance,
  coalesce(sum(case when t.delivery_method = 'transfer' then t.signed else 0 end), 0) as transfer_balance,
  coalesce(sum(t.signed), 0) as balance
from public.wallet_accounts a
left join lateral (
  select w.delivery_method,
         case when w.to_account_id = a.id then w.amount else -w.amount end as signed
  from public.wallet_transactions w
  where w.status = 'approved'
    and (w.to_account_id = a.id or w.from_account_id = a.id)
) t on true
group by a.id, a.name, a.kind, a.branch_id;

-- Số dư ví từng nhân viên
create view public.staff_wallet_balances
with (security_invoker = true)
as
select
  s.id as staff_id,
  s.code,
  s.full_name,
  coalesce(sum(case when t.delivery_method = 'cash'     then t.signed else 0 end), 0) as cash_balance,
  coalesce(sum(case when t.delivery_method = 'transfer' then t.signed else 0 end), 0) as transfer_balance,
  coalesce(sum(t.signed), 0) as balance
from public.staff s
left join lateral (
  select w.delivery_method,
         case when w.to_staff_id = s.id then w.amount else -w.amount end as signed
  from public.wallet_transactions w
  where w.status = 'approved'
    and (w.to_staff_id = s.id or w.from_staff_id = s.id)
) t on true
group by s.id, s.code, s.full_name;

grant select on public.calendar_events, public.wallet_account_balances, public.staff_wallet_balances to authenticated;
