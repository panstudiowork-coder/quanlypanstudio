insert into public.order_statuses (code, name, color, sort_order, is_final) values
  ('edited',  'Đã chỉnh sửa', '#a855f7', 5, false),
  ('printed', 'Đã in',         '#ec4899', 6, false)
on conflict (code) do nothing;

update public.order_statuses set sort_order = 7 where code = 'delivered';
update public.order_statuses set sort_order = 8 where code = 'done';
