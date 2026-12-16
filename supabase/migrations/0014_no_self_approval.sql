-- =====================================================================
-- Chạy thử bằng tài khoản Photographer: cô ấy nộp 500.000đ vào quỹ rồi tự
-- bấm Duyệt cho chính khoản đó, và không tầng nào chặn.
--
-- Nguồn gốc nằm ở một dòng trong policy wallet_tx_update:
--
--     or (status = 'pending' and from_staff_id = private.staff_id())
--
-- Dòng này viết ra để người gửi RÚT LẠI đề nghị của mình, nhưng nó cấp
-- quyền UPDATE trọn gói, nên người gửi đặt status = 'approved' cũng lọt.
-- Phần with check còn lỏng hơn: khớp from_staff_id là xong, không buộc
-- trạng thái nào.
--
-- Bước duyệt sinh ra để người thứ hai xác nhận tiền đã thật sự tới tay.
-- Tự duyệt làm bước đó thành hình thức: nhân viên thu tiền mặt của khách,
-- khai đã nộp quỹ, tự duyệt, và sổ sách ghi nhận dù thủ quỹ chưa đếm.
--
-- Chủ studio là ngoại lệ: studio một người thì không còn ai khác để duyệt.
-- =====================================================================

drop policy wallet_tx_update on public.wallet_transactions;

create policy wallet_tx_update on public.wallet_transactions
  for update to authenticated
  using (
    (select private.is_owner())
    or (select private.has_perm('wallet.company.approve'))
    or (select private.has_perm('wallet.company.edit'))
    -- Người gửi còn được đụng vào khi khoản này chưa duyệt; with check bên
    -- dưới quyết định họ được đổi sang trạng thái nào.
    or (status = 'pending' and from_staff_id = (select private.staff_id()))
    or (status = 'pending' and to_staff_id = (select private.staff_id())
        and (select private.has_perm('wallet.approve')))
  )
  with check (
    (select private.is_owner())
    or (
      (
        -- Duyệt thì người bấm không được là người tạo, cũng không được là
        -- người gửi. Các trạng thái khác (rút lại, từ chối) không vướng.
        status <> 'approved'
        or (
          created_by     is distinct from (select private.staff_id())
          and from_staff_id is distinct from (select private.staff_id())
        )
      )
      and (
        (select private.has_perm('wallet.company.approve'))
        or (select private.has_perm('wallet.company.edit'))
        or from_staff_id = (select private.staff_id())
        or to_staff_id   = (select private.staff_id())
      )
    )
  );
