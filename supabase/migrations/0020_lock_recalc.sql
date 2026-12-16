-- 0019 cho recalc_order_totals chạy bằng quyền chủ sở hữu, nhưng Postgres mặc
-- định cấp execute cho PUBLIC, nên nó vô tình thành một điểm gọi công khai:
-- cả anon cũng gọi được và ghi vào bảng orders. Hàm chỉ cộng lại từ dữ liệu
-- thật nên không bịa được số nào, song không có lý do gì để hở ra như vậy.
--
-- Trigger không cần quyền execute để chạy, nên thu hồi sạch vẫn an toàn:
-- cho hàm trigger chạy bằng quyền chủ sở hữu, rồi từ trong đó gọi hàm tính lại.
create or replace function public.on_order_child_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.recalc_order_totals(coalesce(new.order_id, old.order_id));
  return coalesce(new, old);
end;
$$;

revoke execute on function public.recalc_order_totals(bigint) from public, anon, authenticated;
revoke execute on function public.on_order_child_change() from public, anon, authenticated;
