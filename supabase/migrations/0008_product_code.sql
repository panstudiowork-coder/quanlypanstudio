-- =====================================================================
-- Mã sản phẩm tự sinh, giống đơn hàng / khách hàng / nhân viên.
-- assign_code chỉ điền khi code để trống, nên studio vẫn đặt được mã riêng
-- kiểu 'CUOI-TRONGOI' nếu muốn.
-- =====================================================================

create sequence if not exists public.product_code_seq;

drop trigger if exists products_assign_code on public.products;
create trigger products_assign_code before insert on public.products
  for each row execute function public.assign_code('SP', 'public.product_code_seq', '4');

grant usage, select on sequence public.product_code_seq to authenticated;
