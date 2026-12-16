import { requireStaff, can } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dateKey } from "@/lib/format";
import { PageHeader, StatTile } from "@/components/ui";
import { TaskBoard } from "./task-board";
import type { TaskRow } from "./task-board";

type Raw = {
  id: number;
  code: string;
  title: string;
  description: string | null;
  order_id: number | null;
  assignee_id: number | null;
  status: TaskRow["status"];
  priority: TaskRow["priority"];
  due_on: string | null;
  created_by: number | null;
  orders: { code: string } | { code: string }[] | null;
};

function one<T>(v: T | T[] | null): T | null {
  if (!v) return null;
  return Array.isArray(v) ? (v[0] ?? null) : v;
}

export default async function TasksPage() {
  const me = await requireStaff();
  const supabase = await createClient();

  const [{ data: raw }, { data: staffList }, { data: orderList }] = await Promise.all([
    supabase
      .from("tasks")
      .select(
        `id, code, title, description, order_id, assignee_id, status, priority,
         due_on, created_by, orders ( code )`,
      )
      .order("due_on", { nullsFirst: false })
      .order("id", { ascending: false })
      .limit(300),
    // Qua staff_directory chứ không đọc thẳng bảng staff: người giao việc
    // thường không có quyền staff.view, đọc thẳng sẽ ra danh sách rỗng.
    supabase.from("staff_directory").select("id, full_name").order("full_name"),
    supabase
      .from("orders")
      .select("id, code")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  const nameOf = new Map<number, string>();
  (staffList as { id: number; full_name: string }[] | null)?.forEach((s) =>
    nameOf.set(s.id, s.full_name),
  );

  const tasks: TaskRow[] = ((raw ?? []) as Raw[]).map((t) => ({
    id: t.id,
    code: t.code,
    title: t.title,
    description: t.description,
    orderId: t.order_id,
    orderCode: one(t.orders)?.code ?? null,
    assigneeId: t.assignee_id,
    assigneeName: t.assignee_id ? (nameOf.get(t.assignee_id) ?? null) : null,
    status: t.status,
    priority: t.priority,
    dueOn: t.due_on,
    createdById: t.created_by,
  }));

  const today = dateKey(new Date());
  const open = tasks.filter((t) => t.status === "todo" || t.status === "doing");
  const mine = open.filter((t) => t.assigneeId === me.id);
  const late = open.filter((t) => t.dueOn !== null && t.dueOn < today);

  return (
    <>
      <PageHeader title="Trung tâm công việc" description="Đầu việc của studio và của từng người" />

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <StatTile label="Việc đang mở" value={String(open.length)} />
        <StatTile label="Việc của tôi" value={String(mine.length)} />
        <StatTile label="Quá hạn" value={String(late.length)} />
      </div>

      <TaskBoard
        tasks={tasks}
        staffList={(
          (staffList ?? []) as { id: number; full_name: string }[]
        ).map((s) => ({ id: s.id, name: s.full_name }))}
        orders={((orderList ?? []) as { id: number; code: string }[]).map((o) => ({
          id: o.id,
          name: o.code,
        }))}
        canCreate={can(me, "tasks.create")}
        canEdit={can(me, "tasks.edit")}
        myStaffId={me.id}
        today={today}
      />
    </>
  );
}
