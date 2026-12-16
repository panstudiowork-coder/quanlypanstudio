-- =====================================================================
-- Sửa các cảnh báo từ Supabase advisors sau lần push đầu.
-- =====================================================================

-- 1. touch_updated_at bị sót search_path. Hàm nào cũng phải ghim search_path,
--    nếu không người gọi có thể trỏ nó sang schema khác.
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- 2. handle_new_auth_user là SECURITY DEFINER nằm trong schema public, nên
--    PostgREST phơi nó ra thành /rest/v1/rpc/handle_new_auth_user và anon gọi
--    được. Nó chỉ nên chạy từ trigger on_auth_user_created.
revoke execute on function public.handle_new_auth_user() from public, anon, authenticated;

-- 3. pg_trgm nằm trong public. Dời sang schema extensions như Supabase khuyến
--    nghị. Index customers_name_trgm_idx vẫn chạy vì nó tham chiếu opclass theo
--    OID chứ không theo tên.
do $$
begin
  alter extension pg_trgm set schema extensions;
exception
  when others then
    raise notice 'Không dời được pg_trgm: %', sqlerrm;
end;
$$;

-- 4. Trên các bảng danh mục, policy "_write" dùng FOR ALL nên nó phủ luôn cả
--    SELECT, chồng lên policy "_select". Postgres phải chạy cả hai cho mọi
--    truy vấn đọc. Tách FOR ALL thành INSERT / UPDATE / DELETE riêng.
do $$
declare
  t text;
begin
  foreach t in array array[
    'branches','departments','staff_levels','product_groups','order_categories',
    'channels','customer_sources','order_statuses','expense_groups','expense_categories'
  ]
  loop
    execute format('drop policy if exists %1$I_write on public.%1$I', t);

    execute format($f$
      create policy %1$I_insert on public.%1$I
        for insert to authenticated
        with check ((select private.has_perm('settings.edit')))
    $f$, t);

    execute format($f$
      create policy %1$I_update on public.%1$I
        for update to authenticated
        using ((select private.has_perm('settings.edit')))
        with check ((select private.has_perm('settings.edit')))
    $f$, t);

    execute format($f$
      create policy %1$I_delete on public.%1$I
        for delete to authenticated
        using ((select private.has_perm('settings.edit')))
    $f$, t);
  end loop;
end;
$$;

-- studio_settings
drop policy if exists studio_settings_write on public.studio_settings;
create policy studio_settings_insert on public.studio_settings
  for insert to authenticated with check ((select private.has_perm('settings.edit')));
create policy studio_settings_update on public.studio_settings
  for update to authenticated
  using ((select private.has_perm('settings.edit')))
  with check ((select private.has_perm('settings.edit')));

-- roles
drop policy if exists roles_write on public.roles;
create policy roles_insert on public.roles
  for insert to authenticated with check ((select private.is_owner()));
create policy roles_update on public.roles
  for update to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
create policy roles_delete on public.roles
  for delete to authenticated using ((select private.is_owner()));

-- campaigns
drop policy if exists campaigns_write on public.campaigns;
create policy campaigns_insert on public.campaigns
  for insert to authenticated with check ((select private.has_perm('campaigns.edit')));
create policy campaigns_update on public.campaigns
  for update to authenticated
  using ((select private.has_perm('campaigns.edit')))
  with check ((select private.has_perm('campaigns.edit')));
create policy campaigns_delete on public.campaigns
  for delete to authenticated using ((select private.has_perm('campaigns.edit')));

-- order_items, order_assignments
do $$
declare
  t text;
begin
  foreach t in array array['order_items','order_assignments'] loop
    execute format('drop policy if exists %1$I_write on public.%1$I', t);

    execute format($f$
      create policy %1$I_insert on public.%1$I
        for insert to authenticated
        with check ((select private.can_write_order(order_id)))
    $f$, t);

    execute format($f$
      create policy %1$I_update on public.%1$I
        for update to authenticated
        using ((select private.can_write_order(order_id)))
        with check ((select private.can_write_order(order_id)))
    $f$, t);

    execute format($f$
      create policy %1$I_delete on public.%1$I
        for delete to authenticated
        using ((select private.can_write_order(order_id)))
    $f$, t);
  end loop;
end;
$$;
