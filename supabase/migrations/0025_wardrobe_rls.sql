-- Phân quyền và cấp quyền cho phân hệ trang phục.

do $$
declare t text;
begin
  foreach t in array array['wardrobe_categories','wardrobe_items','wardrobe_rentals'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end;
$$;

grant usage, select on sequence public.wardrobe_code_seq to authenticated;

-- Danh mục trang phục: ai đăng nhập cũng đọc được, sửa thì cần settings.edit,
-- giống mọi bảng danh mục khác.
create policy wardrobe_categories_select on public.wardrobe_categories
  for select to authenticated using (true);
create policy wardrobe_categories_insert on public.wardrobe_categories
  for insert to authenticated with check ((select private.has_perm('settings.edit')));
create policy wardrobe_categories_update on public.wardrobe_categories
  for update to authenticated
  using ((select private.has_perm('settings.edit')))
  with check ((select private.has_perm('settings.edit')));
create policy wardrobe_categories_delete on public.wardrobe_categories
  for delete to authenticated using ((select private.has_perm('settings.edit')));

-- Bộ đồ: ai cũng cần xem được để biết còn gì mà tư vấn khách.
create policy wardrobe_items_select on public.wardrobe_items
  for select to authenticated using ((select private.can_see_branch(branch_id)));
create policy wardrobe_items_insert on public.wardrobe_items
  for insert to authenticated
  with check ((select private.has_perm('wardrobe.edit'))
              and (select private.can_see_branch(branch_id)));
create policy wardrobe_items_update on public.wardrobe_items
  for update to authenticated
  using ((select private.has_perm('wardrobe.edit'))
         and (select private.can_see_branch(branch_id)))
  with check ((select private.has_perm('wardrobe.edit')));
create policy wardrobe_items_delete on public.wardrobe_items
  for delete to authenticated using ((select private.has_perm('wardrobe.edit')));

create policy wardrobe_rentals_select on public.wardrobe_rentals
  for select to authenticated
  using ((select private.has_perm('wardrobe.view'))
         or created_by = (select private.staff_id()));
create policy wardrobe_rentals_insert on public.wardrobe_rentals
  for insert to authenticated with check ((select private.has_perm('wardrobe.rent')));
create policy wardrobe_rentals_update on public.wardrobe_rentals
  for update to authenticated
  using ((select private.has_perm('wardrobe.rent')))
  with check ((select private.has_perm('wardrobe.rent')));
create policy wardrobe_rentals_delete on public.wardrobe_rentals
  for delete to authenticated using ((select private.has_perm('wardrobe.edit')));

revoke all on public.wardrobe_categories, public.wardrobe_items, public.wardrobe_rentals from anon;

-- Bộ nào đang bận, bận tới bao giờ. Dùng security_invoker để người xem vẫn
-- chỉ thấy những bộ thuộc chi nhánh của mình.
create view public.wardrobe_status
with (security_invoker = true)
as
select
  i.id as item_id,
  i.code,
  i.name,
  i.category_id,
  i.branch_id,
  i.size,
  i.color,
  i.rental_price,
  i.is_active,
  r.id          as rental_id,
  r.taken_on,
  r.due_on,
  r.order_id,
  c.full_name   as customer_name
from public.wardrobe_items i
left join lateral (
  select w.* from public.wardrobe_rentals w
   where w.item_id = i.id
     and w.returned_on is null
     and w.due_on >= current_date
   order by w.taken_on
   limit 1
) r on true
left join public.customers c on c.id = r.customer_id;

revoke all on public.wardrobe_status from anon, authenticated, public;
grant select on public.wardrobe_status to authenticated;

insert into public.wardrobe_categories (name, sort_order) values
  ('Váy cưới', 1), ('Vest chú rể', 2), ('Áo dài', 3),
  ('Trang phục chụp concept', 4), ('Phụ kiện', 5)
on conflict (name) do nothing;

update public.roles
set permissions = permissions || array['wardrobe.view','wardrobe.edit','wardrobe.rent']
where name = 'Quản lý'
  and not ('wardrobe.view' = any(permissions));

update public.roles
set permissions = permissions || array['wardrobe.view','wardrobe.rent']
where name = 'Lễ tân'
  and not ('wardrobe.view' = any(permissions));
