-- =====================================================================
-- Chặn quỹ chi ra nhiều hơn số đang có.
--
-- 0016 mới canh ví nhân viên. Chiều ngược lại vẫn hở: "Quỹ chi cho nhân
-- viên" và "Rút lợi nhuận" đều rút từ quỹ mà không ai kiểm, nên két có thể
-- xuống âm y như ví đã từng.
--
-- Giữ nguyên quy tắc đã dùng cho ví: kiểm theo từng hình thức, và trừ các
-- khoản đang chờ duyệt lúc TẠO nhưng không trừ lúc DUYỆT. Lý do đầy đủ ghi
-- ở 0016.
-- =====================================================================

create or replace function public.guard_staff_wallet_balance()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_balance     bigint;
  v_pending_out bigint;
  v_available   bigint;
  v_name        text;
  v_method      text;
begin
  if new.status = 'rejected' then
    return new;
  end if;

  if tg_op = 'UPDATE'
     and new.status = old.status
     and new.amount = old.amount
     and new.delivery_method = old.delivery_method
  then
    return new;
  end if;

  v_method := case when new.delivery_method = 'cash'
                   then 'tiền mặt' else 'chuyển khoản' end;

  -- ---------- Ví nhân viên ----------
  if new.from_staff_id is not null then
    select coalesce(sum(
             case
               when w.to_staff_id   = new.from_staff_id then  w.amount
               when w.from_staff_id = new.from_staff_id then -w.amount
               else 0
             end), 0)
      into v_balance
      from public.wallet_transactions w
     where w.status = 'approved'
       and w.delivery_method = new.delivery_method
       and (w.to_staff_id = new.from_staff_id or w.from_staff_id = new.from_staff_id)
       and w.id is distinct from new.id;

    if tg_op = 'INSERT' then
      select coalesce(sum(w.amount), 0)
        into v_pending_out
        from public.wallet_transactions w
       where w.status = 'pending'
         and w.from_staff_id = new.from_staff_id
         and w.delivery_method = new.delivery_method
         and w.id is distinct from new.id;
    else
      v_pending_out := 0;
    end if;

    v_available := v_balance - v_pending_out;

    if new.amount > v_available then
      raise exception 'Ví chỉ còn % ở hình thức %, không chuyển đi % được.',
        replace(to_char(v_available, 'FM999,999,999,999'), ',', '.') || 'đ',
        v_method,
        replace(to_char(new.amount,  'FM999,999,999,999'), ',', '.') || 'đ'
        using errcode = 'check_violation';
    end if;
  end if;

  -- ---------- Quỹ cửa hàng ----------
  if new.from_account_id is not null then
    select coalesce(sum(
             case
               when w.to_account_id   = new.from_account_id then  w.amount
               when w.from_account_id = new.from_account_id then -w.amount
               else 0
             end), 0)
      into v_balance
      from public.wallet_transactions w
     where w.status = 'approved'
       and w.delivery_method = new.delivery_method
       and (w.to_account_id = new.from_account_id
            or w.from_account_id = new.from_account_id)
       and w.id is distinct from new.id;

    if tg_op = 'INSERT' then
      select coalesce(sum(w.amount), 0)
        into v_pending_out
        from public.wallet_transactions w
       where w.status = 'pending'
         and w.from_account_id = new.from_account_id
         and w.delivery_method = new.delivery_method
         and w.id is distinct from new.id;
    else
      v_pending_out := 0;
    end if;

    v_available := v_balance - v_pending_out;

    if new.amount > v_available then
      select a.name into v_name
        from public.wallet_accounts a
       where a.id = new.from_account_id;

      raise exception '% chỉ còn % ở hình thức %, không chi ra % được.',
        coalesce(v_name, 'Quỹ'),
        replace(to_char(v_available, 'FM999,999,999,999'), ',', '.') || 'đ',
        v_method,
        replace(to_char(new.amount,  'FM999,999,999,999'), ',', '.') || 'đ'
        using errcode = 'check_violation';
    end if;
  end if;

  return new;
end;
$$;

revoke execute on function public.guard_staff_wallet_balance() from public, anon, authenticated;
