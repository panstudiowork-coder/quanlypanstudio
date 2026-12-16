-- =====================================================================
-- Migration 0010 siết guard_staff_privilege đã chặn nhầm bước gắn tài khoản
-- vào hồ sơ nhân viên, làm mọi lượt đăng ký mới nổ "Database error saving
-- new user".
--
-- Lý do: handle_new_auth_user chạy ngay trong giao dịch tạo auth user, lúc
-- đó chưa có JWT nên auth.uid() là null, private.is_owner() và has_perm()
-- đều không đúng, và câu lệnh update user_id rơi xuống nhánh cấm cuối hàm.
--
-- Mở đúng một trường hợp: hồ sơ chưa gắn ai, và lần sửa này chỉ đụng vào
-- user_id. Không nới thêm gì khác. Ngay cả khi đi đường REST thì policy
-- staff_update vẫn chặn trước, vì hồ sơ user_id null không khớp auth.uid().
-- =====================================================================

create or replace function public.guard_staff_privilege()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Gắn tài khoản đăng nhập vào một hồ sơ chưa có chủ.
  if old.user_id is null
     and new.user_id is not null
     and (to_jsonb(new) - 'user_id' - 'updated_at')
         is not distinct from
         (to_jsonb(old) - 'user_id' - 'updated_at')
  then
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
