-- =====================================================================
-- Thay trường hợp đặc biệt ở 0011 bằng một quy tắc tổng quát hơn.
--
-- 0011 chỉ mở riêng bước gắn user_id, nên mọi thao tác bảo trì bằng SQL
-- trực tiếp (đổi email, sửa chi nhánh, dọn dữ liệu) vẫn bị guard chặn, vì
-- lúc đó cũng không có auth.uid().
--
-- Không có auth.uid() nghĩa là lượt sửa này không đi qua Data API: policy
-- staff_update đòi has_perm('staff.edit') hoặc user_id = auth.uid(), cả hai
-- đều trượt khi uid là null, nên một request ẩn danh không bao giờ chạm tới
-- trigger này. Phần còn lại là trigger hệ thống và SQL của chủ dự án, vốn đã
-- có toàn quyền. Guard này canh người dùng đã đăng nhập, không phải canh
-- service_role.
-- =====================================================================

create or replace function public.guard_staff_privilege()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    return new;
  end if;

  if (select private.is_owner()) then
    return new;
  end if;

  if new.is_owner is distinct from old.is_owner then
    raise exception 'Chỉ chủ studio mới đổi được quyền chủ studio.'
      using errcode = 'insufficient_privilege';
  end if;

  if (select private.has_perm('staff.edit')) then
    return new;
  end if;

  -- Không có quyền quản lý nhân sự: chỉ sửa được thông tin liên hệ của chính
  -- mình. So cả dòng trừ các cột được phép, nên cột thêm về sau tự động bị
  -- chặn thay vì lọt im lặng.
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
