-- =====================================================================
-- Sửa câu thông báo của guard_staff_wallet_balance.
--
-- Hai lỗi ở bản trước:
--   - 'FM999G999G999G999' dùng dấu phân cách theo locale của database, ra
--     "2,000,000đ" kiểu Anh. Viết thẳng dấu phẩy trong khuôn rồi đổi sang
--     dấu chấm thì kết quả không phụ thuộc locale nữa.
--   - Thứ tự tham số làm câu vỡ thành "(tiền mặt hình thức này)".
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
begin
  if new.from_staff_id is null then
    return new;
  end if;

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

  -- Lúc tạo thì trừ cả các khoản đang chờ duyệt, lúc duyệt thì không: xem
  -- phần giải thích ở 0016.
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
      replace(to_char(v_available,  'FM999,999,999,999'), ',', '.') || 'đ',
      case when new.delivery_method = 'cash' then 'tiền mặt' else 'chuyển khoản' end,
      replace(to_char(new.amount,   'FM999,999,999,999'), ',', '.') || 'đ'
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

revoke execute on function public.guard_staff_wallet_balance() from public, anon, authenticated;
