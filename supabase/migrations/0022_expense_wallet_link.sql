-- =====================================================================
-- Hai lỗi trong phần chi phí.
--
-- 1. Duyệt chi phí xong tiền vẫn nằm nguyên trong quỹ.
--    Bảng wallet_transactions không có cột nào trỏ tới expenses, nên ghi
--    chi 2 triệu mà Két tiền mặt vẫn báo đủ. Sổ chi và số dư rời nhau,
--    và không gì chặn việc duyệt một khoản chi lớn hơn số tiền đang có.
--
--    Cách nối: y như order_payments đã làm. Duyệt chi phí thì sinh một
--    giao dịch ví, nhờ đó guard số dư sẵn có tự động áp dụng — không duyệt
--    nổi khoản chi vượt quỹ, đúng như đã chốt với ví.
--
-- 2. Tự duyệt chi phí của chính mình.
--    expenses_update cho người có expenses.edit sửa khoản pending do mình
--    tạo, còn with check chỉ đòi expenses.edit. Người tạo đặt luôn
--    status = 'approved' là lọt. Cùng một lỗ đã vá cho ví ở 0014.
-- =====================================================================

alter table public.wallet_transactions
  add column if not exists expense_id bigint
  references public.expenses (id) on delete cascade;

create index if not exists wallet_tx_expense_idx
  on public.wallet_transactions (expense_id);

-- CASE không khớp nhánh nào thì trả NULL, mà CHECK gặp NULL lại coi là đạt.
-- Nên nếu không thêm nhánh cho loại mới, bản ghi thiếu đầu nguồn sẽ lọt
-- chứ không bị chặn.
alter table public.wallet_transactions
  drop constraint wallet_tx_endpoints_valid;

alter table public.wallet_transactions
  add constraint wallet_tx_endpoints_valid check (
    case kind
      when 'staff_to_staff'   then from_staff_id is not null and to_staff_id   is not null and from_staff_id <> to_staff_id
      when 'staff_to_account' then from_staff_id is not null and to_account_id is not null
      when 'account_to_staff' then from_account_id is not null and to_staff_id is not null
      when 'account_deposit'  then to_account_id is not null
      when 'profit_withdraw'  then from_account_id is not null
      when 'order_collection' then order_payment_id is not null
      when 'expense_payout'   then expense_id is not null
                                   and num_nonnulls(from_account_id, from_staff_id) = 1
    end
  );

-- Trigger chạy dưới quyền người gọi, mà đây là ghi sang bảng khác có RLS,
-- nên bắt buộc security definer.
create or replace function public.on_expense_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'approved'
     and (tg_op = 'INSERT' or old.status is distinct from 'approved')
  then
    insert into public.wallet_transactions
      (kind, amount, from_account_id, from_staff_id,
       source_fund, delivery_method, status, expense_id,
       occurred_on, note, created_by, approved_by, approved_at)
    values
      ('expense_payout', new.amount, new.wallet_account_id, new.staff_id,
       new.source_fund, new.source_fund, 'approved', new.id,
       new.spent_on, new.description, new.created_by, new.approved_by,
       coalesce(new.approved_at, now()));

  elsif tg_op = 'UPDATE'
        and old.status = 'approved'
        and new.status is distinct from 'approved'
  then
    -- Bỏ duyệt thì trả tiền lại quỹ, không để giao dịch mồ côi.
    delete from public.wallet_transactions where expense_id = new.id;
  end if;

  return new;
end;
$$;

drop trigger if exists expenses_sync_wallet on public.expenses;
create trigger expenses_sync_wallet
  after insert or update on public.expenses
  for each row execute function public.on_expense_status_change();

revoke execute on function public.on_expense_status_change() from public, anon, authenticated;

-- Người bấm duyệt không được là người tạo khoản chi, cũng không được là
-- người đứng tên nhận tiền. Chủ studio là ngoại lệ vì studio một người thì
-- không còn ai khác để duyệt.
drop policy expenses_update on public.expenses;

create policy expenses_update on public.expenses
  for update to authenticated
  using (
    (select private.is_owner())
    or (select private.has_perm('expenses.approve'))
    or ((select private.has_perm('expenses.edit')) and status = 'pending'
        and created_by = (select private.staff_id()))
  )
  with check (
    (select private.is_owner())
    or (
      (
        status <> 'approved'
        or (
          created_by is distinct from (select private.staff_id())
          and staff_id is distinct from (select private.staff_id())
        )
      )
      and (
        (select private.has_perm('expenses.approve'))
        or (select private.has_perm('expenses.edit'))
      )
    )
  );
