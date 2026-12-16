-- =====================================================================
-- Đổi trạng thái đơn và khoá đơn.
-- =====================================================================

-- 1. Policy cũ chỉ cho người có 'orders.edit' cập nhật đơn, nên ai được cấp
--    riêng 'orders.status' (ví dụ thợ chụp tự đánh dấu "đã chụp xong") sẽ
--    update ra 0 dòng mà không có lỗi nào — kiểu hỏng âm thầm điển hình của
--    RLS. Nới policy ra, rồi chặn phạm vi bằng trigger ở bước 2.
drop policy if exists orders_update on public.orders;
create policy orders_update on public.orders
  for update to authenticated
  using (
    ((select private.has_perm('orders.edit')) or (select private.has_perm('orders.status')))
    and (select private.can_see_branch(branch_id))
  )
  with check (
    ((select private.has_perm('orders.edit')) or (select private.has_perm('orders.status')))
    and (select private.can_see_branch(branch_id))
  );

-- 2. RLS chỉ chặn được theo dòng, không chặn được theo cột. Người chỉ có
--    'orders.status' phải bị giới hạn đúng một cột, nếu không việc nới policy
--    ở trên lại thành lỗ hổng cho họ sửa cả tiền lẫn khách hàng.
create or replace function public.guard_order_status_only()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select private.has_perm('orders.edit')) then
    return new;
  end if;

  -- So sánh toàn bộ dòng trừ hai cột được phép đổi, nên sau này thêm cột mới
  -- vẫn tự động được bảo vệ mà không phải sửa lại hàm này.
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

drop trigger if exists orders_guard_status_only on public.orders;
create trigger orders_guard_status_only
  before update on public.orders
  for each row
  execute function public.guard_order_status_only();
