-- =====================================================================
-- Cấp quyền cho Data API.
-- Bảng tạo bằng SQL không tự động mở cho role authenticated, nên phải GRANT
-- tường minh. RLS đã bật và FORCE ở 0001 nên GRANT ở đây chỉ mở "cửa bảng",
-- còn lọc dòng vẫn do policy quyết định.
-- anon không được cấp gì: app này không có trang công khai.
-- =====================================================================

grant usage on schema public to authenticated;

do $$
declare
  t text;
begin
  foreach t in array array[
    'branches','departments','roles','staff_levels','staff','studio_settings',
    'product_groups','products','order_categories','channels','customer_sources',
    'campaigns','customers','order_statuses','orders','order_items',
    'order_assignments','order_payments','order_history','wallet_accounts',
    'wallet_transactions','expense_groups','expense_categories','expenses'
  ]
  loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end;
$$;

-- Cột sinh tự động (identity) cần quyền dùng sequence
grant usage, select on all sequences in schema public to authenticated;

-- Không cấp gì cho anon
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
