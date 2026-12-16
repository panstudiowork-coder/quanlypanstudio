-- =====================================================================
-- Dữ liệu mặc định + bootstrap tài khoản chủ studio
-- =====================================================================

insert into public.studio_settings (id, name) values (true, 'Studio')
  on conflict (id) do nothing;

-- Trạng thái đơn theo đúng vòng đời của một studio chụp ảnh
insert into public.order_statuses (code, name, color, sort_order, is_final) values
  ('new',       'Mới tiếp nhận',   '#3b82f6', 1, false),
  ('deposit',   'Đã cọc',          '#10b981', 2, false),
  ('to_shoot',  'Chờ chụp',        '#f59e0b', 3, false),
  ('editing',   'Đang chỉnh ảnh',  '#8b5cf6', 4, false),
  ('delivered', 'Đã giao ảnh',     '#06b6d4', 5, false),
  ('done',      'Hoàn tất',        '#22c55e', 6, true)
on conflict (code) do nothing;

insert into public.order_categories (name, sort_order) values
  ('Chụp studio', 1), ('Chụp cưới', 2), ('Chụp phóng sự', 3),
  ('Chụp kỷ yếu', 4), ('Chụp sản phẩm', 5)
on conflict (name) do nothing;

insert into public.channels (name, sort_order) values
  ('Facebook', 1), ('Zalo', 2), ('Instagram', 3),
  ('Hotline', 4), ('Khách đến trực tiếp', 5), ('Website', 6)
on conflict (name) do nothing;

insert into public.customer_sources (name, sort_order, is_returning) values
  ('Quảng cáo', 1, false), ('Giới thiệu', 2, false),
  ('Tự tìm đến', 3, false), ('Khách cũ', 4, true)
on conflict (name) do nothing;

insert into public.staff_levels (name, commission_multiplier, sort_order) values
  ('Thử việc', 0.500, 1), ('Nhân viên', 1.000, 2),
  ('Senior', 1.300, 3), ('Trưởng nhóm', 1.600, 4)
on conflict (name) do nothing;

insert into public.departments (name) values
  ('Kinh doanh'), ('Chụp ảnh'), ('Hậu kỳ'), ('Trang điểm'), ('Vận hành')
on conflict (name) do nothing;

insert into public.product_groups (name, sort_order) values
  ('Gói chụp', 1), ('Dịch vụ thêm', 2), ('In ấn & Album', 3)
on conflict (name) do nothing;

insert into public.expense_groups (name, sort_order) values
  ('Vận hành', 1), ('Marketing', 2), ('Nhân sự', 3), ('Thiết bị', 4)
on conflict (name) do nothing;

-- Nhóm quyền mặc định --------------------------------------------------

insert into public.roles (name, description, is_system, permissions) values
(
  'Quản lý', 'Toàn quyền vận hành chi nhánh', true,
  array[
    'dashboard.view','settings.edit',
    'customers.view','customers.create','customers.edit','customers.delete',
    'orders.view','orders.create','orders.edit','orders.delete',
    'orders.payment.create','orders.payment.delete','orders.status',
    'products.create','products.edit','products.delete',
    'campaigns.edit','calendar.view',
    'staff.create','staff.edit',
    'wallet','wallet.approve','wallet.staff_wallets',
    'wallet.company','wallet.company.approve','wallet.company.deposit','wallet.company.withdraw',
    'expenses.view','expenses.create','expenses.edit','expenses.approve'
  ]
),
(
  'Lễ tân', 'Tiếp nhận khách, tạo đơn, thu tiền', true,
  array[
    'dashboard.view',
    'customers.view','customers.create','customers.edit',
    'orders.view','orders.create','orders.edit',
    'orders.payment.create','orders.status',
    'calendar.view','wallet','wallet.approve',
    'expenses.view','expenses.create'
  ]
),
(
  'Photographer', 'Xem lịch chụp và đơn được giao', true,
  array['orders.view','customers.view','calendar.view','wallet','wallet.approve']
),
(
  'Hậu kỳ', 'Xem đơn cần chỉnh sửa', true,
  array['orders.view','customers.view','calendar.view','wallet','wallet.approve']
)
on conflict (name) do nothing;

-- Bootstrap ------------------------------------------------------------
-- Người đăng ký đầu tiên trở thành chủ studio. Những người sau đó phải được
-- chủ studio tạo hồ sơ nhân viên trước, rồi mới khớp theo email khi đăng nhập.

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_existing bigint;
  v_branch   bigint;
begin
  select count(*) into v_existing from public.staff;

  if v_existing = 0 then
    insert into public.branches (code, name)
    values ('CH01', 'Chi nhánh chính')
    returning id into v_branch;

    insert into public.staff (user_id, full_name, email, branch_id, is_owner)
    values (
      new.id,
      coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
      new.email,
      v_branch,
      true
    );
  else
    -- Khớp hồ sơ nhân viên đã được tạo sẵn theo email
    update public.staff
       set user_id = new.id
     where user_id is null
       and lower(email) = lower(new.email);
  end if;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();
