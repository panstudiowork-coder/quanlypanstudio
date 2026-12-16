-- =====================================================================
-- staff_directory được tạo ra chỉ để ĐỌC tên nhân viên, nhưng kiểm tra lại
-- relacl thấy authenticated đang có arwdDxtm, tức toàn quyền.
--
-- Nguyên nhân: Supabase đặt sẵn default privileges cấp ALL cho authenticated
-- trên mọi bảng/view mới trong schema public. Câu "grant select" trong 0013
-- vì thế không thu hẹp gì cả, nó chỉ cấp lại thứ đã có.
--
-- Vì sao nguy hiểm: view này là view một bảng, không join không gộp, nên
-- Postgres coi nó là auto-updatable. Mà nó lại chạy bằng quyền chủ sở hữu
-- (để vượt RLS mà đọc được tên). Ghép hai điều đó lại thì bất kỳ ai đăng
-- nhập cũng UPDATE hoặc DELETE được hồ sơ nhân viên trong chi nhánh mình,
-- đi vòng qua đúng cái RLS mà 0013 vừa siết.
--
-- Thu hồi mọi quyền ghi trên các view. Không view nào ở đây dùng để ghi.
-- =====================================================================

revoke insert, update, delete, truncate, references, trigger
  on public.staff_directory from authenticated, anon, public;

revoke insert, update, delete, truncate, references, trigger
  on public.calendar_events from authenticated, anon, public;

revoke insert, update, delete, truncate, references, trigger
  on public.wallet_account_balances from authenticated, anon, public;

revoke insert, update, delete, truncate, references, trigger
  on public.staff_wallet_balances from authenticated, anon, public;

grant select on public.staff_directory to authenticated;
grant select on public.calendar_events to authenticated;
grant select on public.wallet_account_balances to authenticated;
grant select on public.staff_wallet_balances to authenticated;
