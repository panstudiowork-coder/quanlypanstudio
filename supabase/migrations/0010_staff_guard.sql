-- =====================================================================
-- Hai lỗi trong hàm canh quyền nhân sự.
--
-- 1. Hàm chạy dưới quyền người gọi nhưng lại gọi private.is_owner() và
--    private.has_perm(), mà schema private đã bị thu hồi khỏi authenticated.
--    Y hệt lỗi đã sửa ở guard_order_status_only: mọi lần sửa hồ sơ nhân viên
--    đều nổ "permission denied for schema private".
--
-- 2. Policy staff_update cho phép nhân viên tự sửa dòng của chính mình, nhưng
--    hàm này chỉ canh is_owner và role_id. Các cột còn lại bỏ ngỏ, nên nhân
--    viên tự nâng base_salary, tự đổi level_id hay branch_id đều lọt.
-- =====================================================================

create or replace function public.guard_staff_privilege()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select private.is_owner()) then
    return new;
  end if;

  if new.is_owner is distinct from old.is_owner then
    raise exception 'Chỉ chủ studio mới đổi được quyền chủ studio.'
      using errcode = 'insufficient_privilege';
  end if;

  -- Người quản lý nhân sự được sửa mọi cột còn lại.
  if (select private.has_perm('staff.edit')) then
    return new;
  end if;

  -- Còn lại: chỉ sửa được thông tin liên hệ của chính mình. So sánh cả dòng
  -- trừ các cột được phép, nên thêm cột mới về sau vẫn tự động bị chặn.
  if (to_jsonb(new) - 'full_name' - 'phone' - 'updated_at')
     is distinct from
     (to_jsonb(old) - 'full_name' - 'phone' - 'updated_at')
  then
    raise exception 'Bạn chỉ sửa được họ tên và số điện thoại của mình.'
      using errcode = 'insufficient_privilege';
  end if;

  return new;
end;
$$;

revoke execute on function public.guard_staff_privilege() from public, anon, authenticated;
