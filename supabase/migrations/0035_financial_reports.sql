-- Báo cáo tài chính: kỳ, doanh thu, chi phí, quỹ tiền, công nợ
-- Kế toán nhập tay, hệ thống tự đối chiếu chéo.

-------------------------------------------------------------------------------
-- 1. Kỳ báo cáo
-------------------------------------------------------------------------------
create table public.fin_periods (
  id          bigint generated always as identity primary key,
  month       smallint not null check (month between 1 and 12),
  year        smallint not null check (year between 2020 and 2099),
  status      text not null default 'open' check (status in ('open','locked')),
  locked_at   timestamptz,
  locked_by   bigint references public.staff(id),
  notes       text,
  created_at  timestamptz not null default now(),
  unique (year, month)
);

-------------------------------------------------------------------------------
-- 2. Doanh thu theo loại dịch vụ + kênh thu
-------------------------------------------------------------------------------
create type public.fin_revenue_channel as enum (
  'cash', 'internal', 'transfer_invoice', 'transfer_no_invoice', 'staff_debt'
);

create table public.fin_revenue_entries (
  id              bigint generated always as identity primary key,
  period_id       bigint not null references public.fin_periods(id) on delete cascade,
  service_type    text not null,
  channel         public.fin_revenue_channel not null,
  amount          bigint not null default 0,
  created_at      timestamptz not null default now(),
  unique (period_id, service_type, channel)
);

-------------------------------------------------------------------------------
-- 3. Chi phí
-------------------------------------------------------------------------------
create type public.fin_expense_group as enum (
  'salary_staff', 'salary_freelancer', 'fixed', 'variable', 'investment', 'repair'
);

create table public.fin_expense_entries (
  id              bigint generated always as identity primary key,
  period_id       bigint not null references public.fin_periods(id) on delete cascade,
  expense_group   public.fin_expense_group not null,
  seq             smallint not null default 1,
  description     text not null,
  amount          bigint not null default 0,
  staff_name      text,
  staff_role      text,
  notes           text,
  created_at      timestamptz not null default now()
);

-------------------------------------------------------------------------------
-- 4. Quỹ tiền (3 tài khoản)
-------------------------------------------------------------------------------
create type public.fin_account_type as enum ('cash', 'bank_868', 'bank_979');

create table public.fin_cash_accounts (
  id              bigint generated always as identity primary key,
  period_id       bigint not null references public.fin_periods(id) on delete cascade,
  account_type    public.fin_account_type not null,
  opening_balance bigint not null default 0,
  total_in        bigint not null default 0,
  total_out       bigint not null default 0,
  closing_balance bigint not null generated always as (opening_balance + total_in - total_out) stored,
  actual_balance  bigint,
  notes           text,
  unique (period_id, account_type)
);

-------------------------------------------------------------------------------
-- 5. Công nợ phải thu (khách hàng)
-------------------------------------------------------------------------------
create table public.fin_receivables (
  id              bigint generated always as identity primary key,
  period_id       bigint not null references public.fin_periods(id) on delete cascade,
  seq             smallint not null default 1,
  customer_name   text not null,
  description     text,
  total_debt      bigint not null default 0,
  total_paid      bigint not null default 0,
  balance         bigint not null generated always as (total_debt - total_paid) stored,
  notes           text,
  created_at      timestamptz not null default now()
);

-------------------------------------------------------------------------------
-- 6. Công nợ nhà cung cấp
-------------------------------------------------------------------------------
create type public.fin_supplier_category as enum (
  'repair', 'printing', 'fixed_cost'
);

create table public.fin_payables (
  id              bigint generated always as identity primary key,
  period_id       bigint not null references public.fin_periods(id) on delete cascade,
  category        public.fin_supplier_category not null,
  supplier_name   text not null,
  description     text,
  phone           text,
  amount          bigint not null default 0,
  notes           text,
  created_at      timestamptz not null default now()
);

-------------------------------------------------------------------------------
-- 7. Loại dịch vụ doanh thu (seed)
-------------------------------------------------------------------------------
create table public.fin_service_types (
  id    bigint generated always as identity primary key,
  name  text not null unique,
  seq   smallint not null default 0
);

insert into public.fin_service_types (name, seq) values
  ('Chụp Baby', 1),
  ('Chụp gia đình', 2),
  ('Chụp beauty', 3),
  ('Chụp Thời trang', 4),
  ('Chụp Kỷ yếu', 5),
  ('Chụp cưới', 6),
  ('Chụp photobooth', 7),
  ('Chụp/Quay sự kiện', 8),
  ('In ảnh dv', 9),
  ('Khác: thuê đồ, khác....', 10);

-------------------------------------------------------------------------------
-- 8. RLS
-------------------------------------------------------------------------------
alter table public.fin_periods enable row level security;
alter table public.fin_revenue_entries enable row level security;
alter table public.fin_expense_entries enable row level security;
alter table public.fin_cash_accounts enable row level security;
alter table public.fin_receivables enable row level security;
alter table public.fin_payables enable row level security;
alter table public.fin_service_types enable row level security;

-- Chỉ chủ studio và kế toán (có quyền finance.view) xem được
create policy fin_periods_select on public.fin_periods
  for select using (
    exists (
      select 1 from public.staff s
      join public.roles r on r.id = s.role_id
      where s.user_id = auth.uid()
        and (s.is_owner or 'finance.view' = any(r.permissions))
    )
  );

create policy fin_periods_insert on public.fin_periods
  for insert with check (
    exists (
      select 1 from public.staff s
      join public.roles r on r.id = s.role_id
      where s.user_id = auth.uid()
        and (s.is_owner or 'finance.edit' = any(r.permissions))
    )
  );

create policy fin_periods_update on public.fin_periods
  for update using (
    exists (
      select 1 from public.staff s
      join public.roles r on r.id = s.role_id
      where s.user_id = auth.uid()
        and (s.is_owner or 'finance.edit' = any(r.permissions))
    )
  ) with check (
    exists (
      select 1 from public.staff s
      join public.roles r on r.id = s.role_id
      where s.user_id = auth.uid()
        and (s.is_owner or 'finance.edit' = any(r.permissions))
    )
  );

-- Áp policy tương tự cho các bảng con (thừa hưởng qua period_id)
do $$
declare
  tbl text;
begin
  for tbl in select unnest(array[
    'fin_revenue_entries', 'fin_expense_entries', 'fin_cash_accounts',
    'fin_receivables', 'fin_payables'
  ]) loop
    execute format(
      'create policy %1$s_select on public.%1$s for select using (
        exists (
          select 1 from public.staff s
          join public.roles r on r.id = s.role_id
          where s.user_id = auth.uid()
            and (s.is_owner or ''finance.view'' = any(r.permissions))
        )
      )', tbl
    );
    execute format(
      'create policy %1$s_all on public.%1$s for all using (
        exists (
          select 1 from public.staff s
          join public.roles r on r.id = s.role_id
          where s.user_id = auth.uid()
            and (s.is_owner or ''finance.edit'' = any(r.permissions))
        )
      ) with check (
        exists (
          select 1 from public.staff s
          join public.roles r on r.id = s.role_id
          where s.user_id = auth.uid()
            and (s.is_owner or ''finance.edit'' = any(r.permissions))
        )
      )', tbl
    );
  end loop;
end $$;

create policy fin_service_types_select on public.fin_service_types
  for select using (true);

-------------------------------------------------------------------------------
-- 9. Grants
-------------------------------------------------------------------------------
grant select on public.fin_periods to authenticated;
grant insert, update on public.fin_periods to authenticated;
grant select, insert, update, delete on public.fin_revenue_entries to authenticated;
grant select, insert, update, delete on public.fin_expense_entries to authenticated;
grant select, insert, update, delete on public.fin_cash_accounts to authenticated;
grant select, insert, update, delete on public.fin_receivables to authenticated;
grant select, insert, update, delete on public.fin_payables to authenticated;
grant select on public.fin_service_types to authenticated;

-------------------------------------------------------------------------------
-- 10. Thêm quyền finance vào hệ thống
-------------------------------------------------------------------------------
-- Thêm quyền finance.view và finance.edit cho chủ studio (tự động qua is_owner)
-- Kế toán cần được cấp quyền này trong vai trò của họ
