-- =====================================================================
-- Ghi nhận thanh toán đơn hàng.
-- =====================================================================

-- 1. Trigger chặn xoá lệnh thu nổ cả khi Postgres xoá dây chuyền từ
--    order_payments, nên khoản thanh toán không xoá được. Chuyển sang chặn
--    bằng RLS: ràng buộc khoá ngoại không chịu RLS nên cascade vẫn đi qua,
--    còn người dùng thì vẫn không xoá thẳng lệnh thu được.
drop trigger if exists wallet_tx_guard_order_collection on public.wallet_transactions;
drop function if exists public.guard_order_collection_delete();

drop policy if exists wallet_tx_delete on public.wallet_transactions;
create policy wallet_tx_delete on public.wallet_transactions
  for delete to authenticated
  using (
    -- Lệnh thu gắn với đơn chỉ biến mất khi khoản thanh toán bị xoá.
    order_payment_id is null
    and (
      (select private.is_owner())
      or (select private.has_perm('wallet.company.delete'))
      or (status = 'pending' and from_staff_id = (select private.staff_id()))
    )
  );

-- 2. Một két tiền mặt dùng chung, để thu tiền vào quỹ cửa hàng được ngay.
--    Tài khoản ngân hàng phải do studio tự thêm vì cần số tài khoản thật.
insert into public.wallet_accounts (name, kind, branch_id)
select 'Két tiền mặt', 'cash_box', null
where not exists (select 1 from public.wallet_accounts);
