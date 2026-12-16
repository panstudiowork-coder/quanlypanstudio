-- Tính lại tổng tiền đơn là việc của hệ thống, không phải của người dùng.
--
-- Chuỗi đang có: người dùng ghi order_payments -> trigger on_order_child_change
-- (chạy dưới quyền người dùng) -> recalc_order_totals -> update public.orders.
-- Cú update cuối vướng cả policy orders_update lẫn guard_order_status_only,
-- nên ai được thu tiền mà không được sửa đơn sẽ bị chặn giữa chừng và mất
-- luôn khoản vừa thu. Hiện Lễ tân và Quản lý đều có orders.edit nên chưa lộ,
-- nhưng chỉ cần tạo thêm một vai trò thu ngân là gãy.
--
-- Cách xử lý: cho riêng hàm tính lại chạy bằng quyền chủ sở hữu, và bật một
-- cờ trong phạm vi giao dịch để guard biết đây là máy tự tính chứ không phải
-- người sửa tay. Hàm chỉ cộng lại từ order_items và order_payments nên không
-- bịa ra được số nào, gọi mấy lần cũng ra một kết quả.
create or replace function public.recalc_order_totals(p_order_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_catalog.set_config('app.recalc_totals', 'on', true);

  update public.orders o
  set total_amount = coalesce(
        (select sum(i.line_total) from public.order_items i where i.order_id = o.id), 0
      ),
      paid_amount = coalesce(
        (select sum(p.amount) from public.order_payments p
          where p.order_id = o.id and p.status = 'approved'), 0
      )
  where o.id = p_order_id;

  perform pg_catalog.set_config('app.recalc_totals', 'off', true);
end;
$$;

-- Guard bỏ qua hai trường hợp không phải người dùng sửa đơn:
--   1. đang trong lượt tính lại tổng tiền ở trên;
--   2. không có phiên đăng nhập, tức SQL bảo trì chạy thẳng trên CSDL.
-- Trường hợp 2 an toàn vì policy orders_update vẫn chặn mọi lời gọi API ẩn danh,
-- nên không có auth.uid() nghĩa là lệnh không đến từ đường API.
create or replace function public.guard_order_status_only()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if pg_catalog.current_setting('app.recalc_totals', true) = 'on' then
    return new;
  end if;

  if (select auth.uid()) is null then
    return new;
  end if;

  if (select private.has_perm('orders.edit')) then
    return new;
  end if;

  if (to_jsonb(new) - 'status_id' - 'updated_at')
     is distinct from
     (to_jsonb(old) - 'status_id' - 'updated_at')
  then
    raise exception 'Bạn chỉ có quyền đổi trạng thái đơn, không sửa được thông tin khác.'
      using errcode = 'insufficient_privilege';
  end if;

  return new;
end;
$$;
revoke execute on function public.guard_order_status_only() from public, anon, authenticated;
