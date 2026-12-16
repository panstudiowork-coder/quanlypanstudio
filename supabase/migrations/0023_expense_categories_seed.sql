-- Danh mục chi phí thường gặp của studio ảnh cưới.
-- Chỉ là gợi ý ban đầu; thêm bớt được sau ở phần Cài đặt.
insert into public.expense_categories (group_id, name, sort_order)
select g.id, c.name, c.sort_order
from public.expense_groups g
join (values
  ('Vận hành',  'Thuê mặt bằng',      1),
  ('Vận hành',  'Điện nước',          2),
  ('Vận hành',  'Internet, điện thoại', 3),
  ('Vận hành',  'Văn phòng phẩm',     4),
  ('Vận hành',  'Ăn uống, tiếp khách', 5),
  ('Vận hành',  'Đi lại, xăng xe',    6),
  ('Marketing', 'Quảng cáo Facebook', 1),
  ('Marketing', 'Quảng cáo Google',   2),
  ('Marketing', 'Booking KOL',        3),
  ('Marketing', 'In ấn, quà tặng',    4),
  ('Nhân sự',   'Lương',              1),
  ('Nhân sự',   'Thưởng',             2),
  ('Nhân sự',   'Hoa hồng',           3),
  ('Nhân sự',   'Đào tạo',            4),
  ('Thiết bị',  'Mua thiết bị',       1),
  ('Thiết bị',  'Thuê thiết bị',      2),
  ('Thiết bị',  'Sửa chữa, bảo trì',  3)
) as c(group_name, name, sort_order) on c.group_name = g.name
on conflict (group_id, name) do nothing;
