-- =====================================================================
-- Chạy thử bằng tài khoản Photographer (chỉ có orders.view, customers.view,
-- calendar.view, wallet, wallet.approve) lộ ra hai chỗ sai.
--
-- 1. staff_select chỉ kiểm tra chi nhánh, không đòi quyền nhân sự nào. Nhân
--    viên thường mở /staff là đọc được toàn bộ danh bạ, email và base_salary
--    của mọi người cùng chi nhánh. Nút sửa bị ẩn, nhưng dữ liệu thì không.
--
-- 2. wallet_accounts_select đòi wallet.company, trong khi người chỉ có quyền
--    'wallet' lại cần thấy tên quỹ để nộp tiền vào. Ô "Quỹ nhận tiền" rỗng
--    nên thao tác mà quyền đó sinh ra để làm lại không làm được.
-- =====================================================================

-- --- 1. Siết quyền đọc hồ sơ nhân viên -------------------------------
drop policy staff_select on public.staff;

create policy staff_select on public.staff
  for select to authenticated
  using (
    (select private.is_owner())
    or user_id = (select auth.uid())
    or (
      (select private.has_perm('staff.view'))
      and (select private.can_see_branch(branch_id))
    )
  );

-- --- 2. Danh bạ rút gọn cho các ô chọn nhân viên ----------------------
-- Form tạo đơn và trang Ví cần tên nhân viên để chọn người, nhưng không cần
-- lương hay email. RLS chặn theo dòng chứ không theo cột, nên tách ra một
-- view chỉ gồm các cột vô hại. View chạy bằng quyền chủ sở hữu (mặc định của
-- Postgres) nên vượt qua RLS của bảng staff, và tự lọc theo chi nhánh.
create view public.staff_directory as
select s.id, s.code, s.full_name, s.branch_id, s.is_active
from public.staff s
where (select private.can_see_branch(s.branch_id));

revoke all on public.staff_directory from public, anon;
grant select on public.staff_directory to authenticated;

-- --- 3. Hệ số cấp bậc lúc phân công -----------------------------------
-- Lúc tạo đơn phải chụp lại hệ số hoa hồng của người được phân công. Lễ tân
-- có orders.create nhưng không có staff.view, nên sau khi siết ở trên thì
-- câu đọc cũ trả về rỗng và hệ số âm thầm tụt về 1. Đưa vào hàm riêng, chỉ
-- trả đúng một con số và chỉ cho người thật sự đang tạo đơn.
create or replace function public.staff_commission_multiplier(p_staff_ids bigint[])
returns table (staff_id bigint, multiplier numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, coalesce(l.commission_multiplier, 1)
  from public.staff s
  left join public.staff_levels l on l.id = s.level_id
  where s.id = any(p_staff_ids)
    and (select private.has_perm('orders.create'))
    and (select private.can_see_branch(s.branch_id))
$$;

revoke all on function public.staff_commission_multiplier(bigint[]) from public, anon;
grant execute on function public.staff_commission_multiplier(bigint[]) to authenticated;

-- --- 4. Cho người có quyền ví thấy tên quỹ ----------------------------
-- Số dư quỹ vẫn kín: view wallet_account_balances chạy bằng quyền người gọi
-- và wallet_tx_select chỉ cho đọc giao dịch của chính mình, nên người không
-- có wallet.company cộng ra 0 chứ không thấy tiền của cửa hàng.
drop policy wallet_accounts_select on public.wallet_accounts;

create policy wallet_accounts_select on public.wallet_accounts
  for select to authenticated
  using (
    (select private.has_perm('wallet.company'))
    or (select private.has_perm('wallet'))
  );
