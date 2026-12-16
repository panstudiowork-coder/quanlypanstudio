-- =====================================================================
-- Tài liệu (mẫu hợp đồng, bảng giá, quy trình, hợp đồng đã ký của đơn)
-- và thông báo nội bộ cho nhân viên.
--
-- Tệp không nằm trong hệ thống này, chỉ lưu link: studio đã dùng Drive
-- sẵn rồi, đẩy file lên đây chỉ tốn thêm tiền lưu trữ.
-- =====================================================================

create table public.document_categories (
  id         bigint generated always as identity primary key,
  name       text not null unique,
  sort_order smallint not null default 0,
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger document_categories_touch_updated_at before update on public.document_categories
  for each row execute function public.touch_updated_at();

create table public.documents (
  id          bigint generated always as identity primary key,
  name        text not null,
  category_id bigint references public.document_categories (id) on delete set null,
  link        text,
  -- Gắn vào đơn thì đó là giấy tờ của riêng đơn đó (hợp đồng đã ký, biên
  -- bản bàn giao). Để trống thì là tài liệu dùng chung cho cả studio.
  order_id    bigint references public.orders (id) on delete cascade,
  customer_id bigint references public.customers (id) on delete set null,
  signed_on   date,
  note        text,
  created_by  bigint references public.staff (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint documents_name_not_blank check (length(btrim(name)) > 0)
);

create index documents_order_idx    on public.documents (order_id);
create index documents_category_idx on public.documents (category_id);

create trigger documents_touch_updated_at before update on public.documents
  for each row execute function public.touch_updated_at();

create table public.announcements (
  id         bigint generated always as identity primary key,
  title      text not null,
  body       text,
  is_pinned  boolean not null default false,
  created_by bigint references public.staff (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint announcements_title_not_blank check (length(btrim(title)) > 0)
);

create trigger announcements_touch_updated_at before update on public.announcements
  for each row execute function public.touch_updated_at();

-- Ai đã đọc thông báo nào. Một người một thông báo một dòng.
create table public.announcement_reads (
  announcement_id bigint not null references public.announcements (id) on delete cascade,
  staff_id        bigint not null references public.staff (id) on delete cascade,
  read_at         timestamptz not null default now(),
  primary key (announcement_id, staff_id)
);

alter table public.document_categories enable row level security;
alter table public.document_categories force  row level security;
alter table public.documents           enable row level security;
alter table public.documents           force  row level security;
alter table public.announcements       enable row level security;
alter table public.announcements       force  row level security;
alter table public.announcement_reads  enable row level security;
alter table public.announcement_reads  force  row level security;

grant select, insert, update, delete on public.document_categories to authenticated;
grant select, insert, update, delete on public.documents           to authenticated;
grant select, insert, update, delete on public.announcements       to authenticated;
grant select, insert, update, delete on public.announcement_reads  to authenticated;
revoke all on public.document_categories from anon;
revoke all on public.documents          from anon;
revoke all on public.announcements      from anon;
revoke all on public.announcement_reads from anon;

create policy document_categories_select on public.document_categories
  for select to authenticated using (true);
create policy document_categories_insert on public.document_categories
  for insert to authenticated with check ((select private.has_perm('settings.edit')));
create policy document_categories_update on public.document_categories
  for update to authenticated
  using ((select private.has_perm('settings.edit')))
  with check ((select private.has_perm('settings.edit')));
create policy document_categories_delete on public.document_categories
  for delete to authenticated using ((select private.has_perm('settings.edit')));

-- Tài liệu gắn với đơn thì bám quyền của đơn; tài liệu chung thì cần
-- quyền documents.view.
create policy documents_select on public.documents
  for select to authenticated
  using (
    case
      when order_id is null then (select private.has_perm('documents.view'))
      else (select private.can_read_order(order_id))
    end
  );

create policy documents_insert on public.documents
  for insert to authenticated
  with check (
    case
      when order_id is null then (select private.has_perm('documents.edit'))
      else (select private.can_write_order(order_id))
    end
  );

create policy documents_update on public.documents
  for update to authenticated
  using (
    case
      when order_id is null then (select private.has_perm('documents.edit'))
      else (select private.can_write_order(order_id))
    end
  )
  with check (
    case
      when order_id is null then (select private.has_perm('documents.edit'))
      else (select private.can_write_order(order_id))
    end
  );

create policy documents_delete on public.documents
  for delete to authenticated
  using (
    case
      when order_id is null then (select private.has_perm('documents.edit'))
      else (select private.can_write_order(order_id))
    end
  );

-- Thông báo nội bộ: ai đăng nhập cũng đọc được, chỉ người có quyền mới đăng.
create policy announcements_select on public.announcements
  for select to authenticated using (true);
create policy announcements_insert on public.announcements
  for insert to authenticated with check ((select private.has_perm('announcements.edit')));
create policy announcements_update on public.announcements
  for update to authenticated
  using ((select private.has_perm('announcements.edit')))
  with check ((select private.has_perm('announcements.edit')));
create policy announcements_delete on public.announcements
  for delete to authenticated using ((select private.has_perm('announcements.edit')));

-- Dấu đã đọc là của riêng từng người, không ai đánh hộ ai được.
create policy announcement_reads_select on public.announcement_reads
  for select to authenticated using (staff_id = (select private.staff_id()));
create policy announcement_reads_insert on public.announcement_reads
  for insert to authenticated with check (staff_id = (select private.staff_id()));
create policy announcement_reads_delete on public.announcement_reads
  for delete to authenticated using (staff_id = (select private.staff_id()));

insert into public.document_categories (name, sort_order) values
  ('Mẫu hợp đồng', 1),
  ('Hợp đồng đã ký', 2),
  ('Bảng giá', 3),
  ('Quy trình nội bộ', 4),
  ('Giấy tờ khác', 5)
on conflict (name) do nothing;

update public.roles
set permissions = permissions || array['documents.view','documents.edit','announcements.edit']
where name = 'Quản lý' and not ('documents.view' = any(permissions));

update public.roles
set permissions = permissions || array['documents.view']
where name in ('Lễ tân', 'Photographer', 'Hậu kỳ')
  and not ('documents.view' = any(permissions));
