-- =====================================================================
-- Sửa lỗi "permission denied for schema private" khi đổi trạng thái đơn.
--
-- guard_order_status_only chạy dưới quyền người gọi, mà schema private đã bị
-- thu hồi khỏi authenticated ngay từ migration đầu, nên gọi private.has_perm
-- là lỗi ngay. Policy RLS gọi được là vì biểu thức policy chạy dưới quyền chủ
-- bảng, còn trigger thường thì không — khác biệt này không nhìn ra khi đọc
-- code, chỉ lộ ra lúc bấm nút thật.
--
-- Giữ nguyên revoke execute: trigger do hệ thống gọi nên không cần quyền đó,
-- và nhờ vậy hàm không thành endpoint RPC cho anon.
-- =====================================================================

create or replace function public.guard_order_status_only()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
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
