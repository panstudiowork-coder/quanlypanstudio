-- =====================================================================
-- Chấm công và bảng lương.
--
-- Hoa hồng không lưu riêng: nó tính lại từ ảnh chụp tỷ lệ đã đóng băng
-- trên từng dòng hàng (order_items.commission_rate_snapshot) nhân hệ số
-- cấp bậc đã đóng băng lúc phân công (level_multiplier_snapshot). Nhờ vậy
-- sau này có sửa bảng giá hay cấp bậc thì lương tháng cũ vẫn không đổi.
--
-- Mốc tính: đơn có ngày giao ảnh (deliver_at) rơi vào tháng đó và đã ở
-- trạng thái "Đã giao ảnh" hoặc "Hoàn tất". Đơn chưa có ngày giao thì
-- chưa tính cho ai.
-- =====================================================================

create type public.attendance_status as enum ('present', 'absent', 'leave', 'half_day');

create table public.attendance (
  id         bigint generated always as identity primary key,
  staff_id   bigint not null references public.staff (id) on delete cascade,
  work_date  date not null,
  status     public.attendance_status not null default 'present',
  check_in   time,
  check_out  time,
  note       text,
  created_by bigint references public.staff (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (staff_id, work_date),
  constraint attendance_times_ordered check (
    check_in is null or check_out is null or check_out >= check_in
  )
);

create index attendance_date_idx on public.attendance (work_date);

create trigger attendance_touch_updated_at before update on public.attendance
  for each row execute function public.touch_updated_at();

create type public.payroll_status as enum ('draft', 'approved', 'paid');

create table public.payroll_periods (
  id           bigint generated always as identity primary key,
  period_month date not null unique,
  status       public.payroll_status not null default 'draft',
  note         text,
  created_by   bigint references public.staff (id) on delete set null,
  approved_by  bigint references public.staff (id) on delete set null,
  approved_at  timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  -- Luôn là ngày mùng 1, để một tháng chỉ có đúng một kỳ lương.
  constraint payroll_period_is_month_start check (period_month = date_trunc('month', period_month)::date),
  constraint payroll_approved_consistent check ((status = 'draft') = (approved_at is null))
);

create trigger payroll_periods_touch_updated_at before update on public.payroll_periods
  for each row execute function public.touch_updated_at();

create table public.payroll_lines (
  id             bigint generated always as identity primary key,
  period_id      bigint not null references public.payroll_periods (id) on delete cascade,
  staff_id       bigint not null references public.staff (id) on delete restrict,
  base_salary    bigint not null default 0,
  standard_days  numeric(5,1) not null default 26,
  work_days      numeric(5,1) not null default 0,
  salary_amount  bigint not null default 0,
  commission     bigint not null default 0,
  allowance      bigint not null default 0,
  deduction      bigint not null default 0,
  note           text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (period_id, staff_id),
  constraint payroll_lines_non_negative check (
    base_salary >= 0 and salary_amount >= 0 and commission >= 0
    and allowance >= 0 and deduction >= 0 and work_days >= 0 and standard_days > 0
  )
);

alter table public.payroll_lines
  add column net_amount bigint
  generated always as (salary_amount + commission + allowance - deduction) stored;

create index payroll_lines_staff_idx on public.payroll_lines (staff_id);

create trigger payroll_lines_touch_updated_at before update on public.payroll_lines
  for each row execute function public.touch_updated_at();
