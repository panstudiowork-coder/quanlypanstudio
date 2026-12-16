-- =====================================================================
-- Quyền, khoá kỳ lương, và hàm tính bảng lương.
-- =====================================================================

alter table public.attendance       enable row level security;
alter table public.attendance       force  row level security;
alter table public.payroll_periods  enable row level security;
alter table public.payroll_periods  force  row level security;
alter table public.payroll_lines    enable row level security;
alter table public.payroll_lines    force  row level security;

grant select, insert, update, delete on public.attendance      to authenticated;
grant select, insert, update, delete on public.payroll_periods to authenticated;
grant select, insert, update, delete on public.payroll_lines   to authenticated;
revoke all on public.attendance      from anon;
revoke all on public.payroll_periods from anon;
revoke all on public.payroll_lines   from anon;

-- --- Chấm công ---------------------------------------------------------
create policy attendance_select on public.attendance
  for select to authenticated
  using (
    (select private.has_perm('attendance.view'))
    or staff_id = (select private.staff_id())
  );

create policy attendance_insert on public.attendance
  for insert to authenticated
  with check ((select private.has_perm('attendance.edit')));

create policy attendance_update on public.attendance
  for update to authenticated
  using ((select private.has_perm('attendance.edit')))
  with check ((select private.has_perm('attendance.edit')));

create policy attendance_delete on public.attendance
  for delete to authenticated
  using ((select private.has_perm('attendance.edit')));

-- --- Kỳ lương ----------------------------------------------------------
-- Ai cũng xem được kỳ nào đang mở, nhưng con số lương thì nằm ở
-- payroll_lines và chỉ thấy dòng của chính mình.
create policy payroll_periods_select on public.payroll_periods
  for select to authenticated using (true);

create policy payroll_periods_insert on public.payroll_periods
  for insert to authenticated
  with check ((select private.has_perm('payroll.edit')));

create policy payroll_periods_update on public.payroll_periods
  for update to authenticated
  using ((select private.has_perm('payroll.edit')) or (select private.has_perm('payroll.approve')))
  with check ((select private.has_perm('payroll.edit')) or (select private.has_perm('payroll.approve')));

create policy payroll_periods_delete on public.payroll_periods
  for delete to authenticated
  using ((select private.has_perm('payroll.edit')) and status = 'draft');

-- --- Dòng lương --------------------------------------------------------
create policy payroll_lines_select on public.payroll_lines
  for select to authenticated
  using (
    (select private.has_perm('payroll.view'))
    or staff_id = (select private.staff_id())
  );

create policy payroll_lines_insert on public.payroll_lines
  for insert to authenticated
  with check ((select private.has_perm('payroll.edit')));

create policy payroll_lines_update on public.payroll_lines
  for update to authenticated
  using ((select private.has_perm('payroll.edit')))
  with check ((select private.has_perm('payroll.edit')));

create policy payroll_lines_delete on public.payroll_lines
  for delete to authenticated
  using ((select private.has_perm('payroll.edit')));

-- --- Chốt kỳ: ai được đổi trạng thái -----------------------------------
create or replace function public.guard_payroll_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    return new;
  end if;

  if new.status is distinct from old.status
     and not (select private.has_perm('payroll.approve'))
  then
    raise exception 'Bạn không có quyền chốt hay mở lại kỳ lương.'
      using errcode = 'insufficient_privilege';
  end if;

  -- Ghi lại ai chốt, không để người dùng tự khai.
  if new.status <> 'draft' and old.status = 'draft' then
    new.approved_by := (select private.staff_id());
    new.approved_at := now();
  elsif new.status = 'draft' then
    new.approved_by := null;
    new.approved_at := null;
  end if;

  return new;
end;
$$;
revoke execute on function public.guard_payroll_status() from public, anon, authenticated;

create trigger payroll_periods_guard_status before update on public.payroll_periods
  for each row execute function public.guard_payroll_status();

-- Kỳ đã chốt thì số liệu đóng băng, kể cả với người có payroll.edit.
create or replace function public.guard_payroll_line_locked()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status public.payroll_status;
  v_period bigint;
begin
  -- Trong trigger DELETE thì biến new chưa được gán, đụng vào new.period_id
  -- là lỗi ngay, nên phải tách nhánh theo TG_OP chứ không coalesce được.
  if tg_op = 'DELETE' then
    v_period := old.period_id;
  else
    v_period := new.period_id;
  end if;

  if (select auth.uid()) is null then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;

  select status into v_status from public.payroll_periods where id = v_period;

  if v_status is distinct from 'draft' then
    raise exception 'Kỳ lương này đã chốt, không sửa được số liệu nữa.'
      using errcode = 'insufficient_privilege';
  end if;

  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$$;
revoke execute on function public.guard_payroll_line_locked() from public, anon, authenticated;

create trigger payroll_lines_guard_locked
  before insert or update or delete on public.payroll_lines
  for each row execute function public.guard_payroll_line_locked();

update public.roles
set permissions = permissions || array[
  'attendance.view','attendance.edit','payroll.view','payroll.edit'
]
where name = 'Quản lý' and not ('payroll.view' = any(permissions));
