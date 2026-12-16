-- =====================================================================
-- Vá chỗ lệch giữa quyền được cấp và quyền được kiểm tra.
--
-- 'wallet.company.approve' được seed cho vai trò Quản lý nhưng không policy
-- nào kiểm nó, nên quản lý nhìn thấy quyền trong cấu hình mà thao tác vẫn
-- không ăn. Ngược lại, policy kiểm 'wallet.company.edit/create/delete/
-- profit_withdraw' mà không vai trò nào được cấp, nên trên thực tế chỉ chủ
-- studio làm được — đúng kiểu hỏng âm thầm đã gặp ở phần trạng thái đơn.
-- =====================================================================

-- 1. Cho 'wallet.company.approve' thật sự có tác dụng duyệt.
drop policy if exists wallet_tx_update on public.wallet_transactions;
create policy wallet_tx_update on public.wallet_transactions
  for update to authenticated
  using (
    (select private.is_owner())
    or (select private.has_perm('wallet.company.approve'))
    or (select private.has_perm('wallet.company.edit'))
    -- Người gửi rút lại đề nghị của mình khi còn chờ duyệt
    or (status = 'pending' and from_staff_id = (select private.staff_id()))
    -- Người nhận duyệt khoản chuyển đến mình
    or (status = 'pending' and to_staff_id = (select private.staff_id())
        and (select private.has_perm('wallet.approve')))
  )
  with check (
    (select private.is_owner())
    or (select private.has_perm('wallet.company.approve'))
    or (select private.has_perm('wallet.company.edit'))
    or from_staff_id = (select private.staff_id())
    or to_staff_id   = (select private.staff_id())
  );

-- 2. Vai trò Quản lý được tạo và sửa tài khoản quỹ. Xoá tài khoản quỹ và rút
--    lợi nhuận vẫn chỉ chủ studio — đây là chủ ý, không phải sót.
update public.roles
set permissions = array(
  select distinct unnest(
    permissions || array['wallet.company.create', 'wallet.company.edit']
  )
)
where name = 'Quản lý' and is_system;
