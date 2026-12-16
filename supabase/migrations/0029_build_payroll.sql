-- =====================================================================
-- Tính lại toàn bộ bảng lương của một kỳ.
--
-- Chạy bằng quyền chủ sở hữu vì phải đọc công và đơn của mọi người, nên
-- tự kiểm tra quyền ngay trong thân hàm và không cấp execute cho ai ngoài
-- tầng ứng dụng.
-- =====================================================================

create or replace function public.build_payroll(p_period_id bigint)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_month  date;
  v_status public.payroll_status;
  v_from   timestamptz;
  v_to     timestamptz;
  v_count  integer;
begin
  if (select auth.uid()) is null then
    raise exception 'Hàm này chỉ chạy từ phiên đăng nhập của nhân viên.'
      using errcode = 'insufficient_privilege';
  end if;

  if not (select private.has_perm('payroll.edit')) then
    raise exception 'Bạn không có quyền tính bảng lương.'
      using errcode = 'insufficient_privilege';
  end if;

  select period_month, status into v_month, v_status
  from public.payroll_periods where id = p_period_id;

  if v_month is null then
    raise exception 'Không tìm thấy kỳ lương này.';
  end if;

  if v_status is distinct from 'draft' then
    raise exception 'Kỳ lương đã chốt, muốn tính lại thì phải mở lại kỳ trước.'
      using errcode = 'insufficient_privilege';
  end if;

  -- Ranh giới tháng phải tính theo giờ Việt Nam, không theo múi giờ của
  -- máy chủ: đơn giao lúc 23 giờ ngày cuối tháng phải thuộc tháng đó.
  v_from := (v_month::timestamp at time zone 'Asia/Ho_Chi_Minh');
  v_to   := ((v_month + interval '1 month')::timestamp at time zone 'Asia/Ho_Chi_Minh');

  delete from public.payroll_lines where period_id = p_period_id;

  insert into public.payroll_lines (
    period_id, staff_id, base_salary, standard_days, work_days,
    salary_amount, commission
  )
  select
    p_period_id,
    s.id,
    s.base_salary,
    26,
    coalesce(att.days, 0),
    -- Làm đủ công trở lên thì hưởng nguyên lương, không nhân vượt lên.
    round(s.base_salary * least(coalesce(att.days, 0), 26) / 26.0),
    coalesce(com.amount, 0)
  from public.staff s
  left join lateral (
    select sum(
             case a.status
               when 'present'  then 1
               when 'half_day' then 0.5
               else 0
             end
           ) as days
    from public.attendance a
    where a.staff_id  = s.id
      and a.work_date >= v_month
      and a.work_date <  (v_month + interval '1 month')::date
  ) att on true
  left join lateral (
    select sum(round(base.amount * oa.level_multiplier_snapshot)) as amount
    from public.order_assignments oa
    join public.orders o         on o.id  = oa.order_id
    join public.order_statuses st on st.id = o.status_id
    cross join lateral (
      select coalesce(sum(i.line_total * i.commission_rate_snapshot / 100.0), 0) as amount
      from public.order_items i
      where i.order_id = o.id
    ) base
    where oa.staff_id    = s.id
      and st.code        in ('delivered', 'done')
      and o.deliver_at  >= v_from
      and o.deliver_at  <  v_to
  ) com on true
  where s.is_active;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke execute on function public.build_payroll(bigint) from public, anon;
grant  execute on function public.build_payroll(bigint) to authenticated;
