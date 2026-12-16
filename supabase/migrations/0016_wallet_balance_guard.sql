-- =====================================================================
-- Chặn nhân viên chuyển đi nhiều hơn số đang giữ.
--
-- Trong lúc chạy thử, ví của một nhân viên xuống âm 500.000đ: cô ấy nộp vào
-- quỹ một khoản chưa từng được ghi nhận là đã thu. Két thì cộng thêm, ví thì
-- âm, và tổng sổ sách vẫn khớp nên không ai thấy gì sai.
--
-- Kiểm theo từng hình thức chứ không theo tổng: giữ 13 triệu chuyển khoản
-- không có nghĩa là trong túi có tiền mặt để nộp.
--
-- Hai thời điểm kiểm, và kiểm khác nhau:
--
--   Lúc TẠO     số dư đã duyệt trừ đi các khoản đang chờ duyệt. Nếu không
--               trừ, một người tạo được năm đề nghị cùng tiêu hết số dư, rồi
--               cả năm đều được duyệt.
--
--   Lúc DUYỆT   chỉ xét số dư đã duyệt, KHÔNG trừ các khoản chờ khác. Nếu
--               trừ ở đây thì hai đề nghị hợp lệ sẽ chặn lẫn nhau, không cái
--               nào duyệt được.
--
-- security definer vì hàm trigger chạy bằng quyền người gọi, mà RLS sẽ giấu
-- bớt giao dịch khiến số dư tính ra sai. Đây là lỗi đã gặp ở guard trước.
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
  -- Không có đầu gửi là nhân viên thì không có ví nào bị trừ: tiền từ khách
  -- hàng, hoặc quỹ chi ra.
  if new.from_staff_id is null then
    return new;
  end if;

  -- Từ chối thì không có tiền nào chuyển đi.
  if new.status = 'rejected' then
    return new;
  end if;

  -- Khi sửa mà không đụng tới trạng thái duyệt lẫn số tiền thì khỏi kiểm.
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
    raise exception 'Ví chỉ còn % khả dụng (% hình thức này), không chuyển đi % được.',
      to_char(v_available, 'FM999G999G999G999') || 'đ',
      case when new.delivery_method = 'cash' then 'tiền mặt' else 'chuyển khoản' end,
      to_char(new.amount, 'FM999G999G999G999') || 'đ'
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

revoke execute on function public.guard_staff_wallet_balance() from public, anon, authenticated;

drop trigger if exists wallet_tx_guard_balance on public.wallet_transactions;

create trigger wallet_tx_guard_balance
  before insert or update on public.wallet_transactions
  for each row execute function public.guard_staff_wallet_balance();
