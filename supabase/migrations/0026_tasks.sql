-- =====================================================================
-- Trung tâm công việc: đầu việc giao cho từng người, có thể gắn với đơn.
-- =====================================================================

create type public.task_status as enum ('todo', 'doing', 'done', 'cancelled');
create type public.task_priority as enum ('low', 'normal', 'high');

create sequence public.task_code_seq start 1;

create table public.tasks (
  id          bigint generated always as identity primary key,
  code        text not null unique,
  title       text not null,
  description text,
  order_id    bigint references public.orders (id) on delete set null,
  assignee_id bigint references public.staff (id) on delete set null,
  branch_id   bigint references public.branches (id) on delete set null,
  status      public.task_status not null default 'todo',
  priority    public.task_priority not null default 'normal',
  due_on      date,
  done_at     timestamptz,
  created_by  bigint references public.staff (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint tasks_title_not_blank check (length(btrim(title)) > 0),
  constraint tasks_done_consistent check ((status = 'done') = (done_at is not null))
);

create index tasks_assignee_idx on public.tasks (assignee_id);
create index tasks_order_idx    on public.tasks (order_id);
create index tasks_status_idx   on public.tasks (status);
create index tasks_due_idx      on public.tasks (due_on);

create trigger tasks_assign_code before insert on public.tasks
  for each row execute function public.assign_code('CV', 'public.task_code_seq', '5');
create trigger tasks_touch_updated_at before update on public.tasks
  for each row execute function public.touch_updated_at();

alter table public.tasks enable row level security;
alter table public.tasks force row level security;
grant select, insert, update, delete on public.tasks to authenticated;
grant usage, select on sequence public.task_code_seq to authenticated;
revoke all on public.tasks from anon;

create policy tasks_select on public.tasks
  for select to authenticated
  using (
    (select private.has_perm('tasks.view'))
    or assignee_id = (select private.staff_id())
    or created_by  = (select private.staff_id())
  );

create policy tasks_insert on public.tasks
  for insert to authenticated
  with check ((select private.has_perm('tasks.create')));

-- Người được giao việc cũng phải sửa được, nếu không thì không ai đánh dấu
-- xong được. Trigger bên dưới giới hạn họ chỉ đổi được trạng thái.
create policy tasks_update on public.tasks
  for update to authenticated
  using (
    (select private.has_perm('tasks.edit'))
    or assignee_id = (select private.staff_id())
  )
  with check (
    (select private.has_perm('tasks.edit'))
    or assignee_id = (select private.staff_id())
  );

create policy tasks_delete on public.tasks
  for delete to authenticated
  using (
    (select private.has_perm('tasks.edit'))
    or (status = 'todo' and created_by = (select private.staff_id()))
  );

-- Trigger gọi private.* nên bắt buộc security definer: hàm trigger chạy bằng
-- quyền người gọi, mà người gọi không có quyền trên schema private.
create or replace function public.guard_task_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Không có phiên đăng nhập nghĩa là SQL bảo trì chạy thẳng trên CSDL;
  -- policy tasks_update đã chặn mọi lời gọi API ẩn danh rồi.
  if (select auth.uid()) is null then
    return new;
  end if;

  if (select private.has_perm('tasks.edit')) then
    return new;
  end if;

  -- Người được giao chỉ được đổi trạng thái, không được tự giao sang người
  -- khác, đổi hạn hay sửa nội dung việc.
  if (to_jsonb(new) - 'status' - 'done_at' - 'updated_at')
     is distinct from
     (to_jsonb(old) - 'status' - 'done_at' - 'updated_at')
  then
    raise exception 'Bạn chỉ được đổi trạng thái việc được giao, không sửa được nội dung.'
      using errcode = 'insufficient_privilege';
  end if;

  return new;
end;
$$;
revoke execute on function public.guard_task_fields() from public, anon, authenticated;

create trigger tasks_guard_fields before update on public.tasks
  for each row execute function public.guard_task_fields();

update public.roles
set permissions = permissions || array['tasks.view','tasks.create','tasks.edit']
where name in ('Quản lý') and not ('tasks.view' = any(permissions));

update public.roles
set permissions = permissions || array['tasks.create']
where name in ('Lễ tân') and not ('tasks.create' = any(permissions));
